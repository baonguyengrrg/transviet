import React, { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Bot } from "lucide-react";
import "./ChatWidget.css";

const BACKEND_URL =
  (import.meta as any).env?.VITE_BACKEND_URL ||
  (window.location.hostname === "localhost"
    ? "http://localhost:8000"
    : "https://transviet.onrender.com");

interface Message {
  sender: "user" | "bot";
  text: string;
}

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { sender: "bot", text: "Xin chào! Mình có thể hỗ trợ gì về thông tin vận đơn TCS hay quy trình vận hành?" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setLoading(true);

    try {
      const res = await fetch(`${BACKEND_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: data.reply || "Không nhận được phản hồi từ trợ lý." }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "Lỗi kết nối tới máy chủ AI Assistant." }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Nút bấm tròn góc dưới phải */}
      <button 
        className="chat-float-btn" 
        onClick={() => setIsOpen(!isOpen)} 
        title="Trợ lý AI Hỗ trợ"
      >
        {isOpen ? <X size={20} /> : <MessageSquare size={20} />}
      </button>

      {/* Cửa sổ Chatbot dạng popup */}
      {isOpen && (
        <div className="chat-window">
          <div className="chat-header">
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Bot size={15} /> TCS AI Assistant
            </span>
            <button className="chat-close-btn" onClick={() => setIsOpen(false)}>
              <X size={16} />
            </button>
          </div>

          <div className="chat-messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`chat-msg ${m.sender}`}>
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="chat-msg bot" style={{ fontStyle: "italic", opacity: 0.7 }}>
                Đang xử lý phản hồi...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="chat-input-area">
            <input
              type="text"
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập câu hỏi..."
            />
            <button type="submit" className="chat-send-btn" disabled={loading}>
              <Send size={13} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}