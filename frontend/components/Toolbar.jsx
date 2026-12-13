"use client";

import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Users,
  MessageSquare,
  MonitorUp,
  Link2,
  Check,
  PhoneOff,
} from "lucide-react";

export default function Toolbar({
  isMuted,
  isVideoOff,
  isScreenSharing,
  participantCount,
  unreadChatCount = 0,
  activePanel,
  copiedInvite,
  isHost,
  onToggleMute,
  onToggleVideo,
  onToggleScreenShare,
  onTogglePanel,
  onCopyInvite,
  onLeave,
}) {
  return (
    <footer className="bg-[#141416] border-t border-white/10 px-3 sm:px-6 py-3 flex items-center justify-between gap-2 flex-wrap">
      {/* Left: Audio & Video */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition ${
            isMuted
              ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          <span>{isMuted ? "Unmute" : "Mute"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleVideo}
          className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition ${
            isVideoOff
              ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          {isVideoOff ? (
            <VideoOff className="w-5 h-5" />
          ) : (
            <Video className="w-5 h-5" />
          )}
          <span>{isVideoOff ? "Start Video" : "Stop Video"}</span>
        </button>
      </div>

      {/* Center: Participants, Chat, Share, Invite */}
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => onTogglePanel("participants")}
          className={`relative flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition ${
            activePanel === "participants"
              ? "bg-white/15 text-white"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <div className="relative">
            <Users className="w-5 h-5" />
            <span className="absolute -top-1.5 -right-2.5 text-[10px] font-bold bg-slate-700 text-white px-1.5 rounded-full">
              {participantCount}
            </span>
          </div>
          <span className="hidden sm:inline">Participants</span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel("chat")}
          className={`relative flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition ${
            activePanel === "chat"
              ? "bg-white/15 text-white"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <div className="relative">
            <MessageSquare className="w-5 h-5" />
            {unreadChatCount > 0 && activePanel !== "chat" && (
              <span className="absolute -top-1.5 -right-2 text-[10px] font-bold bg-zoom-blue text-white px-1.5 rounded-full">
                {unreadChatCount}
              </span>
            )}
          </div>
          <span className="hidden sm:inline">Chat</span>
        </button>

        <button
          type="button"
          onClick={onToggleScreenShare}
          className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition ${
            isScreenSharing
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "text-emerald-400 hover:bg-white/10"
          }`}
        >
          <MonitorUp className="w-5 h-5" />
          <span className="hidden sm:inline">
            {isScreenSharing ? "Stop Share" : "Share"}
          </span>
        </button>

        <button
          type="button"
          onClick={onCopyInvite}
          className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 transition"
        >
          {copiedInvite ? (
            <Check className="w-5 h-5 text-emerald-400" />
          ) : (
            <Link2 className="w-5 h-5" />
          )}
          <span className="hidden sm:inline">
            {copiedInvite ? "Copied" : "Invite"}
          </span>
        </button>
      </div>

      {/* Right: Leave / End */}
      <button
        type="button"
        onClick={onLeave}
        className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition"
      >
        <PhoneOff className="w-4 h-4" />
        <span>{isHost ? "End Meeting" : "Leave"}</span>
      </button>
    </footer>
  );
}
