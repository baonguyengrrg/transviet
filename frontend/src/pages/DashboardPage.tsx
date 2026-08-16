import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Box, 
  BarChart3, 
  FileText, 
  ArrowRight, 
  LogOut, 
  User, 
  Users, 
  Activity, 
  PackageCheck 
} from "lucide-react";
import "./DashboardPage.css";

const BACKEND_URL = 
  (import.meta as any).env?.VITE_BACKEND_URL || 
  (window.location.hostname === "localhost" 
    ? "http://localhost:8000" 
    : "https://transviet.onrender.com");

export default function DashboardPage() {
  const navigate = useNavigate();
  const currentUser = localStorage.getItem("currentUser") || "Vận hành viên";

  const [stats, setStats] = useState({
    total_visits: 1284,
    active_users: 3,
    awb_traced_total: 5420,
  });

  // Gọi API lấy thống kê truy cập khi vào trang
  useEffect(() => {
    fetch(`${BACKEND_URL}/api/dashboard/stats`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.data) {
          setStats(data.data);
        }
      })
      .catch(() => {
        // Fallback giữ số liệu mặc định nếu backend ngủ
      });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("isAuth");
    localStorage.removeItem("userRole");
    localStorage.removeItem("currentUser");
    navigate("/login");
  };

  return (
    <div className="dash-container">
      {/* 1. Header Navigation */}
      <header className="dash-nav">
        <div className="dash-nav-inner">
          <span className="dash-logo">LOGISTICS SUITE</span>
          <div className="dash-user-wrap">
            <span className="dash-user-name">
              <User size={13} /> {currentUser}
            </span>
            <button onClick={handleLogout} className="dash-btn-logout">
              <LogOut size={13} /> Đăng xuất
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Dashboard Content */}
      <main className="dash-main">
        <div className="dash-hero">
          <span className="dash-tag">Cổng Quản Trị Vận Hành</span>
          <h1 className="dash-headline">Chọn tiện ích làm việc</h1>
          <p className="dash-subtitle">
            Hệ thống công cụ khai thác và tự động hóa chuỗi cung ứng hàng không.
          </p>
        </div>

        {/* KHỐI THỐNG KÊ LƯỢT TRUY CẬP (ANALYTICS CARDS) */}
        <section className="dash-stats-grid">
          <div className="dash-stat-card">
            <div className="dash-stat-header">
              <span className="dash-stat-title">Tổng Lượt Truy Cập</span>
              <Users size={16} className="dash-stat-icon" />
            </div>
            <div className="dash-stat-number">{stats.total_visits.toLocaleString()}</div>
            <div className="dash-stat-desc">+12% so với tuần trước</div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-header">
              <span className="dash-stat-title">Người Dùng Trực Tuyến</span>
              <Activity size={16} className="dash-stat-icon" />
            </div>
            <div className="dash-stat-number" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span className="dash-online-dot"></span>
              {stats.active_users} đang online
            </div>
            <div className="dash-stat-desc">Phiên kết nối ổn định</div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-header">
              <span className="dash-stat-title">Vận Đơn Đã Tra Cứu</span>
              <PackageCheck size={16} className="dash-stat-icon" />
            </div>
            <div className="dash-stat-number">{stats.awb_traced_total.toLocaleString()}</div>
            <div className="dash-stat-desc">Đồng bộ qua Gateway TCS</div>
          </div>
        </section>

        {/* DANH MỤC TIỆN ÍCH */}
        <div className="dash-grid-section">
          <div className="dash-section-header">
            <h2 className="dash-section-title">Danh mục Module</h2>
            <span className="dash-version">v2.0 • 2026</span>
          </div>

          <div className="dash-cards-grid">
            {/* MODULE 01: AWB TRACER */}
            <div 
              className="dash-card active" 
              onClick={() => navigate("/tracer")}
            >
              <div className="dash-card-top">
                <span className="dash-tag" style={{ margin: 0 }}>Module 01</span>
                <span className="dash-badge">KHẢ DỤNG</span>
              </div>
              <div className="dash-card-body">
                <div className="dash-card-icon">
                  <Box size={22} />
                </div>
                <h3 className="dash-card-title">AWB Tracer</h3>
                <p className="dash-card-desc">
                  Tra cứu lộ trình, số kiện, khối lượng và trạng thái lưu kho TCS tự động theo thời gian thực.
                </p>
              </div>
              <div className="dash-card-action">
                Mở giao diện làm việc <ArrowRight size={14} />
              </div>
            </div>

            {/* MODULE 02: WAREHOUSE ANALYTICS */}
            <div className="dash-card disabled">
              <div className="dash-card-top">
                <span className="dash-tag" style={{ margin: 0 }}>Module 02</span>
                <span className="dash-badge dash-badge-disabled">PHÁT TRIỂN</span>
              </div>
              <div className="dash-card-body">
                <div className="dash-card-icon" style={{ opacity: 0.5 }}>
                  <BarChart3 size={22} />
                </div>
                <h3 className="dash-card-title" style={{ color: "#737373" }}>Warehouse Analytics</h3>
                <p className="dash-card-desc">
                  Báo cáo đối soát hàng tồn, phát hiện sai lệch và cảnh báo thời gian lưu kho tự động.
                </p>
              </div>
              <div className="dash-card-action" style={{ color: "#a3a3a3" }}>
                Đang phát triển
              </div>
            </div>

            {/* MODULE 03: MANIFEST GENERATOR */}
            <div className="dash-card disabled">
              <div className="dash-card-top">
                <span className="dash-tag" style={{ margin: 0 }}>Module 03</span>
                <span className="dash-badge dash-badge-disabled">PHÁT TRIỂN</span>
              </div>
              <div className="dash-card-body">
                <div className="dash-card-icon" style={{ opacity: 0.5 }}>
                  <FileText size={22} />
                </div>
                <h3 className="dash-card-title" style={{ color: "#737373" }}>Manifest Generator</h3>
                <p className="dash-card-desc">
                  Trích xuất và tự động hóa hồ sơ tờ khai thông quan đường hàng không.
                </p>
              </div>
              <div className="dash-card-action" style={{ color: "#a3a3a3" }}>
                Đang phát triển
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* 3. Footer */}
      <footer className="dash-footer">
        <div className="dash-footer-inner">
          <span>TransViet Logistics Suite • Cổng vận hành nội bộ</span>
          <span>© 2026 TransViet</span>
        </div>
      </footer>
    </div>
  );
}