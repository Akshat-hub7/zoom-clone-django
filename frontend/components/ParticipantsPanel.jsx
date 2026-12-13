"use client";

import { Mic, MicOff, Video, VideoOff, UserX, VolumeX, X } from "lucide-react";

export default function ParticipantsPanel({
  participants,
  currentParticipantId,
  isHost,
  onMuteAll,
  onMuteParticipant,
  onRemoveParticipant,
  onClose,
}) {
  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 bg-black/55 z-30 lg:hidden"
        onClick={onClose}
      />

      <aside className="fixed inset-x-0 bottom-0 h-[70dvh] rounded-t-2xl lg:rounded-none lg:static lg:h-auto lg:w-80 bg-[#1E1E20] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col z-40 shadow-2xl lg:shadow-none shrink-0">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Participants ({participants.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close participants panel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {participants.map((p) => {
            const isMe = p.id === currentParticipantId;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-zoom-blue text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {p.initials || "?"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-white truncate">
                      {p.display_name}
                      {isMe ? " (You)" : ""}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {p.is_host ? "Host" : "Participant"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {p.is_muted ? (
                    <MicOff className="w-4 h-4 text-rose-500" />
                  ) : (
                    <Mic className="w-4 h-4 text-emerald-400" />
                  )}
                  {p.is_video_off ? (
                    <VideoOff className="w-4 h-4 text-slate-500" />
                  ) : (
                    <Video className="w-4 h-4 text-slate-300" />
                  )}

                  {isHost && !p.is_host && (
                    <div className="flex items-center gap-1 ml-1">
                      <button
                        type="button"
                        onClick={() => onMuteParticipant(p)}
                        title={p.is_muted ? "Unmute participant" : "Mute participant"}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-slate-200 transition"
                      >
                        {p.is_muted ? "Unmute" : "Mute"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveParticipant(p)}
                        title="Remove participant"
                        className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 transition"
                      >
                        <UserX className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {isHost && (
          <div className="p-3 border-t border-white/10 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onMuteAll}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
            >
              <VolumeX className="w-4 h-4" />
              Mute All
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
