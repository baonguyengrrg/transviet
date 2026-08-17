"""
scsc_endpoint_patch.py
─────────────────────────────────────────────────────────
Dán đoạn này vào main.py (hoặc server.py) để thêm endpoint
tra cứu SCSC vào hệ thống hiện có.

1. Thêm import ở đầu file:
   from scsc_core import (
       clean_split_awb,
       make_scsc_session,
       track_scsc_awb_with_session,
   )

2. Dán toàn bộ phần PHẦN 3 bên dưới vào main.py.

requirements.txt – thêm 2 dòng:
   beautifulsoup4>=4.12.0
   lxml>=5.1.0
"""

import json
import asyncio
from typing import List
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

# ─── Import từ scsc_core ───────────────────────────────
from scsc_core import (
    clean_split_awb,
    make_scsc_session,
    track_scsc_awb_with_session,
)

# ==========================================
# PHẦN 3: TRA CỨU AWB SCSC (SSE STREAM)
# ==========================================

class SCSCTraceRequest(BaseModel):
    awb_list: List[str]


# ── Endpoint stream SCSC ──────────────────────────────
# Đăng ký vào app FastAPI hiện có bằng:
#   app.add_api_route("/api/scsc/stream", scsc_stream_endpoint, methods=["POST"])
# Hoặc dán decorator @app.post(...) trực tiếp nếu cùng file.

async def scsc_stream_endpoint(req: SCSCTraceRequest):
    """
    SSE stream tra cứu danh sách AWB trên SCSC.
    Tạo session 1 lần → dùng chung cho toàn bộ batch.

    Events trả về:
      {"type": "progress", "current": N, "total": T, "log": "..."}
      {"type": "row",      "row": {...}}
      {"type": "complete", "results": [...]}
      data: [DONE]
    """
    awb_list = req.awb_list

    async def event_generator():
        total = len(awb_list)
        all_results = []

        # Khởi tạo session SCSC 1 lần
        yield f"data: {json.dumps({'type': 'progress', 'current': 0, 'total': total, 'log': '🔗 Đang kết nối SCSC...'}, ensure_ascii=False)}\n\n"

        loop = asyncio.get_event_loop()
        session, hidden_fields, err = await loop.run_in_executor(None, make_scsc_session)

        if err:
            yield f"data: {json.dumps({'type': 'progress', 'current': 0, 'total': total, 'log': f' Lỗi kết nối SCSC: {err}'}, ensure_ascii=False)}\n\n"
            yield f"data: {json.dumps({'type': 'complete', 'results': []}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
            return

        yield f"data: {json.dumps({'type': 'progress', 'current': 0, 'total': total, 'log': ' Kết nối SCSC thành công'}, ensure_ascii=False)}\n\n"

        for i, raw_awb in enumerate(awb_list):
            split = clean_split_awb(raw_awb)

            if split is None:
                row = {
                    "AWB Gốc": raw_awb,
                    "Nguồn": "SCSC",
                    "Trạng Thái Tra Cứu": "Lỗi (AWB không đủ 11 chữ số)",
                }
                all_results.append(row)
                yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'⚠️ Bỏ qua {raw_awb}: Thiếu số'}, ensure_ascii=False)}\n\n"
                yield f"data: {json.dumps({'type': 'row', 'row': row}, ensure_ascii=False)}\n\n"
                continue

            prefix, number = split
            yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'🔍 Đang tra cứu SCSC: {raw_awb}'}, ensure_ascii=False)}\n\n"

            # Gọi blocking I/O trong executor để không block event loop
            res = await loop.run_in_executor(
                None,
                track_scsc_awb_with_session,
                prefix, number, session, hidden_fields,
            )

            if res["ok"]:
                for row in res["rows"]:
                    all_results.append(row)
                    yield f"data: {json.dumps({'type': 'row', 'row': row}, ensure_ascii=False)}\n\n"
            else:
                err_row = {
                    "AWB Gốc": raw_awb,
                    "AWB": f"{prefix}-{number}",
                    "Nguồn": "SCSC",
                    "Trạng Thái Tra Cứu": f"Lỗi ({res['error']})",
                }
                all_results.append(err_row)
                yield f"data: {json.dumps({'type': 'row', 'row': err_row}, ensure_ascii=False)}\n\n"

            await asyncio.sleep(0.5)  # Giãn cách lịch sự với server SCSC

        yield f"data: {json.dumps({'type': 'complete', 'results': all_results}, ensure_ascii=False)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

