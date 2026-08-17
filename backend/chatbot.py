import os
from fastapi import APIRouter
from pydantic import BaseModel
from dotenv import load_dotenv
import google.generativeai as genai

# Cấu hình API Key
api_key="AQ.Ab8RN6LvtxKGdD9PFupkLna7SPswOMmO57buCcXUYiZ8Dl_geQ"

if api_key:
    genai.configure(api_key=api_key)

router = APIRouter(prefix="/api", tags=["Chatbot"])

class ChatRequest(BaseModel):
    message: str

@router.post("/chat")
async def chat_endpoint(req: ChatRequest):
    try:
        model = genai.GenerativeModel("gemini-1.5-flash")
        response = model.generate_content(req.message)
        return {"reply": response.text}
    except Exception as e:
        return {"reply": f"Lỗi xử lý: {str(e)}"}