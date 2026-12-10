import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import { 
  Play, 
  Square, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw,
  Terminal,
  FileSpreadsheet,
  Table as TableIcon,
  ChevronDown,
  ChevronRight,
  FileText, LayoutDashboard, Search, Settings, User, LogOut, Maximize2, ArrowRight
} from "lucide-react";

import "./TracerPage.css";

const BACKEND_URL = 
  (import.meta as any).env?.VITE_BACKEND_URL || 
  (window.location.hostname === "localhost" 
    ? "http://localhost:8000" 
    : "https://transviet.onrender.com");

export default function TracerPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const currentUser = localStorage.getItem("currentUser") || "Vận hành viên";
  const logout = () => {
    ["isAuth", "userRole", "currentUser"].forEach((key) => localStorage.removeItem(key));
    navigate("/login");
  };
  // Authentication & Configuration State
  const [jwtToken, setJwtToken] = useState("");
  const [citrixCookie, setCitrixCookie] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Application Tracing State
  const [rawAwbInput, setRawAwbInput] = useState("54210233580\n54210233581");
  const [isTracing, setIsTracing] = useState(false);
  const [records, setRecords] = useState<any[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"table" | "logs">("table");
  const [fileName, setFileName] = useState<string>("");

  const abortControllerRef = useRef<AbortController | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Tự động cuộn xuống cuối console logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Nạp cấu hình mặc định từ Gateway backend
  const loadDefaultCredentials = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/defaults`);
      if (res.ok) {
        const data = await res.json();
        if (data.default_token) setJwtToken(data.default_token);
        if (data.default_cookie) setCitrixCookie(data.default_cookie);
        addLog("Đã nạp phiên kết nối hệ thống TCS Gateway.");
      }
    } catch {
      addLog("Sử dụng cấu hình phiên làm việc mặc định.");
    }
  };

  useEffect(() => {
    loadDefaultCredentials();
  }, []);

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, `[${time}] ${msg}`]);
  };

  // Quét toàn bộ dòng và cột của tất cả Sheet trong file Excel
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    addLog(`Đang phân tích file Excel: ${file.name}...`);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        
        const extractedAwbs: string[] = [];
        const seen = new Set<string>();

        wb.SheetNames.forEach((sheetName) => {
          const ws = wb.Sheets[sheetName];
          const data = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" });

          data.forEach((row) => {
            if (!Array.isArray(row)) return;

            row.forEach((cell) => {
              if (cell === null || cell === undefined) return;
              
              let val = String(cell).trim().replace(/\D/g, "");

              // Tự bù số 0 nếu Excel làm mất số 0 đầu chuỗi
              if (val.length === 10) {
                val = "0" + val;
              }

              // Chuẩn mã TCS 11 chữ số
              if (val.length === 11 && !seen.has(val)) {
                seen.add(val);
                extractedAwbs.push(val);
              }
            });
          });
        });

        if (extractedAwbs.length > 0) {
          setRawAwbInput(extractedAwbs.join("\n"));
          addLog(`✓ Đã nạp thành công toàn bộ ${extractedAwbs.length} mã AWB từ file.`);
        } else {
          addLog("⚠️ Không tìm thấy mã AWB hợp lệ (11 chữ số) trong file.");
        }
      } catch (err: any) {
        addLog(`❌ Lỗi đọc file Excel: ${err.message}`);
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = "";
  };

  // Thống kê nhanh
  const stats = useMemo(() => {
    const totalInput = rawAwbInput
      .split("\n")
      .map((s) => s.trim().replace(/\D/g, ""))
      .filter((s) => s.length > 0).length;

    const successCount = records.filter(
      (r) => r["Trạng Thái Tra Cứu"] === "Thành công"
    ).length;

    const errorCount = records.filter(
      (r) => r["Trạng Thái Tra Cứu"] && r["Trạng Thái Tra Cứu"] !== "Thành công"
    ).length;

    return { totalInput, successCount, errorCount, processed: records.length };
  }, [rawAwbInput, records]);

  // Luồng SSE Stream kết nối Backend TCS
  const handleStartTrace = async () => {
    const awbList = rawAwbInput
      .split("\n")
      .map((s) => s.trim().replace(/\D/g, ""))
      .filter((s) => s.length > 0);

    if (awbList.length === 0) {
      alert("Vui lòng nhập ít nhất một mã AWB!");
      return;
    }

    setIsTracing(true);
    setRecords([]);
    addLog(`🚀 Bắt đầu tiến trình tra cứu cho ${awbList.length} vận đơn...`);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch(`${BACKEND_URL}/api/trace/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          awb_list: awbList,
          jwt_token: jwtToken.trim(),
          citrix_cookie: citrixCookie.trim(),
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`Server phản hồi mã lỗi HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder("utf-8");
      if (!reader) throw new Error("Không thể khởi tạo luồng đọc.");

      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;

          if (trimmedLine.startsWith("data:")) {
            const payloadStr = trimmedLine.replace(/^data:\s*/, "").trim();

            if (payloadStr === "[DONE]") {
              addLog("✅ Hoàn tất toàn bộ tiến trình tra cứu.");
              continue;
            }

            try {
              const data = JSON.parse(payloadStr);

              if (data.type === "progress") {
                addLog(`[${data.current}/${data.total}] ${data.log}`);
                if (data.row) {
                  setRecords((prev) => [...prev, data.row]);
                }
              } else if (data.type === "row" && data.row) {
                setRecords((prev) => [...prev, data.row]);
              } else if (data.type === "complete" && Array.isArray(data.results)) {
                setRecords(data.results);
              }
            } catch {
              // Bỏ qua gói tin hỏng
            }
          }
        }
      }
    } catch (err: any) {
      if (err.name === "AbortError") {
        addLog("⏹️ Đã dừng tiến trình bởi người dùng.");
      } else {
        addLog(`❌ Lỗi kết nối: ${err.message}`);
      }
    } finally {
      setIsTracing(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopTrace = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  // Xuất file Excel báo cáo
  const handleExportExcel = () => {
    if (records.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(records);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TCS_AWB_Report");
    XLSX.writeFile(wb, `TCS_AWB_Report_${Date.now()}.xlsx`);
    addLog("📊 Đã xuất file báo cáo Excel.");
  };

  const visibleRecords = records.filter((row) => {
    const matchesSearch = Object.values(row).some((value) => String(value ?? "").toLowerCase().includes(search.toLowerCase()));
    const success = row["Trạng Thái Tra Cứu"] === "Thành công";
    return matchesSearch && (statusFilter === "all" || (statusFilter === "success" ? success : !success));
  });

  return (
    <div className="tracer-root">
      <header className="tracer-topbar">
        <Link to="/dashboard" className="tracer-brand">
          <span className="tracer-logo-badge">LS</span>
          <span><strong>LOGISTICS SUITE</strong><small>TRANSVIET CARGO</small></span>
        </Link>
        <div className="tracer-account">
          <span className="tracer-location">SGN <span> / </span> TCS</span>
          <span className="tracer-user"><User size={15} />{currentUser}</span>
          <button type="button" onClick={logout}><LogOut size={14} /> Đăng xuất</button>
        </div>
      </header>

      <aside className="tracer-sidebar" aria-label="Điều hướng nghiệp vụ">
        <nav>
          <Link className="tracer-nav-item" to="/dashboard"><LayoutDashboard size={17} /> Trang chủ</Link>
          <p className="tracer-nav-heading">KHAI THÁC HÀNG HÓA</p>
          <button className={`tracer-nav-item ${activeTab === "table" ? "active" : ""}`} onClick={() => setActiveTab("table")}><Search size={17} /> MAWB TRACER</button>
          <button className={`tracer-nav-item ${activeTab === "logs" ? "active" : ""}`} onClick={() => setActiveTab("logs")}><FileText size={17} /> Nhật ký tra cứu <span className="tracer-nav-count">{logs.length}</span></button>
          <p className="tracer-nav-heading">CÀI ĐẶT</p>
          <button className="tracer-nav-item" onClick={() => setShowAdvanced(!showAdvanced)} aria-expanded={showAdvanced}><Settings size={17} /> Cấu hình kết nối</button>
        </nav>
        <div className="tracer-sidebar-footer"><strong>TRANSVIET CARGO</strong><span>Hệ thống tra cứu vận đơn</span></div>
      </aside>

      <main className="tracer-main">
        <div className="tracer-page-heading">
          <h1>MAWB TRACER</h1>
          <p>Tra cứu vận đơn TCS — theo dõi trạng thái hàng hóa, số kiện và khối lượng.</p>
        </div>

        <section className="tracer-workspace" aria-label="Tra cứu vận đơn">
          <div className="tracer-controls">
            <div className="tracer-entry">
              <div className="tracer-label-row"><label htmlFor="awb-input">Danh sách AWB <span>({stats.totalInput})</span></label>
                <label className="tracer-file-btn"><Upload size={14} /> Nạp Excel<input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} aria-label="Nạp danh sách AWB từ Excel" /></label>
              </div>
              <textarea id="awb-input" className="tracer-textarea" value={rawAwbInput} onChange={(e) => setRawAwbInput(e.target.value)} placeholder="Nhập mỗi vận đơn trên một dòng" disabled={isTracing} />
              <span className="tracer-input-hint">{fileName || "Mỗi dòng một mã AWB · Hỗ trợ .xlsx, .xls, .csv"}</span>
            </div>
            <div className="tracer-filters">
              <div className="tracer-filter-row">
                <label>Tìm trong kết quả<input className="tracer-input" type="search" placeholder="AWB, tên hàng, sân bay…" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
                <label>Trạng thái<select className="tracer-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">Tất cả trạng thái</option><option value="success">Thành công</option><option value="error">Có lỗi</option></select></label>
              </div>
              <button type="button" className="tracer-adv-toggle" onClick={() => setShowAdvanced(!showAdvanced)} aria-expanded={showAdvanced}>{showAdvanced ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Cấu hình kết nối TCS</button>
            </div>
            <div className="tracer-actions">
              {isTracing ? <button onClick={handleStopTrace} className="tracer-btn danger"><Square size={14} /> Dừng tra cứu</button> : <button onClick={handleStartTrace} disabled={!stats.totalInput} className="tracer-btn primary"><Play size={14} /> Bắt đầu tra cứu</button>}
              <button onClick={handleExportExcel} disabled={!records.length} className="tracer-btn"><FileSpreadsheet size={14} /> Xuất Excel ({records.length})</button>
            </div>
          </div>
          {showAdvanced && <div className="tracer-adv-box">
            <label htmlFor="jwt-token">JWT Token<textarea id="jwt-token" className="tracer-textarea" rows={2} value={jwtToken} onChange={(e) => setJwtToken(e.target.value)} placeholder="Sử dụng token hệ thống" /></label>
            <label htmlFor="citrix-cookie">Citrix Cookie<input id="citrix-cookie" className="tracer-input" type="password" value={citrixCookie} onChange={(e) => setCitrixCookie(e.target.value)} placeholder="Sử dụng cookie hệ thống" /></label>
          </div>}

          <header className="tracer-header">
            <div className="tracer-tabs" role="tablist" aria-label="Nội dung tra cứu">
              <button id="tracer-table-tab" role="tab" aria-controls="tracer-panel" aria-selected={activeTab === "table"} onClick={() => setActiveTab("table")} className={`tracer-tab-btn ${activeTab === "table" ? "active" : ""}`}><TableIcon size={14} /> Kết quả tra cứu <span>{records.length}</span></button>
              <button id="tracer-logs-tab" role="tab" aria-controls="tracer-panel" aria-selected={activeTab === "logs"} onClick={() => setActiveTab("logs")} className={`tracer-tab-btn ${activeTab === "logs" ? "active" : ""}`}><Terminal size={14} /> Nhật ký <span>{logs.length}</span></button>
            </div>
            <div className="tracer-header-right">
              <span className="tracer-stats-summary">Thành công: <b>{stats.successCount}</b><span> · </span>Lỗi: <b className="tracer-error-count">{stats.errorCount}</b></span>
              <button className="tracer-fullscreen" aria-label="Toàn màn hình" title="Toàn màn hình" onClick={async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { addLog("Không thể mở chế độ toàn màn hình trên trình duyệt này."); } }}><Maximize2 size={15} /></button>
            </div>
          </header>

          <div id="tracer-panel" role="tabpanel" aria-labelledby={activeTab === "table" ? "tracer-table-tab" : "tracer-logs-tab"} className="tracer-content-container">
            {activeTab === "table" ? <div className="tracer-table-wrapper">
              <table className="tracer-table">
                <thead><tr>{["#", "AWB Gốc", "AWB", "Trạng thái tra cứu", "Trạng thái bay", "Số kiện", "Gross Weight", "Tên hàng", "Thanh lý HQ", "Soi chiếu", "ORG", "DES", "Total Vol"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
                <tbody>
                  <tr className="tracer-group-row"><td colSpan={13}>TCS <span> / </span> DANH SÁCH VẬN ĐƠN <span>· {visibleRecords.length} AWB</span></td></tr>
                  {visibleRecords.length === 0 ? <tr><td colSpan={13} className="tracer-empty-cell"><div><TableIcon size={28} strokeWidth={1} /><strong>{records.length ? "Không có kết quả phù hợp" : "Chưa có dữ liệu tra cứu"}</strong><span>{records.length ? "Thử thay đổi từ khóa hoặc bộ lọc trạng thái." : "Nhập danh sách AWB hoặc nạp file Excel, sau đó bắt đầu tra cứu."}</span>{!records.length && <span className="tracer-empty-guide">Nhập AWB <ArrowRight size={13} /> Tra cứu TCS <ArrowRight size={13} /> Xuất Excel</span>}</div></td></tr> : visibleRecords.map((row, idx) => {
                    const isSuccess = row["Trạng Thái Tra Cứu"] === "Thành công";
                    return <tr key={idx} className={isSuccess ? "" : "tracer-row-error"}>
                      <td className="tracer-row-number">{idx + 1}</td><td className="tracer-awb">{row["AWB Gốc"] || "—"}</td><td className="tracer-awb">{row["AWB"] || row["AWB Gốc"] || "—"}</td>
                      <td><span className={`status-tag ${isSuccess ? "success" : "error"}`}>{isSuccess ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}{row["Trạng Thái Tra Cứu"] || "Lỗi"}</span></td>
                      <td>{row["Trạng Thái Bay"] || "—"}</td><td>{row["Số Kiện"] ?? row["Total PCS"] ?? "—"}</td><td>{row["Gross Weight"] ?? row["Total Gross W."] ?? "—"}</td><td className="tracer-commodity" title={row["Tên Hàng"]}>{row["Tên Hàng"] || "—"}</td><td>{row["Thanh lý HQ"] || "—"}</td><td>{row["Soi chiếu"] || "—"}</td><td>{row["ORG"] || "—"}</td><td>{row["DES"] || "—"}</td><td>{row["Total Vol"] ?? "—"}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div> : <div className="tracer-logs-wrapper" role="log" aria-label="Nhật ký tra cứu">
              {!logs.length ? <div className="log-empty">Chưa có nhật ký tra cứu.</div> : logs.map((log, index) => <div key={index} className={`log-line ${/❌|⚠️|⛔/.test(log) ? "log-err" : /✅|✓/.test(log) ? "log-success" : ""}`}>{log}</div>)}<div ref={logsEndRef} />
            </div>}
          </div>
          <footer className="tracer-table-footer" aria-live="polite"><span>{isTracing ? <><RefreshCw size={12} className="tracer-spin" /> Đang tra cứu · {stats.processed}/{stats.totalInput} AWB</> : `Đã xử lý ${stats.processed} vận đơn`}</span><span>Hiển thị {visibleRecords.length} / {records.length} kết quả</span></footer>
        </section>
        <footer className="tracer-page-footer">TransViet Cargo <span>LOGISTICS SUITE · MAWB TRACER</span></footer>
      </main>
    </div>
  );
}
