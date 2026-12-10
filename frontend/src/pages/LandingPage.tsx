import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles, X, ChevronRight } from "lucide-react";
import "./LandingPage.css";

export default function LandingPage() {
  const navigate = useNavigate();

  // State quản lý Modal
  const [modalType, setModalType] = useState<"register" | "contact" | null>(null);
  const [selectedPlan, setSelectedPlan] = useState("");

  // Hàm cuộn mượt đến các section
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleOpenRegister = (planName: string) => {
    setSelectedPlan(planName);
    setModalType("register");
  };

  const handleOpenContact = () => {
    setModalType("contact");
  };

  const handleCloseModal = () => {
    setModalType(null);
    setSelectedPlan("");
  };

  return (
    <div className="mono-container">
      {/* 1. Header Nav with Links */}
      <header className="mono-nav">
        <div className="mono-nav-inner">
          <span 
            className="mono-logo" 
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            style={{ cursor: "pointer" }}
          >
            LOGISTICS SUITE
          </span>

          {/* Thanh Menu điều hướng */}
          <nav className="mono-menu">
            <button className="mono-menu-link" onClick={() => scrollToSection("features")}>
              Tiện ích
            </button>
            <button className="mono-menu-link" onClick={() => scrollToSection("pricing")}>
              Bảng giá
            </button>
          </nav>
        </div>
      </header>

      {/* 2. Main Hero Section */}
      <main className="mono-main">
        <span className="mono-tag">HỆ THỐNG TIỆN ÍCH KHAI THÁC NỘI BỘ</span>
        <h1 className="mono-headline">Tự động hóa mọi tác vụ</h1>
        <p className="mono-subtitle">
          Nền tảng tập trung các công cụ tự động tra cứu, trích xuất chứng
          từ và kiểm soát hàng hóa hàng không.
        </p>

        <button onClick={() => navigate("/select-company")} className="mono-btn-cta">
          Bắt đầu sử dụng <ArrowRight size={16} />
        </button>

        {/* 3. Modules Grid (Features) */}
        <section id="features" className="mono-grid-section">
          <div className="mono-section-header">
            <div>
              <span className="mono-tag" style={{ margin: "0 0 4px 0" }}>PHÂN HỆ VẬN HÀNH</span>
              <h2 className="mono-section-title">Danh mục tiện ích</h2>
            </div>
            <span style={{ fontSize: "12px", color: "#737373" }}>v2.0 • 2026</span>
          </div>

          <div className="mono-cards-grid">
            {/* MODULE 01: AWB TRACER */}
            <div className="mono-card active" onClick={() => navigate("/demo")}>
              <div className="mono-card-top">
                <span className="mono-tag" style={{ margin: 0 }}>Module 01</span>
                <span className="mono-badge">KHẢ DỤNG</span>
              </div>
              <div>
                <h3 className="mono-card-title">MAWB TRACER</h3>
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
              <div className="mono-card-action" style={{ color: "#a3a3a3" }}>Sắp ra mắt</div>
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
              <div className="mono-card-action" style={{ color: "#a3a3a3" }}>Sắp ra mắt</div>
            </div>
          </div>
        </section>

        {/* 4. Pricing Section */}
        <section id="pricing" className="mono-grid-section">
          <div className="mono-section-header">
            <div>
              <span className="mono-tag" style={{ margin: "0 0 4px 0" }}>BÁO GIÁ & GÓI TÀI KHOẢN</span>
              <h2 className="mono-section-title">Bảng giá dịch vụ</h2>
            </div>
            <span style={{ fontSize: "12px", color: "#737373" }}>Áp dụng cho doanh nghiệp bên ngoài</span>
          </div>

          <div className="mono-cards-grid">
            {/* GÓI 01: STARTER */}
            <div className="mono-card active" onClick={() => handleOpenRegister("Starter")}>
              <div className="mono-card-top">
                <span className="mono-tag" style={{ margin: 0 }}>Gói cơ bản</span>
                <span className="mono-badge">STARTER</span>
              </div>
              <div>
                <div style={{ fontSize: "28px", fontWeight: "700", letterSpacing: "-0.03em", marginBottom: "4px" }}>
                  199K <span style={{ fontSize: "13px", fontWeight: "400", color: "#737373" }}>/ tháng</span>
                </div>
                <h3 className="mono-card-title">Cá nhân & Team nhỏ</h3>
                <p className="mono-card-desc">
                  Tối đa 500 lượt tra cứu AWB/tháng. Dữ liệu thời gian thực trực tiếp từ kho TCS.
                </p>
              </div>
              <div className="mono-card-action">Đăng ký ngay →</div>
            </div>

            {/* GÓI 02: PRO */}
            <div 
              className="mono-card active" 
              onClick={() => handleOpenRegister("Professional (Pro)")}
              style={{ background: "#000000", color: "#ffffff", borderColor: "#000000" }}
            >
              <div className="mono-card-top">
                <span className="mono-tag" style={{ margin: 0, color: "#a3a3a3" }}>Khuyên dùng</span>
                <span className="mono-badge" style={{ borderColor: "#ffffff", color: "#ffffff" }}>PRO</span>
              </div>
              <div>
                <div style={{ fontSize: "28px", fontWeight: "700", letterSpacing: "-0.03em", marginBottom: "4px", color: "#ffffff" }}>
                  1999K <span style={{ fontSize: "13px", fontWeight: "400", color: "#a3a3a3" }}>/ tháng</span>
                </div>
                <h3 className="mono-card-title" style={{ color: "#ffffff" }}>Doanh nghiệp Logistics</h3>
                <p className="mono-card-desc" style={{ color: "#a3a3a3" }}>
                  5.000 AWB/tháng. Mở khóa Warehouse Analytics và cảnh báo lưu kho tự động.
                </p>
              </div>
              <div className="mono-card-action" style={{ color: "#ffffff" }}>Đăng ký gói Pro →</div>
            </div>

            {/* GÓI 03: ENTERPRISE (CUSTOM) */}
            <div className="mono-card active" onClick={handleOpenContact}>
              <div className="mono-card-top">
                <span className="mono-tag" style={{ margin: 0 }}>Tùy biến</span>
                <span className="mono-badge">CUSTOM</span>
              </div>
              <div>
                <div style={{ fontSize: "28px", fontWeight: "700", letterSpacing: "-0.03em", marginBottom: "4px" }}>
                  Liên hệ
                </div>
                <h3 className="mono-card-title">Hạ tầng Enterprise</h3>
                <p className="mono-card-desc">
                  Không giới hạn tra cứu, cấp API/Webhook kết nối trực tiếp phần mềm ERP nội bộ.
                </p>
              </div>
              <div className="mono-card-action">Liên hệ tư vấn →</div>
            </div>
          </div>
        </section>
      </main>

      {/* 5. Footer & Contact Info */}
      <footer className="mono-footer">
        <div className="mono-footer-inner">
          {/* Cột 1: Thông tin phát triển & Bản quyền */}
          <div className="mono-footer-brand">
            <div className="mono-footer-credits">
              <span>Phát triển & vận hành bởi</span>
              <div className="mono-footer-partners">
                <a
                  href="https://passocrafto.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mono-footer-link"
                >
                  PassoCrafto
                </a>
                <span className="mono-footer-dot">•</span>
                <a
                  href="https://transvietcargo.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mono-footer-link"
                >
                  TransViet Cargo
                </a>
              </div>
            </div>
            <p className="mono-footer-sub">
              Giải pháp tự động hóa & hạ tầng tích hợp logistics hàng không thế hệ mới.
            </p>
            <div className="mono-footer-copyright">
              © 2026 Logistics Suite • Bảo mật hệ thống nội bộ
            </div>
          </div>

          {/* Cột 2: Thông tin liên hệ hỗ trợ kỹ thuật / kinh doanh */}
          <div className="mono-footer-contact">
            <div className="mono-footer-contact-title">Liên hệ & Hỗ trợ kỹ thuật</div>
            <ul className="mono-footer-contact-list">
              <li>
                <span className="mono-footer-contact-label">Email:</span>
                <a href="mailto:support@transviet.com.vn" className="mono-footer-contact-val">
                  support@transviet.com.vn
                </a>
              </li>
              <li>
                <span className="mono-footer-contact-label">Hotline / Zalo:</span>
                <a href="tel:+84366314630" className="mono-footer-contact-val">
                  (+84) 366314630
                </a>
              </li>
              <li>
                <span className="mono-footer-contact-label">Địa chỉ:</span>
                <span className="mono-footer-contact-val">
                  Lầu 2, Tòa nhà Vietnam Airlines (Vietnam Airlines Building), số 108 Hồng Hà, Phường Tân Sơn Hòa, TP. Hồ Chí Minh
                </span>
              </li>
            </ul>
          </div>
        </div>
      </footer>

      {/* MODAL ĐĂNG KÝ (STARTER & PRO) */}
      {modalType === "register" && (
        <div className="mono-modal-backdrop" onClick={handleCloseModal}>
          <div className="mono-modal" onClick={(e) => e.stopPropagation()}>
            <button className="mono-modal-close" onClick={handleCloseModal}>
              <X size={18} />
            </button>
            <span className="mono-tag">ĐĂNG KÝ GÓI {selectedPlan.toUpperCase()}</span>
            <h2 className="mono-section-title" style={{ fontSize: "22px", marginTop: "4px" }}>
              Thiết lập tài khoản
            </h2>
            
            <form className="mono-form" onSubmit={(e) => { e.preventDefault(); alert("Đã gửi thông tin thành công"); handleCloseModal(); }}>
              <div className="mono-form-group">
                <label className="mono-label">Họ và tên</label>
                <input className="mono-input" type="text" placeholder="" required />
              </div>
              <div className="mono-form-group">
                <label className="mono-label">Email công việc</label>
                <input className="mono-input" type="email" placeholder="" required />
              </div>
              <div className="mono-form-group">
                <label className="mono-label">Tên công ty / Đội nhóm</label>
                <input className="mono-input" type="text" placeholder="" required />
              </div>
              <button type="submit" className="mono-btn-submit">
                Hoàn tất đăng ký gói {selectedPlan}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LIÊN HỆ TƯ VẤN (CUSTOM ENTERPRISE) */}
      {modalType === "contact" && (
        <div className="mono-modal-backdrop" onClick={handleCloseModal}>
          <div className="mono-modal" onClick={(e) => e.stopPropagation()}>
            <button className="mono-modal-close" onClick={handleCloseModal}>
              <X size={18} />
            </button>
            <span className="mono-tag">ENTERPRISE SOLUTION</span>
            <h2 className="mono-section-title" style={{ fontSize: "22px", marginTop: "4px" }}>
              Yêu cầu tư vấn & Báo giá
            </h2>
            
            <form className="mono-form" onSubmit={(e) => { e.preventDefault(); alert("Cảm ơn bạn, đội ngũ kỹ thuật sẽ liên hệ trong 24h!"); handleCloseModal(); }}>
              <div className="mono-form-group">
                <label className="mono-label">Họ và tên người đại diện</label>
                <input className="mono-input" type="text" placeholder="" required />
              </div>
              <div className="mono-form-group">
                <label className="mono-label">Email / Số điện thoại liên hệ</label>
                <input className="mono-input" type="text" placeholder="" required />
              </div>
              <div className="mono-form-group">
                <label className="mono-label">Nhu cầu kết nối & Sản lượng dự kiến</label>
                <textarea className="mono-textarea" placeholder="" required />
              </div>
              <button type="submit" className="mono-btn-submit">
                Gửi yêu cầu giải pháp
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}