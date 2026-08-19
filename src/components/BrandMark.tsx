export function BrandMark({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <div className={`${className} rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 shadow-sm flex items-center justify-center shrink-0`}>
      <svg viewBox="0 0 32 32" className="w-[58%] h-[58%] text-white" fill="none" aria-hidden>
        <rect x="6" y="8" width="20" height="18" rx="3" stroke="currentColor" strokeWidth="2" />
        <path d="M6 13h20" stroke="currentColor" strokeWidth="2" />
        <path d="M11 6v5M21 6v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="12" cy="18" r="1.4" fill="currentColor" />
        <circle cx="16" cy="18" r="1.4" fill="currentColor" />
        <circle cx="20" cy="18" r="1.4" fill="currentColor" />
        <circle cx="12" cy="22" r="1.4" fill="currentColor" />
        <circle cx="16" cy="22" r="1.4" fill="currentColor" />
      </svg>
    </div>
  );
}
