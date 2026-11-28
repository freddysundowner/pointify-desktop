import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Eye, EyeOff, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, AuthHeading } from "@/components/brand/auth-shell";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "./useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { useDemoLogins } from "@/lib/demo-login";

export default function BusinessLogin() {
  const [, setLocation] = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({ email: "", password: "" });
  const { toast } = useToast();
  const { login } = useAuth();
  const isMobile = useIsMobile();
  const demo = useDemoLogins();
  useEffect(() => {
    if (demo?.owner) setFormData({ email: demo.owner.email, password: demo.owner.password });
  }, [demo]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(formData.email, formData.password);
      setLocation("/");
    } catch (error) {
      toast({
        title: "Login Failed",
        description: error instanceof Error ? error.message : "Invalid email or password.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isMobile) {
    return (
      <AuthShell>
        <div className="p-8">
        <button onClick={() => setLocation("/login")} className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-purple-700">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <AuthHeading eyebrow="Owner" title="Sign in" subtitle="Manage your shops, stock and sales." />
        {demo?.owner && <DemoNote lines={[demo.owner.email, demo.owner.password]} />}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-ink-700">Email address</Label>
            <Input id="email" name="email" type="email" placeholder="you@business.com" value={formData.email} onChange={handleInputChange} required className="h-12" autoComplete="email" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-ink-700">Password</Label>
              <button type="button" onClick={() => setLocation("/forgot-password")} className="text-xs font-semibold text-purple-600 hover:text-purple-800">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input id="password" name="password" type={showPassword ? "text" : "password"} placeholder="Your password" value={formData.password} onChange={handleInputChange} required className="h-12 pr-12" autoComplete="current-password" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center text-ink-400 hover:text-ink-700" aria-label={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        </div>
        <div className="border-t border-ink-100 bg-ink-50/60 py-3.5 text-center text-xs text-ink-500">
          New here?{" "}
          <button onClick={() => setLocation("/signup")} className="font-semibold text-purple-600 hover:text-purple-800">
            Create a business account
          </button>
        </div>
      </AuthShell>
    );
  }

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "15px 16px", borderRadius: 14,
    border: "1.5px solid #e5e7eb", background: "#f9fafb",
    fontSize: 16, color: "#111827", outline: "none",
    fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif",
    boxSizing: "border-box", transition: "border-color 0.15s",
  };
  const labelStyle: React.CSSProperties = {
    display: "block", fontSize: 13, fontWeight: 600,
    color: "#374151", marginBottom: 6,
    fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif",
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", background: "linear-gradient(160deg,#2d1d6b 0%,#151230 55%,#100e22 100%)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div style={{ padding: "56px 20px 32px", display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
        <button onClick={() => setLocation("/login")} style={{ position: "absolute", top: 56, left: 20, width: 36, height: 36, borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", WebkitTapHighlightColor: "transparent" }}>
          <ArrowLeft style={{ width: 18, height: 18, color: "white" }} />
        </button>
        <div style={{ width: 64, height: 64, borderRadius: 20, background: "rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
          <Building2 style={{ width: 32, height: 32, color: "white" }} />
        </div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "white", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>Business Owner</h1>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: "rgba(255,255,255,0.7)", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>Sign in to your dashboard</p>
      </div>
      <div style={{ flex: 1, background: "white", borderRadius: "28px 28px 0 0", padding: "32px 24px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
        {demo?.owner && (
          <div style={{ borderRadius: 14, border: "1px solid #dcd3ff", background: "#f5f3ff", padding: "10px 14px", fontSize: 12 }}>
            <div style={{ fontWeight: 700, color: "#5733c7" }}>Demo account · already filled in</div>
            <div style={{ color: "#4f4c6b", marginTop: 2 }}>{demo.owner.email} · {demo.owner.password}</div>
          </div>
        )}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={labelStyle} htmlFor="email">Email Address</label>
            <input id="email" name="email" type="email" placeholder="you@example.com" value={formData.email} onChange={handleInputChange} required style={inputStyle}
              onFocus={e => (e.currentTarget.style.borderColor = "#6842e3")}
              onBlur={e => (e.currentTarget.style.borderColor = "#e5e7eb")} />
          </div>
          <div>
            <label style={labelStyle} htmlFor="password">Password</label>
            <div style={{ position: "relative" }}>
              <input id="password" name="password" type={showPassword ? "text" : "password"} placeholder="Enter your password" value={formData.password} onChange={handleInputChange} required style={{ ...inputStyle, paddingRight: 48 }}
                onFocus={e => (e.currentTarget.style.borderColor = "#6842e3")}
                onBlur={e => (e.currentTarget.style.borderColor = "#e5e7eb")} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", color: "#9ca3af" }}>
                {showPassword ? <EyeOff style={{ width: 18, height: 18 }} /> : <Eye style={{ width: 18, height: 18 }} />}
              </button>
            </div>
          </div>
          <div style={{ textAlign: "right", marginTop: -8 }}>
            <button type="button" onClick={() => setLocation("/forgot-password")} style={{ background: "none", border: "none", color: "#6842e3", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>
              Forgot password?
            </button>
          </div>
          <button type="submit" disabled={isLoading}
            style={{ width: "100%", padding: "16px", borderRadius: 16, border: "none", background: isLoading ? "#c0b0ff" : "linear-gradient(135deg,#5733c7,#6842e3)", color: "white", fontSize: 16, fontWeight: 700, cursor: isLoading ? "not-allowed" : "pointer", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif", WebkitTapHighlightColor: "transparent", transition: "transform 0.1s", marginTop: 4 }}
            onPointerDown={e => !isLoading && (e.currentTarget.style.transform = "scale(0.97)")}
            onPointerUp={e => (e.currentTarget.style.transform = "scale(1)")}
            onPointerLeave={e => (e.currentTarget.style.transform = "scale(1)")}
          >
            {isLoading ? "Signing in…" : "Sign In"}
          </button>
        </form>
        <p style={{ textAlign: "center", fontSize: 14, color: "#6b7280", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif", margin: 0 }}>
          No account?{" "}
          <button onClick={() => setLocation("/signup")} style={{ background: "none", border: "none", color: "#6842e3", fontWeight: 700, fontSize: 14, cursor: "pointer", padding: 0, fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>
            Create one
          </button>
        </p>
        <p style={{ textAlign: "center", fontSize: 11, color: "#d1d5db", margin: 0, fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>© 2026 ReggyPOS. All rights reserved.</p>
      </div>
    </div>
  );
}

function DemoNote({ lines }: { lines: string[] }) {
  return (
    <div className="mb-5 rounded-xl border border-purple-200 bg-purple-50 px-4 py-3 text-xs">
      <div className="font-bold text-purple-700">Demo account · already filled in</div>
      <div className="mt-0.5 font-medium text-ink-600">{lines.join(" · ")}</div>
    </div>
  );
}
