"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Video,
  PlusSquare,
  Calendar,
  MonitorUp,
  Search,
  RefreshCw,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import ActionTile from "@/components/ActionTile";
import MeetingCard from "@/components/MeetingCard";
import Modal from "@/components/Modal";
import { api, extractMeetingCode } from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
  const [liveMeetings, setLiveMeetings] = useState([]);
  const [recent, setRecent] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [creatingInstant, setCreatingInstant] = useState(false);
  const [error, setError] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareCodeInput, setShareCodeInput] = useState("");
  const [shareError, setShareError] = useState("");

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
    } catch {
      // ignore storage errors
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
      setError(err.message || "Could not load dashboard data.");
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

  return (
    <div className="min-h-[100dvh] flex flex-col bg-zoom-bg overflow-x-hidden">
      <Navbar
        user={user}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenMenu={() => setSidebarOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex flex-1 min-w-0">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onInstantMeeting={handleInstantMeeting}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
          {/* Mobile search */}
          <div className="sm:hidden relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search meetings or ID..."
              className="w-full pl-10 pr-4 py-2.5 text-base sm:text-sm bg-white border border-slate-200 rounded-xl outline-none focus:border-zoom-blue"
            />
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-2xl text-sm flex items-center justify-between gap-2">
              <span className="min-w-0 break-words">{error}</span>
              <button
                type="button"
                onClick={() => loadDashboard(searchQuery)}
                className="text-xs font-semibold underline shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Zoom Workplace Home: 2x2 Action Tiles (left) + Scenic Clock Card (right) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-zoom p-6 sm:p-8 flex flex-col justify-center">
              <div className="grid grid-cols-2 gap-x-6 gap-y-6 max-w-[260px] sm:max-w-[280px] mx-auto w-full">
                <ActionTile
                  icon={Video}
                  label="New Meeting"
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
                  label="Share Screen"
                  variant="blue"
                  onClick={() => {
                    setShareError("");
                    setShareCodeInput("");
                    setShareModalOpen(true);
                  }}
                />
              </div>
            </div>

            {/* Zoom Scenic Clock & Date Widget */}
            <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-[#16233E] via-[#1B3A7A] to-[#0B5CFF] text-white p-6 sm:p-8 shadow-zoomTile flex flex-col justify-between relative overflow-hidden min-h-[210px]">
              <div className="absolute -right-8 -top-8 w-44 h-44 rounded-full bg-white/10 blur-xl" />
              <div className="absolute -left-10 -bottom-10 w-40 h-40 rounded-full bg-sky-300/10 blur-xl" />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
                    {user ? `${user.display_name}` : "Zoom Workplace"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => loadDashboard(searchQuery)}
                  title="Refresh meetings"
                  aria-label="Refresh meetings"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              <div className="relative z-10 my-4">
                <div className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums">
                  {timeString}
                </div>
                <p className="text-blue-100 text-sm sm:text-base mt-1.5 font-medium">
                  {dateString}
                </p>
              </div>

              <div className="relative z-10 flex items-center gap-3 text-xs text-blue-100/90 pt-3 border-t border-white/15 flex-wrap">
                <span>{liveMeetings.length} live now</span>
                <span>•</span>
                <span>{upcoming.length} upcoming scheduled</span>
                <span>•</span>
                <span>{recent.length} recent</span>
              </div>
            </div>
          </section>

          {/* Live Meetings */}
          {liveMeetings.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Now
                </h2>
              </div>
              <div className="space-y-3">
                {liveMeetings.map((m) => (
                  <MeetingCard key={m.id} meeting={m} variant="live" />
                ))}
              </div>
            </section>
          )}

          {/* Upcoming & Recent Lists */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="space-y-3 min-w-0">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Upcoming Meetings
                </h2>
                <button
                  type="button"
                  onClick={() => router.push("/schedule")}
                  className="text-xs font-semibold text-zoom-blue hover:underline"
                >
                  + Schedule new
                </button>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-24 rounded-2xl bg-white border border-slate-200/70 animate-pulse"
                    />
                  ))}
                </div>
              ) : upcoming.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No upcoming meetings scheduled
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Schedule a meeting to generate a shareable invitation.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcoming.map((m) => (
                    <MeetingCard key={m.id} meeting={m} variant="upcoming" />
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 min-w-0">
              <h2 className="text-base font-bold text-slate-900">
                Recent Meetings
              </h2>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-24 rounded-2xl bg-white border border-slate-200/70 animate-pulse"
                    />
                  ))}
                </div>
              ) : recent.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No recent ended meetings
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Completed meetings will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recent.map((m) => (
                    <MeetingCard key={m.id} meeting={m} variant="recent" />
                  ))}
                </div>
              )}
            </div>
          </section>
        </main>
      </div>

      {/* Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Meeting & Media Preferences"
      >
        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Mute microphone when joining
              </p>
              <p className="text-xs text-slate-500">
                Start meetings with your mic muted by default.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.muteOnJoin}
              onChange={(e) => updatePref("muteOnJoin", e.target.checked)}
              className="w-4 h-4 accent-zoom-blue shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Turn off camera when joining
              </p>
              <p className="text-xs text-slate-500">
                Join rooms with video disabled until you toggle it on.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.videoOffOnJoin}
              onChange={(e) => updatePref("videoOffOnJoin", e.target.checked)}
              className="w-4 h-4 accent-zoom-blue shrink-0"
            />
          </label>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-4 py-2 rounded-xl bg-zoom-blue text-white text-sm font-medium hover:bg-zoom-blueHover transition"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Share Screen Modal */}
      <Modal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title="Share Screen to a Meeting"
      >
        <form onSubmit={handleShareScreenSubmit} className="space-y-4">
          <p className="text-sm text-slate-600">
            Enter a 10-digit Meeting ID or paste a Zoom invitation to join and immediately share your screen, or start an instant meeting.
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-zoom-blue outline-none"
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
              className="px-4 py-2 rounded-xl bg-zoom-blue text-white text-sm font-medium hover:bg-zoom-blueHover"
            >
              Continue to Share
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
