import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  ArrowLeft, 
  Sparkles, 
  FileSpreadsheet, 
  CheckCircle2, 
  Upload, 
  PhoneCall, 
  MessageCircle, 
  Mail, 
  X,
  Lock,
  ArrowRight
} from "lucide-react";
import "./DemoPage.css";

const MOCK_DEMO_DATA = [
  {
    stt: 1,
    awb: "542-10233580",
    status: "Thành công",
    flightStatus: "Đã bay (Departed) - VN781",
    pcs: 24,
    gw: "385.0 kg",
    cargo: "GARMENTS / TEXTILES",
    customs: "Đã thanh lý Hải quan",
    xray: "Hàng đã soi chiếu",
    org: "SGN",
    des: "MEL",
    vol: "2.31"
  },
  {
    stt: 2,
    awb: "542-10233581",
    status: "Thành công",
    flightStatus: "Hàng sẽ được chuyển đi - VN650",
    pcs: 10,
    gw: "142.5 kg",
    cargo: "ELECTRONIC COMPONENTS",
    customs: "Đã thanh lý Hải quan",
    xray: "Hàng đã soi chiếu",
    org: "SGN",
    des: "SIN",
    vol: "0.85"
  },
  {
    stt: 3,
    awb: "542-10233582",
    status: "Thành công",
    flightStatus: "Đã bay (Departed) - VN302",
    pcs: 50,
    gw: "820.0 kg",
    cargo: "SPARE PARTS",
    customs: "Đã thanh lý Hải quan",
    xray: "Hàng đã soi chiếu",
    org: "SGN",
    des: "NRT",
    vol: "4.92"
  }
];

export default function DemoPage() {
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="demo-root">
      {/* Header */}
      <header className="demo-nav">
        <div className="demo-nav-inner">
          <Link to="/" className="demo-back-btn">
            <ArrowLeft size={16} /> Trang chủ
          </Link>
          <span className="demo-badge-nav">TRACER DEMO</span>
          <button onClick={() => navigate("/login")} className="demo-btn-login">
            Đăng nhập hệ thống
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="demo-main">
        {/* Banner giới thiệu */}
        <section className="demo-hero">
          <span className="demo-tag">Live Showcase</span>
          <h1 className="demo-title">Trải nghiệm tự động hóa TCS AWB</h1>
          <p className="demo-subtitle">
            Hệ thống Gateway kết nối trực tiếp dữ liệu hàng hóa hàng không theo thời gian thực.
            Dưới đây là mô phỏng luồng dữ liệu tự động bóc tách từ file Excel.
          </p>
          <div className="demo-cta-group">
            <button onClick={() => setShowModal(true)} className="demo-btn-primary">
              <Sparkles size={15} /> Đăng ký bản quyền sử dụng
            </button>
            <button onClick={() => setShowModal(true)} className="demo-btn-secondary">
              <Upload size={15} /> Nạp thử file Excel (Khóa)
            </button>
          </div>
        </section>

        {/* Bảng dữ liệu demo trực quan */}
        <section className="demo-table-section">
          <div className="demo-table-header">
            <div>
              <h2 className="demo-table-title">Dữ liệu bóc tách mẫu</h2>
              <p className="demo-table-desc">Tự động đồng bộ trạng thái bay, số kiện, cân nặng và hải quan</p>
            </div>
            <button onClick={() => setShowModal(true)} className="demo-btn-export">
              <FileSpreadsheet size={14} /> Xuất Excel báo cáo
            </button>
          </div>

          <div className="demo-table-card">
            {/* Vùng cuộn ngang bảng */}
            <div className="demo-table-scroll-wrapper">
              <table className="demo-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px", textAlign: "center" }}>STT</th>
                    <th>Mã AWB</th>
                    <th>Trạng Thái</th>
                    <th>Trạng Thái Bay</th>
                    <th>Số Kiện</th>
                    <th>Gross Weight</th>
                    <th>Tên Hàng</th>
                    <th>Thanh lý HQ</th>
                    <th>Soi Chiếu</th>
                    <th>Chặng Bay</th>
                  </tr>
                </thead>
                <tbody>
                  {MOCK_DEMO_DATA.map((row) => (
                    <tr key={row.stt}>
                      <td style={{ textAlign: "center", color: "#737373" }}>{row.stt}</td>
                      <td style={{ fontWeight: 600, color: "#000000" }}>{row.awb}</td>
                      <td>
                        <span className="demo-badge-status">
                          <CheckCircle2 size={11} /> {row.status}
                        </span>
                      </td>
                      <td>{row.flightStatus}</td>
                      <td>{row.pcs}</td>
                      <td>{row.gw}</td>
                      <td>{row.cargo}</td>
                      <td>{row.customs}</td>
                      <td>{row.xray}</td>
                      <td>{row.org} → {row.des}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Khung mờ báo hiệu khóa tính năng */}
            <div className="demo-lock-overlay">
              <div className="demo-lock-content">
                <div className="demo-lock-icon">
                  <Lock size={18} />
                </div>
                <div className="demo-lock-text">
                  <h3>Cần tài khoản để tra cứu không giới hạn</h3>
                  <p>Để nạp file Excel hàng loạt, xử lý hàng nghìn mã vận đơn và xuất báo cáo nội bộ, vui lòng liên hệ cấp tài khoản.</p>
                </div>
                <button onClick={() => setShowModal(true)} className="demo-btn-unlock">
                  Liên hệ cấp tài khoản <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="demo-footer">
        <div className="demo-footer-inner">
          <span>TransViet Logistics Suite • Cổng tra cứu nội bộ</span>
          <button onClick={() => setShowModal(true)} className="demo-footer-link">
            Liên hệ hợp tác & hỗ trợ kỹ thuật
          </button>
        </div>
      </footer>

      {/* Modal Liên hệ */}
      {showModal && (
        <div className="demo-modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="demo-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="demo-modal-header">
              <h3 className="demo-modal-title">Đăng Ký Bản Chính Thức</h3>
              <button className="demo-modal-close" onClick={() => setShowModal(false)}>
                <X size={16} />
              </button>
            </div>
            
            <p className="demo-modal-desc">
              Hệ thống được thiết kế riêng cho các đội ngũ Ops & Logistics. Liên hệ trực tiếp với chúng tôi để kích hoạt tài khoản nếu doanh nghiệp của bạn có nhu cầu:
            </p>

            <div className="demo-modal-contact-list">
              <div className="demo-contact-item">
                <PhoneCall size={16} />
                <div>
                  <div className="demo-contact-label">Hotline Kỹ Thuật</div>
                  <div className="demo-contact-val">+84 (0) 909 xxx xxx</div>
                </div>
              </div>

              <div className="demo-contact-item">
                <MessageCircle size={16} />
                <div>
                  <div className="demo-contact-label">Zalo Hỗ Trợ Trực Tiếp</div>
                  <div className="demo-contact-val">TransViet TCS Support</div>
                </div>
              </div>

              <div className="demo-contact-item">
                <Mail size={16} />
                <div>
                  <div className="demo-contact-label">Email Liên Hệ</div>
                  <div className="demo-contact-val">ops@transviet.com.vn</div>
                </div>
              </div>
            </div>

            <button onClick={() => setShowModal(false)} className="demo-btn-modal-close">
              Đóng cửa sổ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}