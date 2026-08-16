import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, MessageSquare, X, Send, Eye, Bot } from "lucide-react";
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
  (import.meta as any).env?.VITE_BACKEND_URL || 
  (window.location.hostname === "localhost" 
    ? "http://localhost:8000" 
    : "https://transviet.onrender.com");

// ==========================================
// 2. AUTH SERVICE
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
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "bot",
      text: "Xin chào! Bạn có câu hỏi nào về hệ thống tra cứu vận đơn TCS AWB hay tài khoản truy cập không?",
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

      // Lưu phiên đăng nhập chính thức
      localStorage.setItem("isAuth", "true");
      localStorage.setItem("userRole", result.username || username.trim());
      localStorage.setItem("currentUser", result.username || username.trim());

      // Chuyển hướng vào màn hình Tracer
      navigate("/tracer");
    } catch (err: any) {
      setErrorMessage(err.message || "Lỗi kết nối máy chủ.");
    } finally {
      setIsLoading(false);
    }
  };

  // Vào thẳng chế độ Demo cho khách (Guest)
  const handleEnterDemo = () => {
    localStorage.setItem("isAuth", "true");
    localStorage.setItem("userRole", "guest");
    localStorage.setItem("currentUser", "Khách Trải Nghiệm");
    navigate("/tracer");
  };

  // Gửi câu hỏi đến Gemini API
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = chatInput.trim();
    if (!query || isChatLoading) return;

    const userMsg: ChatMessage = { id: Date.now(), sender: "user", text: query };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setIsChatLoading(true);

    try {
      const res = await fetch(`${BACKEND_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: query }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, sender: "bot", text: data.reply || "Không nhận được phản hồi từ AI." },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, sender: "bot", text: "Lỗi kết nối máy chủ AI Assistant." },
      ]);
    } finally {
      setIsChatLoading(false);
    }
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
                placeholder="admin / ops_lead"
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

          {/* Dải phân cách */}
          <div className="login-divider">
            <span>HOẶC</span>
          </div>

          {/* Nút dùng thử Demo */}
          <button type="button" onClick={handleEnterDemo} className="login-demo-btn">
            <Eye size={14} /> Dùng thử bản Demo (Khách)
          </button>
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
        isLoading={isChatLoading}
      />
    </div>
  );
}

// ==========================================
// 4. SUB-COMPONENTS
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
  isLoading: boolean;
}

function ChatbotWidget({
  isOpen,
  onToggle,
  messages,
  inputValue,
  onInputChange,
  onSubmit,
  isLoading,
}: ChatbotWidgetProps) {
  return (
    <>
      <button className="chatbot-trigger" onClick={onToggle} title="Trợ lý AI hỗ trợ">
        {isOpen ? <X size={20} /> : <MessageSquare size={20} />}
      </button>

      {isOpen && (
        <div className="chatbot-window">
          <div className="chatbot-header">
            <span className="chatbot-header-title" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <Bot size={15} /> TCS AI Assistant
            </span>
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
            {isLoading && (
              <div className="chatbot-bubble bot" style={{ fontStyle: "italic", opacity: 0.7 }}>
                Đang phản hồi...
              </div>
            )}
          </div>

          <form onSubmit={onSubmit} className="chatbot-input-area">
            <input
              type="text"
              placeholder="Hỏi về mã vận đơn, tình trạng hàng..."
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              className="chatbot-input"
            />
            <button type="submit" className="chatbot-send-btn" disabled={isLoading}>
              <Send size={13} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}