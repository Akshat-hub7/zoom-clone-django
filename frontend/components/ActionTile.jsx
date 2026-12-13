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
    ? "bg-zoom-orange hover:bg-zoom-orangeHover shadow-zoomOrange"
    : "bg-zoom-blue hover:bg-zoom-blueHover shadow-zoomTile";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="group flex flex-col items-center gap-2 focus:outline-none disabled:opacity-60 w-full"
    >
      <div
        className={`w-[68px] h-[68px] sm:w-[82px] sm:h-[82px] rounded-[22px] flex items-center justify-center text-white transition-all duration-150 group-hover:-translate-y-0.5 group-active:scale-95 ${tileClasses}`}
      >
        {loading ? (
          <span className="w-6 h-6 border-2 border-white/40 border-t-white rounded-full animate-spin" />
        ) : (
          <Icon className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2]" />
        )}
      </div>
      <span className="text-xs sm:text-[13px] font-medium text-slate-700 group-hover:text-slate-900 text-center leading-tight">
        {label}
      </span>
    </button>
  );
}
