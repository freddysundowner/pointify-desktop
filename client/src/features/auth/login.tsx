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
        <div className="p-8">
          <AuthHeading title="Who's signing in?" subtitle="Choose your role to continue." />
          <div className="grid grid-cols-2 gap-3">
            {[
              { to: "/business-login", icon: Store, title: "Owner", text: "Back office & reports" },
              { to: "/attendant/login", icon: UserCheck, title: "Staff", text: "Open the till" },
            ].map(({ to, icon: Icon, title, text }) => (
              <button
                key={to}
                onClick={() => setLocation(to)}
                className="group flex aspect-[4/3.4] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-ink-100 bg-ink-50/60 p-4 text-center transition-all hover:border-purple-400 hover:bg-purple-50 active:scale-[0.98]"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-purple-600 shadow-card transition-colors group-hover:bg-purple-600 group-hover:text-white">
                  <Icon className="h-7 w-7" />
                </span>
                <span>
                  <span className="block text-base font-bold text-ink">{title}</span>
                  <span className="block text-xs text-ink-500">{text}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={() => window.open(import.meta.env.VITE_SHOPS_URL || "/", "_blank")}
          className="flex w-full items-center justify-center gap-2 border-t border-ink-100 bg-ink-50/60 py-3.5 text-xs font-semibold text-ink-500 hover:text-purple-700"
        >
          <MapPin className="h-3.5 w-3.5" />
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
