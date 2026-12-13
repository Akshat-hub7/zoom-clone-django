"use client";

import { useEffect, useRef } from "react";
import { Mic, MicOff, MonitorUp, Shield } from "lucide-react";

export default function VideoTile({
  participant,
  stream = null,
  isLocal = false,
  isScreenTile = false,
}) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);

  const hasLiveVideo = Boolean(
    stream &&
      stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled) &&
      (!participant.is_video_off || isScreenTile)
  );

  useEffect(() => {
    const videoEl = videoRef.current;
    if (videoEl) {
      if (stream && hasLiveVideo) {
        if (videoEl.srcObject !== stream) {
          videoEl.srcObject = stream;
        }
        videoEl.play().catch(() => {});
      } else {
        videoEl.srcObject = null;
      }
    }
  }, [stream, hasLiveVideo]);

  useEffect(() => {
    if (isLocal || isScreenTile) return;
    const audioEl = audioRef.current;
    if (!audioEl) return;
    if (stream && stream.getAudioTracks().length > 0) {
      if (audioEl.srcObject !== stream) {
        audioEl.srcObject = stream;
      }
      audioEl.play().catch(() => {});
    } else {
      audioEl.srcObject = null;
    }
  }, [stream, isLocal, isScreenTile]);

  return (
    <div
      className={`relative rounded-2xl overflow-hidden bg-zoom-tile border transition-all flex items-center justify-center min-h-[200px] sm:min-h-[240px] ${
        isScreenTile
          ? "border-emerald-500/60 col-span-full min-h-[320px] sm:min-h-[420px]"
          : participant.is_host
          ? "border-blue-500/40"
          : "border-white/10"
      }`}
    >
      {!isLocal && !isScreenTile && (
        <audio ref={audioRef} autoPlay playsInline className="hidden" />
      )}

      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal || isScreenTile}
          className={`w-full h-full ${
            isScreenTile
              ? "object-contain bg-black"
              : `object-cover ${isLocal ? "scale-x-[-1]" : ""}`
          }`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 p-6 select-none">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-zoom-blue to-indigo-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
            {participant.initials || "?"}
          </div>
          <p className="text-xs text-slate-400">
            {participant.is_video_off ? "Camera off" : "Connecting video..."}
          </p>
        </div>
      )}

      {/* Top right status chips */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        {participant.is_screen_sharing && !isScreenTile && (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/90 text-white text-[11px] font-semibold">
            <MonitorUp className="w-3 h-3" />
            Sharing
          </span>
        )}
        {participant.is_host && (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zoom-blue/90 text-white text-[11px] font-semibold">
            <Shield className="w-3 h-3" />
            Host
          </span>
        )}
      </div>

      {/* Bottom left nameplate */}
      <div className="absolute bottom-3 left-3 max-w-[85%] flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-black/65 backdrop-blur-sm text-white text-xs font-medium">
        {!isScreenTile &&
          (participant.is_muted ? (
            <MicOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          ) : (
            <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ))}
        <span className="truncate">
          {isScreenTile
            ? `${participant.display_name}'s Screen`
            : `${participant.display_name}${isLocal ? " (You)" : ""}`}
        </span>
      </div>
    </div>
  );
}
