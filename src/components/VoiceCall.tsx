import type { ILocalAudioTrack, IAgoraRTCClient, IRemoteAudioTrack, } from "agora-rtc-sdk-ng";
import { useEffect, useRef, useState } from "react";
import "../css/VoiceCall.css";

// Agora App ID
const APP_ID = "aec90292d1744a28bbecb168f60f6e6f";

/**
 * Props truyền từ ChatApp
 * - channel: tên channel Agora (đã được sync qua Firebase)
 * - onEnd: kết thúc cuộc gọi
 * - onAccept/onReject: xử lý khi nhận cuộc gọi đến
 */
interface VoiceCallProps {
  channel: string;
  onEnd: () => void;
  onAccept?: () => void;
  onReject?: () => void;
  callerName?: string;
  isIncoming?: boolean;
   ended?: boolean;
}

export default function VoiceCall({
  channel,
  onEnd,
  onAccept,
  onReject,
  callerName = "Unknown",
  isIncoming = false,
  ended = false,
}: VoiceCallProps) {
  useEffect(() => {
  if (ended) {
    cleanupCall();
  }
}, [ended]);
  const agoraRef = useRef<any>(null);
  const clientRef = useRef<IAgoraRTCClient | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [localTrack, setLocalTrack] = useState<ILocalAudioTrack | null>(null);
  const [callStatus, setCallStatus] = useState<"ringing" | "connected">(
    isIncoming ? "ringing" : "connected"
  );

  // Nếu là người gọi → join Agora ngay
  // Nếu là người nhận → chờ Accept
  // Người gọi → auto join
  useEffect(() => {
    if (!isIncoming) {
      startCall();
    }

    return () => {
      cleanupCall(); 
    };
  }, []);

  const cleanupCall = async () => {
    try {
      if (clientRef.current && localTrack) {
        await clientRef.current.unpublish(localTrack);
      }

      localTrack?.stop(); 
      localTrack?.close();

      await clientRef.current?.leave();
    } catch (e) {
      console.warn("Cleanup error:", e);
    } finally {
      clientRef.current = null;
      agoraRef.current = null;
      setLocalTrack(null);
    }
  };

  const startCall = async () => {
    try {
      // Lazy load Agora SDK
      if (!agoraRef.current) {
        const mod = await import("agora-rtc-sdk-ng");
        agoraRef.current = mod.default;
      }

      const AgoraRTC = agoraRef.current;

      if (!clientRef.current) {
        clientRef.current = AgoraRTC.createClient({
          mode: "rtc",
          codec: "vp8",
        });
      }

      const client = clientRef.current!;

      // Tham gia channel
      await client.join(APP_ID, channel, null);

      // Tạo audio track từ microphone
      const track = await AgoraRTC.createMicrophoneAudioTrack();
      setLocalTrack(track);
      await client.publish(track);

      // Lắng nghe user-published để phát audio của người khác
      client.on("user-published", async (user, mediaType) => {
        await client.subscribe(user, mediaType);
        if (mediaType === "audio") {
          const remoteTrack = user.audioTrack as IRemoteAudioTrack;
          remoteTrack.play();
        }
      });

      setCallStatus("connected");
    } catch (error) {
      console.error("Lỗi voice call:", error);
    }
  };

  // Xử lý khi nhấn nút Accept tham gia cuộc gọi và báo về ChatApp
  const handleAccept = () => {
    startCall();
    onAccept?.();
  };

  // Xử lý khi nhấn nút Reject từ chối cuộc gọi và báo về ChatApp
  const handleReject = () => {
    onReject?.();
  };

  const toggleMute = () => {
    if (localTrack) {
      if (isMuted) {
        localTrack.setEnabled(true);
      } else {
        localTrack.setEnabled(false);
      }
      setIsMuted(!isMuted);
    }
  };

  const displayName = callerName || channel.replace(/_/g, " & ");

  return (
    <div className="call-overlay">
      <div className="call-modal">
        {/* Header */}
        <div className="call-header">
          <div className="call-status">
            <div
              className={`status-indicator ${
                callStatus === "connected" ? "pulse" : "ringing"
              }`}
            ></div>
            <span>
              {callStatus === "ringing" ? "Cuộc gọi đến..." : "Đang gọi..."}
            </span>
          </div>
        </div>

        <div className="call-body">
          <div className="avatar-circle">
            <svg
              width="80"
              height="80"
              viewBox="0 0 80 80"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle cx="40" cy="40" r="40" fill="url(#gradient)" />
              <path
                d="M40 20C31.7157 20 25 26.7157 25 35C25 43.2843 31.7157 50 40 50C48.2843 50 55 43.2843 55 35C55 26.7157 48.2843 20 40 20ZM40 45C34.4772 45 30 40.5228 30 35C30 29.4772 34.4772 25 40 25C45.5228 25 50 29.4772 50 35C50 40.5228 45.5228 45 40 45Z"
                fill="white"
                opacity="0.8"
              />
              <path
                d="M40 52C28 52 18 58 18 65V68H62V65C62 58 52 52 40 52Z"
                fill="white"
                opacity="0.8"
              />
              <defs>
                <linearGradient id="gradient" x1="0" y1="0" x2="80" y2="80">
                  <stop offset="0%" stopColor="#667eea" />
                  <stop offset="100%" stopColor="#764ba2" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          <div className="call-info">
            <h2>{displayName}</h2>
            <p className="call-duration">
              {callStatus === "connected"
                ? "Đang trong cuộc gọi"
                : "Đang đổ chuông..."}
            </p>
          </div>
        </div>

        {/* Controls */}
        {callStatus === "ringing" ? (
          <div className="call-controls incoming">
            <button
              className="control-btn reject-btn"
              onClick={handleReject}
              title="Từ chối"
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
              </svg>
            </button>

            <button
              className="control-btn accept-btn"
              onClick={handleAccept}
              title="Nghe"
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56-.35-.12-.74-.03-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="call-controls connected">
            <button
              className={`control-btn ${isMuted ? "muted" : ""}`}
              onClick={toggleMute}
              title={isMuted ? "Bật mic" : "Tắt mic"}
            >
              {isMuted ? (
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.54-.9L19.73 21 21 19.73 4.27 3z" />
                </svg>
              ) : (
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z" />
                </svg>
              )}
            </button>

            <button
              className="control-btn end-call"
              onClick={() => {
                cleanupCall();
                onEnd();
              }}
              title="Kết thúc"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
