"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Check, Copy, Play } from "lucide-react";
import Navbar from "@/components/Navbar";
import {
  api,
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
  const [user, setUser] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => getDefaultDateAndTime().date);
  const [time, setTime] = useState(() => getDefaultDateAndTime().time);
  const [duration, setDuration] = useState(30);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [createdMeeting, setCreatedMeeting] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          setTitle((prev) => prev || `${res.user.first_name || "Alex"}'s Scheduled Meeting`);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !date || !time) {
      setError("Please fill in title, date, and time.");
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

  const inviteUrl = createdMeeting ? getInviteUrl(createdMeeting.meeting_code) : "";

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="min-h-screen bg-zoom-bg flex flex-col">
      <Navbar user={user} />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200/80 shadow-zoom p-6 sm:p-8 space-y-6">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">
              {createdMeeting ? "Meeting Scheduled" : "Schedule Meeting"}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {createdMeeting
                ? "Share the invite link below with your participants."
                : "Set a topic, date, time, and duration. Times are saved in UTC and shown in local time."}
            </p>
          </div>

          {createdMeeting ? (
            <div className="space-y-5">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                <h2 className="font-bold text-slate-900 text-base">
                  {createdMeeting.title}
                </h2>
                {createdMeeting.description && (
                  <p className="text-xs text-slate-600">{createdMeeting.description}</p>
                )}
                <div className="text-xs text-slate-600 flex flex-wrap gap-3 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-zoom-blue" />
                    {formatLocalDateTime(createdMeeting.scheduled_start)}
                  </span>
                  <span>• {createdMeeting.duration_minutes} mins</span>
                  <span className="font-mono">
                    ID: {formatMeetingCode(createdMeeting.meeting_code)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Invite Link
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-mono text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-4 py-2.5 rounded-xl bg-zoom-blue hover:bg-zoom-blueHover text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  href={`/meeting/${createdMeeting.meeting_code}`}
                  className="flex-1 py-2.5 rounded-xl bg-zoom-blue hover:bg-zoom-blueHover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Start Now
                </Link>
                <Link
                  href="/"
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium text-center hover:bg-slate-50 transition"
                >
                  Done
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
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-zoom-blue focus:ring-2 focus:ring-blue-100 outline-none"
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
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-zoom-blue focus:ring-2 focus:ring-blue-100 outline-none resize-none"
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
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-zoom-blue outline-none"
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
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-zoom-blue outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Duration
                  </label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-zoom-blue outline-none"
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
                  className="flex-1 py-2.5 text-center rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-zoom-blue hover:bg-zoom-blueHover disabled:opacity-60 text-white text-sm font-semibold transition"
                >
                  {saving ? "Saving..." : "Save Meeting"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
