import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import SelectCompany from "./pages/SelectCompany"; // Nếu bạn đặt tên file là SelectCom thì đổi thành "./pages/SelectCom"
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import TracerPage from "./pages/TracerPage";
import DemoPage from "./pages/DemoPage";
import ChatWidget from "./components/ChatWidget";

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const isAuth = localStorage.getItem("isAuth") === "true";
  return isAuth ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      {/* Routes chuyển đổi giữa các trang */}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/select-company" element={<SelectCompany />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/demo" element={<DemoPage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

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

      {/* Đặt ChatWidget ở đây để hiển thị nổi trên tất cả các trang */}
      <ChatWidget />
    </BrowserRouter>
  );
}