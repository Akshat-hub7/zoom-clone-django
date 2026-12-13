"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Video,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import MeetingCard from "@/components/MeetingCard";
import { api } from "@/lib/api";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export default function MeetingsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
  const [liveMeetings, setLiveMeetings] = useState([]);
  const [recent, setRecent] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(null);
  const [monthOffset, setMonthOffset] = useState(0);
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
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("q") || "";
      if (q) setSearchQuery(q);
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

  const loadData = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const [meRes, upRes, recRes] = await Promise.all([
        api.getMe(),
        api.getUpcoming(q),
        api.getRecent(q),
      ]);
      setUser(meRes.user);
      setUpcoming(upRes.meetings || []);
      setLiveMeetings(upRes.live || []);
      setRecent(recRes.meetings || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadData(searchQuery), 180);
    return () => clearTimeout(t);
  }, [searchQuery, loadData]);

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

  // Build calendar month grid
  const today = new Date();
  const viewMonth = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const monthLabel = viewMonth.toLocaleDateString([], {
    month: "long",
    year: "numeric",
  });
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const eventDayKeys = useMemo(() => {
    const keys = new Set();
    [...liveMeetings, ...upcoming, ...recent].forEach((m) => {
      const iso = m.scheduled_start || m.started_at || m.created_at;
      if (!iso) return;
      const d = new Date(iso);
      keys.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    });
    return keys;
  }, [liveMeetings, upcoming, recent]);

  const filterByDay = (list) => {
    if (!selectedDay) return list;
    return list.filter((m) => {
      const iso = m.scheduled_start || m.started_at || m.created_at;
      if (!iso) return false;
      const d = new Date(iso);
      return (
        d.getFullYear() === selectedDay.getFullYear() &&
        d.getMonth() === selectedDay.getMonth() &&
        d.getDate() === selectedDay.getDate()
      );
    });
  };

  const shownLive = filterByDay(liveMeetings);
  const shownUpcoming = filterByDay(upcoming);
  const shownRecent = filterByDay(recent);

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
      <div className="flex flex-col lg:flex-row min-h-full">
        {/* Left Calendar Sidebar (matching Zoom Workplace Meetings tab) */}
        <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200/80 p-4 sm:p-5 flex flex-col justify-between gap-6 bg-[#FAFBFD]">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                Calendar
              </span>
              <Link
                href="/schedule"
                title="Schedule new meeting"
                className="w-8 h-8 rounded-full bg-[#0E72ED] hover:bg-[#0058CC] text-white flex items-center justify-center transition shadow-xs"
              >
                <Plus className="w-4 h-4" />
              </Link>
            </div>

            {/* Mini Month Calendar */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  {monthLabel}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMonthOffset((o) => o - 1)}
                    aria-label="Previous month"
                    className="p-1 rounded-md hover:bg-slate-200/70 text-slate-600"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMonthOffset((o) => o + 1)}
                    aria-label="Next month"
                    className="p-1 rounded-md hover:bg-slate-200/70 text-slate-600"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
                {WEEKDAYS.map((d, idx) => (
                  <div key={idx} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {Array.from({ length: firstWeekday }).map((_, idx) => (
                  <div key={`empty-${idx}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const cellDate = new Date(year, month, dayNum);
                  const isToday =
                    dayNum === today.getDate() &&
                    month === today.getMonth() &&
                    year === today.getFullYear();
                  const isSelected =
                    selectedDay &&
                    dayNum === selectedDay.getDate() &&
                    month === selectedDay.getMonth() &&
                    year === selectedDay.getFullYear();
                  const hasEvent = eventDayKeys.has(`${year}-${month}-${dayNum}`);

                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() =>
                        setSelectedDay((cur) =>
                          cur &&
                          cur.getDate() === dayNum &&
                          cur.getMonth() === month &&
                          cur.getFullYear() === year
                            ? null
                            : cellDate
                        )
                      }
                      className={`relative h-8 rounded-full flex items-center justify-center transition ${
                        isSelected
                          ? "bg-[#0E72ED] text-white font-semibold"
                          : isToday
                          ? "bg-blue-50 text-[#0E72ED] font-semibold ring-1 ring-[#0E72ED]/40"
                          : "text-slate-700 hover:bg-slate-200/70"
                      }`}
                    >
                      {dayNum}
                      {hasEvent && !isSelected && (
                        <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#FF742E]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {user && (
              <div className="flex items-center gap-2.5 pt-2 border-t border-slate-200/80">
                <span className="w-7 h-7 rounded-full bg-[#0E72ED] text-white text-[11px] font-bold flex items-center justify-center">
                  {user.initials || "AM"}
                </span>
                <span className="text-xs font-medium text-slate-700 truncate">
                  {user.display_name}
                </span>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between text-xs">
            <span className="text-slate-500">Quick Action</span>
            <button
              type="button"
              onClick={handleInstantMeeting}
              className="text-[#0E72ED] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <Video className="w-3.5 h-3.5" />
              Start Instant
            </button>
          </div>
        </aside>

        {/* Right Timeline / Agenda Pane */}
        <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMonthOffset(0);
                  setSelectedDay(null);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                All Dates
              </button>
              <h1 className="text-base sm:text-lg font-bold text-slate-900">
                {selectedDay
                  ? selectedDay.toLocaleDateString([], {
                      weekday: "short",
                      month: "long",
                      day: "numeric",
                    })
                  : monthLabel}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadData(searchQuery)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <Link
                href="/schedule"
                className="px-3.5 py-2 rounded-lg bg-[#0E72ED] hover:bg-[#0058CC] text-white text-xs font-semibold"
              >
                + Schedule
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {shownLive.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      Live Now
                    </span>
                    <div className="h-[2px] flex-1 bg-[#FF742E]" />
                  </div>
                  <div className="space-y-2.5">
                    {shownLive.map((m) => (
                      <MeetingCard key={m.id} meeting={m} variant="live" />
                    ))}
                  </div>
                </section>
              )}

              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Upcoming Scheduled ({shownUpcoming.length})
                </h2>
                {shownUpcoming.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 bg-slate-50 rounded-xl px-4">
                    No scheduled upcoming meetings{selectedDay ? " on this date" : ""}.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {shownUpcoming.map((m) => (
                      <MeetingCard key={m.id} meeting={m} variant="upcoming" />
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recent / Past ({shownRecent.length})
                </h2>
                {shownRecent.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 bg-slate-50 rounded-xl px-4">
                    No past meetings{selectedDay ? " on this date" : ""}.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {shownRecent.map((m) => (
                      <MeetingCard key={m.id} meeting={m} variant="recent" />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
