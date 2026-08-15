import React, { useState, useEffect, useRef, useMemo } from "react";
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
  FileText
} from "lucide-react";

import "./TracerPage.css";

const BACKEND_URL = 
  (import.meta as any).env?.VITE_BACKEND_URL || 
  (window.location.hostname === "localhost" 
    ? "http://localhost:8000" 
    : "https://transviet.onrender.com");

export default function TracerPage() {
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

  return (
    <div className="tracer-root">
      {/* SIDEBAR BÊN TRÁI */}
      <aside className="tracer-sidebar">
        <div className="tracer-brand">
          <span className="tracer-logo-badge">TCS</span>
          <div>
            <h1 className="tracer-title">AWB Tracer</h1>
            <p className="tracer-subtitle">Gateway Tra Cứu Tự Động</p>
          </div>
        </div>

        {/* Input danh sách AWB */}
        <div className="tracer-form-group" style={{ flex: 1 }}>
          <div className="tracer-label">
            <span>Danh sách AWB ({stats.totalInput})</span>
            <label className="tracer-file-btn">
              <Upload size={12} /> Nạp Excel
              <input 
                type="file" 
                accept=".xlsx,.xls,.csv" 
                onChange={handleFileUpload} 
                style={{ display: "none" }} 
              />
            </label>
          </div>
          
          {fileName && (
            <div className="tracer-file-tag">
              <FileText size={11} /> {fileName}
            </div>
          )}

          <textarea
            value={rawAwbInput}
            onChange={(e) => setRawAwbInput(e.target.value)}
            placeholder="Dán mã AWB vào đây&#10;54210233580&#10;54210233581"
            className="tracer-textarea"
            style={{ flex: 1, resize: "none" }}
          />
        </div>

        {/* Tùy chỉnh Token / Cookie (Ẩn mặc định) */}
        <div>
          <button 
            type="button"
            className="tracer-adv-toggle"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            {showAdvanced ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            <span>Tùy chỉnh Token / Cookie TCS</span>
          </button>

          {showAdvanced && (
            <div className="tracer-adv-box">
              <div className="tracer-form-group">
                <label className="tracer-label" style={{ fontSize: "0.68rem" }}>JWT Token</label>
                <textarea
                  value={jwtToken}
                  onChange={(e) => setJwtToken(e.target.value)}
                  placeholder="Mặc định sử dụng token hệ thống..."
                  rows={2}
                  className="tracer-textarea"
                />
              </div>
              <div className="tracer-form-group">
                <label className="tracer-label" style={{ fontSize: "0.68rem" }}>Citrix Cookie</label>
                <input
                  type="text"
                  value={citrixCookie}
                  onChange={(e) => setCitrixCookie(e.target.value)}
                  placeholder="Mặc định sử dụng cookie hệ thống..."
                  className="tracer-input"
                />
              </div>
            </div>
          )}
        </div>

        {/* Nút hành động */}
        <div className="tracer-actions">
          {!isTracing ? (
            <button onClick={handleStartTrace} className="btn-primary">
              <Play size={13} /> Bắt đầu tra cứu
            </button>
          ) : (
            <button onClick={handleStopTrace} className="btn-danger">
              <Square size={13} /> Dừng tiến trình
            </button>
          )}

          <button
            onClick={handleExportExcel}
            disabled={records.length === 0}
            className="btn-secondary"
          >
            <FileSpreadsheet size={13} /> Xuất file Excel ({records.length})
          </button>
        </div>
      </aside>

      {/* KHU VỰC CHÍNH BÊN PHẢI */}
      <main className="tracer-main">
        <header className="tracer-header">
          <div className="tracer-tabs">
            <button
              onClick={() => setActiveTab("table")}
              className={`tracer-tab-btn ${activeTab === "table" ? "active" : ""}`}
            >
              <TableIcon size={13} /> Dữ liệu tra cứu ({records.length})
            </button>
            <button
              onClick={() => setActiveTab("logs")}
              className={`tracer-tab-btn ${activeTab === "logs" ? "active" : ""}`}
            >
              <Terminal size={13} /> Console Logs ({logs.length})
            </button>
          </div>

          <div className="tracer-header-right">
            {isTracing && (
              <div className="tracer-status-badge">
                <RefreshCw size={13} className="spin" /> Đang nhận dữ liệu trực tiếp...
              </div>
            )}
            <div className="tracer-stats-summary">
              Thành công: <span style={{ color: "#4ade80" }}>{stats.successCount}</span> | Lỗi: <span style={{ color: "#f87171" }}>{stats.errorCount}</span>
            </div>
          </div>
        </header>

        <div className="tracer-content-container">
          {activeTab === "table" ? (
            <div className="tracer-table-wrapper">
              <table className="tracer-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px", textAlign: "center" }}>STT</th>
                    <th>AWB Gốc</th>
                    <th>AWB</th>
                    <th>Trạng Thái Tra Cứu</th>
                    <th>Trạng Thái Bay</th>
                    <th>Số Kiện</th>
                    <th>Gross Weight</th>
                    <th>Tên Hàng</th>
                    <th>Thanh lý HQ</th>
                    <th>Soi chiếu</th>
                    <th>ORG</th>
                    <th>DES</th>
                    <th>Total Vol</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="tracer-empty-cell">
                        Chưa có dữ liệu. Nạp file Excel hoặc nhập danh sách mã rồi bấm "Bắt đầu tra cứu".
                      </td>
                    </tr>
                  ) : (
                    records.map((row, idx) => {
                      const isSuccess = row["Trạng Thái Tra Cứu"] === "Thành công";
                      return (
                        <tr key={idx}>
                          <td style={{ textAlign: "center", color: "#52525b" }}>{idx + 1}</td>
                          <td style={{ color: "#a1a1aa" }}>{row["AWB Gốc"] || "-"}</td>
                          <td style={{ fontWeight: 600, color: "#ffffff" }}>{row["AWB"] || row["AWB Gốc"]}</td>
                          <td>
                            {isSuccess ? (
                              <span className="status-tag success">
                                <CheckCircle2 size={10} /> Thành công
                              </span>
                            ) : (
                              <span className="status-tag error">
                                <AlertCircle size={10} /> {row["Trạng Thái Tra Cứu"] || "Lỗi"}
                              </span>
                            )}
                          </td>
                          <td style={{ color: "#e4e4e7" }}>{row["Trạng Thái Bay"] || "-"}</td>
                          <td>{row["Số Kiện"] || row["Total PCS"] || "-"}</td>
                          <td>{row["Gross Weight"] || row["Total Gross W."] || "-"}</td>
                          <td style={{ maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {row["Tên Hàng"] || "-"}
                          </td>
                          <td>{row["Thanh lý HQ"] || "-"}</td>
                          <td>{row["Soi chiếu"] || "-"}</td>
                          <td>{row["ORG"] || "-"}</td>
                          <td>{row["DES"] || "-"}</td>
                          <td>{row["Total Vol"] || "-"}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tracer-logs-wrapper">
              {logs.length === 0 ? (
                <div className="log-empty">Chưa có thông tin log...</div>
              ) : (
                logs.map((log, index) => {
                  let cls = "log-line";
                  if (log.includes("❌") || log.includes("⚠️") || log.includes("⛔")) cls += " log-err";
                  if (log.includes("✅") || log.includes("✓")) cls += " log-success";
                  return <div key={index} className={cls}>{log}</div>;
                })
              )}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}