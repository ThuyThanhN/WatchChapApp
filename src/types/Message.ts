export type Message = {
  id: string;
  sender: "user" | "other";
  content: string;
  timestamp: number;
  name?: string;
  type?: "text" | "image" | "video" | "sticker" | "voice" | "file" | "call";
  pinned?: boolean;
  isLocal?: boolean;
};
