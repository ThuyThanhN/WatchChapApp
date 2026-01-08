import { useEffect, useState, useRef } from "react";
import { getSocket, subscribeMessage } from "../services/wsClient";
import {
  sendChatToPeople,
  getUserList,
  getPeopleChatMes,
} from "../services/chatApi";
import {
  createRoom,
  sendChatToRoom,
  joinRoom,
  getRoomChatMes,
} from "../services/roomApi";
import { checkUser, checkUserExist } from "../services/userApi";
import Sidebar from "../components/Sidebar";
import ChatArea from "../components/ChatArea";
import type { Message } from "../types/Message";
import type { Conversation } from "../types/Conversation";
import { ref, set, onValue, remove } from "firebase/database";
import { db } from "../services/firebase";
import VoiceCall from "../components/VoiceCall";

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

  const selectedRef = useRef<Conversation | null>(null);
  const searchKeywordRef = useRef<string>("");

  const [calling, setCalling] = useState(false);
  const [callEnded, setCallEnded] = useState(false);
  const [callChannel, setCallChannel] = useState("");
  const [isIncomingCall, setIsIncomingCall] = useState(false);
  const [incomingCallerName, setIncomingCallerName] = useState("");
  const [currentCall, setCurrentCall] = useState("");
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "_");
  const PIN_KEY = "pinned_messages_v1";

  const convKey = (c: Conversation) => `${c.type}-${c.name}`;

  const [pinnedMap, setPinnedMap] = useState<Record<string, string[]>>(() => {
    try {
      return JSON.parse(localStorage.getItem(PIN_KEY) || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(PIN_KEY, JSON.stringify(pinnedMap));
  }, [pinnedMap]);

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

  const toLocalTime = (time: string) => {
    const date = new Date(time);
    return date.getTime() + 7 * 60 * 60 * 1000;
  };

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

  // Xử lý nhấn Enter để gửi tin nhắn
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const parseMessageType = (mes: string): Message["type"] => {
    if (!mes) return "text";

    if (mes === "Cuộc gọi đã kết thúc") return "call";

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

  // Hàm di chuyển cuộc trò chuyện lên đầu danh sách
  const moveConversationToTop = (name: string, time: number) => {
    setConversations((prev) => {
      const target = prev.find((c) => c.name === name);
      if (!target) return prev;

      const updated = { ...target, lastTime: time };

      return [updated, ...prev.filter((c) => c.name !== name)];
    });
  };

  // Hàm xử lý gửi tin nhắn
  const handleSend = () => {
    if (!inputText.trim() || !selected) return;

    let messageType: Message["type"] = "text";

    if (inputText.startsWith("file::")) {
      messageType = "file";
    } else if (inputText.startsWith("http")) {
      if (inputText.includes("giphy.com")) messageType = "sticker";
      else if (inputText.endsWith(".mp4")) messageType = "video";
      else messageType = "image";
    }

    const newMessage: Message = {
      id: Date.now().toString(),
      sender: "user",
      name: currentUser,
      content: inputText,
      timestamp: Date.now(),
      type: messageType,
    };

    // Hiển thị tin nhắn ngay khi nhấn Enter hoặc nhấn nút gửi
    setMessages((prev) => [...prev, newMessage]);

    // Cập nhật thời gian cuối cùng trong Sidebar
    setConversations((prev) =>
      prev.map((c) =>
        c.name === selected.name ? { ...c, lastTime: Date.now() } : c
      )
    );

    moveConversationToTop(selected.name, Date.now());

    // Gửi tin nhắn lên server
    if (selected.type === 1) {
      sendChatToRoom(selected.name, inputText);
    } else {
      sendChatToPeople(selected.name, inputText);
    }

    setInputText("");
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
    joinRoom(name);
    console.log("Đã gửi yêu cầu tham gia phòng:", name);
  };

  // Gửi ảnh
  const sendImageMessage = (imageUrl: string) => {
    if (!selected) return;

    if (selected.type === 1) {
      sendChatToRoom(selected.name, imageUrl);
    } else {
      sendChatToPeople(selected.name, imageUrl);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "user",
        content: imageUrl,
        timestamp: Date.now(),
        type: "image",
      },
    ]);
  };

  // Gửi video
  const sendVideoMessage = (videoUrl: string) => {
    if (!selected) return;

    if (selected.type === 1) {
      sendChatToRoom(selected.name, videoUrl);
    } else {
      sendChatToPeople(selected.name, videoUrl);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "user",
        content: videoUrl,
        timestamp: Date.now(),
        type: "video",
      },
    ]);
  };

  // Gửi sticker
  const sendSticker = (stickerUrl: string) => {
    if (!selected) return;

    if (selected.type === 1) {
      sendChatToRoom(selected.name, stickerUrl);
    } else {
      sendChatToPeople(selected.name, stickerUrl);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "user",
        content: stickerUrl,
        timestamp: Date.now(),
        type: "sticker",
      },
    ]);
  };

  // Gửi voice
  const sendVoiceMessage = (voiceUrl: string) => {
    if (!selected) return;

    if (selected.type === 1) {
      sendChatToRoom(selected.name, voiceUrl);
    } else {
      sendChatToPeople(selected.name, voiceUrl);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "user",
        content: voiceUrl,
        timestamp: Date.now(),
        type: "voice",
      },
    ]);
  };

  // Gửi file
  const sendFileMessage = (filePayload: string) => {
    if (!selected) return;

    if (selected.type === 1) {
      sendChatToRoom(selected.name, filePayload);
    } else {
      sendChatToPeople(selected.name, filePayload);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "user",
        content: filePayload,
        timestamp: Date.now(),
        type: "file",
      },
    ]);
  };
  // Hàm chấp nhận cuộc gọi
  const handleAcceptCall = () => {
    const callerSafe = safe(incomingCallerName);
    const me = safe(currentUser);

    set(ref(db, `calls/${callerSafe}`), {
      from: incomingCallerName,
      to: currentUser,
      channel: callChannel,
      status: "accepted",
      createdAt: Date.now(),
    });

    remove(ref(db, `calls/${me}`));
    setIsIncomingCall(false);
  };

  // Hàm từ chối cuộc gọi
  const handleRejectCall = () => {
    const callerSafe = safe(incomingCallerName);
    const me = safe(currentUser);

    set(ref(db, `calls/${callerSafe}`), {
      from: incomingCallerName,
      to: currentUser,
      channel: callChannel,
      status: "ended",
      createdAt: Date.now(),
    });

    remove(ref(db, `calls/${me}`));

    setCalling(false);
    setIsIncomingCall(false);
    setCurrentCall(""); // reset
  };

  // Hàm kết thúc cuộc gọi
  const handleEndCall = () => {
    const callMsg = "Cuộc gọi đã kết thúc";
    const me = safe(currentUser);
    const otherPerson = currentCall || selected?.name;

    // Hiện NGAY trên UI
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "user",
        content: callMsg,
        timestamp: Date.now(),
        type: "call",
      },
    ]);

    if (otherPerson) {
      const otherSafe = safe(otherPerson);

      // Gửi thông báo kết thúc đến người kia
      set(ref(db, `calls/${otherSafe}`), {
        from: currentUser,
        to: otherPerson,
        channel: callChannel,
        status: "ended",
        createdAt: Date.now(),
      });
    }

    // Xóa node của mình
    remove(ref(db, `calls/${me}`));

    setCalling(false);
    setIsIncomingCall(false);
    setCurrentCall("");

    if (selected?.type === 0) {
      sendChatToPeople(selected.name, callMsg);
    }
  };

  // Khởi tạo cuộc gọi: tạo channel chung,
  // gửi tín hiệu gọi qua Firebase và mở UI VoiceCall
  const startCall = () => {
    if (!selected) return;

    if (selected.name === currentUser) {
      alert("Bạn không thể gọi cho chính mình!");
      return;
    }

    const from = safe(currentUser);
    const to = safe(selected.name);
    const channel = [from, to].sort().join("_"); // Tạo chanel

    console.log("Debug startCall:", {
      currentUser,
      selectedName: selected.name,
      from,
      to,
      channel,
    });

    set(ref(db, `calls/${to}`), {
      from: currentUser,
      to: selected.name,
      channel,
      status: "calling",
      createdAt: Date.now(),
    });

    setCallChannel(channel); // Lưu kênh cuộc gọi
    setCurrentCall(selected.name); // Lưu tên người nhận
    setIsIncomingCall(false);
    setCalling(true); // mở UI VoiceCall

    console.log(`Đang gọi ${selected.name}...`);
  };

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
    if (!selected) return;

    // Online/offline cho chat cá nhân
    if (selected.type === 0) {
      checkUser(selected.name);
    } else {
      setUserStatus(null); // room thì không có status
    }
  }, [selected]);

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

        const mapped: Message[] = history.map((m: any, index: number) => ({
          id: `${index}`,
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

        const mapped: Message[] = msg.data.map((m: any, index: number) => {
          const isMine = m.to === current.name;

          return {
            id: `${index}`,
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

        setMessages(mapped);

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
        if (!current) return;

        // reload lại lịch sử
        if (current.type === 0) {
          getPeopleChatMes(current.name, 1);
          moveConversationToTop(current.name, Date.now());
        }

        if (current.type === 1) {
          getRoomChatMes(current.name, 1);
          moveConversationToTop(current.name, Date.now());
        }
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

    return () => {
      unsubscribe();
    };
  }, []);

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

  // Voice call
  // Lắng nghe cuộc gọi đến từ Firebase
  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const me = safe(currentUser);
    const callRef = ref(db, `calls/${me}`);

    // Xóa cuộc gọi cũ
    remove(callRef);

    const unsub = onValue(callRef, (snap) => {
      if (!snap.exists()) {
        return;
      }

      const data = snap.val();

      if (!data || !data.channel || !data.from) {
        return;
      }

      // Cuộc gọi đến
      if (data.status === "calling") {
        setCallChannel(data.channel);
        setIncomingCallerName(data.from);
        setCurrentCall(data.from); // Lưu tên người gọi
        setIsIncomingCall(true);
        setCalling(true);
      }

      // Nếu người nhận cuộc gọi click ok
      if (data.status === "accepted") {
        console.log("Cuộc gọi được chấp nhận!");
        setCallChannel(data.channel);
        setIsIncomingCall(false);
        setCalling(true);
        remove(callRef);
      }

      // Cuộc gọi bị kết thúc
      if (data.status === "ended") {
        setCallEnded(true); // báo VoiceCall cleanup
        setTimeout(() => {
          setCalling(false); // sau đó mới unmount UI
          setIsIncomingCall(false);
          setCurrentCall("");
        }, 300);
      }
    });

    return () => {
      console.log("Firebase dừng");
      unsub();
    };
  }, [currentUser]);

  return (
    <div className="chat-container">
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
        onSendImage={sendImageMessage}
        onSendVideo={sendVideoMessage}
        onSendSticker={sendSticker}
        onSendVoice={sendVoiceMessage}
        onSendFile={sendFileMessage}
        onStartCall={startCall}
        pinnedIds={pinnedIds}
        onTogglePin={togglePin}
      />

      {calling && (
        <VoiceCall
          channel={callChannel}
          onEnd={handleEndCall}
          onAccept={handleAcceptCall}
          onReject={handleRejectCall}
          callerName={isIncomingCall ? incomingCallerName : currentCall}
          isIncoming={isIncomingCall}
          ended={callEnded}
        />
      )}
    </div>
  );
};

export default ChatApp;
