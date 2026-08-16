import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import "./LoginPage.css";

const BACKEND_URL = 
  (import.meta as any).env?.VITE_BACKEND_URL || 
  (window.location.hostname === "localhost" 
    ? "http://localhost:8000" 
    : "https://transviet.onrender.com");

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

export default function LoginPage() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setIsLoading(true);

    try {
      const result = await authenticateUser({
        username: username.trim(),
        password: password,
      });

      localStorage.setItem("isAuth", "true");
      localStorage.setItem("userRole", result.username || username.trim());
      localStorage.setItem("currentUser", result.username || username.trim());

      navigate("/dashboard");
    } catch (err: any) {
      setErrorMessage(err.message || "Lỗi kết nối máy chủ.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container">
      {/* 1. Header Navigation */}
      <header className="login-nav">
        <button onClick={() => navigate("/")} className="login-back-btn">
          <ArrowLeft size={16} /> Trang chủ
        </button>
        <span className="login-logo">LOGISTICS SUITE</span>
      </header>

      {/* 2. Main Login Form */}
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
        </div>
      </main>

      {/* 3. Footer */}
      <footer className="login-footer">
        Bảo mật nội bộ • Cổng tra cứu AWB TCS 2026
      </footer>
    </div>
  );
}