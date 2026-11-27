import { useEffect } from "react";
import { useLocation } from "wouter";
import { User, UserCheck, MapPin, Store, ChevronRight } from "lucide-react";
import { AuthShell, AuthHeading } from "@/components/brand/auth-shell";
import { BrandMark } from "@/components/brand/logo";
import { useIsMobile } from "@/hooks/use-mobile";
import { loadBusinessLogin, loadAttendantLogin } from "@/App";

export default function Login() {
  const [, setLocation] = useLocation();
  const isMobile = useIsMobile();

  // Preload both login page chunks so tapping either button feels instant.
  useEffect(() => {
    loadBusinessLogin().catch(() => {});
    loadAttendantLogin().catch(() => {});
  }, []);

  if (!isMobile) {
    return (
      <AuthShell>
        <AuthHeading eyebrow="Welcome" title="Sign in to ReggyPOS" subtitle="Choose how you use the till today." />
        <div className="space-y-3">
          {[
            { to: "/business-login", icon: Store, title: "Business owner", text: "Dashboard, stock, reports and settings", primary: true },
            { to: "/attendant/login", icon: UserCheck, title: "Staff / attendant", text: "Open the till with your PIN and permissions", primary: false },
          ].map(({ to, icon: Icon, title, text, primary }) => (
            <button
              key={to}
              onClick={() => setLocation(to)}
              className={`group flex w-full items-center gap-4 rounded-2xl border p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift ${
                primary ? "border-purple-200 bg-gradient-to-br from-purple-600 to-purple-800 text-white" : "border-border bg-card hover:border-purple-300"
              }`}
            >
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${primary ? "bg-white/15" : "bg-purple-50"}`}>
                <Icon className={`h-6 w-6 ${primary ? "text-white" : "text-purple-600"}`} />
              </div>
              <div className="flex-1">
                <div className={`text-base font-bold ${primary ? "" : "text-ink"}`}>{title}</div>
                <div className={`text-sm ${primary ? "text-white/70" : "text-ink-500"}`}>{text}</div>
              </div>
              <ChevronRight className={`h-5 w-5 transition-transform group-hover:translate-x-1 ${primary ? "text-white/70" : "text-ink-300"}`} />
            </button>
          ))}
        </div>
        <button
          onClick={() => window.open(import.meta.env.VITE_SHOPS_URL || "/", "_blank")}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium text-ink-500 transition-colors hover:bg-purple-50 hover:text-purple-700"
        >
          <MapPin className="h-4 w-4" />
          Shops around you
        </button>
      </AuthShell>
    );
  }

  return (
    <div style={{ minHeight: "100dvh", background: "linear-gradient(160deg,#5733c7 0%,#6842e3 50%,#7c5cf2 100%)", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "48px 32px 24px" }}>
        <BrandMark className="mb-5 h-20 w-20 drop-shadow-xl" />
        <h1 style={{ margin: 0, fontSize: 36, fontWeight: 800, color: "white", letterSpacing: -0.5, fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>ReggyPOS</h1>
        <p style={{ margin: "8px 0 0", fontSize: 15, color: "rgba(255,255,255,0.75)", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>An enterprise at your hand.</p>
      </div>
      <div style={{ padding: "0 24px 32px", display: "flex", flexDirection: "column", gap: 12 }}>
        <button
          onClick={() => setLocation("/business-login")}
          style={{ width: "100%", padding: "17px 20px", borderRadius: 16, border: "none", background: "white", color: "#5733c7", fontSize: 16, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 12, boxShadow: "0 4px 20px rgba(0,0,0,0.15)", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif", WebkitTapHighlightColor: "transparent", transition: "transform 0.1s" }}
          onPointerDown={e => (e.currentTarget.style.transform = "scale(0.97)")}
          onPointerUp={e => (e.currentTarget.style.transform = "scale(1)")}
          onPointerLeave={e => (e.currentTarget.style.transform = "scale(1)")}
        >
          <div style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg,#5733c7,#6842e3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <User style={{ width: 20, height: 20, color: "white" }} />
          </div>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#151230" }}>Business Owner</div>
            <div style={{ fontSize: 12, color: "#9ca3af", fontWeight: 500 }}>Admin dashboard &amp; management</div>
          </div>
        </button>
        <button
          onClick={() => setLocation("/attendant/login")}
          style={{ width: "100%", padding: "17px 20px", borderRadius: 16, border: "2px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.12)", color: "white", fontSize: 16, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 12, fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif", WebkitTapHighlightColor: "transparent", transition: "transform 0.1s", backdropFilter: "blur(8px)" }}
          onPointerDown={e => (e.currentTarget.style.transform = "scale(0.97)")}
          onPointerUp={e => (e.currentTarget.style.transform = "scale(1)")}
          onPointerLeave={e => (e.currentTarget.style.transform = "scale(1)")}
        >
          <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <UserCheck style={{ width: 20, height: 20, color: "white" }} />
          </div>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Staff / Attendant</div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", fontWeight: 500 }}>Access with assigned permissions</div>
          </div>
        </button>
        <button
          onClick={() => window.open(import.meta.env.VITE_SHOPS_URL || "/", "_blank")}
          style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "transparent", color: "rgba(255,255,255,0.6)", fontSize: 13, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif", WebkitTapHighlightColor: "transparent" }}
        >
          <MapPin style={{ width: 14, height: 14 }} />
          Shops Around You
        </button>
        <p style={{ margin: "4px 0 0", textAlign: "center", fontSize: 11, color: "rgba(255,255,255,0.35)", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>© 2026 ReggyPOS. All rights reserved.</p>
      </div>
    </div>
  );
}
