import { Inbox } from "lucide-react";

export default function EmptyStateVisual({
  icon: Icon = Inbox,
  title = "لا توجد بيانات للعرض حالياً",
  description = "",
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3.5 rounded-2xl border border-[#DCDDF0] bg-white px-6 py-12 text-center shadow-[0_2px_10px_-6px_rgba(0,38,130,0.05)]">
      {/* Architectural Concentric Motif + Crisp Icon */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <svg
          viewBox="0 0 96 96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          <circle
            cx="48"
            cy="48"
            r="44"
            stroke="#DCDDF0"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />
          <circle cx="48" cy="48" r="32" fill="#F3F2FE" />
          <circle cx="48" cy="12" r="2.5" fill="#82F5C1" />
          <circle cx="84" cy="48" r="2.5" fill="#0037B0" fillOpacity="0.35" />
          <circle cx="12" cy="48" r="2.5" fill="#0037B0" fillOpacity="0.35" />
        </svg>
        <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#0037B0] shadow-[0_4px_12px_-4px_rgba(0,55,176,0.16)]">
          <Icon className="h-6 w-6" strokeWidth={1.85} aria-hidden="true" />
        </span>
      </div>

      <div className="flex max-w-md flex-col gap-1">
        <h3 className="font-['Cairo',sans-serif] text-[17px] font-bold text-[#1A1B23]">
          {title}
        </h3>
        {description && (
          <p className="font-['IBM_Plex_Sans_Arabic',sans-serif] text-sm leading-relaxed text-[#3B3E4D]">
            {description}
          </p>
        )}
      </div>

      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
