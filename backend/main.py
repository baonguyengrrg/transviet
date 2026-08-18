import os
import re
import json
import asyncio
import datetime
from typing import Optional, List, Dict, Any, Tuple

import requests
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import google.generativeai as genai

# ==========================================
# CẤU HÌNH GEMINI AI CHATBOT
# ==========================================
GEMINI_API_KEY = "AQ.Ab8RN6LvtxKGdD9PFupkLna7SPswOMmO57buCcXUYiZ8Dl_geQ"
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

app = FastAPI(title="TCS AWB API Gateway", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# PHẦN 0: CHATBOT AI ASSISTANT
# ==========================================
class FileData(BaseModel):
    name: str
    mime_type: str
    data: str  # Base64 string

class ChatRequest(BaseModel):
    message: str
    file: Optional[FileData] = None

@app.post("/api/chat", tags=["Chatbot"])
async def chat_endpoint(req: ChatRequest):
    try:
        model = genai.GenerativeModel("gemini-1.5-flash-latest")
        contents = []

        if req.file:
            contents.append({
                "mime_type": req.file.mime_type,
                "data": req.file.data
            })

        prompt = req.message.strip() if req.message else "Hãy phân tích nội dung file đính kèm này."
        contents.append(prompt)

        response = model.generate_content(contents)
        return {"reply": response.text}
    except Exception as e:
        return {"reply": f"Lỗi AI: {str(e)}"}

# ==========================================
# PHẦN 1: TÀI KHOẢN & XÁC THỰC ĐĂNG NHẬP
# ==========================================
USERS_CREDENTIALS = {
    "admin": "123",
    "ops_lead": "tcs@2026_lead",
    "guest": "demologistics",
    "ops_mem": "tcs@2026_mem"
}

class LoginPayload(BaseModel):
    username: str
    password: str

@app.post("/api/login")
def login_api(payload: LoginPayload):
    user = payload.username.strip().lower()
    pwd = str(payload.password).strip()

    if user in USERS_CREDENTIALS and str(USERS_CREDENTIALS[user]) == pwd:
        return {"success": True, "username": user, "message": "Đăng nhập thành công"}

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Tài khoản hoặc mật khẩu không chính xác."
    )

# ==========================================
# PHẦN 2: CHUYỂN ĐỔI TOÀN BỘ LOGIC TỪ TCS_CORE.PY
# ==========================================
SHIPMENT_INF_URL = "https://www.tcs.com.vn/api/GET_EXP_SHIPMENT_INF"
ACCEPTANCE_URL = "https://www.tcs.com.vn/api/GET_EXP_ACCEPTANCE"

COLUMN_ORDER = [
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

def reorder_row(row: dict) -> dict:
    ordered = {k: row[k] for k in COLUMN_ORDER if k in row}
    leftover = {k: v for k, v in row.items() if k not in COLUMN_ORDER}
    ordered.update(leftover)
    return ordered

def clean_split_awb(raw_awb: str):
    digits = re.sub(r"\D", "", str(raw_awb))
    if len(digits) < 11:
        return None
    return digits[:3], digits[3:11]

def format_customs_status(val):
    v = str(val).strip().upper()
    if v == "Y":
        return "Đã thanh lý Hải quan"
    if v == "N":
        return "Hàng chưa được thanh lý"
    return str(val) if val else "Không xác định"

def format_xray_status(val):
    v = str(val).strip().upper()
    if v == "Y":
        return "Hàng đã soi chiếu"
    if v == "N":
        return "Hàng chưa soi chiếu"
    return str(val) if val else "Không xác định"

def format_total_vol(raw):
    if raw is None or str(raw).strip() == "":
        return ""
    try:
        return round(float(raw) / 166.67, 2)
    except (TypeError, ValueError):
        return raw

def _deep_find(obj, key):
    if isinstance(obj, dict):
        if key in obj:
            return obj[key]
        for v in obj.values():
            found = _deep_find(v, key)
            if found is not None:
                return found
    elif isinstance(obj, list):
        for item in obj:
            found = _deep_find(item, key)
            if found is not None:
                return found
    return None

def format_flight_datetime(raw):
    if not raw:
        return ""
    s = str(raw).strip()
    if s.isdigit():
        try:
            ts = int(s)
            if len(s) >= 13:
                ts = ts / 1000
            dt = datetime.datetime.fromtimestamp(ts)
            return dt.strftime("%d/%m/%Y %H:%M")
        except (ValueError, OSError):
            pass

    candidate_formats = [
        "%Y%m%d%H%M%S", "%Y%m%d%H%M", "%Y%m%d",
        "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d",
        "%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%d/%m/%Y",
        "%m/%d/%Y %H:%M:%S", "%m/%d/%Y",
    ]
    for fmt in candidate_formats:
        try:
            dt = datetime.datetime.strptime(s, fmt)
            return dt.strftime("%d/%m/%Y %H:%M")
        except ValueError:
            continue
    return s

def _call_tcs_api(url: str, prefix: str, number: str, jwt_token: str, citrix_cookie: str):
    token = jwt_token.strip() if jwt_token else ""
    cookie = citrix_cookie.strip() if citrix_cookie else ""
    
    headers = {
        "Accept": "*/*",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.6,en;q=0.5",
        "Authorization": token if token.startswith("eyJ") else f"Bearer {token}",
        "Connection": "keep-alive",
        "Content-Type": "application/json",
        "Origin": "https://www.tcs.com.vn",
        "Referer": "https://www.tcs.com.vn/MAWB",
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36"
        ),
    }
    cookies = {"citrix_ns_id": cookie}
    payload = {"awbFirst": str(prefix), "awbLast": str(number)}

    try:
        resp = requests.post(url, headers=headers, cookies=cookies, json=payload, timeout=10)
    except requests.RequestException as e:
        return {"ok": False, "error": f"Lỗi kết nối: {e}", "status_code": None}

    if resp.status_code in (401, 403):
        return {
            "ok": False,
            "error": "Token/Cookie đã hết hạn hoặc không hợp lệ.",
            "status_code": resp.status_code,
        }
    if resp.status_code != 200:
        return {"ok": False, "error": f"Lỗi máy chủ (HTTP {resp.status_code})", "status_code": resp.status_code}

    try:
        return {"ok": True, "data": resp.json()}
    except ValueError:
        return {"ok": False, "error": "Phản hồi không phải JSON hợp lệ.", "status_code": resp.status_code}

def track_tcs_awb(prefix: str, number: str, jwt_token: str, citrix_cookie: str):
    return _call_tcs_api(SHIPMENT_INF_URL, prefix, number, jwt_token, citrix_cookie)

def track_tcs_acceptance(prefix: str, number: str, jwt_token: str, citrix_cookie: str):
    return _call_tcs_api(ACCEPTANCE_URL, prefix, number, jwt_token, citrix_cookie)

def parse_acceptance_info(data: dict):
    return {
        "ORG": _deep_find(data, "ECA06_ORG") or "",
        "DES": _deep_find(data, "ECA07_DES") or "",
        "Total PCS": _deep_find(data, "ECA08_QTY_PCS") or "",
        "Total Gross W.": _deep_find(data, "ECA09_WGT_GRS") or "",
        "Total Chargeable W.": _deep_find(data, "ECA10_WGT_CHG") or "",
        "Total Vol": format_total_vol(_deep_find(data, "ECA11_WGT_VOL")),
        "Soi chiếu": format_xray_status(_deep_find(data, "ECA13_FLG_XRAY")),
    }

def parse_shipment_items(data: dict, raw_awb: str, prefix: str, number: str):
    m_col = data.get("mCol", [])
    if not isinstance(m_col, list) or len(m_col) == 0:
        return [{
            "AWB Gốc": raw_awb,
            "AWB": f"{prefix}-{number}",
            "Trạng Thái Tra Cứu": "Chưa ra hàng",
            "Số Kiện": "",
            "Gross Weight": "",
            "Tên Hàng": "",
            "Thanh lý HQ": "",
            "Trạng Thái Bay": "Chưa có dữ liệu chuyến bay",
        }]

    rows = []
    for part_index, item in enumerate(m_col, start=1):
        es20_val = ""
        for k, v in item.items():
            if "ES20" in k and v:
                es20_val = str(v).strip().upper()
                break

        flight_no, flight_key = "", ""
        for k, v in item.items():
            if v and "FLT" in k.upper():
                flight_no, flight_key = str(v).strip(), k
                break

        flight_date_raw = ""
        for k, v in item.items():
            ku = k.upper()
            if v and k != flight_key and "FLT" in ku and ("DAT" in ku or "TIME" in ku):
                flight_date_raw = str(v).strip()
                break
        flight_date_fmt = format_flight_datetime(flight_date_raw)

        if "DEP" in es20_val and flight_no:
            trang_thai = f"Đã bay (Departed) - chuyến {flight_no}"
            if flight_date_fmt:
                trang_thai += f" lúc {flight_date_fmt}"
        elif "DEP" in es20_val and not flight_no:
            trang_thai = "Hàng chưa được vận chuyển"
        elif "MAN" in es20_val:
            trang_thai = "Hàng sẽ được chuyển đi"
        elif "OFLD" in es20_val:
            trang_thai = "Hàng đang OFLD"
        else:
            trang_thai = es20_val if es20_val else "Chưa có kế hoạch bay"

        awb_display = f"{item.get('ES01_COD_AWB_PFX', prefix)}-{item.get('ES02_COD_AWB_NUM', number)}"
        if len(m_col) > 1:
            awb_display += f" (Part {part_index})"

        rows.append({
            "AWB Gốc": raw_awb,
            "AWB": awb_display,
            "Trạng Thái Tra Cứu": "Thành công",
            "Số Kiện": item.get("ES05_QTY_SHP_PCS", ""),
            "Gross Weight": f"{item.get('ES06_QTY_SHP_WGT', '')} {item.get('ES07_COD_WGT_UNT', '')}".strip(),
            "Tên Hàng": item.get("ES08_DES_NOG", ""),
            "Thanh lý HQ": format_customs_status(item.get("ES04_FLG_SHP_RDY", "")),
            "Trạng Thái Bay": trang_thai,
        })
    return rows

# ==========================================
# PHẦN 3: CẤU HÌNH & TRA CỨU AWB TCS (SSE STREAM)
# ==========================================
DEFAULT_TOKEN = os.environ.get(
    "TCS_TOKEN",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJBV0JfTk8iOiIxMDIzMzU4MCIsIkFXQl_QRlgiOiI1NDIiLCJ1c2VyIjp7InVzZXJuYW1lIjoiNTQyMTAyMzM1ODAiLCJyb2xlcyI6WyJHdWVzdCJdfSwiaWF0IjoxNzg2MDgyODI5LCJleHAiOjE3ODYwODQ2Mjl9.I6QYwnQtdx1FuDe3Y-0_HXnN1amSMNG34Dqa-TSHCNo",
)
DEFAULT_COOKIE = os.environ.get(
    "TCS_COOKIE",
    "AAA7t3V1ajugYkMAAAAAADtWRqmNEbKyVJcVO0iBfVgOLc92qI6SNPaojgfCOGLTOw==kXl1ag==bNHzSwoSG5Zsaqfuvhj6dDVRt84=",
)

class TraceRequest(BaseModel):
    awb_list: List[str]
    jwt_token: Optional[str] = ""
    citrix_cookie: Optional[str] = ""

@app.get("/api/defaults")
def get_defaults():
    return {"default_token": DEFAULT_TOKEN, "default_cookie": DEFAULT_COOKIE}

@app.post("/api/trace/stream")
async def trace_stream_endpoint(req: TraceRequest):
    token = (req.jwt_token or "").strip() or DEFAULT_TOKEN
    cookie = (req.citrix_cookie or "").strip() or DEFAULT_COOKIE
    awb_list = req.awb_list

    async def event_generator():
        total = len(awb_list)
        all_results = []
        consecutive_auth_fail = 0

        for i, raw_awb in enumerate(awb_list):
            split = clean_split_awb(raw_awb)
            if split is None:
                row = {
                    "AWB Gốc": raw_awb,
                    "AWB": "-",
                    "Trạng Thái Tra Cứu": "Lỗi (AWB không đủ 11 chữ số)",
                }
                all_results.append(row)
                yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'Bỏ qua {raw_awb}: Thiếu số'}, ensure_ascii=False)}\n\n"
                yield f"data: {json.dumps({'type': 'row', 'row': row}, ensure_ascii=False)}\n\n"
                continue

            prefix, number = split
            yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'Đang tra cứu: {raw_awb}'}, ensure_ascii=False)}\n\n"
            
            res = track_tcs_awb(prefix, number, token, cookie)
            if res["ok"]:
                consecutive_auth_fail = 0
                rows = parse_shipment_items(res["data"], raw_awb, prefix, number)
                
                acc_res = track_tcs_acceptance(prefix, number, token, cookie)
                if acc_res["ok"]:
                    acc_fields = parse_acceptance_info(acc_res["data"])
                    for r in rows:
                        r.update(acc_fields)
                
                rows = [reorder_row(r) for r in rows]
                all_results.extend(rows)

                for r in rows:
                    yield f"data: {json.dumps({'type': 'row', 'row': r}, ensure_ascii=False)}\n\n"
            else:
                err_row = {
                    "AWB Gốc": raw_awb,
                    "AWB": f"{prefix}-{number}",
                    "Trạng Thái Tra Cứu": f"Lỗi ({res['error']})",
                }
                all_results.append(err_row)
                yield f"data: {json.dumps({'type': 'row', 'row': err_row}, ensure_ascii=False)}\n\n"

                if res.get("status_code") in (401, 403):
                    consecutive_auth_fail += 1
                    if consecutive_auth_fail >= 3:
                        yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': '⛔ Dừng sớm: 3 AWB liên tiếp lỗi Token/Cookie!'}, ensure_ascii=False)}\n\n"
                        break

            await asyncio.sleep(0.3)

        yield f"data: {json.dumps({'type': 'complete', 'results': all_results}, ensure_ascii=False)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)