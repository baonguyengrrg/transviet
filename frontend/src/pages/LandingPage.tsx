import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles, Box, BarChart3, FileText } from "lucide-react";
import "./LandingPage.css";

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="mono-container">
      {/* 1. Header Nav */}
      <header className="mono-nav">
        <div className="mono-nav-inner">
          <span className="mono-logo">LOGISTICS SUITE</span>
          <button onClick={() => navigate("/login")} className="mono-btn-nav">
            Đăng nhập
          </button>
        </div>
      </header>

      {/* 2. Main Hero Section */}
      <main className="mono-main">
        <span className="mono-tag">HỆ THỐNG TIỆN ÍCH KHAI THÁC NỘI BỘ</span>
        <h1 className="mono-headline">
          FLOWINGMAN<br />Tự động hóa mọi tác vụ vận hành.
        </h1>
        <p className="mono-subtitle">
          Nền tảng tập trung các công cụ tự động tra cứu, trích xuất chứng
          từ và kiểm soát hàng hóa hàng không.
        </p>

        <button onClick={() => navigate("/login")} className="mono-btn-cta">
          Truy cập hệ thống <ArrowRight size={16} />
        </button>

        {/* 3. Modules Grid */}
        <section className="mono-grid-section">
          <div className="mono-section-header">
            <h2 className="mono-section-title">Danh mục tiện ích</h2>
            <span style={{ fontSize: "12px", color: "#737373" }}>v2.0 • 2026</span>
          </div>

          <div className="mono-cards-grid">
            {/* MODULE 01: AWB TRACER (BẤM VÀO SANG TRANG DEMO QUẢNG BÁ) */}
            <div 
              className="mono-card active" 
              onClick={() => navigate("/demo")}
            >
              <div className="mono-card-top">
                <span className="mono-tag" style={{ margin: 0 }}>Module 01</span>
                <span className="mono-badge">KHẢ DỤNG</span>
              </div>
              <div>
                <h3 className="mono-card-title">AWB Tracer</h3>
                <p className="mono-card-desc">
                  Tra cứu lộ trình, số kiện, trọng lượng và trạng thái lưu kho TCS tự động theo luồng dữ liệu thời gian thực.
                </p>
              </div>
              <div className="mono-card-action">
                <Sparkles size={14} /> Trải nghiệm bản Demo Showcase →
              </div>
            </div>

            {/* MODULE 02: WAREHOUSE ANALYTICS */}
            <div className="mono-card disabled">
              <div className="mono-card-top">
                <span className="mono-tag" style={{ margin: 0 }}>Module 02</span>
                <span className="mono-badge mono-badge-disabled">PHÁT TRIỂN</span>
              </div>
              <div>
                <h3 className="mono-card-title" style={{ color: "#737373" }}>Warehouse Analytics</h3>
                <p className="mono-card-desc">
                  Báo cáo đối soát hàng tồn, phát hiện sai lệch và cảnh báo thời gian lưu kho tự động.
                </p>
              </div>
              <div className="mono-card-action" style={{ color: "#a3a3a3" }}>
                Sắp ra mắt
              </div>
            </div>

            {/* MODULE 03: MANIFEST GENERATOR */}
            <div className="mono-card disabled">
              <div className="mono-card-top">
                <span className="mono-tag" style={{ margin: 0 }}>Module 03</span>
                <span className="mono-badge mono-badge-disabled">PHÁT TRIỂN</span>
              </div>
              <div>
                <h3 className="mono-card-title" style={{ color: "#737373" }}>Manifest Generator</h3>
                <p className="mono-card-desc">
                  Trích xuất và tự động hóa hồ sơ tờ khai thông quan đường hàng không.
                </p>
              </div>
              <div className="mono-card-action" style={{ color: "#a3a3a3" }}>
                Sắp ra mắt
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4. Footer */}
      <footer className="mono-footer">
        <div className="mono-footer-inner">
          <span>TransViet Logistics Suite • Bảo mật nội bộ</span>
          <span>© 2026 TransViet</span>
        </div>
      </footer>
    </div>
  );
}