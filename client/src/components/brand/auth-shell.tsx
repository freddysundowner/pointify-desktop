import type { ReactNode } from "react";
import { BarChart3, Boxes, ScanBarcode, WifiOff } from "lucide-react";
import { BrandLogo } from "./logo";

const FEATURES = [
  { icon: ScanBarcode, title: "Fast checkout", text: "Scan, tap and take cash, card or mobile money." },
  { icon: Boxes, title: "Live stock", text: "Every sale updates stock across your shops." },
  { icon: BarChart3, title: "Clear reports", text: "Profit, expenses and best sellers at a glance." },
  { icon: WifiOff, title: "Keeps selling offline", text: "Sales sync as soon as you're back online." },
];

const RECEIPT = [
  { name: "Arabica Coffee 250g", qty: 2, price: "15.98" },
  { name: "Whole Milk 1L", qty: 3, price: "4.47" },
  { name: "Brown Bread Loaf", qty: 1, price: "1.99" },
];

/** Split-screen frame for sign-in, sign-up and password screens (desktop). */
export function AuthShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] bg-background">
      {/* Brand panel */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-ink-950 p-12 text-white">
        <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-purple-600/40 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 translate-x-1/3 translate-y-1/3 rounded-full bg-purple-400/25 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "28px 28px" }}
        />

        <BrandLogo tone="light" tagline="Point of sale" className="relative" markClassName="h-11 w-11" />

        <div className="relative max-w-lg">
          <h2 className="text-4xl font-extrabold leading-[1.1] tracking-tight">
            Run your whole shop
            <br />
            <span className="bg-gradient-to-r from-purple-300 to-purple-100 bg-clip-text text-transparent">from one screen.</span>
          </h2>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon className="h-5 w-5 text-purple-200" />
                </div>
                <div>
                  <div className="text-sm font-semibold">{title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-white/60">{text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Receipt mock-up */}
        <div className="relative ml-auto w-72 rotate-[-3deg] rounded-2xl bg-white p-5 text-ink shadow-2xl shadow-black/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-400">Sale #1042</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-600">PAID</span>
          </div>
          <div className="mt-3 space-y-2 border-y border-dashed border-ink-200 py-3">
            {RECEIPT.map((r) => (
              <div key={r.name} className="flex justify-between text-xs">
                <span className="text-ink-600">
                  {r.qty} × {r.name}
                </span>
                <span className="font-semibold tabular-nums">{r.price}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-end justify-between">
            <span className="text-xs font-semibold text-ink-500">Total</span>
            <span className="text-2xl font-extrabold tabular-nums text-purple-700">$22.44</span>
          </div>
        </div>
      </aside>

      {/* Form side */}
      <main className="flex min-h-screen flex-col px-6 py-10 sm:px-12">
        <div className="lg:hidden">
          <BrandLogo />
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-md">{children}</div>
        </div>
        <p className="text-center text-xs text-ink-400">{footer ?? `© ${new Date().getFullYear()} ReggyPOS. All rights reserved.`}</p>
      </main>
    </div>
  );
}

/** Large heading block used at the top of each auth form. */
export function AuthHeading({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-8">
      {eyebrow && <div className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-purple-600">{eyebrow}</div>}
      <h1 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
      {subtitle && <p className="mt-2 text-sm text-ink-500">{subtitle}</p>}
    </div>
  );
}
