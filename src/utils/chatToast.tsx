import toast from "react-hot-toast";
import type { Conversation } from "../types/Conversation";
import "../css/chatToast.css";

type ShowChatToastParams = {
  name: string;
  message: string;
  conversationName: string;
  conversations: Conversation[];
  setSelected: (c: Conversation) => void;
};

export const showChatToast = ({
  name,
  message,
  conversationName,
  conversations,
  setSelected,
}: ShowChatToastParams) => {
  toast.custom((t) => {
    const conv = conversations.find((c) => c.name === conversationName);
    if (!conv) return null;

    const isRoom = conv.type === 1;

    const handleClick = () => {
      setSelected(conv);
      toast.dismiss(t.id);
    };

    return (
      <div className="wc-toast-wrapper">
        <div className="wc-toast" onClick={handleClick}>
          {/* Avatar */}
          <div
            className="wc-toast-avatar"
            style={{ background: conv.color }}
          >
            {isRoom ? (
              <i className="fa-solid fa-users" />
            ) : (
              conv.name[0].toUpperCase()
            )}
          </div>

          {/* Content */}
          <div className="wc-toast-content">
            <div className="wc-toast-title">{conv.name}</div>
            <div className="wc-toast-message">
              <strong>{name}</strong>: {message}
            </div>
          </div>
        </div>
      </div>
    );
  });
};
