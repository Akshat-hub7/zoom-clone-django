"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Video,
  CalendarDays,
  MessageSquare,
  Settings,
  Search,
  Plus,
  LogOut,
  LogIn,
  UserPlus,
  Bell,
} from "lucide-react";
import Modal from "@/components/Modal";

const RAIL_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/meetings", label: "Meetings", icon: Video },
  { href: "/schedule", label: "Scheduler", icon: CalendarDays },
  { href: "/chat", label: "Chat", icon: MessageSquare },
];

export default function AppShell({
  user,
  searchQuery = "",
  onSearchChange,
  onInstantMeeting,
  onLogout,
  prefs,
  onUpdatePref,
  liveCount = 0,
  children,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const isActive = (href) => {
    if (href === "/") return pathname === "/";
    return pathname?.startsWith(href);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F4F5F8] text-slate-900 overflow-x-hidden">
      {/* Zoom Workplace Top Window Chrome */}
      <header className="sticky top-0 z-30 h-13 sm:h-14 bg-[#F4F5F8]/95 backdrop-blur border-b border-slate-200/80 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Zoom Workplace brand */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#0E72ED] flex items-center justify-center shadow-xs">
            <Video className="w-4 h-4 text-white fill-white/25" />
          </div>
          <div className="leading-none">
            <span className="block text-[10px] font-semibold text-slate-500 tracking-tight">
              zoom
            </span>
            <span className="block text-sm font-bold text-slate-900 tracking-tight -mt-0.5">
              Workplace
            </span>
          </div>
        </Link>

        {/* Center: Zoom-style search bar + quick '+' button */}
        <div className="flex-1 max-w-md flex items-center gap-1.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                if (onSearchChange) {
                  onSearchChange(e.target.value);
                } else if (e.target.value.trim()) {
                  router.push(`/meetings?q=${encodeURIComponent(e.target.value)}`);
                }
              }}
              placeholder="Search meetings or ID..."
              className="w-full h-8 sm:h-9 pl-8 pr-3 rounded-lg bg-[#E6E8EE] hover:bg-[#DFE2EA] focus:bg-white border border-transparent focus:border-[#0E72ED] text-base sm:text-xs text-slate-800 placeholder:text-slate-500 outline-none transition"
            />
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setQuickOpen((v) => !v)}
              title="Quick actions"
              aria-label="Quick actions"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#E6E8EE] hover:bg-[#DFE2EA] flex items-center justify-center text-slate-700 transition"
            >
              <Plus className="w-4 h-4" />
            </button>

            {quickOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setQuickOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      if (onInstantMeeting) onInstantMeeting();
                      else router.push("/");
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Video className="w-3.5 h-3.5 text-[#FF742E]" />
                    New instant meeting
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      router.push("/join");
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#0E72ED]" />
                    Join with ID
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      router.push("/schedule");
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-[#0E72ED]" />
                    Schedule meeting
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Quick status + notifications + Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href="/meetings"
            title={liveCount > 0 ? `${liveCount} live meeting(s)` : "Upcoming meetings"}
            className="relative hidden sm:flex w-8 h-8 rounded-lg hover:bg-slate-200/70 items-center justify-center text-slate-600 transition"
          >
            <Bell className="w-4 h-4" />
            {liveCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </Link>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="relative flex items-center gap-2 p-0.5 rounded-full hover:bg-slate-200/70 transition"
                title={user.display_name}
              >
                <span className="w-8 h-8 rounded-full bg-[#FF5A36] text-white text-xs font-bold flex items-center justify-center shadow-xs">
                  {user.initials || "AM"}
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[#F4F5F8] absolute bottom-0 right-0" />
              </button>

              {profileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {user.display_name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        @{user.username}
                        {user.email ? ` • ${user.email}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout?.();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 rounded-lg inline-flex items-center gap-1"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </Link>
              <Link
                href="/signup"
                className="px-2.5 py-1.5 text-xs font-semibold bg-[#0E72ED] text-white hover:bg-[#0058CC] rounded-lg inline-flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Up</span>
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Main Body: Left Zoom Icon Rail + Rounded Content Canvas */}
      <div className="flex flex-1 min-h-0 pb-14 md:pb-0">
        {/* Desktop / Tablet Zoom Icon Rail */}
        <aside className="hidden md:flex flex-col justify-between items-center w-[72px] shrink-0 py-3 px-1.5 bg-[#F4F5F8] select-none">
          <nav className="w-full space-y-1">
            {RAIL_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`w-full flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl transition ${
                    active
                      ? "bg-white text-[#0E72ED] shadow-xs font-semibold"
                      : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium"
                  }`}
                >
                  <Icon className="w-5 h-5 stroke-[1.8]" />
                  <span className="text-[11px] leading-none">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium transition"
          >
            <Settings className="w-5 h-5 stroke-[1.8]" />
            <span className="text-[11px] leading-none">Settings</span>
          </button>
        </aside>

        {/* Zoom Rounded White Workspace Canvas */}
        <main className="flex-1 min-w-0 bg-white md:rounded-tl-2xl md:border-t md:border-l border-slate-200/80 shadow-xs overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-slate-200 px-2 pb-[env(safe-area-inset-bottom)] flex items-center justify-around">
        {RAIL_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium ${
                active ? "text-[#0E72ED] font-semibold" : "text-slate-500"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium text-slate-500"
        >
          <Settings className="w-5 h-5" />
          <span>Settings</span>
        </button>
      </nav>

      {/* Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Meeting & Media Settings"
      >
        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Mute microphone when joining
              </p>
              <p className="text-xs text-slate-500">
                Join meetings with your mic muted automatically.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(prefs?.muteOnJoin)}
              onChange={(e) => onUpdatePref?.("muteOnJoin", e.target.checked)}
              className="w-4 h-4 accent-[#0E72ED] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Turn off camera when joining
              </p>
              <p className="text-xs text-slate-500">
                Keep camera off until you enable it inside the room.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(prefs?.videoOffOnJoin)}
              onChange={(e) => onUpdatePref?.("videoOffOnJoin", e.target.checked)}
              className="w-4 h-4 accent-[#0E72ED] shrink-0"
            />
          </label>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#0E72ED] text-white text-sm font-medium hover:bg-[#0058CC] transition"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
