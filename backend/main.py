import asyncio
import json
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional

# Khởi tạo app
app = FastAPI(title="TCS AWB API Gateway")

# 1. Cấu hình CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# PHẦN 1: TÀI KHOẢN & ĐĂNG NHẬP
# ==========================================
USERS_CREDENTIALS = {
    "admin": "123",
    "ops_lead": "tcs@2026_lead",
    "guest": "demologistics"
}

class LoginPayload(BaseModel):
    username: str
    password: str

@app.post("/api/login")
def login_api(payload: LoginPayload):
    user = payload.username.strip().lower()
    pwd = str(payload.password).strip()

    if user in USERS_CREDENTIALS and str(USERS_CREDENTIALS[user]) == pwd:
        return {"success": True, "username": user}

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Tài khoản hoặc mật khẩu không chính xác."
    )


# ==========================================
# PHẦN 2: AWB TRACER ENDPOINTS & LOGIC
# ==========================================
class TraceRequest(BaseModel):
    awb_list: List[str]
    # Thêm các trường token/cookie nếu có
    token: Optional[str] = None
    citrix_cookie: Optional[str] = None

@app.get("/api/defaults")
def get_defaults():
    # Trả về các cấu hình mặc định (nếu có)
    return {
        "status": "ready",
        "message": "Gateway operational"
    }

@app.post("/api/trace/stream")
async def trace_stream_endpoint(payload: TraceRequest):
    # Đưa logic crawl / truy vấn TCS của bạn vào hàm generator này
    async def event_generator():
        for awb in payload.awb_list:
            awb = awb.strip()
            if not awb:
                continue
            
            # --- LOGIC TRA CỨU TỪNG MÃ TCS CỦA BẠN NẰM Ở ĐÂY ---
            # Ví dụ mô phỏng dữ liệu trả về:
            result_data = {
                "awb": awb,
                "status": "Success",
                "pieces": 10,
                "weight": 150.5,
                "flight": "VN123",
                "hawb_count": 1
            }
            
            # Bắn event SSE về Frontend
            yield f"data: {json.dumps(result_data)}\n\n"
            await asyncio.sleep(0.1)

        # Báo hiệu hoàn tất stream
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")