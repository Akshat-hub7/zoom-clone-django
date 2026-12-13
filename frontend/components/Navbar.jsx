"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Search, Settings, LogOut, LogIn, UserPlus, Video } from "lucide-react";

export default function Navbar({
  user,
  searchQuery = "",
  onSearchChange,
  onOpenMenu,
  onOpenSettings,
  onLogout,
}) {
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        {onOpenMenu && (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-zoom-blue flex items-center justify-center shadow-sm">
            <Video className="w-5 h-5 text-white fill-white/20" />
          </div>
          <div className="leading-tight">
            <span className="font-bold text-slate-900 text-lg tracking-tight">
              Zoom
            </span>
            <span className="hidden sm:inline ml-1.5 text-xs font-semibold text-zoom-blue bg-blue-50 px-2 py-0.5 rounded-full">
              Workplace
            </span>
          </div>
        </Link>
      </div>

      {onSearchChange && (
        <div className="flex-1 max-w-md hidden sm:block">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search meetings or 10-digit ID..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-100/90 border border-transparent focus:border-zoom-blue focus:bg-white rounded-xl outline-none transition"
            />
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            title="Meeting & device settings"
            aria-label="Settings"
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
          >
            <Settings className="w-5 h-5" />
          </button>
        )}

        {user ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full hover:bg-slate-100 transition border border-slate-200/80"
            >
              <span className="w-8 h-8 rounded-full bg-zoom-blue text-white text-xs font-semibold flex items-center justify-center">
                {user.initials || "AM"}
              </span>
              <span className="hidden md:block text-sm font-medium text-slate-800 max-w-[140px] truncate">
                {user.display_name}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Available" />
            </button>

            {profileOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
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
                      onOpenSettings?.();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    Settings & Audio/Video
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
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl flex items-center gap-1.5 transition"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </Link>
            <Link
              href="/signup"
              className="px-3.5 py-2 text-sm font-medium bg-zoom-blue text-white hover:bg-zoom-blueHover rounded-xl flex items-center gap-1.5 transition"
            >
              <UserPlus className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Up</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
