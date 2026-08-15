import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import "./LandingPage.css";

export default function LandingPage() {
  const navigate = useNavigate();

  const modules = [
    {
      id: "awb-tracer",
      title: "AWB Tracer",
      category: "Module 01",
      desc: "Tra cứu lộ trình, số kiện, trọng lượng và trạng thái lưu kho TCS tự động theo luồng dữ liệu thời gian thực.",
      active: true,
      status: "Khả dụng"
    },
    {
      id: "analytics",
      title: "Warehouse Analytics",
      category: "Module 02",
      desc: "Báo cáo đối soát hàng tồn, phát hiện sai lệch và cảnh báo thời gian lưu kho tự động.",
      active: false,
      status: "Phát triển"
    },
    {
      id: "manifest-docs",
      title: "Manifest Generator",
      category: "Module 03",
      desc: "Trích xuất và tự động hóa hồ sơ tờ khai thông quan đường hàng không.",
      active: false,
      status: "Phát triển"
    }
  ];

  return (
    <div className="mono-container">
      {/* Navbar */}
      <nav className="mono-nav">
        <div className="mono-nav-inner">
          <div className="mono-logo">LOGISTICS SUITE</div>
          <button onClick={() => navigate("/login")} className="mono-btn-nav">
            Đăng nhập
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="mono-main">
        <div className="mono-tag">Hệ Thống Tiện Ích Khai Thác Nội Bộ</div>
        <h1 className="mono-headline">
          Tối giản hoá. <br />
          Mọi tác vụ vận hành.
        </h1>
        <p className="mono-subtitle">
          Nền tảng tập trung các công cụ tự động tra cứu, trích xuất chứng từ và kiểm soát hàng hóa hàng không.
        </p>

        <button onClick={() => navigate("/login")} className="mono-btn-cta">
          Truy cập hệ thống <ArrowRight size={16} />
        </button>

        {/* Modules Grid */}
        <section className="mono-grid-section">
          <div className="mono-section-header">
            <span className="mono-section-title">Danh mục tiện ích</span>
            <span style={{ fontSize: "12px", color: "#737373" }}>v2.0 • 2026</span>
          </div>

          <div className="mono-cards-grid">
            {modules.map((m) => (
              <div
                key={m.id}
                className={`mono-card ${m.active ? "active" : "disabled"}`}
                onClick={() => m.active && navigate("/login")}
              >
                <div>
                  <div className="mono-card-top">
                    <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.04em", color: "#737373" }}>
                      {m.category}
                    </span>
                    <span className={`mono-badge ${!m.active ? "mono-badge-disabled" : ""}`}>
                      {m.status}
                    </span>
                  </div>

                  <h3 className="mono-card-title">{m.title}</h3>
                  <p className="mono-card-desc">{m.desc}</p>
                </div>

                <div className="mono-card-action">
                  {m.active ? (
                    <>Khởi chạy <ArrowUpRight size={15} /></>
                  ) : (
                    <span style={{ color: "#a3a3a3", fontWeight: 400 }}>Chưa kích hoạt</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mono-footer">
        <div className="mono-footer-inner">
          <div>Logistics Operating Platform.</div>
          <div>Bảo mật & Chuẩn hóa dữ liệu</div>
        </div>
      </footer>
    </div>
  );
}