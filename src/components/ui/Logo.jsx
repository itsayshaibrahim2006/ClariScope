export default function Logo({ size = 32 }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#2f78c4" />
        <circle cx="15" cy="15" r="6" fill="none" stroke="#fff" strokeWidth="2.5" />
        <path d="M19.5 19.5 25 25" stroke="#ffd2e0" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="text-lg font-extrabold tracking-tight text-navy-900">ClariScope</span>
    </span>
  );
}
