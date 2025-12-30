import "../css/ChatArea.css";
import {
  ImageIcon,
  Send,
  Menu,
  MoreVertical,
  LogOut,
  VideoIcon,
} from "lucide-react";
import type { Message } from "../types/Message";
import type { Conversation } from "../types/Conversation";
import { useNavigate } from "react-router-dom";
import { logout } from "../services/userApi";
import { useEffect, useState, useRef } from "react";
import {uploadImage, uploadVideo} from "../services/chatApi";

// ✅ Code mới phần trượt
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
}: Props) => {
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [openMediaMenu, setOpenMediaMenu] = useState(false);

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const imageUrl = await uploadImage(file);

    onSendImage(imageUrl);
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  const handleSelectVideo = async (
      e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const videoUrl = await uploadVideo(file);
    onSendVideo(videoUrl);
  };


  const handleLogout = () => {
    // 1. Gửi logout lên server
    logout();

    // 2. Clear localStorage
    localStorage.removeItem("username");
    localStorage.removeItem("relogin_code");

    // 3. Quay về trang login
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
              {/* Tên user hoặc nhóm */}
              <h2>{selected.name}</h2>
              {/* Trạng thái người dùng */}
              {selected?.type === 0 && userStatus !== null && (
                <div
                  className={
                    userStatus ? "user-status online" : "user-status offline"
                  }
                >
                  {userStatus ? "Đang hoạt động" : "Ngoại tuyến"}
                </div>
              )}
            </div>
          </div>
          <div className="header-right">
            <button
              className="menu-button"
              onClick={() => setOpenMenu(!openMenu)}
            >
              <MoreVertical size={20} />
            </button>

            {openMenu && (
              <div className="header-dropdown">
                <button onClick={handleLogout}>
                  <LogOut size={16} />
                  <span>Đăng xuất</span>
                </button>
              </div>
            )}
          </div>
        </header>
      )}

      {/* Messages */}
      <div className="messages-area">
        {messages.map((m) => (
          <div key={m.id} className={`message-row ${m.sender}`}>
            <div className="message-content">
              <p className="sender-name">
                {m.sender === "user" ? "Bạn" : m.name}
              </p>

              <div className={`message-bubble ${m.sender}`}>
                {/* Nếu là ảnh thì render <img> */}
                {m.type === "image" && (
                    <img src={m.content} className="chat-image" />
                )}

                {m.type === "video" && (
                    <video
                        src={m.content}
                        className="chat-video"
                        controls
                    />
                )}

                {(!m.type || m.type === "text") && <p>{m.content}</p>}

                <span className="message-time">{m.timestamp}</span>
              </div>
            </div>
          </div>
        ))}
          <div ref={bottomRef} />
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
            <ImageIcon size={20}/>
          </button>

          {openMediaMenu && (
              <div className="media-menu">
                <button
                    onClick={() => {
                      document.getElementById("imageInput")?.click();
                      setOpenMediaMenu(false);
                    }}
                >
                  <ImageIcon size={18}/>
                  <span>Ảnh</span>
                </button>

                <button
                    onClick={() => {
                      document.getElementById("videoInput")?.click();
                      setOpenMediaMenu(false);
                    }}
                >
                  <VideoIcon size={18}/>
                  <span>Video</span>
                </button>
              </div>
          )}
        </div>


        <button className="send-button" onClick={handleSend}>
          <Send size={20} />
        </button>
      </div>
    </div>
  );
};

export default ChatArea;
