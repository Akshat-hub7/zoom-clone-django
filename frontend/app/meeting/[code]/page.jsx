"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ShieldCheck,
  Copy,
  Check,
  Video,
  AlertTriangle,
  LayoutGrid,
  UserSquare,
  X,
} from "lucide-react";
import VideoTile from "@/components/VideoTile";
import Toolbar from "@/components/Toolbar";
import ParticipantsPanel from "@/components/ParticipantsPanel";
import ChatPanel from "@/components/ChatPanel";
import {
  api,
  formatInviteText,
  formatMeetingCode,
  getInviteUrl,
} from "@/lib/api";

function getIceServers() {
  const servers = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
}

export default function MeetingRoomPage() {
  const params = useParams();
  const router = useRouter();
  const code = Array.isArray(params?.code) ? params.code[0] : params?.code || "";

  const [meeting, setMeeting] = useState(null);
  const [me, setMe] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activePanel, setActivePanel] = useState(null); // null | "participants" | "chat"
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [viewMode, setViewMode] = useState("gallery"); // "gallery" | "speaker"

  const [infoOpen, setInfoOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [copiedMode, setCopiedMode] = useState("");
  const [localReaction, setLocalReaction] = useState("");

  const [loading, setLoading] = useState(true);
  const [needsGuestName, setNeedsGuestName] = useState(false);
  const [guestNameInput, setGuestNameInput] = useState("");
  const [endedReason, setEndedReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [localStream, setLocalStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [mediaWarning, setMediaWarning] = useState("");

  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const meRef = useRef(null);
  const activePanelRef = useRef(null);
  const afterMsgRef = useRef(0);
  const afterSigRef = useRef(0);
  const peerConnectionsRef = useRef(new Map());
  const pendingIceRef = useRef(new Map());
  const leavingRef = useRef(false);

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  useEffect(() => {
    activePanelRef.current = activePanel;
    if (activePanel === "chat") {
      setUnreadChatCount(0);
    }
  }, [activePanel]);

  useEffect(() => {
    if (!me?.id || endedReason) return;

    const handleLeaveOnExit = () => {
      if (leavingRef.current || !meRef.current?.id || meRef.current.is_host) return;
      leavingRef.current = true;
      try {
        sessionStorage.removeItem(`zoom_participant_${code}`);
      } catch {
        // ignore
      }
      api.leaveMeetingKeepalive(code, meRef.current.id);
    };

    window.addEventListener("pagehide", handleLeaveOnExit);
    window.addEventListener("popstate", handleLeaveOnExit);
    return () => {
      window.removeEventListener("pagehide", handleLeaveOnExit);
      window.removeEventListener("popstate", handleLeaveOnExit);
      if (
        typeof window !== "undefined" &&
        window.location.pathname.replace(/\/+$/, "") !== `/meeting/${code}`
      ) {
        handleLeaveOnExit();
      }
    };
  }, [code, me?.id, endedReason]);

  useEffect(() => {
    if (!me?.id || endedReason) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [me?.id, endedReason]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }, []);

  const stopAllMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
    }
    peerConnectionsRef.current.forEach((pc) => pc.close());
    peerConnectionsRef.current.clear();
    pendingIceRef.current.clear();
    setRemoteStreams({});
  }, []);

  const initLocalMedia = useCallback(async (muted, videoOff) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMediaWarning("Camera and microphone are unavailable in this browser.");
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
      stream.getVideoTracks().forEach((t) => {
        t.enabled = !videoOff;
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      setMediaWarning("");
      return stream;
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioOnly.getAudioTracks().forEach((t) => {
          t.enabled = !muted;
        });
        localStreamRef.current = audioOnly;
        setLocalStream(audioOnly);
        setMediaWarning("Camera unavailable — joined with audio only.");
        return audioOnly;
      } catch {
        setMediaWarning(
          "Microphone/camera permission denied or unavailable. You can still chat and view participants."
        );
        return null;
      }
    }
  }, []);

  // Join or restore session on load
  useEffect(() => {
    let cancelled = false;

    async function enterRoom() {
      try {
        const detailRes = await api.getMeeting(code);
        if (cancelled) return;
        const m = detailRes.meeting;
        setMeeting(m);

        if (m.status === "ended") {
          setEndedReason("This meeting has already ended.");
          setLoading(false);
          return;
        }

        let stored = null;
        try {
          stored = JSON.parse(
            sessionStorage.getItem(`zoom_participant_${code}`) || "null"
          );
        } catch {
          stored = null;
        }

        if (stored?.id) {
          const poll = await api.pollRoom(code, {
            participantId: stored.id,
            afterMsg: 0,
            afterSig: 0,
          });
          if (cancelled) return;
          if (poll.me && poll.me.status === "joined") {
            setMe(poll.me);
            setParticipants(poll.participants || []);
            setMessages(poll.messages || []);
            if (poll.messages?.length) {
              afterMsgRef.current = poll.messages[poll.messages.length - 1].id;
            }
            await initLocalMedia(poll.me.is_muted, poll.me.is_video_off);
            setLoading(false);
            return;
          }
        }

        const meRes = await api.getMe().catch(() => ({ user: null }));
        if (cancelled) return;

        if (meRes.user) {
          let prefs = {};
          try {
            prefs = JSON.parse(localStorage.getItem("zoom_prefs") || "{}");
          } catch {
            prefs = {};
          }
          const joined = await api.joinMeeting(code, {
            display_name: meRes.user.display_name,
            is_muted: Boolean(prefs.muteOnJoin),
            is_video_off: Boolean(prefs.videoOffOnJoin),
          });
          if (cancelled) return;
          try {
            sessionStorage.setItem(
              `zoom_participant_${code}`,
              JSON.stringify(joined.participant)
            );
          } catch {
            // ignore
          }
          setMeeting(joined.meeting);
          setMe(joined.participant);
          await initLocalMedia(
            joined.participant.is_muted,
            joined.participant.is_video_off
          );
          setLoading(false);
        } else {
          setNeedsGuestName(true);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err.message || "Meeting could not be loaded.");
          setLoading(false);
        }
      }
    }

    enterRoom();

    return () => {
      cancelled = true;
      stopAllMedia();
    };
  }, [code, initLocalMedia, stopAllMedia]);

  const handleGuestJoin = async (e) => {
    e.preventDefault();
    if (!guestNameInput.trim()) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const joined = await api.joinMeeting(code, {
        display_name: guestNameInput.trim(),
      });
      try {
        sessionStorage.setItem(
          `zoom_participant_${code}`,
          JSON.stringify(joined.participant)
        );
      } catch {
        // ignore
      }
      setNeedsGuestName(false);
      setMeeting(joined.meeting);
      setMe(joined.participant);
      await initLocalMedia(
        joined.participant.is_muted,
        joined.participant.is_video_off
      );
    } catch (err) {
      setErrorMsg(err.message || "Failed to join meeting.");
    } finally {
      setLoading(false);
    }
  };

  // WebRTC PeerConnection factory
  const getOrCreatePeer = useCallback(
    (remoteId) => {
      const existing = peerConnectionsRef.current.get(remoteId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });

      const activeStream = localStreamRef.current;
      if (activeStream) {
        activeStream.getTracks().forEach((track) => {
          pc.addTrack(track, activeStream);
        });
      }

      if (screenStreamRef.current) {
        const screenTrack = screenStreamRef.current.getVideoTracks()[0];
        if (screenTrack) {
          const videoSender = pc
            .getSenders()
            .find((s) => s.track && s.track.kind === "video");
          if (videoSender) {
            videoSender.replaceTrack(screenTrack).catch(() => {});
          } else {
            pc.addTrack(screenTrack, screenStreamRef.current);
          }
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && meRef.current?.id) {
          api
            .sendSignal(code, {
              sender_id: meRef.current.id,
              recipient_id: remoteId,
              kind: "ice",
              payload: event.candidate.toJSON(),
            })
            .catch(() => {});
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          setRemoteStreams((prev) => ({
            ...prev,
            [remoteId]: stream,
          }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          setRemoteStreams((prev) => {
            const copy = { ...prev };
            delete copy[remoteId];
            return copy;
          });
        }
      };

      peerConnectionsRef.current.set(remoteId, pc);
      return pc;
    },
    [code]
  );

  const handleIncomingSignal = useCallback(
    async (sig) => {
      const senderId = sig.sender_id;
      let payload = {};
      try {
        payload =
          typeof sig.payload === "string" ? JSON.parse(sig.payload) : sig.payload;
      } catch {
        return;
      }

      const pc = getOrCreatePeer(senderId);

      try {
        if (sig.kind === "offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(payload));
          const buffered = pendingIceRef.current.get(senderId) || [];
          for (const cand of buffered) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current.delete(senderId);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await api.sendSignal(code, {
            sender_id: meRef.current.id,
            recipient_id: senderId,
            kind: "answer",
            payload: pc.localDescription.toJSON(),
          });
        } else if (sig.kind === "answer") {
          if (pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(payload));
            const buffered = pendingIceRef.current.get(senderId) || [];
            for (const cand of buffered) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceRef.current.delete(senderId);
          }
        } else if (sig.kind === "ice") {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
          } else {
            const queue = pendingIceRef.current.get(senderId) || [];
            queue.push(payload);
            pendingIceRef.current.set(senderId, queue);
          }
        }
      } catch {
        // Ignore transient WebRTC negotiation race
      }
    },
    [code, getOrCreatePeer]
  );

  // 3-second polling loop
  useEffect(() => {
    if (!me?.id || endedReason) return;

    let stopped = false;

    const runPoll = async () => {
      try {
        const res = await api.pollRoom(code, {
          participantId: me.id,
          afterMsg: afterMsgRef.current,
          afterSig: afterSigRef.current,
        });
        if (stopped) return;

        if (res.meeting) {
          setMeeting(res.meeting);
          if (res.meeting.status === "ended") {
            stopped = true;
            stopAllMedia();
            try {
              sessionStorage.removeItem(`zoom_participant_${code}`);
            } catch {
              // ignore
            }
            router.replace("/?notice=ended");
            return;
          }
        }

        if (res.me) {
          if (res.me.status === "removed") {
            stopped = true;
            stopAllMedia();
            try {
              sessionStorage.removeItem(`zoom_participant_${code}`);
            } catch {
              // ignore
            }
            router.replace("/?notice=removed");
            return;
          }

          if (res.me.is_muted && !meRef.current?.is_muted) {
            if (localStreamRef.current) {
              localStreamRef.current.getAudioTracks().forEach((t) => {
                t.enabled = false;
              });
            }
            showToast("You were muted by the host.");
          }
          setMe(res.me);
        }

        const activeList = res.participants || [];
        setParticipants(activeList);

        if (res.messages?.length) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const incoming = res.messages.filter((m) => !seen.has(m.id));
            if (incoming.length && activePanelRef.current !== "chat") {
              setUnreadChatCount((c) => c + incoming.length);
            }
            return incoming.length ? [...prev, ...incoming] : prev;
          });
          afterMsgRef.current = res.messages[res.messages.length - 1].id;
        }

        if (res.signals?.length) {
          afterSigRef.current = res.signals[res.signals.length - 1].id;
          for (const sig of res.signals) {
            await handleIncomingSignal(sig);
          }
        }

        const activeIds = new Set(activeList.map((p) => p.id));
        peerConnectionsRef.current.forEach((pc, remoteId) => {
          if (!activeIds.has(remoteId)) {
            pc.close();
            peerConnectionsRef.current.delete(remoteId);
            setRemoteStreams((prev) => {
              const copy = { ...prev };
              delete copy[remoteId];
              return copy;
            });
          }
        });

        for (const p of activeList) {
          if (p.id !== me.id && me.id < p.id && !peerConnectionsRef.current.has(p.id)) {
            const pc = getOrCreatePeer(p.id);
            try {
              const offer = await pc.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true,
              });
              await pc.setLocalDescription(offer);
              await api.sendSignal(code, {
                sender_id: me.id,
                recipient_id: p.id,
                kind: "offer",
                payload: pc.localDescription.toJSON(),
              });
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // Keep polling resiliently
      }
    };

    runPoll();
    const timer = setInterval(runPoll, 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [
    code,
    me?.id,
    endedReason,
    getOrCreatePeer,
    handleIncomingSignal,
    router,
    showToast,
    stopAllMedia,
  ]);

  const handleToggleMute = async () => {
    if (!me) return;
    const nextMuted = !me.is_muted;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    setMe((prev) => (prev ? { ...prev, is_muted: nextMuted } : prev));
    try {
      await api.updateMedia(code, {
        participant_id: me.id,
        is_muted: nextMuted,
      });
    } catch (err) {
      showToast(err.message || "Could not update mic state.");
    }
  };

  const handleToggleVideo = async () => {
    if (!me) return;
    const nextVideoOff = !me.is_video_off;
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length > 0) {
        videoTracks.forEach((t) => {
          t.enabled = !nextVideoOff;
        });
      } else if (!nextVideoOff && navigator.mediaDevices?.getUserMedia) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
          const camTrack = camStream.getVideoTracks()[0];
          if (camTrack) {
            localStreamRef.current.addTrack(camTrack);
            setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
          }
        } catch {
          showToast("Camera permission denied or unavailable.");
          return;
        }
      }
    }
    setMe((prev) => (prev ? { ...prev, is_video_off: nextVideoOff } : prev));
    try {
      await api.updateMedia(code, {
        participant_id: me.id,
        is_video_off: nextVideoOff,
      });
    } catch (err) {
      showToast(err.message || "Could not update video state.");
    }
  };

  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
    }
    const camTrack = localStreamRef.current?.getVideoTracks()?.[0] || null;
    peerConnectionsRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track && s.track.kind === "video");
      if (sender) {
        sender.replaceTrack(camTrack).catch(() => {});
      }
    });
    if (meRef.current) {
      setMe((prev) => (prev ? { ...prev, is_screen_sharing: false } : prev));
      api
        .updateMedia(code, {
          participant_id: meRef.current.id,
          is_screen_sharing: false,
        })
        .catch(() => {});
    }
  }, [code]);

  const handleToggleScreenShare = useCallback(async () => {
    if (!me) return;
    if (screenStreamRef.current) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast("Screen sharing is not supported on this browser.");
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;
      setScreenStream(displayStream);

      if (screenTrack) {
        screenTrack.onended = () => {
          stopScreenShare();
        };
        peerConnectionsRef.current.forEach((pc) => {
          const sender = pc
            .getSenders()
            .find((s) => s.track && s.track.kind === "video");
          if (sender) {
            sender.replaceTrack(screenTrack).catch(() => {});
          } else {
            pc.addTrack(screenTrack, displayStream);
          }
        });
      }

      setMe((prev) => (prev ? { ...prev, is_screen_sharing: true } : prev));
      await api.updateMedia(code, {
        participant_id: me.id,
        is_screen_sharing: true,
      });
    } catch {
      showToast("Screen share cancelled.");
    }
  }, [code, me, showToast, stopScreenShare]);

  useEffect(() => {
    const wantShare =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("share") === "1";
    if (wantShare && me?.id && !screenStreamRef.current) {
      handleToggleScreenShare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);

  const inviteText = meeting
    ? formatInviteText(meeting, me?.display_name || "Host")
    : "";
  const inviteUrl = getInviteUrl(code);

  const handleCopy = async (mode) => {
    const content = mode === "invite" ? inviteText : inviteUrl;
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      showToast(
        mode === "invite"
          ? "Zoom invitation copied to clipboard."
          : "Meeting link copied to clipboard."
      );
      setTimeout(() => setCopiedMode(""), 2000);
    } catch {
      showToast("Could not copy to clipboard.");
    }
  };

  const handleSendChat = async (text) => {
    if (!me) return;
    const res = await api.sendChat(code, {
      participant_id: me.id,
      content: text,
    });
    if (res.message) {
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
      afterMsgRef.current = Math.max(afterMsgRef.current, res.message.id);
    }
  };

  const handleSendReaction = (emoji) => {
    setLocalReaction(emoji);
    setTimeout(() => setLocalReaction(""), 3000);
    if (me) {
      handleSendChat(`Reacted ${emoji}`).catch(() => {});
    }
  };

  const handleMuteAll = async () => {
    try {
      await api.muteAll(code);
      setParticipants((prev) =>
        prev.map((p) => (p.is_host ? p : { ...p, is_muted: true }))
      );
      showToast("Muted all participants.");
    } catch (err) {
      showToast(err.message || "Failed to mute all.");
    }
  };

  const handleMuteParticipant = async (target) => {
    try {
      const nextMuted = !target.is_muted;
      const res = await api.muteParticipant(target.id, nextMuted);
      setParticipants((prev) =>
        prev.map((p) => (p.id === target.id ? res.participant : p))
      );
    } catch (err) {
      showToast(err.message || "Failed to update participant.");
    }
  };

  const handleRemoveParticipant = async (target) => {
    try {
      await api.removeParticipant(target.id);
      setParticipants((prev) => prev.filter((p) => p.id !== target.id));
      showToast(`Removed ${target.display_name}.`);
    } catch (err) {
      showToast(err.message || "Failed to remove participant.");
    }
  };

  const performLeave = async () => {
    leavingRef.current = true;
    setLeaveConfirmOpen(false);
    setLoading(true);
    stopAllMedia();
    try {
      sessionStorage.removeItem(`zoom_participant_${code}`);
    } catch {
      // ignore
    }
    try {
      await api.leaveMeeting(code, { participant_id: me?.id });
    } catch {
      // ignore
    }
    router.replace("/");
  };

  const handleLeaveClick = () => {
    if (me?.is_host) {
      setLeaveConfirmOpen(true);
    } else {
      performLeave();
    }
  };

  const formattedTimer = `${String(Math.floor(elapsedSeconds / 60)).padStart(
    2,
    "0"
  )}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-black text-white flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[#0E72ED] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-300">Connecting to meeting room...</p>
        </div>
      </div>
    );
  }

  if (endedReason || errorMsg) {
    return (
      <div className="min-h-[100dvh] bg-black text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#1E1E20] border border-white/10 rounded-3xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold">
            {endedReason ? "Meeting Ended" : "Unable to Enter Room"}
          </h1>
          <p className="text-sm text-slate-300">{endedReason || errorMsg}</p>
          <Link
            href="/"
            className="inline-block px-6 py-2.5 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] text-white text-sm font-semibold transition"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  if (needsGuestName) {
    return (
      <div className="min-h-[100dvh] bg-black text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleGuestJoin}
          className="max-w-md w-full bg-[#1E1E20] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-5"
        >
          <div className="space-y-1">
            <p className="text-xs font-mono text-blue-400">
              Meeting ID: {formatMeetingCode(code)}
            </p>
            <h1 className="text-xl font-bold">{meeting?.title || "Join Meeting"}</h1>
            <p className="text-sm text-slate-400">
              Enter your display name to enter the meeting room.
            </p>
          </div>
          <input
            type="text"
            value={guestNameInput}
            onChange={(e) => setGuestNameInput(e.target.value)}
            placeholder="Your Name"
            required
            className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-base sm:text-sm text-white outline-none focus:border-[#0E72ED]"
          />
          <button
            type="submit"
            disabled={!guestNameInput.trim()}
            className="w-full py-2.5 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 min-h-[44px]"
          >
            <Video className="w-4 h-4" />
            Join Room
          </button>
        </form>
      </div>
    );
  }

  const orderedParticipants =
    me && me.status === "joined"
      ? [
          me,
          ...participants.filter(
            (p) => p.id !== me.id && p.status === "joined"
          ),
        ]
      : participants.filter((p) => p.status === "joined");

  const isSpeakerMode = viewMode === "speaker" || Boolean(screenStream);
  const featuredParticipant =
    orderedParticipants.find((p) => p.is_screen_sharing) ||
    orderedParticipants.find((p) => !p.is_host && p.id !== me?.id) ||
    orderedParticipants[0];

  const gridColsClass =
    orderedParticipants.length <= 1
      ? "grid-cols-1 max-w-5xl mx-auto"
      : orderedParticipants.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : orderedParticipants.length <= 4
      ? "grid-cols-1 sm:grid-cols-2"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="h-[100dvh] bg-black text-white flex flex-col overflow-hidden select-none">
      {/* Zoom-authentic Top Window Bar (matching Image 2) */}
      <header className="h-10 sm:h-11 px-3 sm:px-4 bg-[#0B0B0C] border-b border-white/10 flex items-center justify-between gap-2 shrink-0 relative z-30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex flex-col leading-none text-white/90 shrink-0">
            <span className="text-[9px] text-slate-400 font-semibold">zoom</span>
            <span className="text-[11px] font-bold tracking-tight -mt-0.5">
              Workplace
            </span>
          </div>
          <h1 className="text-xs sm:text-sm font-medium text-slate-200 truncate">
            {meeting?.title || "Zoom Meeting"}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            title="Meeting Information"
            className="p-1.5 rounded-lg text-emerald-400 hover:bg-white/10 transition"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0E72ED] hover:bg-[#0058CC] text-white text-[11px] font-semibold transition"
          >
            ID: {formatMeetingCode(code)}
          </button>

          <span className="text-[11px] font-mono text-slate-400 hidden md:inline">
            {formattedTimer}
          </span>

          <button
            type="button"
            onClick={() =>
              setViewMode((v) => (v === "gallery" ? "speaker" : "gallery"))
            }
            title={`Switch to ${viewMode === "gallery" ? "Speaker" : "Gallery"} view`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 text-xs text-slate-200 transition"
          >
            {viewMode === "gallery" ? (
              <LayoutGrid className="w-4 h-4" />
            ) : (
              <UserSquare className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Zoom Meeting Info Popover */}
        {infoOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setInfoOpen(false)}
            />
            <div className="absolute right-3 top-11 w-80 max-w-[calc(100vw-1.5rem)] bg-[#1F1F22] border border-white/15 rounded-2xl shadow-2xl p-4 z-50 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-white">
                  {meeting?.title}
                </span>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1.5 text-slate-300">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Meeting ID</span>
                  <span className="font-mono text-white">
                    {formatMeetingCode(code)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Host</span>
                  <span className="text-white">{meeting?.host_name}</span>
                </div>
                <div className="pt-1">
                  <span className="text-slate-400 block mb-1">Invite Link</span>
                  <p className="font-mono text-[11px] bg-black/40 p-2 rounded-lg break-all text-slate-200">
                    {inviteUrl}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy("invite")}
                className="w-full py-2 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] text-white font-semibold inline-flex items-center justify-center gap-1.5 transition"
              >
                {copiedMode === "invite" ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied Invitation
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Invitation
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </header>

      {/* Banners / Toasts */}
      {(toast || mediaWarning) && (
        <div className="px-4 py-1.5 bg-[#0E72ED]/20 border-b border-[#0E72ED]/30 text-[11px] sm:text-xs text-blue-200 text-center shrink-0">
          {toast || mediaWarning}
        </div>
      )}

      {/* Main Black Video Stage + Side Panel */}
      <div className="flex-1 flex min-h-0 overflow-hidden bg-black">
        <main className="flex-1 min-w-0 min-h-0 p-2 sm:p-4 flex flex-col gap-2.5 overflow-y-auto">
          {isSpeakerMode && featuredParticipant ? (
            <div className="flex-1 min-h-0 flex flex-col gap-2.5">
              {(orderedParticipants.length > 1 || screenStream) && (
                <div className="flex gap-2 overflow-x-auto pb-1 shrink-0 h-28 sm:h-32">
                  {orderedParticipants.map((p) => {
                    const isLocal = p.id === me?.id;
                    if (!screenStream && p.id === featuredParticipant.id) {
                      return null;
                    }
                    return (
                      <div key={p.id} className="w-40 sm:w-48 shrink-0 h-full">
                        <VideoTile
                          participant={p}
                          stream={isLocal ? localStream : remoteStreams[p.id] || null}
                          isLocal={isLocal}
                          compact={true}
                          reaction={isLocal ? localReaction : ""}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex-1 min-h-0">
                {screenStream && me ? (
                  <VideoTile
                    participant={me}
                    stream={screenStream}
                    isLocal={true}
                    isScreenTile={true}
                  />
                ) : (
                  <VideoTile
                    participant={featuredParticipant}
                    stream={
                      featuredParticipant.id === me?.id
                        ? localStream
                        : remoteStreams[featuredParticipant.id] || null
                    }
                    isLocal={featuredParticipant.id === me?.id}
                    reaction={featuredParticipant.id === me?.id ? localReaction : ""}
                  />
                )}
              </div>
            </div>
          ) : (
            <div
              className={`grid ${gridColsClass} gap-2.5 sm:gap-3.5 w-full flex-1 auto-rows-fr min-h-0`}
            >
              {orderedParticipants.map((p) => {
                const isLocal = p.id === me?.id;
                return (
                  <VideoTile
                    key={p.id}
                    participant={p}
                    stream={isLocal ? localStream : remoteStreams[p.id] || null}
                    isLocal={isLocal}
                    reaction={isLocal ? localReaction : ""}
                  />
                );
              })}
            </div>
          )}
        </main>

        {activePanel === "participants" && (
          <ParticipantsPanel
            participants={orderedParticipants}
            currentParticipantId={me?.id}
            isHost={Boolean(me?.is_host)}
            onMuteAll={handleMuteAll}
            onMuteParticipant={handleMuteParticipant}
            onRemoveParticipant={handleRemoveParticipant}
            onClose={() => setActivePanel(null)}
          />
        )}

        {activePanel === "chat" && (
          <ChatPanel
            messages={messages}
            onSendMessage={handleSendChat}
            onClose={() => setActivePanel(null)}
          />
        )}
      </div>

      {/* Zoom Bottom Control Bar */}
      <Toolbar
        isMuted={Boolean(me?.is_muted)}
        isVideoOff={Boolean(me?.is_video_off)}
        isScreenSharing={Boolean(me?.is_screen_sharing)}
        participantCount={orderedParticipants.length}
        unreadChatCount={unreadChatCount}
        activePanel={activePanel}
        isHost={Boolean(me?.is_host)}
        viewMode={viewMode}
        onToggleMute={handleToggleMute}
        onToggleVideo={handleToggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        onTogglePanel={(panel) =>
          setActivePanel((cur) => (cur === panel ? null : panel))
        }
        onSendReaction={handleSendReaction}
        onMuteAll={handleMuteAll}
        onOpenInvite={() => setInviteOpen(true)}
        onToggleView={() =>
          setViewMode((v) => (v === "gallery" ? "speaker" : "gallery"))
        }
        onLeaveClick={handleLeaveClick}
      />

      {/* Invite Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setInviteOpen(false)}
          />
          <div className="relative w-full max-w-md bg-[#1F1F22] border border-white/15 rounded-2xl shadow-2xl p-5 z-10 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Invite People to Join
              </h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-black/40 border border-white/10 text-xs font-sans text-slate-200 whitespace-pre-wrap break-all leading-relaxed">
              {inviteText}
            </pre>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleCopy("invite")}
                className="py-2.5 px-4 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
              >
                {copiedMode === "invite" ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copied Invitation
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Invitation
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleCopy("link")}
                className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition"
              >
                {copiedMode === "link" ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Host End Meeting Confirmation Modal */}
      {leaveConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setLeaveConfirmOpen(false)}
          />
          <div className="relative w-full max-w-xs bg-[#1F1F22] border border-white/15 rounded-2xl shadow-2xl p-5 z-10 space-y-3 text-center">
            <h2 className="text-base font-semibold text-white">
              End Meeting for All?
            </h2>
            <p className="text-xs text-slate-400">
              Leaving as host will end this meeting for all participants.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={performLeave}
                className="w-full py-2.5 rounded-xl bg-[#E02828] hover:bg-[#C81E1E] text-white text-sm font-semibold transition"
              >
                End Meeting for All
              </button>
              <button
                type="button"
                onClick={() => setLeaveConfirmOpen(false)}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-sm font-medium transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
