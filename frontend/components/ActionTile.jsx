"use client";

export default function ActionTile({
  icon: Icon,
  label,
  variant = "blue",
  onClick,
  disabled = false,
  loading = false,
}) {
  const isOrange = variant === "orange";
  const tileClasses = isOrange
    ? "bg-[#FF742E] hover:bg-[#F0641D] shadow-sm"
    : "bg-[#0E72ED] hover:bg-[#0058CC] shadow-sm";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="group flex flex-col items-center gap-2 focus:outline-none disabled:opacity-60 min-w-[66px] sm:min-w-[78px]"
    >
      <div
        className={`w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-[18px] flex items-center justify-center text-white transition-all duration-150 group-hover:-translate-y-0.5 group-active:scale-95 ${tileClasses}`}
      >
        {loading ? (
          <span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
        ) : (
          <Icon className="w-6 h-6 stroke-[2]" />
        )}
      </div>
      <span className="text-[11px] sm:text-xs font-medium text-slate-700 group-hover:text-slate-900 text-center whitespace-nowrap">
        {label}
      </span>
    </button>
  );
}
