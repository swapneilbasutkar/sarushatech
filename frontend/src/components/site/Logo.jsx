export const LogoMark = ({ className = "h-9 w-9" }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect width="32" height="32" rx="7" fill="#0B0F17" />
    <path d="M23 9.5H9.5v6.5h13v6.5H9" fill="none" stroke="#F5F4F0" strokeWidth="3" strokeLinecap="square" />
    <circle cx="24" cy="23" r="2.2" fill="#E63946" />
  </svg>
);

export const Logo = ({ light = false }) => (
  <span className="flex items-center gap-2.5">
    <LogoMark />
    <span className="leading-none">
      <span className={`font-display block text-[17px] font-bold tracking-tight ${light ? "text-white" : "text-[#0B0F17]"}`}>
        Sarusha
      </span>
      <span className={`font-mono block text-[10px] uppercase tracking-[0.22em] ${light ? "text-zinc-400" : "text-[#556070]"}`}>
        Technologies
      </span>
    </span>
  </span>
);
