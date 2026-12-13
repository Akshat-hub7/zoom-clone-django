"use client";

import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Users,
  MessageSquare,
  MonitorUp,
  UserPlus,
} from "lucide-react";

export default function Toolbar({
  isMuted,
  isVideoOff,
  isScreenSharing,
  participantCount,
  unreadChatCount = 0,
  activePanel,
  isHost,
  onToggleMute,
  onToggleVideo,
  onToggleScreenShare,
  onTogglePanel,
  onOpenInvite,
  onLeaveClick,
}) {
  return (
    <footer className="bg-[#161618] border-t border-white/10 px-2 sm:px-5 pr-12 sm:pr-16 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-1 sm:gap-3 shrink-0 z-30">
      {/* Left: Audio & Video */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex flex-col items-center justify-center gap-1 min-w-[46px] sm:min-w-[64px] px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition ${
            isMuted
              ? "text-rose-400 hover:bg-white/10"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          {isMuted ? (
            <MicOff className="w-5 h-5 text-rose-500" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
          <span className="truncate">{isMuted ? "Unmute" : "Mute"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleVideo}
          className={`flex flex-col items-center justify-center gap-1 min-w-[46px] sm:min-w-[68px] px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition ${
            isVideoOff
              ? "text-rose-400 hover:bg-white/10"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          {isVideoOff ? (
            <VideoOff className="w-5 h-5 text-rose-500" />
          ) : (
            <Video className="w-5 h-5" />
          )}
          <span className="hidden sm:inline truncate">
            {isVideoOff ? "Start Video" : "Stop Video"}
          </span>
          <span className="sm:hidden truncate">Video</span>
        </button>
      </div>

      {/* Center: Participants, Chat, Share Screen, Invite */}
      <div className="flex items-center gap-0.5 sm:gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => onTogglePanel("participants")}
          className={`relative flex flex-col items-center justify-center gap-1 min-w-[46px] sm:min-w-[74px] px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition shrink-0 ${
            activePanel === "participants"
              ? "bg-white/15 text-white"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <div className="relative">
            <Users className="w-5 h-5" />
            <span className="absolute -top-1.5 -right-2.5 text-[10px] font-bold bg-slate-600 text-white px-1.5 rounded-full leading-tight">
              {participantCount}
            </span>
          </div>
          <span className="hidden sm:inline">Participants</span>
          <span className="sm:hidden">People</span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel("chat")}
          className={`relative flex flex-col items-center justify-center gap-1 min-w-[44px] sm:min-w-[64px] px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition shrink-0 ${
            activePanel === "chat"
              ? "bg-white/15 text-white"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <div className="relative">
            <MessageSquare className="w-5 h-5" />
            {unreadChatCount > 0 && activePanel !== "chat" && (
              <span className="absolute -top-1.5 -right-2 text-[10px] font-bold bg-zoom-blue text-white px-1.5 rounded-full leading-tight">
                {unreadChatCount}
              </span>
            )}
          </div>
          <span>Chat</span>
        </button>

        <button
          type="button"
          onClick={onToggleScreenShare}
          className={`flex flex-col items-center justify-center gap-1 min-w-[46px] sm:min-w-[76px] px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition shrink-0 ${
            isScreenSharing
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "text-[#24D05A] hover:bg-white/10"
          }`}
        >
          <MonitorUp className="w-5 h-5" />
          <span className="hidden sm:inline">
            {isScreenSharing ? "Stop Share" : "Share Screen"}
          </span>
          <span className="sm:hidden">Share</span>
        </button>

        <button
          type="button"
          onClick={onOpenInvite}
          className="flex flex-col items-center justify-center gap-1 min-w-[44px] sm:min-w-[64px] px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium text-slate-200 hover:bg-white/10 transition shrink-0"
        >
          <UserPlus className="w-5 h-5" />
          <span>Invite</span>
        </button>
      </div>

      {/* Right: Red Zoom End / Leave Button (kept clear of bottom-right corner overlays) */}
      <button
        type="button"
        onClick={onLeaveClick}
        className="px-3.5 sm:px-5 py-2 rounded-lg bg-[#E02828] hover:bg-[#C81E1E] text-white text-xs sm:text-sm font-semibold transition shrink-0 shadow-sm"
      >
        {isHost ? "End" : "Leave"}
      </button>
    </footer>
  );
}
