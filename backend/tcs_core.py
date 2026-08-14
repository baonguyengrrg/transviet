"""
tcs_core.py
Logic dùng chung: gọi API TCS, làm sạch AWB, và bóc tách dữ liệu trả về.
"""

import re
import time
import datetime
import requests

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

SHIPMENT_INF_URL = "https://www.tcs.com.vn/api/GET_EXP_SHIPMENT_INF"
ACCEPTANCE_URL = "https://www.tcs.com.vn/api/GET_EXP_ACCEPTANCE"

def _call_tcs_api(url: str, prefix: str, number: str, jwt_token: str, citrix_cookie: str):
    headers = {
        "Accept": "*/*",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.6,en;q=0.5",
        "Authorization": jwt_token if jwt_token.startswith("eyJ") else f"Bearer {jwt_token}",
        "Connection": "keep-alive",
        "Content-Type": "application/json",
        "Origin": "https://www.tcs.com.vn",
        "Referer": "https://www.tcs.com.vn/MAWB",
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36"
        ),
    }
    cookies = {"citrix_ns_id": citrix_cookie}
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
        return {"ok": False, "error": "Phản hồi không phải JSON hợp lệ", "status_code": resp.status_code}

def track_tcs_awb(prefix: str, number: str, jwt_token: str, citrix_cookie: str):
    return _call_tcs_api(SHIPMENT_INF_URL, prefix, number, jwt_token, citrix_cookie)

def track_tcs_acceptance(prefix: str, number: str, jwt_token: str, citrix_cookie: str):
    return _call_tcs_api(ACCEPTANCE_URL, prefix, number, jwt_token, citrix_cookie)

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

def format_flight_datetime(raw):
    if not raw:
        return ""
    s = str(raw).strip()
    if s.isdigit():
        try:
            ts = int(s)
            if len(s) >= 13:
                ts = ts / 1000
            return datetime.datetime.fromtimestamp(ts).strftime("%d/%m/%Y %H:%M")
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
            return datetime.datetime.strptime(s, fmt).strftime("%d/%m/%Y %H:%M")
        except ValueError:
            continue
    return f"{s}"

def parse_shipment_items(data: dict, raw_awb: str, prefix: str, number: str):
    m_col = data.get("mCol", [])
    if not isinstance(m_col, list) or len(m_col) == 0:
        return [{"AWB Gốc": raw_awb, "Trạng Thái Tra Cứu": "Chưa ra hàng"}]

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

        flight_date_raw, flight_date_key = "", ""
        for k, v in item.items():
            ku = k.upper()
            if v and k != flight_key and "FLT" in ku and ("DAT" in ku or "TIME" in ku):
                flight_date_raw, flight_date_key = str(v).strip(), k
                break
        flight_date_fmt = format_flight_datetime(flight_date_raw)

        if "DEP" in es20_val and flight_no:
            trang_thai = f"Đã bay (Departed) - {flight_no}"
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