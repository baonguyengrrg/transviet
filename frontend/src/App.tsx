import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import TracerPage from "./pages/TracerPage";
import DemoPage from "./pages/DemoPage";
import ChatWidget from "./components/ChatWidget";

// Khóa nghiêm ngặt: Chỉ ai đã đăng nhập tài khoản chính thức mới vào được Tracer thật
function ProtectedRoute({ children }: { children: JSX.Element }) {
  const isAuth = localStorage.getItem("isAuth") === "true";
  return isAuth ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        {/* Trang Demo Static công khai để quảng bá & giới thiệu */}
        <Route path="/demo" element={<DemoPage />} />
        {/* Trang Tracer chính thức cần tài khoản */}
        <Route
          path="/tracer"
          element={
            <ProtectedRoute>
              <TracerPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ChatWidget />
    </BrowserRouter>
  );
}