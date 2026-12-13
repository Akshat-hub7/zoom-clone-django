"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ShieldCheck, Copy, Check, Video, AlertTriangle } from "lucide-react";
import VideoTile from "@/components/VideoTile";
import Toolbar from "@/components/Toolbar";
import ParticipantsPanel from "@/components/ParticipantsPanel";
import ChatPanel from "@/components/ChatPanel";
import { api, formatMeetingCode, getInviteUrl } from "@/lib/api";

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

  const [loading, setLoading] = useState(true);
  const [needsGuestName, setNeedsGuestName] = useState(false);
  const [guestNameInput, setGuestNameInput] = useState("");
  const [endedReason, setEndedReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState("");
  const [copiedInvite, setCopiedInvite] = useState(false);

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

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  useEffect(() => {
    activePanelRef.current = activePanel;
    if (activePanel === "chat") {
      setUnreadChatCount(0);
    }
  }, [activePanel]);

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

  // 3-second polling loop (participants, host mute/remove, chat, WebRTC signals)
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
            stopAllMedia();
            setEndedReason("The host ended this meeting.");
            return;
          }
        }

        if (res.me) {
          if (res.me.status === "removed") {
            stopAllMedia();
            setEndedReason("You were removed from the meeting by the host.");
            return;
          }

          // Detect host remote mute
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

        // Initiate WebRTC offers deterministically for remote peers with higher ID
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
        // Keep polling resiliently across transient network hiccups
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

  // If navigated from Dashboard Share Screen modal (?share=1), prompt screen share once joined
  useEffect(() => {
    const wantShare =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("share") === "1";
    if (wantShare && me?.id && !screenStreamRef.current) {
      handleToggleScreenShare();
    }
    // run once when me.id becomes available
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(getInviteUrl(code));
      setCopiedInvite(true);
      showToast("Invite link copied to clipboard.");
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      showToast("Could not copy link.");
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

  const handleLeave = async () => {
    stopAllMedia();
    try {
      await api.leaveMeeting(code, { participant_id: me?.id });
      sessionStorage.removeItem(`zoom_participant_${code}`);
    } catch {
      // ignore
    }
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zoom-room text-white flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-zoom-blue border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-300">Connecting to meeting room...</p>
        </div>
      </div>
    );
  }

  if (endedReason || errorMsg) {
    return (
      <div className="min-h-screen bg-zoom-room text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-zoom-tile border border-white/10 rounded-3xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold">
            {endedReason ? "Meeting Ended" : "Unable to Enter Room"}
          </h1>
          <p className="text-sm text-slate-300">{endedReason || errorMsg}</p>
          <Link
            href="/"
            className="inline-block px-6 py-2.5 rounded-xl bg-zoom-blue hover:bg-zoom-blueHover text-white text-sm font-semibold transition"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (needsGuestName) {
    return (
      <div className="min-h-screen bg-zoom-room text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleGuestJoin}
          className="max-w-md w-full bg-zoom-tile border border-white/10 rounded-3xl p-6 sm:p-8 space-y-5"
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
            className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white outline-none focus:border-zoom-blue"
          />
          <button
            type="submit"
            disabled={!guestNameInput.trim()}
            className="w-full py-2.5 rounded-xl bg-zoom-blue hover:bg-zoom-blueHover disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Video className="w-4 h-4" />
            Join Room
          </button>
        </form>
      </div>
    );
  }

  const orderedParticipants = me
    ? [
        me,
        ...participants.filter((p) => p.id !== me.id),
      ]
    : participants;

  const gridColsClass =
    orderedParticipants.length <= 1 && !screenStream
      ? "grid-cols-1 max-w-4xl mx-auto"
      : orderedParticipants.length <= 2 && !screenStream
      ? "grid-cols-1 md:grid-cols-2"
      : orderedParticipants.length <= 4
      ? "grid-cols-1 sm:grid-cols-2"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="h-screen bg-zoom-room text-white flex flex-col overflow-hidden">
      {/* Top Info Bar */}
      <header className="h-14 px-4 sm:px-6 bg-[#141416] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="inline-flex items-center gap-1 text-emerald-400 text-xs font-medium bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20"
            title="Encrypted session"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Live</span>
          </span>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold truncate">
              {meeting?.title || "Meeting Room"}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyInvite}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-slate-300 transition shrink-0"
        >
          <span>ID: {formatMeetingCode(code)}</span>
          {copiedInvite ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>
      </header>

      {/* Banners / Toasts */}
      {(toast || mediaWarning) && (
        <div className="px-4 py-2 bg-blue-950/60 border-b border-blue-500/20 text-xs text-blue-200 text-center">
          {toast || mediaWarning}
        </div>
      )}

      {/* Main Stage + Side Panel */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 flex flex-col justify-center">
          <div className={`grid ${gridColsClass} gap-3 sm:gap-4 w-full`}>
            {screenStream && me && (
              <VideoTile
                participant={me}
                stream={screenStream}
                isLocal={true}
                isScreenTile={true}
              />
            )}

            {orderedParticipants.map((p) => {
              const isLocal = p.id === me?.id;
              return (
                <VideoTile
                  key={p.id}
                  participant={p}
                  stream={isLocal ? localStream : remoteStreams[p.id] || null}
                  isLocal={isLocal}
                />
              );
            })}
          </div>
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

      {/* Bottom Toolbar */}
      <Toolbar
        isMuted={Boolean(me?.is_muted)}
        isVideoOff={Boolean(me?.is_video_off)}
        isScreenSharing={Boolean(me?.is_screen_sharing)}
        participantCount={orderedParticipants.length}
        unreadChatCount={unreadChatCount}
        activePanel={activePanel}
        copiedInvite={copiedInvite}
        isHost={Boolean(me?.is_host)}
        onToggleMute={handleToggleMute}
        onToggleVideo={handleToggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        onTogglePanel={(panel) =>
          setActivePanel((cur) => (cur === panel ? null : panel))
        }
        onCopyInvite={handleCopyInvite}
        onLeave={handleLeave}
      />
    </div>
  );
}
