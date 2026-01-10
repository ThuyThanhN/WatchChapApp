import type { Conversation } from "../types/Conversation";
import type { Message } from "../types/Message";
import { sendChatToPeople } from "../services/chatApi";
import { sendChatToRoom } from "../services/roomApi";

type SendType = "text" | "image" | "video" | "voice" | "file" | "sticker";

export function useSendMessage(selected: Conversation | null, currentUser: string) {
    const send = (type: SendType, content: string): Message | null => {
        if (!selected) return null;

        // gửi lên server
        if (selected.type === 1) {
            sendChatToRoom(selected.name, content);
        } else {
            sendChatToPeople(selected.name, content);
        }

        // Hiển thị nội dung lên UI
        return {
            id: Date.now().toString(),
            sender: "user",
            name: currentUser,
            content,
            timestamp: Date.now(),
            type,
        };
    };

    return { send };
}
