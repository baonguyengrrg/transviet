from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="TCS AWB API Gateway")

# Bắt buộc đặt middleware CORS ngay sau khi khởi tạo app
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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