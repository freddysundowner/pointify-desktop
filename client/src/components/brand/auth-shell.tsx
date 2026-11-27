import { useEffect, useState, type ReactNode } from "react";
import { Check, Wifi, WifiOff } from "lucide-react";
import { BrandLogo } from "./logo";
import { cn } from "@/lib/utils";

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

const WIDTHS = { sm: "max-w-[440px]", md: "max-w-[520px]", lg: "max-w-[920px]" } as const;

/**
 * Full-screen till frame for sign-in, sign-up and shop setup: a status bar
 * (brand, clock, connection) and one centred app panel. Used on desktop.
 */
export function AuthShell({ children, width = "sm" }: { children: ReactNode; width?: keyof typeof WIDTHS }) {
  const now = useClock();
  const online = useOnline();
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-ink-950 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(124,92,242,0.28),transparent_60%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "24px 24px" }}
      />

      {/* Status bar */}
      <header className="relative flex h-14 items-center justify-between border-b border-white/10 px-6">
        <BrandLogo tone="light" markClassName="h-8 w-8" className="[&_div.text-xl]:text-base" />
        <div className="flex items-center gap-5 text-sm">
          <span className={cn("flex items-center gap-1.5 text-xs font-semibold", online ? "text-emerald-300" : "text-amber-300")}>
            {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {online ? "Online" : "Offline"}
          </span>
          <span className="hidden text-white/50 sm:inline">
            {now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
          </span>
          <span className="font-semibold tabular-nums">{now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      </header>

      {/* App panel */}
      <main className="relative flex flex-1 items-center justify-center p-6">
        <div className={cn("w-full overflow-hidden rounded-3xl bg-white text-ink shadow-2xl shadow-black/50 ring-1 ring-white/10", WIDTHS[width])}>
          {children}
        </div>
      </main>

      <footer className="relative flex h-10 items-center justify-center text-[11px] text-white/35">
        ReggyPOS · {now.getFullYear()}
      </footer>
    </div>
  );
}

/** Title block at the top of an app panel. */
export function AuthHeading({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      {eyebrow && <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-purple-600">{eyebrow}</div>}
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
      {subtitle && <p className="mt-1.5 text-sm text-ink-500">{subtitle}</p>}
    </div>
  );
}

/** Two-column setup wizard inside the app panel: step rail on the left, form on the right. */
export function SetupWizard({ step, children }: { step: 1 | 2; children: ReactNode }) {
  const steps = [
    { n: 1, title: "Your account", text: "Owner name, email and password" },
    { n: 2, title: "Your shop", text: "Name, type, address and currency" },
    { n: 3, title: "Start selling", text: "Add products and open the till" },
  ];
  return (
    <div className="grid md:grid-cols-[260px_1fr]">
      <aside className="hidden flex-col bg-ink-50 p-7 md:flex">
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-400">Setup</div>
        <ol className="mt-5 space-y-1">
          {steps.map((s) => {
            const done = s.n < step;
            const active = s.n === step;
            return (
              <li key={s.n} className={cn("flex gap-3 rounded-xl p-3", active && "bg-white shadow-card")}>
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    done ? "bg-emerald-500 text-white" : active ? "bg-purple-600 text-white" : "bg-ink-200 text-ink-500",
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : s.n}
                </span>
                <div>
                  <div className={cn("text-sm font-semibold", active ? "text-ink" : "text-ink-500")}>{s.title}</div>
                  <div className="text-xs text-ink-400">{s.text}</div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-auto rounded-xl border border-ink-200 bg-white p-4 text-xs leading-relaxed text-ink-500">
          You can change everything later in <span className="font-semibold text-ink-700">Settings</span>.
        </div>
      </aside>
      <div className="p-7 md:p-9">{children}</div>
    </div>
  );
}
