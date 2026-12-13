"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Calendar, MicOff, Video, VideoOff, Users } from "lucide-react";
import AppShell from "@/components/AppShell";
import { api, formatLocalDateTime, formatMeetingCode } from "@/lib/api";

export default function JoinInvitePage() {
  const params = useParams();
  const router = useRouter();
  const rawCode = Array.isArray(params?.code) ? params.code[0] : params?.code || "";

  const [user, setUser] = useState(null);
  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [muteAudio, setMuteAudio] = useState(false);
  const [turnOffVideo, setTurnOffVideo] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [prefs, setPrefs] = useState({ muteOnJoin: false, videoOffOnJoin: false });

  useEffect(() => {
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

    Promise.allSettled([api.getMe(), api.getMeeting(rawCode)]).then(
      ([meRes, meetingRes]) => {
        if (meRes.status === "fulfilled" && meRes.value?.user) {
          setUser(meRes.value.user);
          setDisplayName((prev) => prev || meRes.value.user.display_name);
        }
        if (meetingRes.status === "fulfilled") {
          setMeeting(meetingRes.value.meeting);
        } else {
          setNotFoundError(
            meetingRes.reason?.message || "This meeting ID does not exist."
          );
        }
        setLoading(false);
      }
    );
  }, [rawCode]);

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

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!meeting || !displayName.trim()) return;
    setJoining(true);
    setJoinError("");
    try {
      const joined = await api.joinMeeting(meeting.meeting_code, {
        display_name: displayName.trim(),
        is_muted: muteAudio,
        is_video_off: turnOffVideo,
      });
      try {
        sessionStorage.setItem(
          `zoom_participant_${meeting.meeting_code}`,
          JSON.stringify(joined.participant)
        );
      } catch {
        // ignore
      }
      const wantShare =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("share") === "1";
      router.push(`/meeting/${meeting.meeting_code}${wantShare ? "?share=1" : ""}`);
    } catch (err) {
      setJoinError(err.message || "Could not join meeting.");
      setJoining(false);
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
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </Link>

          {loading ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#0E72ED] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-slate-500">Checking meeting invite...</p>
            </div>
          ) : notFoundError ? (
            <div className="space-y-4 py-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto font-bold text-lg">
                !
              </div>
              <h1 className="text-xl font-bold text-slate-900">Meeting Not Found</h1>
              <p className="text-sm text-slate-500">{notFoundError}</p>
              <Link
                href="/join"
                className="inline-block px-5 py-2.5 rounded-xl bg-[#0E72ED] text-white text-sm font-medium hover:bg-[#0058CC]"
              >
                Try Another ID
              </Link>
            </div>
          ) : meeting.status === "ended" ? (
            <div className="space-y-4 py-4 text-center">
              <h1 className="text-xl font-bold text-slate-900">{meeting.title}</h1>
              <p className="text-sm text-slate-500">
                This meeting (ID: {formatMeetingCode(meeting.meeting_code)}) has already ended.
              </p>
              <Link
                href="/"
                className="inline-block px-5 py-2.5 rounded-xl bg-[#0E72ED] text-white text-sm font-medium hover:bg-[#0058CC]"
              >
                Return Home
              </Link>
            </div>
          ) : (
            <>
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0E72ED]">
                    {meeting.status === "live" ? "Live Meeting" : "Scheduled Meeting"}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {formatMeetingCode(meeting.meeting_code)}
                  </span>
                </div>
                <h1 className="text-lg font-bold text-slate-900">{meeting.title}</h1>
                {meeting.description && (
                  <p className="text-xs text-slate-500">{meeting.description}</p>
                )}
                <div className="flex items-center flex-wrap gap-3 text-xs text-slate-500 pt-1">
                  <span>Host: {meeting.host_name}</span>
                  {meeting.scheduled_start && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatLocalDateTime(meeting.scheduled_start)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {meeting.participant_count} joined
                  </span>
                </div>
              </div>

              <form onSubmit={handleJoin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your name to join"
                    required
                    maxLength={100}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm focus:border-[#0E72ED] focus:ring-2 focus:ring-blue-100 outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={muteAudio}
                      onChange={(e) => setMuteAudio(e.target.checked)}
                      className="w-4 h-4 accent-[#0E72ED]"
                    />
                    <MicOff className="w-4 h-4 text-slate-400" />
                    Join with microphone muted
                  </label>
                  <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={turnOffVideo}
                      onChange={(e) => setTurnOffVideo(e.target.checked)}
                      className="w-4 h-4 accent-[#0E72ED]"
                    />
                    <VideoOff className="w-4 h-4 text-slate-400" />
                    Join with camera off
                  </label>
                </div>

                {joinError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3.5 py-2.5 rounded-xl">
                    {joinError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!displayName.trim() || joining}
                  className="w-full py-2.5 rounded-xl bg-[#0E72ED] hover:bg-[#0058CC] disabled:bg-slate-300 text-white text-sm font-semibold flex items-center justify-center gap-2 transition min-h-[44px]"
                >
                  <Video className="w-4 h-4" />
                  {joining ? "Joining Room..." : "Join Meeting"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
