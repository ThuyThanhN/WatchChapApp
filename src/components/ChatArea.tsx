import "../css/ChatArea.css";
import {ImageIcon, Send, Menu, MoreVertical, LogOut, VideoIcon, Mic, Square, Pin, ChevronDown, MoreHorizontal, Sun, Moon,Search} from "lucide-react";
import type { Message } from "../types/Message";
import type { Conversation } from "../types/Conversation";
import { useNavigate } from "react-router-dom";
import { logout } from "../services/userApi";
import { useEffect, useState, useRef } from "react";
import {uploadImage, uploadVideo, uploadVoice, uploadFile, } from "../services/chatApi";
import StickerPicker from "../components/StickerPicker";

type Props = {
  selected: Conversation | null;
  messages: Message[];
  inputText: string;
  setInputText: (v: string) => void;
  handleSend: () => void;
  handleKeyDown: (e: any) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
  getAvatarGradient: (color: string) => string;
  userStatus: boolean | null;
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  onSendImage: (imageUrl: string) => void;
  onSendVideo: (videoUrl: string) => void;
  onSendSticker: (url: string) => void;
  onSendVoice: (url: string) => void;
  onSendFile: (payload: string) => void;
  onStartCall: () => void;
  pinnedIds: string[];
  onTogglePin: (messageId: string) => void;
  renderCallMessage: (content: string, sender: "user" | "other") => string;
  highlightMessageId?: string | null;
  onOpenSearchMessage: () => void; // mở modal tìm kiếm tin nhắn

};

const ChatArea = ({
  selected,
  messages,
  inputText,
  setInputText,
  handleSend,
  handleKeyDown,
  setSidebarOpen,
  getAvatarGradient,
  userStatus,
  onSendImage,
  onSendVideo,
  onSendSticker,
  onSendVoice,
  onSendFile,
  onStartCall,
  pinnedIds,
  onTogglePin,
  renderCallMessage,
  highlightMessageId,
  onOpenSearchMessage,

  }: Props) => {
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [openMediaMenu, setOpenMediaMenu] = useState(false);
  const [showSticker, setShowSticker] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  // Chuyển đổi giao diện sáng/tối
  const toggleTheme = () => {
    const newIsDark = !isDark;
    setIsDark(newIsDark);
    document.body.classList.toggle("dark", newIsDark);
    localStorage.setItem("theme", newIsDark ? "dark" : "light");
  };

  const [openMsgMenuId, setOpenMsgMenuId] = useState<string | null>(null);
  const [openPinnedList, setOpenPinnedList] = useState(false);

  //click ra ngoài đóng menu
  useEffect(() => {
    const onDocClick = () => {
      setOpenMsgMenuId(null);
      setOpenPinnedList(false);
    };

    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  // Kéo xuống cuối danh sách khi có tin nhắn
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Định dạng thời gian
  const formatTime = (ts: number) => {
    const date = new Date(ts);
    const now = new Date();

    const isToday = date.toDateString() === now.toDateString();

    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);

    const isYesterday = date.toDateString() === yesterday.toDateString();

    const time = date.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (isToday) return `Hôm nay ${time}`;
    if (isYesterday) return `Hôm qua ${time}`;

    return `${date.toLocaleDateString("vi-VN")} ${time}`;
  };

  // Gửi ảnh
  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const imageUrl = await uploadImage(file);
    onSendImage(imageUrl);
  };
  

  // Gửi video
  const handleSelectVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const videoUrl = await uploadVideo(file);
    onSendVideo(videoUrl);
  };

  // Gửi file
  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const url = await uploadFile(file); // thêm dòng này
      const payload = `file::${file.name}::${file.size}::${url}`;
      onSendFile(payload);
    } catch (err: any) {
      alert(err?.message || "Upload file lỗi.");
    } finally {
      e.target.value = "";
    }
  };

  //bắt đầu ghi âm
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const mediaRecorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.start();
      setRecording(true);

      console.log("Đang ghi âm...");
    } catch (err) {
      alert("Trình duyệt chưa được cấp quyền micro");
      console.error(err);
    }
  };

  // dừng ghi âm
  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    recorder.onstop = async () => {
      const blob = new Blob(audioChunksRef.current, {
        type: "audio/webm",
      });

      console.log("Ghi xong, size:", blob.size);

      if (blob.size === 0) {
        alert("Không ghi được âm thanh");
        return;
      }

      const voiceUrl = await uploadVoice(blob);
      onSendVoice(voiceUrl);
    };

    recorder.stop();
    setRecording(false);
  };

  // Đăng xuất
  const handleLogout = () => {
    logout();
    localStorage.removeItem("username");
    localStorage.removeItem("relogin_code");
    navigate("/login");
  };

  return (
    <div className="main-content">
      {/* Header */}
      {selected && (
        <header className="chat-header">
          <div className="header-left">
            <button
              className="menu-button"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={20} />
            </button>

            <div className="header-user">
              <div
                className="avatar-small"
                style={{ backgroundImage: getAvatarGradient(selected.color) }}
              >
                {selected.type === 1 ? (
                  <i className="fa-solid fa-users"></i>
                ) : (
                  selected.name[0].toUpperCase()
                )}
              </div>
            </div>

            <div className="header-info">
              <h2>{selected.name}</h2>

              {selected.type === 0 && userStatus !== null && (
                <div className={userStatus ? "user-status online" : "user-status offline"}>
                  {userStatus ? "Đang hoạt động" : "Ngoại tuyến"}
                </div>
              )}
            </div>
          </div>
          <div className="header-right">
            {/* Dark/light */}
            <button
              onClick={toggleTheme}
              className="theme-toggle-btn"
              title={isDark ? "Chế độ sáng" : "Chế độ tối"}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {/* Voice */}
            <button onClick={onStartCall} className="call-btn">
              <i className="fa-solid fa-phone"></i>
            </button>

            <button
              className="logout-button"
              onClick={() => setOpenMenu(!openMenu)}
            >
              <MoreVertical size={20} />
            </button>

            {openMenu && (
                <div className="header-dropdown">
                  {/* Tìm kiếm tin nhắn */}
                  <button
                      onClick={() => {
                        setOpenMenu(false);
                        onOpenSearchMessage();
                      }}
                  >
                    <Search size={16} /> <span>Tìm kiếm tin nhắn</span>
                  </button>

                  {/* Đăng xuất */}
                  <button onClick={handleLogout}>
                    <LogOut size={16} /> <span>Đăng xuất</span>
                  </button>
                </div>
            )}

          </div>
        </header>
      )}
      {selected && pinnedIds.length > 0 && (
          <div className="pinned-wrap" onClick={(e) => e.stopPropagation()}>
            <div className="pinned-bar">
              <div className="pinned-left">
                <div className="pinned-title">Tin nhắn</div>
                <div className="pinned-sub">
                  {(() => {
                    const first = messages.find((m) => m.id === pinnedIds[0]);
                    if (!first) return "";
                    return (!first.type || first.type === "text")
                        ? first.content : first.type === "image"
                        ? "Ảnh" : first.type === "video"
                        ? "Video" : first.type === "file"
                        ? "Tệp" : first.type === "sticker"
                        ? "Sticker" : first.type === "voice"
                        ? "Ghi âm" : "Tin nhắn";
                  })()}
                </div>
              </div>

              <button type="button" className="pinned-countBtn" onClick={(e) => {
                    e.stopPropagation();
                    setOpenPinnedList((v) => !v);
                  }}>
                + {pinnedIds.length} ghim <ChevronDown size={16} />
              </button>
            </div>

            {/* List ghim tin nhắnn */}
            {openPinnedList && (
                <div className="pinned-list">
                  {pinnedIds.map((id) => {
                    const m = messages.find((x) => x.id === id);
                    if (!m) return null;

                    const preview =
                        !m.type || m.type === "text"
                            ? m.content : m.type === "image"
                            ? "Ảnh" : m.type === "video"
                            ? "Video" : m.type === "file"
                            ? "Tệp" : m.type === "sticker"
                            ? "Sticker" : m.type === "voice"
                            ? "Ghi âm" : "Tin nhắn";

                    return (
                        <div
                            key={id}
                            className="pinned-item"
                            onClick={() => {
                              document.getElementById(`msg-${id}`) ?.scrollIntoView({ behavior: "smooth", block: "center" });
                              setOpenPinnedList(false);
                            }}>
                          <div className="pinned-icon">
                            <i className="fa-regular fa-message"></i>
                          </div>

                          <div className="pinned-itemText">
                            <div className="pinned-itemTitle">Tin nhắn</div>
                            <div className="pinned-itemSub">
                              {m.name}: {preview}
                            </div>
                          </div>

                          {/* Bỏ ghim*/}
                          <button
                              type="button"
                              className="pinned-unpinText"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePin(id);
                              }}>
                            Bỏ ghim
                          </button>
                        </div>
                    );
                  })}
                </div>
            )}
          </div>
      )}

      {/* Messages */}
      <div className="messages-area">
        {(!selected || messages.length ===0) && (
            <div className="empty-state">
              <div className="empty-title">Chưa có tin nhắn nào! </div>
              <div className="empty-sub">Hãy bắt đầu đoạn chat</div>
            </div>
        )}
        {messages.map((m, index) => (
            <div
                id={`msg-${m.id}`}
                key={`${m.id}-${index}`}
                className={`message-row ${m.sender} ${highlightMessageId === m.id ? "msg-highlight" : ""}`}
            >
              <div className="message-content">
                <p className="sender-name">
                  {" "}
                  {m.sender === "user" ? "Bạn" : m.name}
                </p>

                <div className={`message-bubble ${m.sender}`}>
                  {m.type === "image" && (
                      <img src={m.content} className="chat-image"/>
                  )}
                  {m.type === "video" && (
                      <video src={m.content} className="chat-video" controls/>
                  )}

                  {m.type === "sticker" && (
                      <img src={m.content} className="sticker-img"/>
                  )}

                  {m.type === "voice" && (
                      <audio controls className="chat-audio">
                        <source src={m.content} type="audio/webm"/>
                      </audio>
                  )}

                  {m.type === "file" &&
                      (() => {
                        const parts = m.content.split("::");
                        const fileName = parts[1] || "file";
                        const url = parts.slice(3).join("::");

                        const handleDownload = async () => {
                          if (!url) return;

                          const res = await fetch(url);
                          if (!res.ok) {
                            alert("Không tải được file (link lỗi).");
                            return;
                          }

                          const blob = await res.blob();
                          const blobUrl = URL.createObjectURL(blob);

                          const a = document.createElement("a");
                          a.href = blobUrl;
                          a.download = fileName; // gợi ý tên file (Save As)
                          document.body.appendChild(a);
                          a.click();
                          a.remove();
                          URL.revokeObjectURL(blobUrl);
                        };

                        return (
                            <div
                                className="file-bubble"
                                onClick={handleDownload}
                                role="button"
                                tabIndex={0}
                            >
                              <div className="file-name">{fileName}</div>
                              <div className="file-meta">Nhấn để tải</div>
                            </div>
                        );
                      })()}

                  {m.type === "call" && (
                      <div className={`call-message ${m.sender}`}>{renderCallMessage(m.content, m.sender)}</div>
                  )}

                  <div className="msgMore" onClick={(e) => e.stopPropagation()}>
                    <button
                        type="button"
                        className="msgMoreBtn"
                        onClick={() => setOpenMsgMenuId((cur) => (cur === m.id ? null : m.id))}
                        title="Tùy chọn"
                    >
                      <MoreHorizontal size={18}/>
                    </button>

                    {openMsgMenuId === m.id && (
                        <div className="msgMenu">
                          <button
                              type="button"
                              className="msgMenuItem"
                              onClick={() => {
                                onTogglePin(m.id);
                                setOpenMsgMenuId(null);
                              }}
                          >
                            <Pin size={16}/>
                            <span>{pinnedIds.includes(m.id) ? "Bỏ ghim" : "Ghim tin nhắn"}</span>
                          </button>
                        </div>
                    )}
                  </div>

                  {(!m.type || m.type === "text") && <p>{m.content}</p>}

                  <span className="message-time">{formatTime(m.timestamp)}</span>
                </div>

              </div>
            </div>
        ))}
        <div ref={bottomRef}/>
      </div>

      {/* Input */}
      <div className="input-area">
        <input
            type="file"
          accept="image/*"
          hidden
          id="imageInput"
          onChange={handleSelectImage}
        />

        <input
          type="file"
          accept="video/*"
          hidden
          id="videoInput"
          onChange={handleSelectVideo}
        />

        <input type="file" hidden id="fileInput" onChange={handleSelectFile} />

        <textarea
          placeholder="Nhập tin nhắn..."
          className="message-input"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
        />

        <div className="media-wrapper">
          <button
            className="attachment-btn"
            onClick={() => setOpenMediaMenu((v) => !v)}
            title="Gửi ảnh hoặc video"
          >
            <ImageIcon size={20} />
          </button>

          {openMediaMenu && (
            <div className="media-menu">
              <button
                onClick={() => {
                  document.getElementById("imageInput")?.click();
                  setOpenMediaMenu(false);
                }}
              >
                <ImageIcon size={18} />
                <span>Ảnh</span>
              </button>

              <button
                onClick={() => {
                  document.getElementById("videoInput")?.click();
                  setOpenMediaMenu(false);
                }}
              >
                <VideoIcon size={18} />
                <span>Video</span>
              </button>
            </div>
          )}
        </div>

        <button
          className="attachment-btn"
          onClick={() => setShowSticker(!showSticker)}
        >
          <i
            className="fa-regular fa-face-laugh-beam"
            style={{ fontSize: "20px" }}
          ></i>
        </button>

        {showSticker && (
          <div className="sticker-popup">
            <StickerPicker
              onSelect={(url) => {
                onSendSticker(url);
                setShowSticker(false);
              }}
            />
          </div>
        )}

        <button
          className="attachment-btn"
          onClick={() => document.getElementById("fileInput")?.click()}
          title="Gửi tệp"
        >
          <i className="fa-solid fa-paperclip"></i>
        </button>

        <button
          className={`attachment-btn ${recording ? "recording" : ""}`}
          onClick={recording ? stopRecording : startRecording}
          title={recording ? "Dừng ghi" : "Ghi âm"}
        >
          {recording ? <Square size={20} /> : <Mic size={20} />}
        </button>

        <button className="send-button" onClick={handleSend}>
          <Send size={20} />
        </button>
      </div>
    </div>
  );
};

export default ChatArea;