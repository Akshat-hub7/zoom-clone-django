"use client";

import { useState } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Users,
  MessageSquare,
  Heart,
  Share,
  Shield,
  MoreHorizontal,
  X,
  UserPlus,
  VolumeX,
  LayoutGrid,
} from "lucide-react";

const REACTIONS = ["👏", "👍", "❤️", "😂", "😮", "🎉"];

export default function Toolbar({
  isMuted,
  isVideoOff,
  isScreenSharing,
  participantCount,
  unreadChatCount = 0,
  activePanel,
  isHost,
  viewMode,
  onToggleMute,
  onToggleVideo,
  onToggleScreenShare,
  onTogglePanel,
  onSendReaction,
  onMuteAll,
  onOpenInvite,
  onToggleView,
  onLeaveClick,
}) {
  const [reactOpen, setReactOpen] = useState(false);
  const [hostToolsOpen, setHostToolsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <footer className="relative bg-[#0B0B0C] border-t border-white/10 px-2 sm:px-4 pr-14 sm:pr-16 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-1 sm:gap-2 shrink-0 z-30">
      {/* Left: Audio & Video */}
      <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleMute}
          className="flex flex-col items-center justify-center gap-1 min-w-[44px] sm:min-w-[56px] px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium text-slate-200 hover:bg-white/10 transition"
        >
          {isMuted ? (
            <MicOff className="w-5 h-5 text-rose-500" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
          <span>{isMuted ? "Unmute" : "Audio"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleVideo}
          className="flex flex-col items-center justify-center gap-1 min-w-[44px] sm:min-w-[56px] px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium text-slate-200 hover:bg-white/10 transition"
        >
          {isVideoOff ? (
            <VideoOff className="w-5 h-5 text-rose-500" />
          ) : (
            <Video className="w-5 h-5" />
          )}
          <span>Video</span>
        </button>
      </div>

      {/* Center: Participants, Chat, React, Share, Host tools, More */}
      <div className="flex items-center justify-center gap-0.5 sm:gap-2 relative">
        <button
          type="button"
          onClick={() => onTogglePanel("participants")}
          className={`relative flex flex-col items-center justify-center gap-1 min-w-[46px] sm:min-w-[66px] px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition ${
            activePanel === "participants"
              ? "bg-white/15 text-white"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <div className="relative">
            <Users className="w-5 h-5" />
            <span className="absolute -top-1.5 -right-2.5 text-[10px] font-semibold text-slate-200">
              {participantCount}
            </span>
          </div>
          <span className="hidden sm:inline">Participants</span>
          <span className="sm:hidden">People</span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel("chat")}
          className={`relative flex flex-col items-center justify-center gap-1 min-w-[42px] sm:min-w-[56px] px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition ${
            activePanel === "chat"
              ? "bg-white/15 text-white"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <div className="relative">
            <MessageSquare className="w-5 h-5" />
            {unreadChatCount > 0 && activePanel !== "chat" && (
              <span className="absolute -top-1.5 -right-2 text-[10px] font-bold bg-[#0E72ED] text-white px-1.5 rounded-full leading-tight">
                {unreadChatCount}
              </span>
            )}
          </div>
          <span>Chat</span>
        </button>

        {/* React */}
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => {
              setHostToolsOpen(false);
              setMoreOpen(false);
              setReactOpen((v) => !v);
            }}
            className="flex flex-col items-center justify-center gap-1 min-w-[56px] px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-200 hover:bg-white/10 transition"
          >
            <Heart className="w-5 h-5" />
            <span>React</span>
          </button>

          {reactOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setReactOpen(false)}
              />
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-[#232325] border border-white/15 rounded-2xl shadow-2xl px-2.5 py-2 flex items-center gap-1.5 z-50">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      setReactOpen(false);
                      onSendReaction?.(emoji);
                    }}
                    className="w-9 h-9 rounded-xl hover:bg-white/15 flex items-center justify-center text-lg transition"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Share Screen */}
        <button
          type="button"
          onClick={onToggleScreenShare}
          className={`flex flex-col items-center justify-center gap-1 min-w-[44px] sm:min-w-[58px] px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition ${
            isScreenSharing
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <Share className={`w-5 h-5 ${isScreenSharing ? "text-white" : ""}`} />
          <span>{isScreenSharing ? "Stop" : "Share"}</span>
        </button>

        {/* Host tools */}
        {isHost && (
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => {
                setReactOpen(false);
                setMoreOpen(false);
                setHostToolsOpen((v) => !v);
              }}
              className="flex flex-col items-center justify-center gap-1 min-w-[66px] px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-200 hover:bg-white/10 transition"
            >
              <Shield className="w-5 h-5" />
              <span>Host tools</span>
            </button>

            {hostToolsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setHostToolsOpen(false)}
                />
                <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-48 bg-[#232325] border border-white/15 rounded-2xl shadow-2xl py-1.5 z-50 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setHostToolsOpen(false);
                      onMuteAll?.();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-slate-200 hover:bg-white/10 flex items-center gap-2"
                  >
                    <VolumeX className="w-4 h-4 text-slate-400" />
                    Mute All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHostToolsOpen(false);
                      onOpenInvite?.();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-slate-200 hover:bg-white/10 flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4 text-slate-400" />
                    Invite Participants
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* More */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setReactOpen(false);
              setHostToolsOpen(false);
              setMoreOpen((v) => !v);
            }}
            className="flex flex-col items-center justify-center gap-1 min-w-[42px] sm:min-w-[54px] px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium text-slate-200 hover:bg-white/10 transition"
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>More</span>
          </button>

          {moreOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMoreOpen(false)}
              />
              <div className="absolute bottom-14 right-0 w-48 bg-[#232325] border border-white/15 rounded-2xl shadow-2xl py-1.5 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenInvite?.();
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-slate-200 hover:bg-white/10 flex items-center gap-2"
                >
                  <UserPlus className="w-4 h-4 text-slate-400" />
                  Invite & Copy Info
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onToggleView?.();
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-slate-200 hover:bg-white/10 flex items-center gap-2"
                >
                  <LayoutGrid className="w-4 h-4 text-slate-400" />
                  Switch to {viewMode === "gallery" ? "Speaker" : "Gallery"}
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onMuteAll?.();
                    }}
                    className="w-full md:hidden px-3.5 py-2.5 text-left text-slate-200 hover:bg-white/10 flex items-center gap-2"
                  >
                    <VolumeX className="w-4 h-4 text-slate-400" />
                    Mute All
                  </button>
                )}
                <div className="sm:hidden px-3 py-2 border-t border-white/10 flex items-center justify-between">
                  {REACTIONS.slice(0, 5).map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onSendReaction?.(emoji);
                      }}
                      className="text-base p-1 hover:bg-white/10 rounded-lg"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right: Zoom Circular Red End / Leave Button */}
      <button
        type="button"
        onClick={onLeaveClick}
        className="flex flex-col items-center justify-center gap-1 min-w-[46px] sm:min-w-[56px] px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-medium text-slate-200 hover:bg-white/10 transition shrink-0"
      >
        <span className="w-6 h-6 rounded-full bg-[#E02828] hover:bg-[#C81E1E] text-white flex items-center justify-center shadow-sm">
          <X className="w-3.5 h-3.5 stroke-[2.5]" />
        </span>
        <span>{isHost ? "End" : "Leave"}</span>
      </button>
    </footer>
  );
}
