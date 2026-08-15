from pydantic import BaseModel
from fastapi import HTTPException, status

# 1. Danh sách tài khoản được cấp quyền
USERS_CREDENTIALS = {
    "admin": "123",
    "ops_lead": "tcs@2026_lead",
    "guest": "demologistics"
}

# 2. Schema nhận dữ liệu
class LoginPayload(BaseModel):
    username: str
    password: str

# 3. Endpoint xác thực (Bắt buộc phải có route này)
@app.post("/api/login")
def login_api(payload: LoginPayload):
    user = payload.username.strip().lower()
    pwd = str(payload.password).strip()

    if user in USERS_CREDENTIALS and str(USERS_CREDENTIALS[user]) == pwd:
        return {
            "success": True, 
            "username": user,
            "message": "Đăng nhập thành công"
        }
    
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Tài khoản hoặc mật khẩu không chính xác."
    )