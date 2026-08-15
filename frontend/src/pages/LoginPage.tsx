import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, MessageSquare, X, Send } from "lucide-react";
import "./LoginPage.css";

// ==========================================
// 1. TYPES & CONSTANTS
// ==========================================
interface ChatMessage {
  id: number;
  sender: "bot" | "user";
  text: string;
}

const BACKEND_URL =
  (import.meta as any).env?.VITE_BACKEND_URL || "http://localhost:8000";

// ==========================================
// 2. AUTH SERVICE (Tách biệt logic gọi API)
// ==========================================
async function authenticateUser(credentials: { username: string; password: string }) {
  const response = await fetch(`${BACKEND_URL}/api/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify(credentials),
  });

  const data = await response.json().catch(() => ({
    detail: "Không thể đọc phản hồi từ máy chủ.",
  }));

  if (!response.ok) {
    throw new Error(data.detail || "Tài khoản hoặc mật khẩu không chính xác.");
  }

  return data;
}

// ==========================================
// 3. MAIN COMPONENT
// ==========================================
export default function LoginPage() {
  const navigate = useNavigate();

  // Form State
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Chatbot State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "bot",
      text: "Xin chào! Bạn cần hỗ trợ đăng nhập hay thông tin về AWB Tracer?",
    },
  ]);

  // --- Handlers ---
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setIsLoading(true);

    try {
      const result = await authenticateUser({
        username: username.trim(),
        password: password,
      });

      // Lưu phiên đăng nhập
      localStorage.setItem("isAuth", "true");
      localStorage.setItem("currentUser", result.username || username.trim());

      // Chuyển hướng vào màn hình Tracer
      navigate("/tracer");
    } catch (err: any) {
      setErrorMessage(err.message || "Lỗi kết nối máy chủ.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const query = chatInput.trim();
    if (!query) return;

    // Append tin nhắn người dùng
    const userMsg: ChatMessage = { id: Date.now(), sender: "user", text: query };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput("");

    // Phản hồi tự động
    setTimeout(() => {
      let reply = "Hệ thống đã ghi nhận. Vui lòng liên hệ Admin qua email để cấp quyền.";
      const lower = query.toLowerCase();

      if (lower.includes("demo") || lower.includes("tài khoản") || lower.includes("test")) {
        reply = "Tài khoản demo hiện tại: admin / 123";
      } else if (lower.includes("tracer") || lower.includes("awb")) {
        reply = "AWB Tracer cho phép theo dõi nhiều vận đơn hàng không TCS cùng lúc.";
      }

      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, sender: "bot", text: reply },
      ]);
    }, 400);
  };

  return (
    <div className="login-container">
      {/* 1. Header */}
      <LoginHeader onBackHome={() => navigate("/")} />

      {/* 2. Login Form Section */}
      <main className="login-main">
        <div className="login-card">
          <span className="login-tag">Cổng xác thực</span>
          <h1 className="login-title">Đăng nhập</h1>
          <p className="login-desc">Nhập thông tin định danh để truy cập hệ thống vận hành.</p>

          {errorMessage && <div className="login-error">{errorMessage}</div>}

          <form onSubmit={handleLoginSubmit} className="login-form">
            <div className="login-field">
              <label className="login-label">Tài khoản</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Tên người dùng"
                className="login-input"
                autoComplete="username"
              />
            </div>

            <div className="login-field">
              <label className="login-label">Mật khẩu</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="login-input"
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="login-btn-submit"
              disabled={isLoading}
              style={{ opacity: isLoading ? 0.6 : 1 }}
            >
              {isLoading ? "Đang xác thực..." : "Vào hệ thống"}
              <ArrowRight size={15} />
            </button>
          </form>
        </div>
      </main>

      {/* 3. Footer */}
      <footer className="login-footer">
        Bảo mật nội bộ • Cổng tra cứu AWB TCS 2026
      </footer>

      {/* 4. Floating Chatbot Component */}
      <ChatbotWidget
        isOpen={isChatOpen}
        onToggle={() => setIsChatOpen(!isChatOpen)}
        messages={messages}
        inputValue={chatInput}
        onInputChange={setChatInput}
        onSubmit={handleSendChat}
      />
    </div>
  );
}

// ==========================================
// 4. SUB-COMPONENTS (Tách nhỏ giao diện)
// ==========================================

function LoginHeader({ onBackHome }: { onBackHome: () => void }) {
  return (
    <header className="login-nav">
      <button onClick={onBackHome} className="login-back-btn">
        <ArrowLeft size={16} /> Trang chủ
      </button>
      <span className="login-logo">LOGISTICS SUITE</span>
    </header>
  );
}

interface ChatbotWidgetProps {
  isOpen: boolean;
  onToggle: () => void;
  messages: ChatMessage[];
  inputValue: string;
  onInputChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

function ChatbotWidget({
  isOpen,
  onToggle,
  messages,
  inputValue,
  onInputChange,
  onSubmit,
}: ChatbotWidgetProps) {
  return (
    <>
      <button className="chatbot-trigger" onClick={onToggle} title="Trợ lý hỗ trợ">
        {isOpen ? <X size={20} /> : <MessageSquare size={20} />}
      </button>

      {isOpen && (
        <div className="chatbot-window">
          <div className="chatbot-header">
            <span className="chatbot-header-title">Trợ lý hỗ trợ</span>
            <button className="chatbot-close-btn" onClick={onToggle}>
              <X size={16} />
            </button>
          </div>

          <div className="chatbot-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`chatbot-bubble ${msg.sender}`}>
                {msg.text}
              </div>
            ))}
          </div>

          <form onSubmit={onSubmit} className="chatbot-input-area">
            <input
              type="text"
              placeholder="Nhập câu hỏi..."
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              className="chatbot-input"
            />
            <button type="submit" className="chatbot-send-btn">
              <Send size={13} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}