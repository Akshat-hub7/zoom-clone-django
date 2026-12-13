"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Video, MicOff, VideoOff, ShieldCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import { api, extractMeetingCode, formatMeetingCode } from "@/lib/api";

export default function JoinPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [meetingInput, setMeetingInput] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [muteAudio, setMuteAudio] = useState(false);
  const [turnOffVideo, setTurnOffVideo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [prefs, setPrefs] = useState({ muteOnJoin: false, videoOffOnJoin: false });

  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          setDisplayName((prev) => prev || res.user.display_name);
        }
      })
      .catch(() => {});

    try {
      const saved = JSON.parse(localStorage.getItem("zoom_prefs") || "{}");
      setPrefs({
        muteOnJoin: Boolean(saved.muteOnJoin),
        videoOffOnJoin: Boolean(saved.videoOffOnJoin),
      });
      setMuteAudio(Boolean(saved.muteOnJoin));
      setTurnOffVideo(Boolean(saved.videoOffOnJoin));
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

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    router.push("/login");
  };

  const parsedCode = extractMeetingCode(meetingInput);
  const isFormValid = Boolean(parsedCode) && displayName.trim().length > 0;

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!isFormValid) return;

    setSubmitting(true);
    setError("");
    try {
      await api.getMeeting(parsedCode);
      const joined = await api.joinMeeting(parsedCode, {
        display_name: displayName.trim(),
        is_muted: muteAudio,
        is_video_off: turnOffVideo,
      });
      try {
        sessionStorage.setItem(
          `zoom_participant_${parsedCode}`,
          JSON.stringify(joined.participant)
        );
      } catch {
        // ignore
      }
      router.push(`/meeting/${parsedCode}`);
    } catch (err) {
      setError(err.message || "Unable to join that meeting.");
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      user={user}
      onLogout={handleLogout}
      prefs={prefs}
      onUpdatePref={updatePref}
    >
      <div className="flex items-center justify-center p-4 sm:p-8 min-h-full">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 sm:p-8 space-y-5">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">Join Meeting</h1>
            <p className="text-sm text-slate-500 mt-1">
              Enter a 10-digit Meeting ID, link, or paste the full Zoom invitation.
            </p>
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Meeting ID or Invitation Text
              </label>
              <textarea
                rows={2}
                value={meetingInput}
                onChange={(e) => {
                  setMeetingInput(e.target.value);
                  setError("");
                }}
                placeholder="382 928 5838 or paste full Zoom invite..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] focus:ring-2 focus:ring-blue-100 outline-none transition resize-none"
              />
              {parsedCode && (
                <p className="text-xs text-emerald-600 mt-1.5 flex items-center gap-1 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  Detected Meeting ID: {formatMeetingCode(parsedCode)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your name"
                maxLength={100}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] focus:ring-2 focus:ring-blue-100 outline-none transition"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={muteAudio}
                  onChange={(e) => setMuteAudio(e.target.checked)}
                  className="w-4 h-4 accent-[#0E72ED] rounded"
                />
                <MicOff className="w-4 h-4 text-slate-400" />
                Do not connect to audio
              </label>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={turnOffVideo}
                  onChange={(e) => setTurnOffVideo(e.target.checked)}
                  className="w-4 h-4 accent-[#0E72ED] rounded"
                />
                <VideoOff className="w-4 h-4 text-slate-400" />
                Turn off my video
              </label>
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
                disabled={!isFormValid || submitting}
                className="flex-1 py-2.5 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2 transition min-h-[44px]"
              >
                <Video className="w-4 h-4" />
                {submitting ? "Joining..." : "Join"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
