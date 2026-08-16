import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import TracerPage from "./pages/TracerPage";
import DemoPage from "./pages/DemoPage";

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const isAuth = localStorage.getItem("isAuth") === "true";
  return isAuth ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 1. Trang chủ */}
        <Route path="/" element={<LandingPage />} />

        {/* 2. Trang đăng nhập */}
        <Route path="/login" element={<LoginPage />} />

        {/* 3. Trang Demo Showcase (Công khai, không bọc ProtectedRoute) */}
        <Route path="/demo" element={<DemoPage />} />

        {/* 4. Trang Tracer Vận hành (Chỉ cho phép khi đã đăng nhập) */}
        <Route
          path="/tracer"
          element={
            <ProtectedRoute>
              <TracerPage />
            </ProtectedRoute>
          }
        />

        {/* 5. Fallback về trang chủ nếu gõ sai route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}