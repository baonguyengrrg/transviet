import os
from pathlib import Path
from dotenv import load_dotenv
from google import genai
from google.genai import types

api_key="AQ.Ab8RN6LvtxKGdD9PFupkLna7SPswOMmO57buCcXUYiZ8Dl_geQ"
# 2. Khởi tạo Client
try:
    client = genai.Client(api_key=api_key)
except Exception as e:
    print(f" Lỗi khởi tạo client: {e}")
    exit(1)

# 3. Cấu hình Prompt
system_prompt = """
Bạn là TCS AI Assistant - trợ lý thông minh của hệ thống TransViet Logistics Suite.
Nhiệm vụ:
- Giải thích các thuật ngữ hàng không: AWB, Gross Weight, Volume Weight, Thanh lý Hải quan, Soi chiếu TCS.
- Nhận diện và hướng dẫn định dạng mã vận đơn chuẩn (11 chữ số, ví dụ: 542-10233580).
- Trả lời ngắn gọn, súc tích, chuyên nghiệp bằng tiếng Việt.
"""

config = types.GenerateContentConfig(
    system_instruction=system_prompt,
    temperature=0.2,
)

# 4. Danh sách câu hỏi test
test_prompts = [
    "Mã vận đơn AWB TCS có định dạng như thế nào?",
    "Gross Weight khác gì Volume Weight?",
    "Trạng thái 'Đã thanh lý Hải quan' nghĩa là gì?",
    "Tôi có mã AWB 54210233580, hệ thống kiểm tra những mục nào?"
]

print("=== BẮT ĐẦU TEST PHẢN HỒI GEMINI API ===\n")

for idx, prompt in enumerate(test_prompts, 1):
    print(f"[{idx}] Câu hỏi: {prompt}")
    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=config
        )
        print(f" Phản hồi:\n{response.text}\n")
        print("-" * 50)
    except Exception as e:
        print(f" Lỗi gọi API: {e}\n")