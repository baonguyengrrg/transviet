import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, ArrowUp, Loader2, Paperclip, FileText } from 'lucide-react';
import './ChatWidget.css';

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  fileName?: string;
}

interface AttachedFile {
  name: string;
  mimeType: string;
  base64Data: string;
}

export const ChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [input, setInput] = useState<string>('');
  const [file, setFile] = useState<AttachedFile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Xin chào! Tôi có thể hỗ trợ bạn tra cứu lộ trình hoặc phân tích tài liệu/hình ảnh đính kèm.',
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (selectedFile.size > 10 * 1024 * 1024) {
      alert('Vui lòng chọn file dung lượng nhỏ hơn 10MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64String = (reader.result as string).split(',')[1];
      setFile({
        name: selectedFile.name,
        mimeType: selectedFile.type || 'application/octet-stream',
        base64Data: base64String,
      });
    };
    reader.readAsDataURL(selectedFile);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const userText = input.trim();
    if ((!userText && !file) || isLoading) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: userText || (file ? `Đã gửi tài liệu: ${file.name}` : ''),
      fileName: file?.name,
    };

    setMessages((prev) => [...prev, userMsg]);
    const payloadFile = file
      ? { name: file.name, mime_type: file.mimeType, data: file.base64Data }
      : null;

    setInput('');
    setFile(null);
    setIsLoading(true);

    try {
      const response = await fetch('https://transviet.onrender.com/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          file: payloadFile,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }

      const data = await response.json();
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'bot',
          text: data.reply || 'Không có phản hồi từ máy chủ.',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'bot',
          text: 'Không thể kết nối với máy chủ. Vui lòng thử lại sau.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="chat-float-btn"
          aria-label="Open Chat"
        >
          <MessageSquare size={22} strokeWidth={2.2} />
        </button>
      )}

      {isOpen && (
        <div className="chat-window">
          {/* Header */}
          <div className="chat-header">
            <div className="chat-header-info">
              <div>
                <div className="chat-header-title">Trợ lý Logistics</div>
                <div className="chat-header-status">
                  <span className="chat-status-dot" /> Sẵn sàng hỗ trợ
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="chat-close-btn"
              aria-label="Close"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>

          {/* Body: Messages List */}
          <div className="chat-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`chat-msg ${msg.sender}`}>
                {msg.fileName && (
                  <div className="chat-file-tag">
                    <FileText size={12} />
                    <span>{msg.fileName}</span>
                  </div>
                )}
                {msg.text}
              </div>
            ))}
            {isLoading && (
              <div className="chat-msg bot" style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#86868b' }}>
                <Loader2 size={14} className="animate-spin" /> Đang xử lý dữ liệu...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Attachment Preview Chip */}
          {file && (
            <div className="chat-attachment-preview">
              <div className="chat-attachment-chip">
                <FileText size={13} />
                <span className="truncate max-w-[180px]">{file.name}</span>
                <button type="button" onClick={() => setFile(null)}>
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {/* Footer: Input Form */}
          <form onSubmit={handleSendMessage} className="chat-input-area">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="application/pdf,image/*,text/*"
              style={{ display: 'none' }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="chat-attach-btn"
              title="Đính kèm tài liệu"
            >
              <Paperclip size={18} />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập nội dung cần tra cứu..."
              className="chat-input"
            />

            <button
              type="submit"
              disabled={(!input.trim() && !file) || isLoading}
              className="chat-send-btn"
              aria-label="Send"
            >
              <ArrowUp size={18} strokeWidth={2.5} />
            </button>
          </form>
        </div>
      )}
    </>
  );
};

export default ChatWidget;