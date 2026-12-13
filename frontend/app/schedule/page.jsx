"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Check, Copy, Play } from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  api,
  formatInviteText,
  formatLocalDateTime,
  formatMeetingCode,
  getInviteUrl,
} from "@/lib/api";

function getDefaultDateAndTime() {
  const dt = new Date(Date.now() + 60 * 60 * 1000);
  dt.setMinutes(0, 0, 0);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  const hh = String(dt.getHours()).padStart(2, "0");
  const min = String(dt.getMinutes()).padStart(2, "0");
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
}

export default function SchedulePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => getDefaultDateAndTime().date);
  const [time, setTime] = useState(() => getDefaultDateAndTime().time);
  const [duration, setDuration] = useState(30);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [createdMeeting, setCreatedMeeting] = useState(null);
  const [copiedMode, setCopiedMode] = useState("");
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

    api
      .getMe()
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          setTitle(
            (prev) =>
              prev || `${res.user.first_name || res.user.display_name}'s Zoom Meeting`
          );
        }
      })
      .catch(() => {});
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !date || !time) {
      setError("Please fill in topic, date, and time.");
      return;
    }

    const localDt = new Date(`${date}T${time}:00`);
    if (Number.isNaN(localDt.getTime())) {
      setError("Please choose a valid date and time.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await api.scheduleMeeting({
        title: title.trim(),
        description: description.trim(),
        scheduled_start: localDt.toISOString(),
        duration_minutes: Number(duration),
      });
      setCreatedMeeting(res.meeting);
    } catch (err) {
      setError(err.message || "Failed to schedule meeting.");
    } finally {
      setSaving(false);
    }
  };

  const inviteText = createdMeeting
    ? formatInviteText(createdMeeting, user?.display_name || "Host")
    : "";
  const inviteUrl = createdMeeting ? getInviteUrl(createdMeeting.meeting_code) : "";

  const handleCopy = async (mode) => {
    const content = mode === "invite" ? inviteText : inviteUrl;
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(""), 2000);
    } catch {
      setCopiedMode("");
    }
  };

  return (
    <AppShell
      user={user}
      onInstantMeeting={handleInstantMeeting}
      onLogout={handleLogout}
      prefs={prefs}
      onUpdatePref={updatePref}
    >
      <div className="flex items-center justify-center p-4 sm:p-8 min-h-full">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 sm:p-8 space-y-5">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">
              {createdMeeting ? "Meeting Scheduled" : "Schedule Meeting"}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {createdMeeting
                ? "Share the Zoom invitation below so anyone can join by link or Meeting ID."
                : "Set a topic, date, time, and duration."}
            </p>
          </div>

          {createdMeeting ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="font-bold text-slate-900 text-base">
                    {createdMeeting.title}
                  </h2>
                  <span className="font-mono text-xs bg-blue-50 text-[#0E72ED] px-2.5 py-1 rounded-lg font-semibold">
                    ID: {formatMeetingCode(createdMeeting.meeting_code)}
                  </span>
                </div>
                {createdMeeting.description && (
                  <p className="text-xs text-slate-600">{createdMeeting.description}</p>
                )}
                <div className="text-xs text-slate-600 flex flex-wrap gap-3 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#0E72ED]" />
                    {formatLocalDateTime(createdMeeting.scheduled_start)}
                  </span>
                  <span>• {createdMeeting.duration_minutes} mins</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Zoom Invitation
                </label>
                <pre className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-sans text-slate-700 whitespace-pre-wrap break-all leading-relaxed">
                  {inviteText}
                </pre>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCopy("invite")}
                  className="py-2.5 px-4 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition min-h-[44px]"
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
                  className="py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition min-h-[44px]"
                >
                  {copiedMode === "link" ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      Copied Link
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-400" />
                      Copy Link Only
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  href={`/meeting/${createdMeeting.meeting_code}`}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition min-h-[44px]"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Start Now
                </Link>
                <Link
                  href="/meetings"
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium text-center hover:bg-slate-50 transition min-h-[44px] flex items-center justify-center"
                >
                  View in Meetings
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Topic
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Weekly Team Sync"
                  required
                  maxLength={200}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] focus:ring-2 focus:ring-blue-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Agenda items or notes..."
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] focus:ring-2 focus:ring-blue-100 outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Time
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Duration
                  </label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:border-[#0E72ED] outline-none"
                  >
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>1 hour</option>
                    <option value={90}>1.5 hours</option>
                    <option value={120}>2 hours</option>
                  </select>
                </div>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3.5 py-2.5 rounded-xl">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <Link
                  href="/"
                  className="flex-1 py-2.5 text-center rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition min-h-[44px] flex items-center justify-center"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] disabled:opacity-60 text-white text-sm font-semibold transition min-h-[44px]"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
