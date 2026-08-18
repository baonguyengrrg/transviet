"""backend/main.py — Hệ thống API Gateway & Quản trị Tự động hóa Logistics TCS.

Bao gồm các phân hệ:
1. AI Assistant Chatbot (Tích hợp Google Gemini & Xử lý tệp đa phương tiện).
2. Authentication & Quản lý phiên truy cập.
3. Bộ điều phối Tra cứu Gateway TCS thời gian thực (SSE Streaming).
"""

from __future__ import annotations

import asyncio
import datetime
import json
import os
import re
from typing import Any, AsyncGenerator, Dict, List, Optional, Tuple

import google.generativeai as genai
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
import requests

# ==============================================================================
# 1. CẤU HÌNH HỆ THỐNG & BIẾN MÔI TRƯỜNG
# ==============================================================================

# Cấu hình API Key Gemini AI
GEMINI_API_KEY = "AQ.Ab8RN6LvtxKGdD9PFupkLna7SPswOMmO57buCcXUYiZ8Dl_geQ"
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

# Endpoint máy chủ TCS
TCS_SHIPMENT_URL: str = "https://www.tcs.com.vn/api/GET_EXP_SHIPMENT_INF"
TCS_ACCEPTANCE_URL: str = "https://www.tcs.com.vn/api/GET_EXP_ACCEPTANCE"

# Token và Cookie mặc định dự phòng
DEFAULT_TCS_TOKEN: str = os.environ.get(
    "TCS_TOKEN",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJBV0JfTk8iOiIxMDIzMzU4MCIsIkFXQl_QRlgiOiI1NDIiLCJ1c2VyIjp7InVzZXJuYW1lIjoiNTQyMTAyMzM1ODAiLCJyb2xlcyI6WyJHdWVzdCJdfSwiaWF0IjoxNzg2MDgyODI5LCJleHAiOjE3ODYwODQ2Mjl9.I6QYwnQtdx1FuDe3Y-0_HXnN1amSMNG34Dqa-TSHCNo",
)
DEFAULT_TCS_COOKIE: str = os.environ.get(
    "TCS_COOKIE",
    "AAA7t3V1ajugYkMAAAAAADtWRqmNEbKyVJcVO0iBfVgOLc92qI6SNPaojgfCOGLTOw==kXl1ag==bNHzSwoSG5Zsaqfuvhj6dDVRt84=",
)

# Danh sách tài khoản người dùng nội bộ
INTERNAL_ACCOUNTS: Dict[str, str] = {
    "admin": "123",
    "ops_lead": "tcs@2026_lead",
    "guest": "demologistics",
    "ops_mem": "tcs@2026_mem",
}

# Thứ tự chuẩn hóa các cột dữ liệu đầu ra
STANDARDIZED_COLUMNS: List[str] = [
    "AWB Gốc",
    "AWB",
    "Trạng Thái Tra Cứu",
    "ORG",
    "DES",
    "Total PCS",
    "Total Gross W.",
    "Total Chargeable W.",
    "Total Vol",
    "Tên Hàng",
    "Thanh lý HQ",
    "Soi chiếu",
    "Số Kiện",
    "Gross Weight",
    "Trạng Thái Bay",
]

# ==============================================================================
# 2. KHỞI TẠO ỨNG DỤNG FASTAPI & MIDDLEWARE
# ==============================================================================

app = FastAPI(
    title="TCS Logistics API Gateway",
    description="Nền tảng tích hợp dịch vụ tra cứu vận đơn AWB và Trợ lý AI điều hành.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==============================================================================
# 3. ĐỊNH NGHĨA SCHEMAS (PYDANTIC MODELS)
# ==============================================================================

class AttachedFileData(BaseModel):
    """Schema dữ liệu tệp tin đính kèm mã hóa dạng Base64."""
    name: str
    mime_type: str
    data: str


class ChatRequestPayload(BaseModel):
    """Payload gửi yêu cầu tới Trợ lý AI."""
    message: str = Field(default="", description="Tin nhắn văn bản của người dùng")
    file: Optional[AttachedFileData] = Field(default=None, description="Tệp đính kèm nếu có")


class AuthenticationPayload(BaseModel):
    """Payload đăng nhập tài khoản hệ thống."""
    username: str
    password: str


class AwbTraceRequest(BaseModel):
    """Payload yêu cầu tra cứu danh sách vận đơn TCS."""
    awb_list: List[str]
    jwt_token: Optional[str] = ""
    citrix_cookie: Optional[str] = ""


# ==============================================================================
# 4. CÁC HÀM XỬ LÝ & BÓC TÁCH DỮ LIỆU (TCS CORE LOGIC)
# ==============================================================================

def extract_awb_prefix_and_number(raw_awb_input: str) -> Optional[Tuple[str, str]]:
    """Làm sạch ký tự và tách mã AWB thành tiền tố (3 số) và số vận đơn (8 số)."""
    digits_only = re.sub(r"\D", "", str(raw_awb_input))
    if len(digits_only) < 11:
        return None
    return digits_only[:3], digits_only[3:11]


def format_customs_clearance_status(raw_flag: Any) -> str:
    """Chuẩn hóa trạng thái thông quan hải quan."""
    flag_str = str(raw_flag).strip().upper()
    if flag_str == "Y":
        return "Đã thanh lý Hải quan"
    if flag_str == "N":
        return "Hàng chưa được thanh lý"
    return str(raw_flag) if raw_flag else "Không xác định"


def format_security_screening_status(raw_flag: Any) -> str:
    """Chuẩn hóa trạng thái kiểm tra an ninh soi chiếu."""
    flag_str = str(raw_flag).strip().upper()
    if flag_str == "Y":
        return "Hàng đã soi chiếu"
    if flag_str == "N":
        return "Hàng chưa soi chiếu"
    return str(raw_flag) if raw_flag else "Không xác định"


def calculate_chargeable_volume(raw_volume: Any) -> str:
    """Tính toán thể tích quy đổi (hệ số chia 166.67)."""
    if raw_volume is None or str(raw_volume).strip() == "":
        return ""
    try:
        return str(round(float(raw_volume) / 166.67, 2))
    except (TypeError, ValueError):
        return str(raw_volume)


def deep_search_json_key(target_data: Any, key_name: str) -> Optional[Any]:
    """Tìm kiếm đệ quy giá trị của một khóa bất kỳ bên trong cấu trúc JSON lồng nhau."""
    if isinstance(target_data, dict):
        if key_name in target_data:
            return target_data[key_name]
        for nested_value in target_data.values():
            result = deep_search_json_key(nested_value, key_name)
            if result is not None:
                return result
    elif isinstance(target_data, list):
        for list_item in target_data:
            result = deep_search_json_key(list_item, key_name)
            if result is not None:
                return result
    return None


def parse_flight_timestamp(raw_timestamp: Any) -> str:
    """Chuẩn hóa đa dạng định dạng ngày giờ chuyến bay về dạng chuẩn dd/mm/yyyy HH:MM."""
    if not raw_timestamp:
        return ""

    time_str = str(raw_timestamp).strip()

    # Xử lý định dạng Epoch Timestamp (giây hoặc mili-giây)
    if time_str.isdigit():
        try:
            timestamp_val = int(time_str)
            if len(time_str) >= 13:
                timestamp_val = timestamp_val / 1000
            parsed_dt = datetime.datetime.fromtimestamp(timestamp_val)
            return parsed_dt.strftime("%d/%m/%Y %H:%M")
        except (ValueError, OSError):
            pass

    supported_formats = [
        "%Y%m%d%H%M%S", "%Y%m%d%H%M", "%Y%m%d",
        "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d",
        "%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%d/%m/%Y",
        "%m/%d/%Y %H:%M:%S", "%m/%d/%Y",
    ]

    for date_format in supported_formats:
        try:
            parsed_dt = datetime.datetime.strptime(time_str, date_format)
            return parsed_dt.strftime("%d/%m/%Y %H:%M")
        except ValueError:
            continue

    return time_str


def execute_tcs_gateway_request(
    target_url: str,
    prefix: str,
    number: str,
    jwt_token: str,
    citrix_cookie: str,
) -> Dict[str, Any]:
    """Gửi yêu cầu POST trực tiếp đến hệ thống cổng thông tin TCS."""
    clean_token = jwt_token.strip() if jwt_token else ""
    clean_cookie = citrix_cookie.strip() if citrix_cookie else ""

    request_headers = {
        "Accept": "*/*",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.6,en;q=0.5",
        "Authorization": clean_token if clean_token.startswith("eyJ") else f"Bearer {clean_token}",
        "Connection": "keep-alive",
        "Content-Type": "application/json",
        "Origin": "https://www.tcs.com.vn",
        "Referer": "https://www.tcs.com.vn/MAWB",
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36"
        ),
    }
    request_cookies = {"citrix_ns_id": clean_cookie}
    request_payload = {"awbFirst": str(prefix), "awbLast": str(number)}

    try:
        response = requests.post(
            target_url,
            headers=request_headers,
            cookies=request_cookies,
            json=request_payload,
            timeout=10,
        )
    except requests.RequestException as connection_err:
        return {"ok": False, "error": f"Lỗi kết nối: {connection_err}", "status_code": None}

    if response.status_code in (401, 403):
        return {
            "ok": False,
            "error": "Token/Cookie đã hết hạn hoặc không hợp lệ.",
            "status_code": response.status_code,
        }

    if response.status_code != 200:
        return {
            "ok": False,
            "error": f"Lỗi máy chủ TCS (HTTP {response.status_code})",
            "status_code": response.status_code,
        }

    try:
        return {"ok": True, "data": response.json()}
    except ValueError:
        return {
            "ok": False,
            "error": "Phản hồi không phải định dạng JSON hợp lệ.",
            "status_code": response.status_code,
        }


def parse_acceptance_dataset(raw_acceptance_data: Dict[str, Any]) -> Dict[str, Any]:
    """Bóc tách thông tin tổng quan lô hàng từ API Acceptance."""
    return {
        "ORG": deep_search_json_key(raw_acceptance_data, "ECA06_ORG") or "",
        "DES": deep_search_json_key(raw_acceptance_data, "ECA07_DES") or "",
        "Total PCS": deep_search_json_key(raw_acceptance_data, "ECA08_QTY_PCS") or "",
        "Total Gross W.": deep_search_json_key(raw_acceptance_data, "ECA09_WGT_GRS") or "",
        "Total Chargeable W.": deep_search_json_key(raw_acceptance_data, "ECA10_WGT_CHG") or "",
        "Total Vol": calculate_chargeable_volume(deep_search_json_key(raw_acceptance_data, "ECA11_WGT_VOL")),
        "Soi chiếu": format_security_screening_status(deep_search_json_key(raw_acceptance_data, "ECA13_FLG_XRAY")),
    }


def parse_shipment_details(
    raw_shipment_data: Dict[str, Any],
    original_awb: str,
    prefix: str,
    number: str,
) -> List[Dict[str, Any]]:
    """Phân tích các kiện hàng (parts) và xác định trạng thái chuyến bay chi tiết."""
    shipment_items = raw_shipment_data.get("mCol", [])
    if not isinstance(shipment_items, list) or len(shipment_items) == 0:
        return [{
            "AWB Gốc": original_awb,
            "AWB": f"{prefix}-{number}",
            "Trạng Thái Tra Cứu": "Chưa ra hàng",
            "Số Kiện": "",
            "Gross Weight": "",
            "Tên Hàng": "",
            "Thanh lý HQ": "",
            "Trạng Thái Bay": "Chưa có dữ liệu chuyến bay",
        }]

    extracted_rows: List[Dict[str, Any]] = []

    for index, item in enumerate(shipment_items, start=1):
        # Lấy trạng thái ES20
        status_code = ""
        for key, val in item.items():
            if "ES20" in key and val:
                status_code = str(val).strip().upper()
                break

        # Trích xuất số hiệu chuyến bay
        flight_code, flight_key_name = "", ""
        for key, val in item.items():
            if val and "FLT" in key.upper():
                flight_code, flight_key_name = str(val).strip(), key
                break

        # Trích xuất thời gian chuyến bay
        raw_flight_date = ""
        for key, val in item.items():
            upper_key = key.upper()
            if val and key != flight_key_name and "FLT" in upper_key and ("DAT" in upper_key or "TIME" in upper_key):
                raw_flight_date = str(val).strip()
                break
        formatted_flight_date = parse_flight_timestamp(raw_flight_date)

        # Xác định câu thông báo trạng thái bay
        if "DEP" in status_code and flight_code:
            flight_status_label = f"Đã bay (Departed) - chuyến {flight_code}"
            if formatted_flight_date:
                flight_status_label += f" lúc {formatted_flight_date}"
        elif "DEP" in status_code and not flight_code:
            flight_status_label = "Hàng chưa được vận chuyển"
        elif "MAN" in status_code:
            flight_status_label = "Hàng sẽ được chuyển đi"
        elif "OFLD" in status_code:
            flight_status_label = "Hàng đang OFLD"
        else:
            flight_status_label = status_code if status_code else "Chưa có kế hoạch bay"

        awb_label = f"{item.get('ES01_COD_AWB_PFX', prefix)}-{item.get('ES02_COD_AWB_NUM', number)}"
        if len(shipment_items) > 1:
            awb_label += f" (Part {index})"

        weight_unit = item.get("ES07_COD_WGT_UNT", "")
        gross_wgt = item.get("ES06_QTY_SHP_WGT", "")
        formatted_weight = f"{gross_wgt} {weight_unit}".strip() if gross_wgt else ""

        extracted_rows.append({
            "AWB Gốc": original_awb,
            "AWB": awb_label,
            "Trạng Thái Tra Cứu": "Thành công",
            "Số Kiện": item.get("ES05_QTY_SHP_PCS", ""),
            "Gross Weight": formatted_weight,
            "Tên Hàng": item.get("ES08_DES_NOG", ""),
            "Thanh lý HQ": format_customs_clearance_status(item.get("ES04_FLG_SHP_RDY", "")),
            "Trạng Thái Bay": flight_status_label,
        })

    return extracted_rows


def format_row_by_standard_columns(row_dict: Dict[str, Any]) -> Dict[str, Any]:
    """Sắp xếp lại thứ tự trường theo chuẩn STANDARDIZED_COLUMNS."""
    ordered_row = {col: row_dict[col] for col in STANDARDIZED_COLUMNS if col in row_dict}
    remaining_keys = {k: v for k, v in row_dict.items() if k not in STANDARDIZED_COLUMNS}
    ordered_row.update(remaining_keys)
    return ordered_row


# ==============================================================================
# 5. CÁC API ENDPOINTS
# ==============================================================================

@app.post("/api/chat", tags=["AI Assistant"])
async def handle_ai_chat_assistant(request: ChatRequestPayload) -> Dict[str, str]:
    """Endpoint xử lý phân tích dữ liệu và tư vấn từ Trợ lý Gemini AI."""
    try:
        model = genai.GenerativeModel("gemini-1.5-flash-latest")
        content_payload: List[Any] = []

        if request.file:
            content_payload.append({
                "mime_type": request.file.mime_type,
                "data": request.file.data,
            })

        user_prompt = request.message.strip() if request.message else "Phân tích nội dung tài liệu đính kèm."
        content_payload.append(user_prompt)

        ai_response = model.generate_content(content_payload)
        return {"reply": ai_response.text}
    except Exception as err:
        return {"reply": f"Lỗi AI Assistant: {str(err)}"}


@app.post("/api/login", tags=["Authentication"])
def handle_user_login(payload: AuthenticationPayload) -> Dict[str, Any]:
    """Endpoint xác thực tài khoản nội bộ."""
    clean_username = payload.username.strip().lower()
    clean_password = str(payload.password).strip()

    if clean_username in INTERNAL_ACCOUNTS and INTERNAL_ACCOUNTS[clean_username] == clean_password:
        return {
            "success": True,
            "username": clean_username,
            "message": "Xác thực tài khoản thành công.",
        }

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Tài khoản hoặc mật khẩu không chính xác.",
    )


@app.get("/api/defaults", tags=["TCS Gateway"])
def get_default_tcs_credentials() -> Dict[str, str]:
    """Cung cấp Token và Cookie mặc định của hệ thống."""
    return {
        "default_token": DEFAULT_TCS_TOKEN,
        "default_cookie": DEFAULT_TCS_COOKIE,
    }


@app.post("/api/trace/stream", tags=["TCS Gateway"])
async def stream_awb_tracking_progress(request: AwbTraceRequest) -> StreamingResponse:
    """Truy vấn hàng loạt mã AWB và trả kết quả về giao diện dạng Server-Sent Events (SSE)."""
    active_token = (request.jwt_token or "").strip() or DEFAULT_TCS_TOKEN
    active_cookie = (request.citrix_cookie or "").strip() or DEFAULT_TCS_COOKIE
    awb_queue = request.awb_list

    async def sse_event_stream() -> AsyncGenerator[str, None]:
        total_items = len(awb_queue)
        consolidated_results: List[Dict[str, Any]] = []
        consecutive_auth_errors = 0

        for current_index, raw_awb in enumerate(awb_queue, start=1):
            awb_parts = extract_awb_prefix_and_number(raw_awb)

            # Trường hợp AWB không đủ 11 chữ số
            if awb_parts is None:
                invalid_row = {
                    "AWB Gốc": raw_awb,
                    "AWB": "-",
                    "Trạng Thái Tra Cứu": "Lỗi (Mã AWB không đủ 11 chữ số)",
                }
                consolidated_results.append(invalid_row)
                yield f"data: {json.dumps({'type': 'progress', 'current': current_index, 'total': total_items, 'log': f'Bỏ qua {raw_awb}: Sai định dạng'}, ensure_ascii=False)}\n\n"
                yield f"data: {json.dumps({'type': 'row', 'row': invalid_row}, ensure_ascii=False)}\n\n"
                continue

            prefix, number = awb_parts
            yield f"data: {json.dumps({'type': 'progress', 'current': current_index, 'total': total_items, 'log': f'Đang tra cứu: {raw_awb}'}, ensure_ascii=False)}\n\n"

            # 1. Truy vấn thông tin kiện hàng và chuyến bay
            shipment_response = execute_tcs_gateway_request(
                TCS_SHIPMENT_URL, prefix, number, active_token, active_cookie
            )

            if shipment_response["ok"]:
                consecutive_auth_errors = 0
                parsed_rows = parse_shipment_details(shipment_response["data"], raw_awb, prefix, number)

                # 2. Truy vấn bổ sung thông tin Acceptance (Tổng kiện, khối lượng, soi chiếu)
                acceptance_response = execute_tcs_gateway_request(
                    TCS_ACCEPTANCE_URL, prefix, number, active_token, active_cookie
                )
                if acceptance_response["ok"]:
                    acceptance_data = parse_acceptance_dataset(acceptance_response["data"])
                    for row in parsed_rows:
                        row.update(acceptance_data)

                # Chuẩn hóa thứ tự cột
                standardized_rows = [format_row_by_standard_columns(row) for row in parsed_rows]
                consolidated_results.extend(standardized_rows)

                for row in standardized_rows:
                    yield f"data: {json.dumps({'type': 'row', 'row': row}, ensure_ascii=False)}\n\n"
            else:
                error_description = shipment_response.get("error", "Lỗi không xác định")
                error_row = {
                    "AWB Gốc": raw_awb,
                    "AWB": f"{prefix}-{number}",
                    "Trạng Thái Tra Cứu": f"Lỗi ({error_description})",
                }
                consolidated_results.append(error_row)
                yield f"data: {json.dumps({'type': 'row', 'row': error_row}, ensure_ascii=False)}\n\n"

                # Tự động dừng sớm nếu xác thực thất bại liên tiếp 3 lần
                if shipment_response.get("status_code") in (401, 403):
                    consecutive_auth_errors += 1
                    if consecutive_auth_errors >= 3:
                        yield f"data: {json.dumps({'type': 'progress', 'current': current_index, 'total': total_items, 'log': '⛔ Dừng sớm: Token hoặc Cookie đã hết hạn!'}, ensure_ascii=False)}\n\n"
                        break

            await asyncio.sleep(0.3)

        # Hoàn tất tiến trình và truyền dữ liệu bảng tổng kết
        yield f"data: {json.dumps({'type': 'complete', 'results': consolidated_results}, ensure_ascii=False)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(sse_event_stream(), media_type="text/event-stream")


# ==============================================================================
# 6. ĐIỂM CHẠY TRỰC TIẾP
# ==============================================================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)