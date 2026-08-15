from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel

app = FastAPI()

# Danh sách user & pass dạng Dictionary { "username": "password" }
USERS_CREDENTIALS = {
    "admin": "123",
    "ops_lead": "tcs@2026_lead",
    "ops_member": "tcs@2026_member",
    "guest": "demologistics"
}

class LoginPayload(BaseModel):
    username: str
    password: str

@app.post("/api/login")
def verify_login(payload: LoginPayload):
    user = payload.username.strip().lower()
    
    # Kiểm tra xem user có tồn tại và password có đúng không
    if user in USERS_CREDENTIALS and USERS_CREDENTIALS[user] == payload.password:
        return {
            "success": True, 
            "username": user,
            "message": "Đăng nhập thành công"
        }
    
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Tài khoản hoặc mật khẩu không chính xác."
    )