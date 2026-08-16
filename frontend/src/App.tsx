import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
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
        {/* 1. Trang chủ công khai */}
        <Route path="/" element={<LandingPage />} />

        {/* 2. Trang đăng nhập */}
        <Route path="/login" element={<LoginPage />} />

        {/* 3. Trang Demo Showcase công khai */}
        <Route path="/demo" element={<DemoPage />} />

        {/* 4. Dashboard chọn Module (Đã đăng nhập) */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        {/* 5. Tracer Page (Đã đăng nhập) */}
        <Route
          path="/tracer"
          element={
            <ProtectedRoute>
              <TracerPage />
            </ProtectedRoute>
          }
        />

        {/* Mọi link sai đều về trang chủ */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}