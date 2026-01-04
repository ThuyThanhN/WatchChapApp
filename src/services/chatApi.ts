import { sendJson } from "./wsClient";

// Lấy danh sách người dùng chat
export function getUserList() {
  sendJson({
    action: "onchat",
    data: {
      event: "GET_USER_LIST",
    },
  });
}

// Gửi tin nhắn đến 1 người (type = "people")
export function sendChatToPeople(to: string, mes: string) {
  sendJson({
    action: "onchat",
    data: {
      event: "SEND_CHAT",
      data: {
        type: "people",
        to,
        mes,
      },
    },
  });
}

// Lấy lịch sử tin nhắn riêng
export function getPeopleChatMes(name: string, page = 1) {
  sendJson({
    action: "onchat",
    data: {
      event: "GET_PEOPLE_CHAT_MES",
      data: {
        name: name,
        page: page,
      },
    },
  });
}

// Gửi ảnh
export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", "upload_image");
  form.append("cloud_name", "dhfjendel");

  const res = await fetch(
      "https://api.cloudinary.com/v1_1/dhfjendel/image/upload",
      {
        method: "POST",
        body: form,
      }
  );

  const data = await res.json();

  return data.secure_url;
}

// gửi video
export async function uploadVideo(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", "upload_video");
  form.append("cloud_name", "dhfjendel");

  const res = await fetch(
      "https://api.cloudinary.com/v1_1/dhfjendel/video/upload",
      {
        method: "POST",
        body: form,
      }
  );

  const data = await res.json();
  return data.secure_url;
}

// Gửi ghi âm
export async function uploadVoice(blob: Blob): Promise<string> {
  const form = new FormData();
  form.append("file", blob);
  form.append("upload_preset", "upload_video");
  form.append("cloud_name", "dhfjendel");

  const res = await fetch(
      "https://api.cloudinary.com/v1_1/dhfjendel/video/upload",
      {
        method: "POST",
        body: form,
      }
  );

  const data = await res.json();
  return data.secure_url;
}

// Upload tệp
export async function uploadFile(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", "upload_video");

  const res = await fetch(
      "https://api.cloudinary.com/v1_1/dhfjendel/auto/upload",
      { method: "POST", body: form }
  );

  const data = await res.json();
  console.log("uploadFile response:", data);

  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || `Upload file lỗi (status ${res.status})`);
  }

  return data.secure_url;
}





