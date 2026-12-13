"use client";

import { useEffect, useRef } from "react";
import { Mic, MicOff, MonitorUp, Shield } from "lucide-react";

export default function VideoTile({
  participant,
  stream = null,
  isLocal = false,
  isScreenTile = false,
  compact = false,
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

  const isActiveVoice = !participant.is_muted && !isScreenTile;

  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-[#242426] flex items-center justify-center w-full h-full transition-all ${
        compact ? "min-h-[96px]" : "min-h-[170px] sm:min-h-[220px]"
      } ${
        isScreenTile
          ? "ring-2 ring-emerald-500/70"
          : isActiveVoice
          ? "ring-2 ring-emerald-400/75"
          : "ring-1 ring-white/10"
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
        <div className="flex flex-col items-center justify-center gap-2 p-3 select-none">
          <div
            className={`rounded-full bg-gradient-to-br from-[#0E72ED] to-[#0048DB] flex items-center justify-center text-white font-bold shadow-lg ${
              compact ? "w-11 h-11 text-sm" : "w-16 h-16 sm:w-20 sm:h-20 text-xl sm:text-2xl"
            }`}
          >
            {participant.initials || "?"}
          </div>
        </div>
      )}

      {/* Top right subtle badges */}
      {!compact && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {participant.is_screen_sharing && !isScreenTile && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/90 text-white text-[10px] font-semibold">
              <MonitorUp className="w-3 h-3" />
              Sharing
            </span>
          )}
          {participant.is_host && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/55 text-blue-300 text-[10px] font-semibold border border-white/10">
              <Shield className="w-3 h-3" />
              Host
            </span>
          )}
        </div>
      )}

      {/* Zoom-authentic bottom-left translucent nameplate */}
      <div
        className={`absolute flex items-center gap-1.5 rounded-md bg-black/65 backdrop-blur-xs text-white font-medium max-w-[88%] ${
          compact ? "bottom-1.5 left-1.5 px-1.5 py-0.5 text-[10px]" : "bottom-2.5 left-2.5 px-2.5 py-1 text-xs"
        }`}
      >
        {!isScreenTile &&
          (participant.is_muted ? (
            <MicOff className="w-3.5 h-3.5 text-rose-500 shrink-0" />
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
