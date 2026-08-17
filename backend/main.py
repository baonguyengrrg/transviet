import os
import json
import asyncio
from typing import Optional, List

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import google.generativeai as genai

# ==========================================
# CẤU HÌNH GEMINI AI
# ==========================================
GEMINI_API_KEY = "AQ.Ab8RN6LvtxKGdD9PFupkLna7SPswOMmO57buCcXUYiZ8Dl_geQ"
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
        model = genai.GenerativeModel("gemini-3.1-flash-lite")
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
        return {"reply": f"Lỗi xử lý file/AI: {str(e)}"}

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
# PHẦN 2: CẤU HÌNH & TRA CỨU AWB TCS (SSE STREAM)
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
    """Sử dụng SSE (Server-Sent Events) để stream tiến độ, logs & kết quả về giao diện"""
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
                row = {"AWB Gốc": raw_awb, "Trạng Thái Tra Cứu": "Lỗi (AWB không đủ 11 chữ số)"}
                all_results.append(row)
                yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'Bỏ qua {raw_awb}: Thiếu số', 'row': row}, ensure_ascii=False)}\n\n"
                continue

            prefix, number = split
            yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': f'Đang tra cứu: {raw_awb}'}, ensure_ascii=False)}\n\n"
            
            res = track_tcs_awb(prefix, number, token, cookie)
            if res["ok"]:
                consecutive_auth_fail = 0
                rows = parse_shipment_items(res["data"], raw_awb, prefix, number)
                
                # Gọi thêm Acceptance để lấy thông tin kiện/cân nặng chi tiết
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
                err_row = {"AWB Gốc": raw_awb, "Trạng Thái Tra Cứu": f"Lỗi ({res['error']})"}
                all_results.append(err_row)
                yield f"data: {json.dumps({'type': 'row', 'row': err_row}, ensure_ascii=False)}\n\n"

                if res.get("status_code") in (401, 403):
                    consecutive_auth_fail += 1
                    if consecutive_auth_fail >= 3:
                        yield f"data: {json.dumps({'type': 'progress', 'current': i+1, 'total': total, 'log': '⛔ Dừng sớm: Sai Token/Cookie!'}, ensure_ascii=False)}\n\n"
                        break

            await asyncio.sleep(0.3)

        yield f"data: {json.dumps({'type': 'complete', 'results': all_results}, ensure_ascii=False)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)