let socket: WebSocket | null = null;
let reconnectTimeout: number | null = null; 
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 20;

type message = (data: any) => void;
let subscriber: message | null = null;
let isLoading = false;
let isManualClose = false; 

let loadingListener: ((loading: boolean) => void) | null = null;
let onAuthExpired: (() => void) | null = null;

export function subscribeAuth(cb: () => void) {
  onAuthExpired = cb;
}

export function subscribeSocketLoading(cb: (loading: boolean) => void) {
  loadingListener = cb;
  cb(isLoading);
}

export function setLoading(v: boolean) {
  isLoading = v;
  if (loadingListener) loadingListener(v);
}

function onOpen() {
  console.log("WebSocket opened");
  setLoading(false);
  reconnectAttempts = 0; // Reset lại số lần reconnect
  tryReLogin();
}

function onClose(event: CloseEvent) {
  console.log("WebSocket closed", event.code, event.reason);
  
  // Nếu đóng thủ công (logout) thì không reconnect
  if (isManualClose) {
    console.log("Manual close - không reconnect");
    isManualClose = false;
    return;
  }

  // Kiểm tra xem có đang ở trang login/signup không
  const hash = window.location.hash;
  if (hash === "#/login" || hash === "#/signup") {
    console.log("Đang ở trang login/signup - không reconnect");
    return;
  }

  // Kiểm tra có thông tin để relogin không
  const user = localStorage.getItem("username");
  const code = localStorage.getItem("relogin_code");
  
  if (!user || !code) {
    console.log("Không có thông tin relogin - không reconnect");
    return;
  }

  // Giới hạn số lần reconnect
  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    console.error("Đã vượt quá số lần reconnect, chuyển về login");
    localStorage.removeItem("relogin_code");
    localStorage.removeItem("username");
   
    if (onAuthExpired) {
      onAuthExpired();
    }
    return;
  }

  reconnectAttempts++;
  const delay = 100;
  setLoading(true);

  console.log(`Reconnect attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} sau ${delay}ms`);

  // Clear timeout cũ nếu có
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
  }

  reconnectTimeout = setTimeout(() => {
    socket = null;
    getSocket();
  }, delay);
}

function onError(event: Event) {
  console.error("WebSocket error:", event);
  setLoading(false);
}

function onMessage(event: MessageEvent) {
  try {
    const data = JSON.parse(event.data);
    if (subscriber) subscriber(data);
  } catch (e) {
    console.error("Lỗi:", e);
  }
}

function tryReLogin() {
  const path = window.location.pathname;
  if (path === "/login" || path === "/signup") return;

  const user = localStorage.getItem("username");
  const code = localStorage.getItem("relogin_code");
  if (!user || !code) return;

  console.log("Đang thử RE_LOGIN cho user:", {user, code});

  sendJson({
    action: "onchat",
    data: {
      event: "RE_LOGIN",
      data: { user, code },
    },
  });
}

export function getSocket() {
  // Nếu socket đang connecting hoặc đã open thì return luôn
  if (socket && (socket.readyState === WebSocket.CONNECTING || socket.readyState === WebSocket.OPEN)) {
    return socket;
  }

  setLoading(true);

  socket = new WebSocket("wss://chat.longapp.site/chat/chat");

  socket.onopen = onOpen;
  socket.onclose = onClose;
  socket.onerror = onError;
  socket.onmessage = onMessage;

  return socket;
}

export function subscribeMessage(handler: message) {
  subscriber = handler;

  return () => {
    if (subscriber === handler) subscriber = null;
  };
}

export function sendJson(obj: any) {
  const ws = getSocket();
  const payload = JSON.stringify(obj);

  console.log("WS send:", obj);

  if (ws.readyState === WebSocket.OPEN) {
    ws.send(payload);
    return;
  }
  
  if (ws.readyState === WebSocket.CONNECTING) {
    ws.addEventListener(
      "open",
      () => {
        ws.send(payload);
      },
      { once: true }
    );
    return;
  }
  
  console.warn("Socket chưa OPEN, trạng thái:", ws.readyState);
}

// Đóng socket thủ công (khi logout)
export function closeSocket() {
  isManualClose = true; // Đánh dấu là đóng thủ công
  
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
  
  if (socket) {
    socket.close();
    socket = null;
  }
  
  subscriber = null;
  reconnectAttempts = 0;
}