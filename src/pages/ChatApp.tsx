import { useEffect, useState, useRef } from "react";
import { getSocket, subscribeMessage } from "../services/wsClient";
import { sendChatToPeople, getUserList, getPeopleChatMes,} from "../services/chatApi";
import { createRoom, sendChatToRoom, joinRoom, getRoomChatMes, } from "../services/roomApi";
import { checkUser, checkUserExist } from "../services/userApi";
import Sidebar from "../components/Sidebar";
import ChatArea from "../components/ChatArea";
import type { Message } from "../types/Message";
import type { Conversation } from "../types/Conversation";

const CURRENT_USER = localStorage.getItem("username") || "";

const ChatApp = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [inputText, setInputText] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userStatus, setUserStatus] = useState<boolean | null>(null);

  const selectedRef = useRef<Conversation | null>(null);
  const searchKeywordRef = useRef<string>("");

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

  // Hàm xử lý gửi tin nhắn
  const handleSend = () => {
    if (!inputText.trim() || !selected) return;

    // const newMessage: Message = {
    //   id: Date.now().toString(),
    //   sender: "user",
    //   name: CURRENT_USER,
    //   content: inputText,
    //   timestamp: new Date().toISOString(),
    //   type: inputText.startsWith("http") ? (inputText.includes(".mp4") ? "video" : "image") : "text",

    // };

    let messageType: Message["type"] = "text";

    if (inputText.startsWith("http")) {
      if (inputText.includes("giphy.com")) {
        messageType = "sticker";
      } else if (inputText.endsWith(".mp4")) {
        messageType = "video";
      } else {
        messageType = "image";
      }
    }

    const newMessage: Message = {
      id: Date.now().toString(),
      sender: "user",
      name: CURRENT_USER,
      content: inputText,
      timestamp: Date.now(),
      type: messageType,
    };

    // Hiển thị tin nhắn ngay khi nhấn Enter hoặc nhấn nút gửi
    setMessages((prev) => [...prev, newMessage]);

    // Gửi tin nhắn lên server
    if (selected.type === 1) {
      sendChatToRoom(selected.name, inputText);
    } else {
      sendChatToPeople(selected.name, inputText);
    }

    setInputText("");
  };

  // Gộp conversation
  const mergeConversations = (
    feList: Conversation[],
    beList: Conversation[]
  ) => {
    const map = new Map<string, Conversation>();

    feList.forEach((c) => {
      map.set(`${c.type}-${c.name}`, c);
    });

    beList.forEach((c) => {
      const key = `${c.type}-${c.name}`;
      if (!map.has(key)) {
        map.set(key, c);
      }
    });

    return Array.from(map.values());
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

  // ------- useEffect -----------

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
    getSocket();

    // Lấy danh sách người dùng
    getUserList();

    subscribeMessage((msg) => {
      console.log("WS message:", msg);

      // RE_LOGIN
      if (msg?.event === "RE_LOGIN") {
        if (msg?.status === "success") {
          console.log("RE_LOGIN thành công");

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
      if (msg.event === "GET_USER_LIST") {
        const users = msg.data.map((u: any) => ({
          name: u.name,
          type: u.type,
          color: colorFromName(u.name),
        }));

        setConversations((prev) => mergeConversations(prev, users));

        setSelected((prev) => {
          // nếu chọn hội thoại nào đó thì giữ nguyên lựa chọn
          if (prev) {
            const existed = users.find((u: any) => u.name === prev.name);
            if (existed) return existed;
          }

          // nếu chưa có chọn hội thoại nào thì chọn room/user đầu tiên
          return users.length > 0 ? users[0] : null;
        });
        if (!selectedRef.current && users.length > 0) {
          setSelected(users[0]);
        }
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

      // JOIN_ROOM thành công
      if (msg.event === "JOIN_ROOM" && msg.status === "success") {
        getUserList();
      }

      // JOIN_ROOM thất bại
      if (msg.event === "JOIN_ROOM" && msg.status === "error") {
        alert(msg.mes);
      }

      // GET_ROOM_CHAT_MES
      if (msg.event === "GET_ROOM_CHAT_MES") {
        const current = selectedRef.current;
        if (!current) return;
        if (msg.data?.name !== current.name) return;

        const history = msg.data.chatData;
        if (!Array.isArray(history)) return;

        // const mapped: Message[] = history.map((m: any, index: number) => ({
        //   id: `${index}`,
        //   sender: m.name === CURRENT_USER ? "user" : "other",
        //   name: m.name,
        //   content: m.mes,
        //   timestamp: m.createAt,
        //   type: m.mes.startsWith("http")
        //     ? m.mes.includes(".mp4")
        //       ? "video"
        //       : "image"
        //     : "text",
        // }));

        const mapped: Message[] = history.map((m: any, index: number) => {
          let type: Message["type"] = "text";

          if (m.mes?.startsWith("http")) {
            if (m.mes.includes("giphy.com")) {
              type = "sticker";
            } else if (m.mes.endsWith(".mp4")) {
              type = "video";
            } else {
              type = "image";
            }
          }

          return {
            id: `${index}`,
            sender: m.name === CURRENT_USER ? "user" : "other",
            name: m.name,
            content: m.mes,
            timestamp: toLocalTime(m.createAt),
            type,
          };
        });

        setMessages(mapped);
      }

      // GET_PEOPLE_CHAT_MES
      if (msg.event === "GET_PEOPLE_CHAT_MES") {
        const current = selectedRef.current;
        if (!current) return;

        const me = localStorage.getItem("username");

        // const mapped: Message[] = msg.data.map((m: any, index: number) => {
        //   const isMine = m.to === current.name;

        //   return {
        //     id: `${index}`,
        //     sender: isMine ? "user" : "other",
        //     name: isMine ? me! : current.name,
        //     content: m.mes,
        //     timestamp: m.createAt,
        //     type: m.mes.startsWith("http")
        //       ? m.mes.includes(".mp4")
        //         ? "video"
        //         : "image"
        //       : "text",
        //   };
        // });

        const mapped: Message[] = msg.data.map((m: any, index: number) => {
          const isMine = m.to === current.name;

          let type: Message["type"] = "text";

          if (m.mes?.startsWith("http")) {
            if (m.mes.includes("giphy.com")) {
              type = "sticker";
            } else if (m.mes.endsWith(".mp4")) {
              type = "video";
            } else if (
                m.mes.endsWith(".webm") ||
                m.mes.endsWith(".wav") ||
                m.mes.endsWith(".mp3")
            ) {
              type = "voice";
            } else {
              type = "image";
            }
          }


          return {
            id: `${index}`,
            sender: isMine ? "user" : "other",
            name: isMine ? me! : current.name,
            content: m.mes,
            timestamp: toLocalTime(m.createAt),
            type,
          };
        });

        // Sort tin nhắn theo thời gian (từ cũ đến mới)
        mapped.sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );

        setMessages(mapped);
      }

      // SEND_CHAT
      if (msg.event === "SEND_CHAT") {
        const current = selectedRef.current;
        if (!current) return;

        // reload lại lịch sử
        if (current.type === 0) {
          getPeopleChatMes(current.name, 1);
        }

        if (current.type === 1) {
          getRoomChatMes(current.name, 1);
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
      />
    </div>
  );
};

export default ChatApp;
