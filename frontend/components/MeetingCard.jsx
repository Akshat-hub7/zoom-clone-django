"use client";

import { useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Copy, Check, Play, Users } from "lucide-react";
import {
  formatLocalDateTime,
  formatLocalTimeRange,
  formatMeetingCode,
  getInviteUrl,
} from "@/lib/api";

export default function MeetingCard({ meeting, variant = "upcoming" }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getInviteUrl(meeting.meeting_code));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const isLive = meeting.status === "live";
  const isEnded = meeting.status === "ended";

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 hover:border-slate-300 hover:shadow-zoom transition flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          {isLive && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              LIVE
            </span>
          )}
          <h3 className="font-semibold text-slate-900 text-sm sm:text-base truncate">
            {meeting.title}
          </h3>
        </div>

        {meeting.description && (
          <p className="text-xs text-slate-500 line-clamp-1">{meeting.description}</p>
        )}

        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 pt-0.5">
          {meeting.scheduled_start ? (
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {variant === "recent"
                ? formatLocalDateTime(meeting.ended_at || meeting.scheduled_start)
                : `${formatLocalDateTime(meeting.scheduled_start)} (${formatLocalTimeRange(
                    meeting.scheduled_start,
                    meeting.duration_minutes
                  )})`}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {formatLocalDateTime(meeting.started_at || meeting.created_at)}
            </span>
          )}
          <span className="font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
            ID: {formatMeetingCode(meeting.meeting_code)}
          </span>
          {isLive && (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <Users className="w-3.5 h-3.5" />
              {meeting.participant_count} in room
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!isEnded && (
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                Copy Link
              </>
            )}
          </button>
        )}

        {isEnded ? (
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-medium">
            Ended • {meeting.duration_minutes}m
          </span>
        ) : (
          <Link
            href={`/meeting/${meeting.meeting_code}`}
            className="px-4 py-2 rounded-xl bg-zoom-blue hover:bg-zoom-blueHover text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition shadow-sm"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            {isLive ? "Join" : "Start"}
          </Link>
        )}
      </div>
    </div>
  );
}
