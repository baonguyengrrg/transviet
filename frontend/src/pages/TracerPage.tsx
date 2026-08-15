import React, { useState, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import { 
  Play, 
  Square, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  RefreshCw,
  Terminal,
  FileSpreadsheet,
  Table as TableIcon
} from "lucide-react";

import { AWBRecord } from "../types";
import "./TracerPage.css";

const BACKEND_URL = 
  (import.meta as any).env?.VITE_BACKEND_URL || 
  (window.location.hostname === "localhost" 
    ? "http://localhost:8000" 
    : "https://transviet.onrender.com");

export default function TracerPage() {
  const [jwtToken, setJwtToken] = useState("");
  const [citrixCookie, setCitrixCookie] = useState("");
  const [rawAwbInput, setRawAwbInput] = useState("54210233580\n54210233581");
  const [isTracing, setIsTracing] = useState(false);
  const [records, setRecords] = useState<AWBRecord[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"table" | "logs">("table");

  const abortControllerRef = useRef<AbortController | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/defaults`)
      .then((res) => res.json())
      .then((data) => {
        if (data.jwt_token) setJwtToken(data.jwt_token);
        if (data.citrix_cookie) setCitrixCookie(data.citrix_cookie);
        addLog("Đã nạp thông số mặc định từ hệ thống.");
      })
      .catch(() => {
        addLog("Sử dụng thông số cấu hình thủ công.");
      });
  }, []);

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, `[${time}] ${msg}`]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });

        const extractedAwbs: string[] = [];
        data.forEach((row) => {
          if (Array.isArray(row)) {
            row.forEach((cell) => {
              const val = String(cell || "").trim();
              if (/^\d{11}$/.test(val) || /^\d{3}-\d{8}$/.test(val)) {
                extractedAwbs.push(val.replace("-", ""));
              }
            });
          }
        });

        if (extractedAwbs.length > 0) {
          setRawAwbInput(extractedAwbs.join("\n"));
          addLog(`Đã tải ${extractedAwbs.length} mã AWB từ file.`);
        } else {
          addLog("Không tìm thấy mã AWB hợp lệ (11 chữ số) trong file.");
        }
      } catch (err: any) {
        addLog(`Lỗi đọc file: ${err.message}`);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleStartTrace = async () => {
    const awbList = rawAwbInput
      .split("\n")
      .map((s) => s.trim().replace("-", ""))
      .filter((s) => s.length > 0);

    if (awbList.length === 0) {
      alert("Vui lòng nhập ít nhất một mã AWB!");
      return;
    }

    setIsTracing(true);
    setRecords([]);
    addLog(`Bắt đầu xử lý ${awbList.length} vận đơn...`);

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
          token: jwtToken.trim(),
          citrix_cookie: citrixCookie.trim(),
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`Mã lỗi HTTP: ${response.status}`);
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
              addLog("Hoàn tất tiến trình tra cứu.");
              continue;
            }

            try {
              const data = JSON.parse(payloadStr);
              setRecords((prev) => {
                const idx = prev.findIndex((r) => r.awb === data.awb);
                if (idx >= 0) {
                  const updated = [...prev];
                  updated[idx] = { ...updated[idx], ...data };
                  return updated;
                }
                return [...prev, data];
              });

              if (data.status === "Error") {
                addLog(`⚠️ [${data.awb}] ${data.error_message || "Lỗi xử lý"}`);
              } else {
                addLog(`✓ [${data.awb}] Đã nhận: ${data.pieces || 0} pcs / ${data.weight || 0} kg`);
              }
            } catch {
              // Bỏ qua gói tin hỏng
            }
          }
        }
      }
    } catch (err: any) {
      if (err.name === "AbortError") {
        addLog("Tiến trình đã được dừng bởi người dùng.");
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

  const handleExportExcel = () => {
    if (records.length === 0) return;

    const exportData = records.map((r, idx) => ({
      STT: idx + 1,
      "Mã AWB": r.awb,
      "Trạng thái": r.status,
      "Số kiện": r.pieces || "",
      "Trọng lượng (kg)": r.weight || "",
      "Chuyến bay": r.flight || "",
      "Ngày bay": r.flight_date || "",
      "Số HAWB": r.hawb_count || 0,
      "Ghi chú": r.error_message || "",
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "AWB_Data");
    XLSX.writeFile(wb, `AWB_Report_${Date.now()}.xlsx`);
    addLog("Đã tạo file báo cáo Excel.");
  };

  return (
    <div className="tracer-root">
      {/* SIDEBAR TRÁI */}
      <aside className="tracer-sidebar">
        <div className="tracer-brand">
          <span className="tracer-logo-badge">TCS</span>
          <div>
            <h1 className="tracer-title">AWB Tracer</h1>
            <p className="tracer-subtitle">Gateway Tra Cứu Tự Động</p>
          </div>
        </div>

        <div className="tracer-form-group">
          <label className="tracer-label">JWT Token</label>
          <textarea
            value={jwtToken}
            onChange={(e) => setJwtToken(e.target.value)}
            placeholder="Dán Token..."
            rows={2}
            className="tracer-textarea"
          />
        </div>

        <div className="tracer-form-group">
          <label className="tracer-label">Citrix Cookie</label>
          <input
            type="text"
            value={citrixCookie}
            onChange={(e) => setCitrixCookie(e.target.value)}
            placeholder="Dán Cookie..."
            className="tracer-input"
          />
        </div>

        <div className="tracer-form-group" style={{ flex: 1 }}>
          <div className="tracer-label">
            <span>Danh sách AWB</span>
            <label className="tracer-file-btn">
              <Upload size={12} /> Nạp Excel
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} style={{ display: "none" }} />
            </label>
          </div>
          <textarea
            value={rawAwbInput}
            onChange={(e) => setRawAwbInput(e.target.value)}
            placeholder="Mỗi dòng 1 mã AWB..."
            className="tracer-textarea"
            style={{ flex: 1, resize: "none" }}
          />
        </div>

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
            <FileSpreadsheet size={13} /> Xuất Excel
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
              <TableIcon size={13} /> Kết quả ({records.length})
            </button>
            <button
              onClick={() => setActiveTab("logs")}
              className={`tracer-tab-btn ${activeTab === "logs" ? "active" : ""}`}
            >
              <Terminal size={13} /> Console Logs ({logs.length})
            </button>
          </div>

          {isTracing && (
            <div className="tracer-status-badge">
              <RefreshCw size={13} className="spin" /> Đang nhận luồng dữ liệu...
            </div>
          )}
        </header>

        <div className="tracer-content-container">
          {activeTab === "table" ? (
            <div className="tracer-table-wrapper">
              <table className="tracer-table">
                <thead>
                  <tr>
                    <th style={{ width: "45px", textAlign: "center" }}>STT</th>
                    <th>Mã AWB</th>
                    <th>Trạng thái</th>
                    <th>Số kiện</th>
                    <th>Trọng lượng</th>
                    <th>Chuyến bay</th>
                    <th>Ngày bay</th>
                    <th>Số HAWB</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="tracer-empty-cell">
                        Chưa có dữ liệu. Hãy nhập mã và bấm "Bắt đầu tra cứu".
                      </td>
                    </tr>
                  ) : (
                    records.map((row, idx) => (
                      <tr key={row.awb || idx}>
                        <td style={{ textAlign: "center", color: "#52525b" }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600, color: "#fafafa" }}>{row.awb}</td>
                        <td>
                          {row.status === "Success" ? (
                            <span className="status-tag success">
                              <CheckCircle2 size={10} /> Thành công
                            </span>
                          ) : row.status === "Error" ? (
                            <span className="status-tag error">
                              <AlertCircle size={10} /> Lỗi
                            </span>
                          ) : (
                            <span className="status-tag pending">
                              <Clock size={10} /> Chờ
                            </span>
                          )}
                        </td>
                        <td>{row.pieces ?? "-"}</td>
                        <td>{row.weight ? `${row.weight} kg` : "-"}</td>
                        <td>{row.flight ?? "-"}</td>
                        <td>{row.flight_date ?? "-"}</td>
                        <td>{row.hawb_count ?? 0}</td>
                        <td style={{ color: "#71717a", fontSize: "0.7rem" }}>
                          {row.error_message || "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tracer-logs-wrapper">
              {logs.length === 0 ? (
                <div className="log-empty">Chưa có log...</div>
              ) : (
                logs.map((log, index) => {
                  let cls = "log-line";
                  if (log.includes("❌") || log.includes("⚠️")) cls += " log-err";
                  if (log.includes("✓") || log.includes("Hoàn tất")) cls += " log-success";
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