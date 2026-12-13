"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Video,
  PlusSquare,
  Calendar,
  MonitorUp,
  Sparkles,
  Plus,
  ChevronRight,
  Info,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import ActionTile from "@/components/ActionTile";
import MeetingCard from "@/components/MeetingCard";
import Modal from "@/components/Modal";
import { api, extractMeetingCode } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
  const [liveMeetings, setLiveMeetings] = useState([]);
  const [recent, setRecent] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [creatingInstant, setCreatingInstant] = useState(false);
  const [error, setError] = useState("");

  const [agendaTab, setAgendaTab] = useState("upcoming"); // "upcoming" | "recent"
  const [showTip, setShowTip] = useState(true);
  const [noticeBanner, setNoticeBanner] = useState("");

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareCodeInput, setShareCodeInput] = useState("");
  const [shareError, setShareError] = useState("");

  const [notesOpen, setNotesOpen] = useState(false);
  const [notesText, setNotesText] = useState("");

  const [prefs, setPrefs] = useState({
    muteOnJoin: false,
    videoOffOnJoin: false,
  });

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("zoom_prefs") || "{}");
      setPrefs({
        muteOnJoin: Boolean(saved.muteOnJoin),
        videoOffOnJoin: Boolean(saved.videoOffOnJoin),
      });
      setNotesText(localStorage.getItem("zoom_my_notes") || "");
    } catch {
      // ignore
    }

    if (typeof window !== "undefined") {
      const notice = new URLSearchParams(window.location.search).get("notice");
      if (notice === "ended") {
        setNoticeBanner("The host ended the meeting.");
        window.history.replaceState({}, "", "/");
      } else if (notice === "removed") {
        setNoticeBanner("You were removed from the meeting by the host.");
        window.history.replaceState({}, "", "/");
      }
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

  const handleNotesChange = (val) => {
    setNotesText(val);
    try {
      localStorage.setItem("zoom_my_notes", val);
    } catch {
      // ignore
    }
  };

  const loadDashboard = useCallback(async (q = "") => {
    try {
      setError("");
      const [meData, upData, recData] = await Promise.all([
        api.getMe(),
        api.getUpcoming(q),
        api.getRecent(q),
      ]);
      setUser(meData.user);
      setUpcoming(upData.meetings || []);
      setLiveMeetings(upData.live || []);
      setRecent(recData.meetings || []);
    } catch (err) {
      setError(err.message || "Could not load meetings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadDashboard(searchQuery);
    }, 180);
    return () => clearTimeout(timeout);
  }, [searchQuery, loadDashboard]);

  const handleInstantMeeting = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    setCreatingInstant(true);
    setError("");
    try {
      const res = await api.createInstant({
        is_muted: prefs.muteOnJoin,
        is_video_off: prefs.videoOffOnJoin,
      });
      const code = res.meeting.meeting_code;
      try {
        sessionStorage.setItem(
          `zoom_participant_${code}`,
          JSON.stringify(res.participant)
        );
      } catch {
        // ignore
      }
      router.push(`/meeting/${code}`);
    } catch (err) {
      setError(err.message || "Failed to start instant meeting.");
      setCreatingInstant(false);
    }
  };

  const handleShareScreenSubmit = async (e) => {
    e.preventDefault();
    setShareError("");
    const code = extractMeetingCode(shareCodeInput);
    if (!code) {
      setShareError("Enter a valid 10-digit Meeting ID or paste an invite.");
      return;
    }
    try {
      const res = await api.getMeeting(code);
      if (res.meeting.status === "ended") {
        setShareError("This meeting has already ended.");
        return;
      }
      setShareModalOpen(false);
      router.push(`/join/${code}?share=1`);
    } catch (err) {
      setShareError(err.message || "Meeting not found.");
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    router.push("/login");
  };

  const timeString = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateString = now.toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const shortToday = now.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });

  const combinedUpcoming = [...liveMeetings, ...upcoming];

  return (
    <AppShell
      user={user}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onInstantMeeting={handleInstantMeeting}
      onLogout={handleLogout}
      prefs={prefs}
      onUpdatePref={updatePref}
      liveCount={liveMeetings.length}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-7">
        {/* Centered Zoom Clock + Date */}
        <section className="text-center space-y-1">
          <div className="text-3xl sm:text-[42px] font-bold tracking-tight text-slate-900 tabular-nums leading-none">
            {timeString}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium pt-1">
            {dateString}
          </p>
        </section>

        {/* Centered 5 Horizontal Squircle Action Tiles */}
        <section className="flex items-start justify-center flex-wrap gap-4 sm:gap-7">
          <ActionTile
            icon={Video}
            label="New meeting"
            variant="orange"
            loading={creatingInstant}
            onClick={handleInstantMeeting}
          />
          <ActionTile
            icon={PlusSquare}
            label="Join"
            variant="blue"
            onClick={() => router.push("/join")}
          />
          <ActionTile
            icon={Calendar}
            label="Schedule"
            variant="blue"
            onClick={() => router.push("/schedule")}
          />
          <ActionTile
            icon={MonitorUp}
            label="Share screen"
            variant="blue"
            onClick={() => {
              setShareError("");
              setShareCodeInput("");
              setShareModalOpen(true);
            }}
          />
          <ActionTile
            icon={Sparkles}
            label="My Notes"
            variant="blue"
            onClick={() => setNotesOpen(true)}
          />
        </section>

        {noticeBanner && (
          <div className="max-w-xl mx-auto bg-blue-50 border border-blue-200 text-slate-800 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between gap-2">
            <span>{noticeBanner}</span>
            <button
              type="button"
              onClick={() => setNoticeBanner("")}
              className="text-slate-500 hover:text-slate-800 p-0.5"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div className="max-w-xl mx-auto bg-rose-50 border border-rose-200 text-rose-700 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadDashboard(searchQuery)}
              className="font-semibold underline ml-3"
            >
              Retry
            </button>
          </div>
        )}

        {/* Centered Zoom Agenda Card */}
        <section className="max-w-xl mx-auto space-y-3">
          {showTip && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs text-slate-700">
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#0E72ED] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Share any meeting invitation to let teammates join by link or 10-digit Meeting ID.{" "}
                  <Link href="/schedule" className="text-[#0E72ED] font-medium hover:underline">
                    Schedule a meeting
                  </Link>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTip(false)}
                aria-label="Dismiss tip"
                className="text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
            {/* Agenda Header Bar */}
            <div className="px-4 py-2.5 bg-[#F8F9FB] border-b border-slate-200/80 flex items-center justify-between gap-2">
              <Link
                href="/schedule"
                title="Schedule new meeting"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70 transition"
              >
                <Plus className="w-4 h-4" />
              </Link>

              <span className="text-xs sm:text-sm font-semibold text-slate-800">
                Today, {shortToday}
              </span>

              <div className="flex items-center bg-slate-200/70 p-0.5 rounded-lg text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setAgendaTab("upcoming")}
                  className={`px-2.5 py-1 rounded-md transition ${
                    agendaTab === "upcoming"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Upcoming ({combinedUpcoming.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAgendaTab("recent")}
                  className={`px-2.5 py-1 rounded-md transition ${
                    agendaTab === "recent"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Recent ({recent.length})
                </button>
              </div>
            </div>

            {/* Agenda List */}
            <div className="p-3 sm:p-4 space-y-2.5 min-h-[190px]">
              {loading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-20 rounded-xl bg-slate-100 animate-pulse"
                    />
                  ))}
                </div>
              ) : agendaTab === "upcoming" ? (
                combinedUpcoming.length === 0 ? (
                  <div className="py-10 text-center space-y-1.5">
                    <p className="text-sm font-medium text-slate-700">
                      No upcoming meetings
                    </p>
                    <p className="text-xs text-slate-500">
                      Click Schedule or New meeting above to start one.
                    </p>
                  </div>
                ) : (
                  combinedUpcoming.map((m) => (
                    <MeetingCard
                      key={m.id}
                      meeting={m}
                      variant={m.status === "live" ? "live" : "upcoming"}
                    />
                  ))
                )
              ) : recent.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-sm font-medium text-slate-700">
                    No recent ended meetings
                  </p>
                  <p className="text-xs text-slate-500">
                    Completed meetings appear here automatically.
                  </p>
                </div>
              ) : (
                recent.map((m) => (
                  <MeetingCard key={m.id} meeting={m} variant="recent" />
                ))
              )}
            </div>

            {/* Agenda Footer */}
            <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
              <Link
                href="/meetings"
                className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1"
              >
                Open full calendar & meetings
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/join"
                className="text-[#0E72ED] font-medium hover:underline"
              >
                Join by ID
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Share Screen Modal */}
      <Modal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title="Share Screen to a Meeting"
      >
        <form onSubmit={handleShareScreenSubmit} className="space-y-4">
          <p className="text-sm text-slate-600">
            Enter a 10-digit Meeting ID or paste an invitation to share your screen, or start an instant meeting.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Meeting ID or Invite Link
            </label>
            <input
              type="text"
              value={shareCodeInput}
              onChange={(e) => setShareCodeInput(e.target.value)}
              placeholder="e.g. 842 910 4752"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] outline-none"
            />
            {shareError && (
              <p className="text-xs text-rose-600 mt-1.5">{shareError}</p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setShareModalOpen(false);
                handleInstantMeeting();
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Start Instant Instead
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0E72ED] text-white text-sm font-medium hover:bg-[#0058CC]"
            >
              Continue to Share
            </button>
          </div>
        </form>
      </Modal>

      {/* My Notes Modal */}
      <Modal
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        title="My Meeting Notes"
        maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-500">
            Personal notes saved locally in your browser.
          </p>
          <textarea
            rows={7}
            value={notesText}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Write agenda items, action points, or meeting notes..."
            className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0E72ED] text-base sm:text-sm outline-none resize-none"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#0E72ED] text-white text-sm font-medium hover:bg-[#0058CC]"
            >
              Save & Close
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
