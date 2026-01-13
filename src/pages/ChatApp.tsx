import { useEffect, useState, useRef } from "react";
import { getSocket, subscribeMessage } from "../services/wsClient";
import { sendChatToPeople, getUserList, getPeopleChatMes, } from "../services/chatApi";
import { createRoom, joinRoom, getRoomChatMes } from "../services/roomApi";
import { checkUser, checkUserExist } from "../services/userApi";
import Sidebar from "../components/Sidebar";
import ChatArea from "../components/ChatArea";
import type { Message } from "../types/Message";
import type { Conversation } from "../types/Conversation";
import VoiceCall from "../components/VoiceCall";
import { useSendMessage } from "../hooks/useSendMessage";
import { useVoiceCall } from "../hooks/useVoiceCall";
import { showChatToast } from "../utils/chatToast";

const ChatApp = () => {
  const [currentUser, setCurrentUser] = useState(
    localStorage.getItem("username") || ""
  );
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [inputText, setInputText] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userStatus, setUserStatus] = useState<boolean | null>(null);
  const { send } = useSendMessage(selected, currentUser);
  const conversationsRef = useRef<Conversation[]>([]);



  const selectedRef = useRef<Conversation | null>(null);
  const searchKeywordRef = useRef<string>("");

  const callEndedProcessedRef = useRef(false);
  const {calling, callEnded, callChannel, isIncomingCall, incomingCallerName, currentCall, callAction, initialRole, startCall, acceptCall, rejectCall, endCall,} = useVoiceCall(currentUser, selected);

  const PIN_KEY = "pinned_messages_v1";

  const convKey = (c: Conversation) => `${c.type}-${c.name}`;

  const [pinnedMap, setPinnedMap] = useState<Record<string, string[]>>(() => {
    try {
      return JSON.parse(localStorage.getItem(PIN_KEY) || "{}");
    } catch {
      return {};
    }
  });

  // Tạo màu từ tên người dùng
  const colorFromName = (name: string) => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 70%, 55%)`;
  };

  const getAvatarGradient = (hsl: string) =>
    `linear-gradient(135deg, ${hsl}, ${hsl.replace("55%", "80%")})`;

  const sendMessages = (msg: Message | null) => {
    if (!msg) return;
    setMessages((prev) => [...prev, msg]);
  };

  // Gửi sticker
  const handleSendSticker = (content: string) => {
    sendMessages(send("sticker", content));

    // Đẩy cuộc hội thoại lên đầu danh sách khi nhắn tin
    if (selected) {
      moveConversationToTop(selected.name, Date.now());
    }
  };

  // Gửi ảnh
  const handleSendImage = (content: string) => {
    sendMessages(send("image", content));

    // Đẩy cuộc hội thoại lên đầu danh sách khi nhắn tin
    if (selected) {
      moveConversationToTop(selected.name, Date.now());
    }
  };

  // Gửi video
  const handleSendVideo = (content: string) => {
    sendMessages(send("video", content));

    // Đẩy cuộc hội thoại lên đầu danh sách khi nhắn tin
    if (selected) {
      moveConversationToTop(selected.name, Date.now());
    }
  };

  // Gửi voice
  const handleSendVoice = (content: string) => {
    sendMessages(send("voice", content));

    // Đẩy cuộc hội thoại lên đầu danh sách khi nhắn tin
    if (selected) {
      moveConversationToTop(selected.name, Date.now());
    }
  };

  // Gửi file
  const handleSendFile = (content: string) => {
    sendMessages(send("file", content));

    // Đẩy cuộc hội thoại lên đầu danh sách khi nhắn tin
    if (selected) {
      moveConversationToTop(selected.name, Date.now());
    }
  };

  useEffect(() => {
    localStorage.setItem(PIN_KEY, JSON.stringify(pinnedMap));
  }, [pinnedMap]);

  // Ghim tin nhắn
  const togglePin = (messageId: string) => {
    if (!selected) return;

    const key = convKey(selected);

    setPinnedMap((prev) => {
      const list = prev[key] || [];
      const existed = list.includes(messageId);

      const nextList = existed
        ? list.filter((id) => id !== messageId)
        : [messageId, ...list];

      return { ...prev, [key]: nextList };
    });
  };

  const pinnedIds = selected ? pinnedMap[convKey(selected)] || [] : [];

  const toLocalTime = (t: any): number => {
    if (!t) return Date.now();

    const d = new Date(t);
    if (isNaN(d.getTime())) return Date.now();

    // Backend trả UTC → cộng +7h cho VN
    const VN_OFFSET = 7 * 60 * 60 * 1000;
    return d.getTime() + VN_OFFSET;
  };


  // Xử lý nhấn Enter để gửi tin nhắn (type: text)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if (!inputText.trim() || !selected) return;

    sendMessages(send("text", inputText));

    if (selected) {
      moveConversationToTop(selected.name, Date.now());
    }

    setInputText("");
  };

  // Hàm di chuyển cuộc trò chuyện lên đầu danh sách
  const moveConversationToTop = (name: string, time: number) => {
    setConversations((prev) => {
      const target = prev.find((c) => c.name === name);
      if (!target) return prev;

      const updated = { ...target, lastTime: time };
      return [updated, ...prev.filter((c) => c.name !== name)];
    });
  };

  const parseMessageType = (mes: string): Message["type"] => {
    if (!mes) return "text";

    if (mes.startsWith("CALL_")) return "call";

    if (mes.startsWith("file::")) return "file";

    if (!mes.startsWith("http")) return "text";

    if (mes.includes("giphy.com")) return "sticker";

    if (mes.endsWith(".mp4")) return "video";

    if (
      mes.endsWith(".webm") ||
      mes.endsWith(".wav") ||
      mes.endsWith(".mp3") ||
      mes.endsWith(".ogg")
    ) {
      return "voice";
    }

    return "image";
  };

  // Chuẩn hóa chuỗi để tìm kiếm (không phân biệt hoa thường + bỏ dấu)
  const normalize = (s: string) =>
      (s || "")
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .trim();

  // Tìm kiếm tin nhắn trên cache (người + phòng)
  const runMessageSearch = (keyword: string) => {
    const kw = normalize(keyword);
    if (!kw) {
      setSearchResults([]);
      return;
    }

    const convs = conversationsRef.current;
    const results: {
      conversation: Conversation;
      messageId: string;
      senderName: string;
      content: string;
      timestamp: number;
    }[] = [];

    for (const conv of convs) {
      const list = messageCacheRef.current[cacheKey(conv)] || [];

      for (const m of list) {
        const content = m.content || "";
        if (!normalize(content).includes(kw)) continue;

        results.push({
          conversation: conv,
          messageId: m.id,
          senderName: m.sender === "user" ? "Bạn" : (m.name || "Unknown"),
          content,
          timestamp: m.timestamp,
        });
      }
    }

    // mới nhất lên đầu
    results.sort((a, b) => b.timestamp - a.timestamp);
    setSearchResults(results);
  };


  // Xử lý tìm kiếm theo tên user
  const handleSearchUser = (username: string) => {
    const value = username.trim();
    if (!value) return;

    searchKeywordRef.current = value;
    checkUserExist(value);
  };

  // Tạo hoặc mở hội thoại chat cá nhân ở frontend sau khi tìm kiếm user
  const handleStartChat = (username: string) => {
    setConversations((prev) => {
      const existed = prev.find((c) => c.name === username && c.type === 0);

      if (existed) {
        setSelected(existed);
        return prev;
      }

      const newConv: Conversation = {
        name: username,
        type: 0,
        color: colorFromName(username),
      };

      setSelected(newConv);
      return [newConv, ...prev];
    });
  };

  // Tạo phòng
  const handleCreateRoom = (name: string) => {
    createRoom(name);
    console.log("Đã gửi yêu cầu tạo phòng:", name);
  };

  // Tham gia phòng
  const handleJoinRoom = (name: string) => {
    const existed = conversations.find((c) => c.type === 1 && c.name === name);

    if (existed) {
      alert("Bạn đã tham gia phòng này rồi");
      setSelected(existed);
      return;
    }

    joinRoom(name);
    console.log("Đã gửi yêu cầu tham gia phòng:", name);
  };
  // ====== SEARCH MESSAGE (GLOBAL) ======
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState<
      {
        conversation: Conversation;
        messageId: string;
        senderName: string;
        content: string;
        timestamp: number;
      }[]
  >([]);
  const [highlightMessageId, setHighlightMessageId] = useState<string | null>(null);

  // Cache message theo từng cuộc trò chuyện để search global (không cần backend)
  const messageCacheRef = useRef<Record<string, Message[]>>({});
  const cacheKey = (c: Conversation) => `${c.type}-${c.name}`;



  function renderCallMessage(content: string, sender: "user" | "other") {
    switch (content) {
      case "CALL_CALLER_ENDED":
        return sender === "user" ? "Bạn đã hủy" : "Bạn bị nhỡ";

      case "CALL_RECEIVER_REJECTED":
        return sender === "user" ? "Người nhận từ chối" : "Bạn đã từ chối";

      case "CALL_RECEIVER_ACCEPTED":
        return sender === "user" ? "Cuộc gọi đi" : "Cuộc gọi đến";

      case "CALL_RECEIVER_ENDED":
        return "Cuộc gọi đã kết thúc";

      default:
        return "Cuộc gọi";
    }
  }

  // useEffect
  useEffect(() => {
    const username = localStorage.getItem("username");
    console.log("Tài khoản: ", username);

    if (username) {
      setCurrentUser(username);
    }
  }, []);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    if (!selected) return;

    // Online/offline cho chat cá nhân
    if (selected.type === 0) {
      checkUser(selected.name);
    } else {
      setUserStatus(null); // room thì không có status
    }
  }, [selected]);

  useEffect(() => {
    if (!callEnded || !selected) {
      callEndedProcessedRef.current = false;
      return;
    }

    if (callEndedProcessedRef.current) return;
    callEndedProcessedRef.current = true;

    if (initialRole !== "caller") return;

    let callCode = "";

    switch (callAction) {
      case "caller_ended":
        callCode = "CALL_CALLER_ENDED";
        break;

      case "receiver_rejected":
        callCode = "CALL_RECEIVER_REJECTED";
        break;

      case "receiver_accepted":
        callCode = "CALL_RECEIVER_ACCEPTED";
        break;

      case "receiver_ended":
        callCode = "CALL_RECEIVER_ENDED";
        break;

      default:
        return;
    }
    // Ctrl/⌘ + K mở search tin nhắn
    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        const isK = e.key.toLowerCase() === "k";
        if ((e.ctrlKey || e.metaKey) && isK) {
          e.preventDefault();
          setSearchOpen(true);
          setTimeout(() => {
            const el = document.getElementById("message-search-input") as HTMLInputElement | null;
            el?.focus();
          }, 0);
        }
        if (e.key === "Escape") {
          setSearchOpen(false);
        }
      };

      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, []);


    setMessages((prev) => [
      ...prev,
      {
        id: `isLocal-${Date.now()}`,
        sender: "user",
        name: currentUser,
        content: callCode,
        timestamp: Date.now(),
        type: "call",
        isLocal: true,
      },
    ]);

    sendChatToPeople(selected.name, callCode);
    moveConversationToTop(selected.name, Date.now());

    setTimeout(() => {
      callEndedProcessedRef.current = false;
    }, 1000);
  }, [callEnded, callAction, initialRole, selected]);

  useEffect(() => {
    const unsubscribe = subscribeMessage((msg) => {
      console.log("WS message:", msg);

      // RE_LOGIN
      if (msg?.event === "RE_LOGIN") {
        console.log("RE_LOGIN response:", msg);
        if (msg?.status === "success") {
          console.log("RE_LOGIN thành công");

          const newCode = msg?.data?.["RE_LOGIN_CODE"];
          if (newCode) {
            localStorage.setItem("relogin_code", newCode);
          }
          // ReLogin thành công, load lại dsach
          getUserList();
          return;
        }

        console.log("RE_LOGIN thất bại:", msg?.mes);
        localStorage.removeItem("relogin_code");
        localStorage.removeItem("username");
        window.location.href = "/login";
        return;
      }
      // GET_USER_LIST
      // không hiện chính mình trong danh sách
      if (msg.event === "GET_USER_LIST") {
        const users = msg.data
          .filter((u: any) => u.name !== currentUser)
          .map((u: any) => ({
            name: u.name,
            type: u.type,
            color: colorFromName(u.name),
            lastTime: u.actionTime
              ? new Date(u.actionTime).getTime()
              : undefined,
          }));

        setConversations(users);
        setSelected((prev) => prev ?? users[0]);
        return;
      }

      // CREATE_ROOM
      if (msg.event === "CREATE_ROOM") {
        if (msg.status === "success") {
          alert("Tạo phòng thành công!");
          getUserList(); // reload danh sách phòng
        } else {
          alert(msg.mes || "Phòng đã tồn tại");
        }
      }

      // JOIN_ROOM
      if (msg.event === "JOIN_ROOM") {
        if (msg.status === "success") {
          alert("Tham gia phòng thành công!");
          getUserList();
        } else {
          alert(msg.mes || "Đã tham gia phòng hoặc phòng không tồn tại");
        }
      }

      // GET_ROOM_CHAT_MES
      if (msg.event === "GET_ROOM_CHAT_MES") {
        const current = selectedRef.current;
        if (!current || msg.data?.name !== current.name) return;

        const history = msg.data.chatData;
        if (!Array.isArray(history)) return;

        const mapped: Message[] = history.map((m: any) => ({
          id: String(m.id ?? `${m.createAt}-${m.name}-${m.mes}`),
          sender: m.name === currentUser ? "user" : "other",
          name: m.name,
          content: m.mes,
          timestamp: toLocalTime(m.createAt),
          type: parseMessageType(m.mes),
        }));

        // sắp xếp thứ tự tin nhắn
        mapped.sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );

        setMessages(mapped);
        // Cache tin nhắn của phòng để search global
        messageCacheRef.current[cacheKey(current)] = mapped;


        const lastMsg = mapped[mapped.length - 1];
        if (lastMsg) {
          setConversations((prev) =>
            prev.map((c) =>
              c.name === current.name
                ? { ...c, lastTime: lastMsg.timestamp }
                : c
            )
          );
        }
      }

      // GET_PEOPLE_CHAT_MES
      if (msg.event === "GET_PEOPLE_CHAT_MES") {
        const current = selectedRef.current;
        if (!current) return;

        const mapped: Message[] = msg.data.map((m: any) => {
          const isMine = m.to === current.name;

          return {
            id: String(m.id ?? `${m.createAt}-${m.to}-${m.mes}`),
            sender: isMine ? "user" : "other",
            name: isMine ? currentUser : current.name,
            content: m.mes,
            timestamp: toLocalTime(m.createAt),
            type: parseMessageType(m.mes),
          };
        });

        // Sort tin nhắn theo thời gian (từ cũ đến mới)
        mapped.sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );

        setMessages((prev) => {
          const withoutLocal = prev.filter((m) => !m.isLocal);
          return [...withoutLocal, ...mapped];
        });
        // Cache tin nhắn chat cá nhân để search global
        messageCacheRef.current[cacheKey(current)] = mapped;


        const lastMsg = mapped[mapped.length - 1];

        if (lastMsg) {
          setConversations((prev) =>
            prev.map((c) =>
              c.name === current.name
                ? { ...c, lastTime: lastMsg.timestamp }
                : c
            )
          );
        }
      }

    // SEND_CHAT
      if (msg.event === "SEND_CHAT") {
        const current = selectedRef.current;
        if (!msg.data || !current) return;

        const { id, name, to, mes, type, createAt } = msg.data;
        const isMine = name === currentUser;

        const conversationName =
          type === 1
              ? to : isMine
              ? to  : name;              // người nhận

        // Chỉ append tin nhắn khi message thuộc đúng hộp thoại đang mở
        // Room: đang mở đúng room đó
        // Chat cá nhân: đang mở đúng user đó
        const shouldAppend =
          (type === 1 && current.type === 1 && current.name === conversationName) ||
          (type !== 1 && current.name === conversationName);

        if (!shouldAppend) {
          moveConversationToTop(conversationName, toLocalTime(createAt));

          if (!isMine) {
            showChatToast({
              name,
              message: mes,
              conversationName,
              conversations: conversationsRef.current,
              setSelected,
            });
          }

          return;
        }

        const newMsg: Message = {
          id: String(id),
          sender: isMine ? "user" : "other",
          name,
          content: mes,
          timestamp: toLocalTime(createAt),
          type: parseMessageType(mes),
        };

        setMessages((prev) => [...prev, newMsg]);

        // Cache cho conversation đang mở
        const k = cacheKey(current);
        messageCacheRef.current[k] = [...(messageCacheRef.current[k] || []), newMsg];


        moveConversationToTop(conversationName, toLocalTime(createAt));
      }

      // CHECK_USER_ONLINE
      if (msg.event === "CHECK_USER_ONLINE") {
        const isOnline = msg.data.status;
        setUserStatus(isOnline);
      }

      // CHECK_USER_EXIST
      if (msg.event === "CHECK_USER_EXIST") {
        const isExist = msg.data.status;

        if (isExist) {
          handleStartChat(searchKeywordRef.current);
        } else {
          alert("Người dùng không tồn tại");
        }
      }
    });

    getSocket();
    getUserList();

     if (!selected) return;


    if (selected.type === 0) {
      // chat cá nhân
      getPeopleChatMes(selected.name, 1);
    }   
    
    if (selected.type === 1) {
      // Chỉ load khi là phòng
      getRoomChatMes(selected.name, 1);
    }

    return () => {
      unsubscribe();
    };
  }, []);

  const jumpToMessage = (conv: Conversation, messageId: string) => {
    // đóng modal
    setSearchOpen(false);

    // switch conversation
    setSelected(conv);

    // đợi UI load history xong rồi scroll
    setTimeout(() => {
      const el = document.getElementById(`msg-${messageId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setHighlightMessageId(messageId);

        // tự tắt highlight sau 2.5s
        setTimeout(() => setHighlightMessageId(null), 2500);
      }
    }, 450);
  };
  const openSearchFromMenu = () => {
    setSearchOpen(true);
    // focus input search nếu bạn có id="message-search-input" trong modal
    setTimeout(() => {
      const el = document.getElementById("message-search-input") as HTMLInputElement | null;
      el?.focus();
    }, 0);
  };



  // Load lịch sử chọn phòng
  useEffect(() => {
    if (!selected) return;

    setMessages([]); // clear UI cũ

    if (selected.type === 0) {
      // chat cá nhân
      getPeopleChatMes(selected.name, 1);
    }
    if (selected.type === 1) {
      // Chỉ load khi là phòng
      getRoomChatMes(selected.name, 1);
    }
  }, [selected]);


  return (
    <div className="chat-container">

      {/* ====== Modal Search Message (inline, no new file) ====== */}
      {searchOpen && (
          <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,.35)",
                zIndex: 9999,
              }}
              onClick={() => setSearchOpen(false)}
          >
            <div
                style={{
                  width: "min(860px, calc(100% - 24px))",
                  maxHeight: "80vh",
                  background: "white",
                  borderRadius: 14,
                  boxShadow: "0 20px 60px rgba(0,0,0,.25)",
                  position: "absolute",
                  top: "10%",
                  left: "50%",
                  transform: "translateX(-50%)",
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                }}
                onClick={(e) => e.stopPropagation()}
            >
              <div
                  style={{
                    padding: "12px 14px",
                    borderBottom: "1px solid rgba(0,0,0,.08)",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
              >
                <div style={{ fontWeight: 700 }}>Tìm kiếm tin nhắn</div>

                <input
                    id="message-search-input"
                    value={searchKeyword}
                    onChange={(e) => {
                      const v = e.target.value;
                      setSearchKeyword(v);

                      // debounce 200ms cho mượt
                      (window as any).__msT && clearTimeout((window as any).__msT);
                      (window as any).__msT = setTimeout(() => runMessageSearch(v), 200);
                    }}
                    placeholder="Nhập từ khóa (cả người + phòng)..."
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: "1px solid rgba(0,0,0,.15)",
                      outline: "none",
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") runMessageSearch(searchKeyword);
                    }}
                />

                <button
                    onClick={() => setSearchOpen(false)}
                    style={{
                      border: "none",
                      background: "transparent",
                      fontSize: 22,
                      cursor: "pointer",
                      lineHeight: 1,
                    }}
                    title="Đóng"
                >
                  ×
                </button>
              </div>

              <div style={{ padding: "10px 14px", fontSize: 13, opacity: 0.75 }}>
                Tip: Ctrl/⌘ + K để mở. Nhấn Enter để search nhanh.
                <span style={{ marginLeft: 12 }}>{searchResults.length} kết quả</span>
              </div>

              <div style={{ padding: 8, overflow: "auto" }}>
                {searchResults.length === 0 && (
                    <div style={{ padding: 14, opacity: 0.7 }}>
                      Không có kết quả. Lưu ý: search dựa trên các cuộc trò chuyện đã load lịch sử.
                    </div>
                )}

                {searchResults.slice(0, 80).map((r, idx) => (
                    <div
                        key={`${r.conversation.type}-${r.conversation.name}-${r.messageId}-${idx}`}
                        onClick={() => jumpToMessage(r.conversation, r.messageId)}
                        style={{
                          padding: "10px 12px",
                          borderRadius: 10,
                          cursor: "pointer",
                        }}
                        onMouseEnter={(e) => {
                          (e.currentTarget.style.background = "rgba(0,0,0,.04)");
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget.style.background = "transparent");
                        }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                        <div style={{ minWidth: 0 }}>
                      <span
                          style={{
                            fontSize: 12,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "rgba(0,0,0,.08)",
                            marginRight: 8,
                          }}
                      >
                        {r.conversation.type === 1 ? "Phòng" : "Người"}
                      </span>
                          <strong style={{ whiteSpace: "nowrap" }}>{r.conversation.name}</strong>
                        </div>

                        <div style={{ fontSize: 12, opacity: 0.7, whiteSpace: "nowrap" }}>
                          {new Date(r.timestamp).toLocaleString("vi-VN")}
                        </div>
                      </div>

                      <div style={{ marginTop: 6, fontSize: 14, lineHeight: 1.35 }}>
                        <strong>{r.senderName}</strong>: {r.content}
                      </div>
                    </div>
                ))}
              </div>
            </div>
          </div>
      )}

      <div
        className={`sidebar-overlay ${sidebarOpen ? "active" : ""}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <Sidebar
        conversations={conversations}
        selected={selected}
        setSelected={setSelected}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        getAvatarGradient={getAvatarGradient}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onSearchUser={handleSearchUser}
        onStartChat={handleStartChat}
      />

      {/* Khu vực chat */}
      <ChatArea
        selected={selected}
        messages={messages}
        setMessages={setMessages}
        inputText={inputText}
        setInputText={setInputText}
        handleSend={handleSend}
        handleKeyDown={handleKeyDown}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        getAvatarGradient={getAvatarGradient}
        userStatus={userStatus}
        onSendImage={handleSendImage}
        onSendVideo={handleSendVideo}
        onSendSticker={handleSendSticker}
        onSendVoice={handleSendVoice}
        onSendFile={handleSendFile}
        onStartCall={startCall}
        pinnedIds={pinnedIds}
        onTogglePin={togglePin}
        renderCallMessage={renderCallMessage}
        highlightMessageId={highlightMessageId}
        onOpenSearchMessage={openSearchFromMenu}
      />

      {(calling || initialRole === "caller") && (
        <VoiceCall
          channel={callChannel}
          onEnd={endCall}
          onAccept={acceptCall}
          onReject={rejectCall}
          callerName={isIncomingCall ? incomingCallerName : currentCall}
          isIncoming={isIncomingCall}
          ended={callEnded}
        />
      )}
    </div>
  );
};

export default ChatApp;
