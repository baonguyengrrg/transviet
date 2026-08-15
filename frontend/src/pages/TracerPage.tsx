import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Plane, Key, List, Play, Download, Terminal, Upload } from 'lucide-react';
import { AWBRecord } from "./src/types"

const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || "http://localhost:8000";

export default function TracerPage() {
  const [token, setToken] = useState("");
  const [cookie, setCookie] = useState("");
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [results, setResults] = useState<AWBRecord[]>([]);

  // Tự động load token/cookie mặc định từ backend
  useEffect(() => {
    fetch(`${BACKEND_URL}/api/defaults`)
      .then(res => res.json())
      .then(data => {
        setToken(data.default_token || "");
        setCookie(data.default_cookie || "");
      })
      .catch(() => console.log("Không lấy được defaults từ backend"));
  }, []);

  const addLog = (msg: string) => {
    const ts = new Date().toLocaleTimeString();
    setLogs(prev => [`[${ts}] ${msg}`, ...prev]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsName = wb.SheetNames[0];
        const data: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[wsName], { header: 1 });
        
        // Tìm cột đầu tiên hoặc cột có tên AWB
        const lines: string[] = [];
        for (let i = 0; i < data.length; i++) {
          if (data[i] && data[i][0]) {
            lines.push(String(data[i][0]).trim());
          }
        }
        setInputText(lines.join('\n'));
        addLog(`Đã tải lên ${lines.length} dòng từ file ${file.name}`);
      } catch (err: any) {
        alert("Lỗi đọc file: " + err.message);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleTrace = async () => {
    const list = inputText.split('\n').map(s => s.trim()).filter(Boolean);
    if (list.length === 0) {
      alert("Vui lòng nhập ít nhất 1 mã AWB!");
      return;
    }

    setLoading(true);
    setProgress(0);
    setResults([]);
    setLogs([]);
    addLog(`Khởi động phiên tra cứu với ${list.length} AWB...`);

    try {
      const res = await fetch(`${BACKEND_URL}/api/trace/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          awb_list: list,
          jwt_token: token,
          citrix_cookie: cookie,
        }),
      });

      if (!res.body) throw new Error("Không mở được stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const block of lines) {
          if (block.startsWith("data: ")) {
            const payload = JSON.parse(block.replace("data: ", ""));
            if (payload.type === 'progress') {
              setProgress((payload.current / payload.total) * 100);
              addLog(payload.log);
            } else if (payload.type === 'complete') {
              setResults(payload.results);
              addLog("✅ Đã hoàn tất và nhận toàn bộ dữ liệu bảng.");
            }
          }
        }
      }
    } catch (err: any) {
      addLog(`❌ Lỗi kết nối: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(results);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TCS_Result");
    XLSX.writeFile(wb, `TCS_KetQua_${Date.now()}.xlsx`);
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif', backgroundColor: '#f8fafc' }}>
      
      {/* SIDEBAR */}
      <div style={{ width: '380px', backgroundColor: '#ffffff', borderRight: '1px solid #e2e8f0', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1e40af' }}>
          <Plane size={28} />
          <h2 style={{ margin: 0, fontSize: '20px' }}>TCS AWB Tracer</h2>
        </div>

        {/* Auth Inputs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <label style={{ fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Key size={16} /> Token & Cookie
          </label>
          <textarea
            rows={3}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="JWT Token"
            style={{ width: '100%', fontSize: '11px', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', resize: 'vertical' }}
          />
          <input
            type="text"
            value={cookie}
            onChange={(e) => setCookie(e.target.value)}
            placeholder="Citrix Cookie"
            style={{ width: '100%', fontSize: '11px', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px' }}
          />
        </div>

        {/* Input AWB */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <List size={16} /> Danh sách AWB
          </label>
          
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', color: '#2563eb' }}>
            <Upload size={14} /> Tải file Excel/CSV
            <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} style={{ display: 'none' }} />
          </label>

          <textarea
            rows={10}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Dán mã AWB vào đây (mỗi dòng 1 số)&#10;54210233580&#10;54210233581"
            style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}
          />
        </div>

        <button
          onClick={handleTrace}
          disabled={loading}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            backgroundColor: loading ? '#94a3b8' : '#2563eb',
            color: '#ffffff',
            padding: '12px',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          <Play size={16} /> {loading ? "Đang tra cứu..." : "Bắt đầu tra cứu"}
        </button>
      </div>

      {/* MAIN CONTENT */}
      <div style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Progress Bar */}
        {loading && (
          <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ height: '8px', width: '100%', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', backgroundColor: '#2563eb', transition: 'width 0.3s' }} />
            </div>
            <span style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', display: 'inline-block' }}>Tiến độ: {Math.round(progress)}%</span>
          </div>
        )}

        {/* Results Area */}
        {results.length > 0 && (
          <div style={{ background: '#ffffff', padding: '20px', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px' }}>Kết quả ({results.length} dòng)</h3>
              <button
                onClick={exportExcel}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#16a34a',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                <Download size={16} /> Tải Excel
              </button>
            </div>

            <div style={{ overflowX: 'auto', maxHeight: '420px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', position: 'sticky', top: 0 }}>
                    {Object.keys(results[0]).map((h) => (
                      <th key={h} style={{ padding: '10px', borderBottom: '2px solid #cbd5e1', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      {Object.values(row).map((val, vIdx) => (
                        <td key={vIdx} style={{ padding: '10px', whiteSpace: 'nowrap' }}>{String(val ?? '')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Real-time Logs Console */}
        <div style={{ background: '#0f172a', borderRadius: '8px', padding: '16px', color: '#f8fafc' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px', fontSize: '13px', color: '#94a3b8' }}>
            <Terminal size={16} />
            <span>Console Logs</span>
          </div>
          <div style={{ height: '140px', overflowY: 'auto', fontFamily: 'monospace', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {logs.length === 0 ? <span style={{ color: '#475569' }}>Chưa có log...</span> : logs.map((l, i) => (
              <div key={i} style={{ color: l.includes('❌') ? '#f87171' : l.includes('✅') ? '#4ade80' : '#e2e8f0' }}>{l}</div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}