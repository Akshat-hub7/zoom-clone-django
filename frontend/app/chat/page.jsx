"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquare, Plus, Play, Video } from "lucide-react";
import AppShell from "@/components/AppShell";
import { api, formatLocalDateTime, formatMeetingCode } from "@/lib/api";

export default function ChatHubPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [prefs, setPrefs] = useState({ muteOnJoin: false, videoOffOnJoin: false });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("zoom_prefs") || "{}");
      setPrefs({
        muteOnJoin: Boolean(saved.muteOnJoin),
        videoOffOnJoin: Boolean(saved.videoOffOnJoin),
      });
    } catch {
      // ignore
    }
  }, []);

  const updatePref = (key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem("zoom_prefs", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, upRes, recRes] = await Promise.all([
        api.getMe(),
        api.getUpcoming(),
        api.getRecent(),
      ]);
      setUser(meRes.user);
      const all = [
        ...(upRes.live || []),
        ...(upRes.meetings || []),
        ...(recRes.meetings || []),
      ];
      setMeetings(all);
      if (all.length > 0) {
        setSelected(all[0]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  useEffect(() => {
    if (!selected?.meeting_code) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    api
      .pollRoom(selected.meeting_code, { afterMsg: 0 })
      .then((res) => setMessages(res.messages || []))
      .catch(() => setMessages([]))
      .finally(() => setLoadingMsgs(false));
  }, [selected?.meeting_code]);

  const handleInstantMeeting = async () => {
    const res = await api.createInstant({
      is_muted: prefs.muteOnJoin,
      is_video_off: prefs.videoOffOnJoin,
    });
    const code = res.meeting.meeting_code;
    try {
      sessionStorage.setItem(`zoom_participant_${code}`, JSON.stringify(res.participant));
    } catch {
      // ignore
    }
    router.push(`/meeting/${code}`);
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    router.push("/login");
  };

  return (
    <AppShell
      user={user}
      onInstantMeeting={handleInstantMeeting}
      onLogout={handleLogout}
      prefs={prefs}
      onUpdatePref={updatePref}
    >
      <div className="flex flex-col md:flex-row h-full min-h-[calc(100dvh-7rem)]">
        {/* Left Meeting Channels List (matching Zoom Workplace Chat tab) */}
        <aside className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-slate-200/80 bg-[#FAFBFD] flex flex-col">
          <div className="p-4 border-b border-slate-200/80 flex items-center justify-between">
            <h1 className="text-base font-bold text-slate-900">Meeting Chats</h1>
            <button
              type="button"
              onClick={handleInstantMeeting}
              title="Start new meeting"
              className="w-8 h-8 rounded-full bg-[#0E72ED] hover:bg-[#0058CC] text-white flex items-center justify-center transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-60 md:max-h-none">
            {loading ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 rounded-xl bg-slate-200/60 animate-pulse" />
                ))}
              </div>
            ) : meetings.length === 0 ? (
              <p className="text-xs text-slate-500 p-4 text-center">
                No meetings found.
              </p>
            ) : (
              meetings.map((m) => {
                const active = selected?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelected(m)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition flex items-center justify-between gap-2 ${
                      active
                        ? "bg-blue-50 text-[#0E72ED]"
                        : "hover:bg-slate-200/60 text-slate-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold truncate">
                        {m.title}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {formatMeetingCode(m.meeting_code)}
                      </p>
                    </div>
                    {m.status === "live" && (
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0">
                        LIVE
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Chat Transcript / Join Room Area */}
        <section className="flex-1 flex flex-col min-w-0 bg-white">
          {selected ? (
            <>
              <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {selected.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    ID: {formatMeetingCode(selected.meeting_code)} •{" "}
                    {formatLocalDateTime(
                      selected.scheduled_start || selected.started_at || selected.created_at
                    )}
                  </p>
                </div>

                {selected.status !== "ended" ? (
                  <Link
                    href={`/meeting/${selected.meeting_code}`}
                    className="px-4 py-2 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    {selected.status === "live" ? "Join & Chat Live" : "Start Meeting"}
                  </Link>
                ) : (
                  <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium">
                    Meeting Ended
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                {loadingMsgs ? (
                  <p className="text-xs text-slate-400">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center space-y-3">
                    <div className="w-16 h-16 rounded-full bg-blue-50 text-[#0E72ED] flex items-center justify-center">
                      <MessageSquare className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      No messages in this meeting yet
                    </p>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Join the live meeting room to chat in real time with participants.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className="max-w-lg rounded-2xl bg-slate-50 border border-slate-200/70 px-4 py-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0E72ED]">
                          {msg.sender_name}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800">{msg.content}</p>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-blue-50 text-[#0E72ED] flex items-center justify-center">
                <Video className="w-7 h-7" />
              </div>
              <p className="text-sm text-slate-600">
                Select a meeting on the left to inspect its chat history or join live.
              </p>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
