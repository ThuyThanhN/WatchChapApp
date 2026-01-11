import type { IAgoraRTCClient, ILocalAudioTrack, IRemoteAudioTrack, IAgoraRTCRemoteUser, } from "agora-rtc-sdk-ng";

import { useEffect, useRef, useState } from "react";
import "../css/VoiceCall.css";

// Agora App ID
const APP_ID = "aec90292d1744a28bbecb168f60f6e6f";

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
  const agoraRef = useRef<any>(null);
  const clientRef = useRef<IAgoraRTCClient | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [localTrack, setLocalTrack] = useState<ILocalAudioTrack | null>(null);
  const [callStatus, setCallStatus] = useState<
    "ringing" | "connected" | "ended"
  >(isIncoming ? "ringing" : "connected");

  const hasJoinedRef = useRef(false);
  const remoteTracksRef = useRef<IRemoteAudioTrack[]>([]);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);

  // Join cho người gọi (caller)
  useEffect(() => {
    if (!isIncoming && !hasJoinedRef.current) {
      startCall();
    }
  }, [isIncoming]);

  // Khi call kết thúc từ phía bên kia -> đóng Agora 
  useEffect(() => {
    if (!ended) return;

    console.log("Call ended → force cleanup Agora");

    const forceCleanup = async () => {
      try {
        if (clientRef.current && localTrack) {
          await clientRef.current.unpublish(localTrack);
        }

        localTrack?.stop();
        localTrack?.close();

        await clientRef.current?.leave();
      } catch (e) {
        console.warn("Force cleanup error:", e);
      } finally {
        clientRef.current = null;
        agoraRef.current = null;
        setLocalTrack(null);
      }
    };

    forceCleanup();
  }, [ended]);

 
  // Khi call kết thúc -> hiển thị thông báo lên UI
  useEffect(() => {
    if (ended) {
      setCallStatus("ended");

      const muteMic = async () => {
        if (localTrack) {
          try {
            await localTrack.setEnabled(false);
            setIsMuted(true);
            console.log("Đã tắt mic khi cuộc gọi kết thúc");
          } catch (e) {
            console.error("Lỗi khi tắt mic:", e);
          }
        }
      };

      muteMic();

      const timer = setTimeout(() => {
        cleanupCall();
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [ended, localTrack]);


  const cleanupCall = async () => {
    try {
      remoteTracksRef.current.forEach((track) => {
        track.stop();
      });
      remoteTracksRef.current = [];

      if (clientRef.current && localTrack) {
        await clientRef.current.unpublish(localTrack);
      }

      localTrack?.stop();
      localTrack?.close();

      await clientRef.current?.leave();
    } catch (e) {
      console.warn("Cleanup error:", e);
    } finally {
      hasJoinedRef.current = false;
      clientRef.current = null;
      agoraRef.current = null;
      setLocalTrack(null);
    }
  };

  const startCall = async () => {
    if (clientRef.current) {
      console.warn("Agora client đã tồn tại, bỏ qua join");
      return;
    }

    hasJoinedRef.current = true;

    try {
      if (!agoraRef.current) {
        const mod = await import("agora-rtc-sdk-ng");
        agoraRef.current = mod.default;
      }

      const AgoraRTC = agoraRef.current;

      const client = AgoraRTC.createClient({
        mode: "rtc",
        codec: "vp8",
      });

      clientRef.current = client;

      client.on(
        "user-published",
        async (user: IAgoraRTCRemoteUser, mediaType: "audio" | "video") => {
          await client.subscribe(user, mediaType);

          if (mediaType === "audio") {
            const remoteTrack = user.audioTrack as IRemoteAudioTrack;
            remoteTracksRef.current.push(remoteTrack); 
            // 🔊 chỉ play khi loa đang bật
            if (!isSpeakerMuted) {
              remoteTrack.play();
            }
          }
        }
      );

      client.on("user-unpublished", (user: IAgoraRTCRemoteUser) => {
        console.log("Remote user unpublished audio", user.uid);

        if (user.audioTrack) {
          user.audioTrack.stop();
        }

        remoteTracksRef.current = remoteTracksRef.current.filter(
          (t) => t !== user.audioTrack
        );
      });

      client.on("user-left", (user: IAgoraRTCRemoteUser) => {
        user.audioTrack?.stop();
        remoteTracksRef.current = [];
      });

      await client.join(APP_ID, channel, null);

      const track = await AgoraRTC.createMicrophoneAudioTrack({
        AEC: true,
        AGC: true,
        ANS: true,
        encoderConfig: "speech_standard",
      });

      setLocalTrack(track);
      await client.publish(track);

      setCallStatus("connected");
    } catch (e) {
      hasJoinedRef.current = false;
      console.error("Voice call error:", e);
    }
  };

  // Xử lý khi nhấn nút Accept
  const handleAccept = () => {
    if (!hasJoinedRef.current) {
      startCall();
    }
    onAccept?.();
  };

  // Xử lý khi nhấn nút Reject
  const handleReject = () => {
    onReject?.();
  };

  const toggleMute = async () => {
    if (!localTrack || callStatus !== "connected") return;

    await localTrack.setEnabled(isMuted);
    setIsMuted(!isMuted);
  };

  const toggleSpeaker = () => {
    if (callStatus !== "connected") return;

    if (isSpeakerMuted) {
      // Bật loa
      remoteTracksRef.current.forEach((track) => track.play());
    } else {
      // Tắt loa
      remoteTracksRef.current.forEach((track) => track.stop());
    }

    setIsSpeakerMuted(!isSpeakerMuted);
  };

  const handleEndCall = async () => {
    try {
      // Tắt mic 
      if (localTrack) {
        await localTrack.setEnabled(false);
        setIsMuted(true);
      }

      // Unpublish mic 
      if (clientRef.current && localTrack) {
        await clientRef.current.unpublish(localTrack);
      }

      // Stop & close mic
      localTrack?.stop();
      localTrack?.close();
      setLocalTrack(null);

      // Leave channel
      await clientRef.current?.leave();
    } catch (e) {
      console.error("End call error:", e);
    } finally {
      hasJoinedRef.current = false;
      clientRef.current = null;
      agoraRef.current = null;

      setCallStatus("ended");

      onEnd();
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
                callStatus === "connected"
                  ? "pulse"
                  : callStatus === "ended"
                  ? "ended"
                  : "ringing"
              }`}
            ></div>
            <span>
              {callStatus === "ringing"
                ? "Cuộc gọi đến..."
                : callStatus === "ended"
                ? "Cuộc gọi đã kết thúc"
                : "Đang gọi..."}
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
              {callStatus === "ended"
                ? "Đã kết thúc"
                : callStatus === "connected"
                ? "Đang trong cuộc gọi"
                : "Đang đổ chuông..."}
            </p>
          </div>
        </div>

        {callStatus === "ended" ? (
          <div className="call-controls ended">
            <p style={{ color: "#666", fontSize: "14px", marginTop: "20px" }}>
              Cuộc gọi đã kết thúc
            </p>
          </div>
        ) : callStatus === "ringing" ? (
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
                <i className="fa-solid fa-microphone-slash"></i>
              ) : (
                <i className="fa-solid fa-microphone"></i>
              )}
            </button>

            <button
              className="control-btn end-call"
              onClick={handleEndCall}
              title="Kết thúc"
            >
              <i className="fa-solid fa-phone"></i>
            </button>

            <button
              className={`control-btn ${isSpeakerMuted ? "speaker-on " : ""}`}
              onClick={toggleSpeaker}
              title={isSpeakerMuted ? "Bật loa" : "Tắt loa"}
            >
              {isSpeakerMuted ? (
                <i className="fa-solid fa-volume-xmark"></i>
              ) : (
                <i className="fa-solid fa-volume-high"></i>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
