import { cn } from "@/lib/utils";

/** ReggyPOS app mark: violet tile with a receipt and an "R". */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("h-10 w-10 shrink-0", className)} aria-hidden="true">
      <defs>
        <linearGradient id="reggypos-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c5cf2" />
          <stop offset="1" stopColor="#3a257f" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#reggypos-mark)" />
      <path
        d="M150 112h212a22 22 0 0 1 22 22v262l-30-20-30 20-30-20-30 20-30-20-30 20-30-20-30 20V134a22 22 0 0 1 22-22z"
        fill="#fff"
        opacity=".14"
      />
      <path
        d="M190 146h92c52 0 86 30 86 76 0 34-19 59-50 70l58 92h-62l-51-84h-21v84h-52V146zm52 44v66h38c22 0 36-13 36-33s-14-33-36-33h-38z"
        fill="#fff"
      />
    </svg>
  );
}

/** Mark + wordmark. `tone="light"` for dark backgrounds. */
export function BrandLogo({
  className,
  markClassName,
  tone = "dark",
  tagline,
}: {
  className?: string;
  markClassName?: string;
  tone?: "dark" | "light";
  tagline?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <BrandMark className={markClassName} />
      <div className="leading-tight">
        <div className={cn("text-xl font-extrabold tracking-tight", tone === "light" ? "text-white" : "text-ink")}>
          Reggy<span className={tone === "light" ? "text-purple-300" : "text-purple-600"}>POS</span>
        </div>
        {tagline && (
          <div className={cn("text-xs font-medium", tone === "light" ? "text-white/60" : "text-ink-500")}>{tagline}</div>
        )}
      </div>
    </div>
  );
}
