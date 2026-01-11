import { useEffect, useState } from "react";
import { ref, set, onValue, remove } from "firebase/database";
import { db } from "../services/firebase";
import type { Conversation } from "../types/Conversation";

export function useVoiceCall(
    currentUser: string,
    selected: Conversation | null
) {
    const [calling, setCalling] = useState(false);
    const [callEnded, setCallEnded] = useState(false);
    const [callChannel, setCallChannel] = useState("");
    const [isIncomingCall, setIsIncomingCall] = useState(false);
    const [incomingCallerName, setIncomingCallerName] = useState("");
    const [currentCall, setCurrentCall] = useState("");
    const [callAction, setCallAction] = useState<
        "caller_ended" | 
        "receiver_rejected" | 
        "receiver_accepted" | 
        "receiver_ended" | "">("");
    const [initialRole, setInitialRole] = useState<"caller" | "receiver" | "">("");  // Lưu vai trò ban đầu

    const safe = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "_");

    const startCall = () => {
        if (!selected) return;
        if (selected.name === currentUser) {
            alert("Bạn không thể gọi cho chính mình!");
            return;
        }

        const from = safe(currentUser);
        const to = safe(selected.name);
        const channel = [from, to].sort().join("_");

        set(ref(db, `calls/${to}`), {
            from: currentUser,
            to: selected.name,
            channel,
            status: "calling",
            createdAt: Date.now(),
        });

        setCallChannel(channel);
        setCurrentCall(selected.name);
        setIsIncomingCall(false);
        setCalling(true);
        setCallEnded(false); // Reset
        setInitialRole("caller"); // Đánh dấu tôi là người gọi
    };

    const acceptCall = () => {
        const me = safe(currentUser);
        const caller = safe(incomingCallerName);

        set(ref(db, `calls/${caller}`), {
            from: incomingCallerName,
            to: currentUser,
            channel: callChannel,
            status: "accepted",
            createdAt: Date.now(),
        });

        remove(ref(db, `calls/${me}`));
        setIsIncomingCall(false);
        setCurrentCall(incomingCallerName); //  Lưu tên người gọi 
        setCallEnded(false); // Reset
        setCallAction("receiver_accepted"); // Đánh dấu người nhận đã accept
    };

    const rejectCall = () => {
        const me = safe(currentUser);
        const caller = safe(incomingCallerName);

        // Gửi status "rejected" để người gọi biết bị từ chối
        set(ref(db, `calls/${caller}`), {
            from: incomingCallerName,
            to: currentUser,
            channel: callChannel,
            status: "rejected",
            createdAt: Date.now(),
        });

        remove(ref(db, `calls/${me}`));
        setCallAction("receiver_rejected");
        setCallEnded(true);

        setTimeout(() => {
            cleanup();
        }, 500);
    };

    const endCall = () => {
        const me = safe(currentUser);
        const other = currentCall || selected?.name;

        if (!other) {
            cleanup();
            return;
        }

        const isCaller = !isIncomingCall && callAction !== "receiver_accepted";
        const action = isCaller ? "caller_ended" : "receiver_ended";

        // Báo cho người kia biết cuộc gọi đã kết thúc
        set(ref(db, `calls/${safe(other)}`), {
            from: currentUser,
            to: other,
            channel: callChannel,
            status: "ended",
            action: action, // Gửi kèm action để người kia biết ai kết thúc
            createdAt: Date.now(),
        });

        remove(ref(db, `calls/${me}`));
        setCallAction(action);
        setCallEnded(true);

        setTimeout(() => {
            cleanup();
        }, 500);
    };

    const cleanup = () => {
        setCalling(false);
        setIsIncomingCall(false);
        setCurrentCall("");
        setCallChannel("");
        setCallAction("");
        setInitialRole(""); // Reset role
    };

    useEffect(() => {
        if (!currentUser) return;

        const me = safe(currentUser);
        const callRef = ref(db, `calls/${me}`);

        remove(callRef);

        const unsub = onValue(callRef, (snap) => {
            if (!snap.exists()) return;
            const data = snap.val();

            if (data.status === "calling") {
                setIncomingCallerName(data.from);
                setCallChannel(data.channel);
                setIsIncomingCall(true);
                setCalling(true);
                setCallEnded(false);
                setCallAction("");
                setInitialRole("receiver"); // Đánh dấu tôi là người nhận
            }

            if (data.status === "accepted") {
                setCalling(true);
                setIsIncomingCall(false);
                setCallEnded(false);
                setCallAction("receiver_accepted"); // Người gọi nhận biết đã được accept
                remove(callRef);
            }

            if (data.status === "rejected") {
                setCallAction("receiver_rejected"); // Người gọi nhận biết bị từ chối
                setCallEnded(true);

                setTimeout(() => {
                    cleanup();
                }, 500);
            }

            if (data.status === "ended") {
                // Nhận action từ người kia để biết ai kết thúc
                const receivedAction = data.action;

                if (receivedAction === "caller_ended") {
                    // Người nhận biết người gọi đã kết thúc
                    setCallAction("caller_ended");
                } else if (receivedAction === "receiver_ended") {
                    // Người gọi biết người nhận đã kết thúc
                    setCallAction("receiver_ended");
                }

                setCallEnded(true);

                setTimeout(() => {
                    cleanup();
                }, 500);
            }
        });

        return () => {
            unsub();
            remove(callRef);
        };
    }, [currentUser]);

    return {
        calling,
        callEnded,
        callChannel,
        isIncomingCall,
        incomingCallerName,
        currentCall,
        callAction,
        initialRole,
        startCall,
        acceptCall,
        rejectCall,
        endCall,
    };
}