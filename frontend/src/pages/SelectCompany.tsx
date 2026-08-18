import { useNavigate } from "react-router-dom";
import './SelectCompany.css'
//====Company list====
interface Company{
    id:string;
    name:string;
    code:string,
    img?:string;
    isavailable:boolean;
}
const Com:Company[]=[
{
    id:'1',
    name:'Transviet Cargo',
    code:'tvs',
    img:"https://static.topcv.vn/company_logos/Mq6sQSy1VpvI23X4tdvfOObiwGsOXcR9_1753856794____17235cca1e485663ca9ff2b31d52a872.jpg",
    isavailable:true,
}
];
//====LOGIC====

export const SelectCompany=()=>{
    const navigate=useNavigate();
    const handleSelectCompany=(comp:Company)=>{
        if (!comp.isavailable){
            return;
        }
        sessionStorage.setItem('active_company',JSON.stringify(comp));
        navigate('/dashboard');
};
return (
  <div className="select-company">
    {/* Vùng nội dung chính */}
    <main className="select-company__container">
      {/* Header & Tiêu đề */}
      <header className="select-company__header">
        <span className="select-company__badge">Phân hệ tổ chức</span>
        <h1 className="select-company__title">Chọn tổ chức làm việc</h1>
        <p className="select-company__desc">
          Vui lòng chọn không gian doanh nghiệp để tiếp tục điều hành.
        </p>
      </header>

      {/* Grid danh sách card công ty */}
      <div className="select-company__grid">
        {Com.map((comp) => (
          <div
            key={comp.id}
            onClick={() => handleSelectCompany(comp)}
            className={`select-company__card ${
              comp.isavailable
                ? 'select-company__card--available'
                : 'select-company__card--disabled'
            }`}
          >
            <div className="select-company__card-top">
              <img src={comp.img}></img>
              <span className="select-company__card-tag">
                {comp.isavailable ? 'Khả dụng' : 'Sắp ra mắt'}
              </span>
            </div>

            <div className="select-company__card-body">
              <h2 className="select-company__card-name">{comp.name}</h2>
            </div>
            <div className="select-company__card-footer">
              <span className="select-company__card-action">
                {comp.isavailable ? 'Truy cập →' : 'Khóa truy cập'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </main>

    {/* Footer trang */}
    <footer className="select-company__footer">
      <p>© 2026 Logistics Suite • Phân hệ nội bộ</p>
    </footer>
  </div>
)};

export default SelectCompany;