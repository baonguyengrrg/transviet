import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
import google.generativeai as genai
from google.genai import types

api_key="AQ.Ab8RN6LvtxKGdD9PFupkLna7SPswOMmO57buCcXUYiZ8Dl_geQ"
router=APIRouter(prefix="/api",tags=["Chatbot"])
#nhan du lieu
class ChatRequest(BaseModel):
    message: str

router = APIRouter(prefix="/api", tags=["Chatbot"])
#xu ly chat
@router.post("/chat")
async def chat_endpoint(payload: ChatRequest):
    if not client:
        raise HTTPException("status.HTTP_500_INTERNAL_SERVER_ERROR")

    user_text = payload.message.strip()
    if not user_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nội dung tin nhắn không được để trống."
        )

    try:
        response = client.models.generate_content(
            model="gemini-3.1-flash-lite",
            contents=user_text,
            config=types.GenerateContentConfig(
                temperature=0.3,
            )
        )

        return {
            "status": "success",
            "reply": response.text
        }

    except Exception as e:
        print(f"Lỗi gọi Gemini API: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Không thể kết nối tới AI Assistant."
        )