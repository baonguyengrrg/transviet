import os
import time
import json
import asyncio
from typing import List
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from tcs_core import (
    clean_split_awb,
    track_tcs_awb,
    track_tcs_acceptance,
    parse_shipment_items,
    parse_acceptance_info,
    reorder_row
)

app = FastAPI(title="TCS AWB API Gateway")

# Bật CORS cho phép React frontend kết nối
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
    jwt_token: str = ""
    citrix_cookie: str = ""

@app.get("/api/defaults")
def get_defaults():
    return {"default_token": DEFAULT_TOKEN, "default_cookie": DEFAULT_COOKIE}

@app.post("/api/trace/stream")
async def trace_stream_endpoint(req: TraceRequest):
    """Sử dụng SSE (Server-Sent Events) để stream tiến độ & logs về giao diện React"""
    token = req.jwt_token.strip() or DEFAULT_TOKEN
    cookie = req.citrix_cookie.strip() or DEFAULT_COOKIE
    awb_list = req.awb_list

    async def event_generator():
        total = len(awb_list)
        all_results = []
        consecutive_auth_fail = 0

        for i, raw_awb in enumerate(awb_list):
            split = clean_split_awb(raw_awb)
            if split is None:
                row = {"AWB Gốc": raw_awb, "Trạng Thái Tra Cứu": "Lỗi (AWB không đủ 11 chữ số)"}
                all_results.append(row)
                yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'Bỏ qua {raw_awb}: Thiếu số'})}\n\n"
                continue

            prefix, number = split
            yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'Đang tra cứu: {raw_awb}'})}\n\n"
            
            res = track_tcs_awb(prefix, number, token, cookie)
            if res["ok"]:
                consecutive_auth_fail = 0
                rows = parse_shipment_items(res["data"], raw_awb, prefix, number)
                
                # Gọi thêm Acceptance
                acc_res = track_tcs_acceptance(prefix, number, token, cookie)
                if acc_res["ok"]:
                    acc_fields = parse_acceptance_info(acc_res["data"])
                    for r in rows:
                        r.update(acc_fields)
                
                rows = [reorder_row(r) for r in rows]
                all_results.extend(rows)
            else:
                all_results.append({"AWB Gốc": raw_awb, "Trạng Thái Tra Cứu": f"Lỗi ({res['error']})"})
                if res.get("status_code") in (401, 403):
                    consecutive_auth_fail += 1
                    if consecutive_auth_fail >= 3:
                        yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': '⛔ Dừng sớm: Sai Token/Cookie!'})}\n\n"
                        break

            await asyncio.sleep(0.4)  # Tránh gửi liên tục

        # Gửi toàn bộ dữ liệu bảng kết quả cuối cùng
        yield f"data: {json.dumps({'type': 'complete', 'results': all_results})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)