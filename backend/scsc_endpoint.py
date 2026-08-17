"""
scsc_endpoint.py
════════════════════════════════════════════════════════
Thêm vào main.py để bổ sung endpoint /api/scsc/stream

Cách dùng trong main.py:
  from scsc_endpoint import router as scsc_router
  app.include_router(scsc_router)
════════════════════════════════════════════════════════
"""

import json
import asyncio
from typing import List
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from scsc_core import (
    clean_split_awb,
    make_scsc_session,
    track_scsc_awb,
)

router = APIRouter()


class SCSCTraceRequest(BaseModel):
    awb_list: List[str]


@router.post("/api/scsc/stream")
async def scsc_stream_endpoint(req: SCSCTraceRequest):
    """
    SSE stream tra cứu AWB SCSC – không cần token/cookie.
    Events:
      {"type": "progress", "current": N, "total": T, "log": "..."}
      {"type": "row",      "row": {...}}
      {"type": "complete", "results": [...]}
      data: [DONE]
    """
    awb_list = req.awb_list

    async def event_generator():
        total       = len(awb_list)
        all_results = []
        loop        = asyncio.get_event_loop()

        def _send(payload: dict) -> str:
            return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"

        # ── Khởi tạo session (1 lần cho cả batch) ────────────────────
        yield _send({"type": "progress", "current": 0, "total": total,
                     "log": "Đang kết nối SCSC eCargo..."})

        session, meta, err = await loop.run_in_executor(None, make_scsc_session)

        if err:
            yield _send({"type": "progress", "current": 0, "total": total,
                         "log": f"{err}"})
            yield _send({"type": "complete", "results": []})
            yield "data: [DONE]\n\n"
            return

        api_mode = "REST API" if meta.get("api_url") else "HTML form (fallback)"
        yield _send({"type": "progress", "current": 0, "total": total,
                     "log": f"Kết nối OK · chế độ: {api_mode}"})

        # ── Vòng lặp AWB ─────────────────────────────────────────────
        for i, raw_awb in enumerate(awb_list):
            split = clean_split_awb(raw_awb)

            if split is None:
                row = {"AWB Gốc": raw_awb, "Nguồn": "SCSC",
                       "Trạng Thái Tra Cứu": "Lỗi (AWB không đủ 11 chữ số)"}
                all_results.append(row)
                yield _send({"type": "progress", "current": i+1, "total": total,
                             "log": f"Bỏ qua {raw_awb}: thiếu số"})
                yield _send({"type": "row", "row": row})
                continue

            prefix, number = split
            yield _send({"type": "progress", "current": i+1, "total": total,
                         "log": f"🔍 Đang tra cứu SCSC: {prefix}-{number}"})

            res = await loop.run_in_executor(
                None, track_scsc_awb, prefix, number, session, meta
            )

            if res["ok"]:
                for row in res["rows"]:
                    all_results.append(row)
                    yield _send({"type": "row", "row": row})
            else:
                err_row = {
                    "AWB Gốc": raw_awb,
                    "AWB": f"{prefix}-{number}",
                    "Nguồn": "SCSC",
                    "Trạng Thái Tra Cứu": f"Lỗi ({res['error']})",
                }
                all_results.append(err_row)
                yield _send({"type": "row", "row": err_row})

                # Nếu lỗi auth → dừng sớm
                if res.get("status_code") in (401, 403):
                    yield _send({"type": "progress", "current": i+1, "total": total,
                                 "log": " Cần đăng nhập SCSC – dừng sớm"})
                    break

            await asyncio.sleep(0.5)  # lịch sự với server SCSC

        yield _send({"type": "complete", "results": all_results})
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")