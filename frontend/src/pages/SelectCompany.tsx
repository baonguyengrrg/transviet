import React from "react";
import { useNavigate } from "react-router-dom";
import "./SelectCompany.css";

interface Company {
  id: string;
  name: string;
  code: string;
  desc: string;
  img?: string;
  isavailable: boolean;
}

const Com: Company[] = [
  {
    id: "1",
    name: "Transviet Cargo",
    code: "TVS",
    desc: "Cổng tra cứu tự động hóa AWB ga hàng không TCS, phân tích kho vận & chứng từ.",
    img: "https://static.topcv.vn/company_logos/Mq6sQSy1VpvI23X4tdvfOObiwGsOXcR9_1753856794____17235cca1e485663ca9ff2b31d52a872.jpg",
    isavailable: true,
  },
  {
    id: "2",
    name: "ALS Cargo Terminal",
    code: "ALS",
    desc: "Hệ thống quản lý dịch vụ mặt đất & kho vận hàng không Nội Bài.",
    isavailable: false,
  },
  {
    id: "3",
    name: "NCTS Cargo Services",
    code: "NCTS",
    desc: "Cổng thông tin tiếp nhận hàng xuất nhập khẩu & đối soát manifest.",
    isavailable: false,
  },
];

export const SelectCompany: React.FC = () => {
  const navigate = useNavigate();

  const handleSelectCompany = (comp: Company) => {
    if (!comp.isavailable) return;
    sessionStorage.setItem("active_company", JSON.stringify(comp));
    navigate("/dashboard");
  };

  return (
    <div className="mono-container">
      {/* 1. Navbar kính mờ phía trên */}
      <nav className="mono-nav">
        <div className="mono-nav-inner">
          <div className="mono-logo" onClick={() => navigate("/")} style={{ cursor: "pointer" }}>
            LOGISTICS SUITE
          </div>
          <div className="mono-badge" style={{ border: "none", color: "#737373" }}>
            v2.0 • 2026
          </div>
        </div>
      </nav>

      {/* 2. Nội dung chính căn giữa */}
      <main className="mono-main">
        <div className="mono-hero">
          <span className="mono-tag">Phân hệ tổ chức</span>
          <h1 className="mono-title">Chọn tổ chức làm việc</h1>
          <p className="mono-desc">
            Vui lòng chọn không gian doanh nghiệp trực thuộc để truy cập các module vận hành.
          </p>
        </div>

        {/* 3. Grid danh sách Card */}
        <div className="mono-grid">
          {Com.map((comp) => (
            <div
              key={comp.id}
              onClick={() => handleSelectCompany(comp)}
              className={`mono-card ${comp.isavailable ? "mono-card--active" : "mono-card--disabled"}`}
            >
              <div>
                <div className="mono-card-top">
                  {comp.img ? (
                    <img src={comp.img} alt={comp.name} className="mono-card-logo" />
                  ) : (
                    <span className="mono-card-code">[{comp.code}]</span>
                  )}
                  <span className={`mono-pill ${comp.isavailable ? "mono-pill--active" : "mono-pill--disabled"}`}>
                    {comp.isavailable ? "Khả dụng" : "Sắp ra mắt"}
                  </span>
                </div>

                <h2 className="mono-card-name">{comp.name}</h2>
                <p className="mono-card-desc">{comp.desc}</p>
              </div>

              <div className="mono-card-footer">
                <span className="mono-card-action">
                  {comp.isavailable ? "Truy cập không gian →" : "Đang phát triển"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* 4. Footer */}
      <footer className="mono-footer">
        <div className="mono-footer-inner">
          <span>© 2026 Logistics Suite</span>
          <span>Bảo mật hệ thống nội bộ</span>
        </div>
      </footer>
    </div>
  );
};

export default SelectCompany;