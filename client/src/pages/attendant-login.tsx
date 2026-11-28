import { useEffect, useState, Suspense } from 'react';
import { useDemoLogins } from '@/lib/demo-login';
import { useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, User, Lock, ArrowLeft, Users, Delete } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthShell, AuthHeading } from '@/components/brand/auth-shell';
import { useToast } from '@/hooks/use-toast';
import { useAttendantAuth } from '@/contexts/AttendantAuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { saveOfflineCredential, verifyOfflineCredential, isNetworkError } from '@/lib/offline-auth';
import RestaurantPinLogin from '@/components/RestaurantPinLogin';
import { rawApiFetch } from '@/lib/api-config';

interface AttendantLoginForm {
  uniqueDigits: string;
  password: string;
}

function AttendantLoginContent() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { login } = useAttendantAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState<AttendantLoginForm>({ uniqueDigits: '', password: '' });
  // Demo installations pre-fill the staff PIN and password (DEMO_STAFF_* in .env).
  const demo = useDemoLogins();
  useEffect(() => {
    if (demo?.staff) setFormData({ uniqueDigits: String(demo.staff.pin), password: demo.staff.password });
  }, [demo]);
  const isMobile = useIsMobile();
  // Restaurant Mode flags this browser (see shop-details.tsx) so staff can
  // sign in with just their unique staff number, no password. `useFallback`
  // lets someone bail out to the normal PIN+password form if the quick PIN
  // login isn't working for them.
  const isRestaurantDevice = !!localStorage.getItem('restaurantDeviceShopId');
  const [useFallback, setUseFallback] = useState(false);

  const loginMutation = useMutation({
    mutationFn: async (data: AttendantLoginForm) => {
      let response: Response;
      try {
        response = await rawApiFetch('/api/auth/attendant/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
          auth: 'none',
        });
      } catch (err) {
        // Transport failure (server unreachable): fall back to verifying the
        // PIN/password against the cached verifier. This branch is ONLY reached
        // when no HTTP response came back — never on a server rejection below.
        if (isNetworkError(err)) {
          const credential = await verifyOfflineCredential('attendant', data.uniqueDigits, data.password);
          if (credential) {
            return { attendant: credential.profile, token: credential.token, shopData: credential.shopData || {} };
          }
          throw new Error("You're offline and we couldn't verify your PIN. Connect to the internet to sign in for the first time on this device.");
        }
        throw err;
      }

      // The server responded — its verdict is final, so a rejection here must
      // never fall through to offline verification.
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Login failed');
      }
      const result = await response.json();
      // Persist a salted verifier so this attendant can log in again offline.
      await saveOfflineCredential({
        role: 'attendant',
        identifier: data.uniqueDigits,
        password: data.password,
        token: result.token,
        profile: result.attendant,
        shopData: result?.shopData || {},
      });
      return result;
    },
    onSuccess: (data) => {
      login(data.attendant, data.token, data?.shopData || {});
      toast({ title: "Login Successful", description: `Welcome back, ${data.attendant.username}!` });
      const hasCanSell = data.attendant.permissions?.some((p: any) => p.key === 'pos' && p.value?.includes('can_sell'));
      sessionStorage.setItem('attendantLoginRedirect', 'true');
      setLocation(hasCanSell ? '/attendant/pos' : '/attendant/dashboard');
    },
    onError: (error: any) => {
      toast({ title: "Login Failed", description: error.message || "Invalid PIN or password.", variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.uniqueDigits || !formData.password) {
      toast({ title: "Missing Information", description: "Please enter both your PIN and password.", variant: "destructive" });
      return;
    }
    loginMutation.mutate(formData);
  };

  if (isRestaurantDevice && !useFallback) {
    return <RestaurantPinLogin onUsePasswordInstead={() => setUseFallback(true)} />;
  }

  if (!isMobile) {
    const pin = formData.uniqueDigits;
    const setPin = (v: string) => setFormData(p => ({ ...p, uniqueDigits: v.replace(/\D/g, "").slice(0, 8) }));
    const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];
    return (
      <AuthShell width="md">
        <div className="grid grid-cols-[1fr_220px]">
          <div className="p-8">
            <button onClick={() => setLocation('/')} className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-purple-700">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <AuthHeading eyebrow="Staff" title="Open the till" subtitle="Enter your staff PIN and password." />
            {demo?.staff && (
              <div className="mb-5 rounded-xl border border-purple-200 bg-purple-50 px-4 py-3 text-xs">
                <div className="font-bold text-purple-700">Demo staff · already filled in</div>
                <div className="mt-0.5 font-medium text-ink-600">PIN {demo.staff.pin} · {demo.staff.password}</div>
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <Label htmlFor="uniqueDigits" className="text-ink-700">Staff PIN</Label>
                <div className="mt-2 flex gap-2" onClick={() => document.getElementById("uniqueDigits")?.focus()}>
                  {Array.from({ length: Math.max(5, pin.length) }).map((_, k) => (
                    <span key={k} className={`flex h-12 flex-1 items-center justify-center rounded-xl border-2 text-xl font-bold ${k < pin.length ? "border-purple-500 bg-purple-50 text-purple-700" : "border-ink-100 bg-ink-50"}`}>
                      {k < pin.length ? "•" : ""}
                    </span>
                  ))}
                </div>
                <input id="uniqueDigits" value={pin} onChange={e => setPin(e.target.value)} inputMode="numeric" autoComplete="username" autoFocus className="sr-only" aria-label="Staff PIN" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-ink-700">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <Input id="password" type={showPassword ? "text" : "password"} placeholder="Your password" value={formData.password} onChange={e => setFormData(p => ({ ...p, password: e.target.value }))} className="h-12 pl-10 pr-12" autoComplete="current-password" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center text-ink-400 hover:text-ink-700" aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={loginMutation.isPending || !pin || !formData.password}>
                {loginMutation.isPending ? "Opening till…" : "Open till"}
              </Button>
              {isRestaurantDevice && (
                <button type="button" onClick={() => setUseFallback(false)} className="w-full text-xs font-semibold text-purple-600 hover:text-purple-800">
                  Back to quick staff-number login
                </button>
              )}
            </form>
          </div>
          {/* Till keypad for the PIN */}
          <div className="flex flex-col justify-center gap-2 bg-ink-50 p-5">
            <div className="grid grid-cols-3 gap-2">
              {KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPin(k === "clear" ? "" : k === "back" ? pin.slice(0, -1) : pin + k)}
                  className={`flex h-14 items-center justify-center rounded-xl text-lg font-bold shadow-card transition-all active:scale-95 ${
                    k === "clear" || k === "back" ? "bg-ink-100 text-ink-500 hover:bg-ink-200" : "bg-white text-ink hover:bg-purple-50 hover:text-purple-700"
                  }`}
                  aria-label={k === "back" ? "Delete" : k === "clear" ? "Clear" : k}
                >
                  {k === "back" ? <Delete className="h-5 w-5" /> : k === "clear" ? <span className="text-xs font-bold uppercase">Clear</span> : k}
                </button>
              ))}
            </div>
            <p className="mt-2 text-center text-[11px] text-ink-400">Your 5-digit staff number</p>
          </div>
        </div>
      </AuthShell>
    );
  }

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "15px 16px 15px 44px", borderRadius: 14,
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
          <Users style={{ width: 32, height: 32, color: "white" }} />
        </div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "white", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>Staff Login</h1>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: "rgba(255,255,255,0.7)", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>Enter your PIN and password</p>
      </div>
      <div style={{ flex: 1, background: "white", borderRadius: "28px 28px 0 0", padding: "32px 24px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
        {demo?.staff && (
          <div style={{ borderRadius: 14, border: "1px solid #dcd3ff", background: "#f5f3ff", padding: "10px 14px", fontSize: 12 }}>
            <div style={{ fontWeight: 700, color: "#5733c7" }}>Demo account · already filled in</div>
            <div style={{ color: "#4f4c6b", marginTop: 2 }}>PIN {demo.staff.pin} · {demo.staff.password}</div>
          </div>
        )}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={labelStyle} htmlFor="uniqueDigits">Staff PIN</label>
            <div style={{ position: "relative" }}>
              <User style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 18, height: 18, color: "#9ca3af" }} />
              <input id="uniqueDigits" type="text" placeholder="Enter your 5-digit PIN" inputMode="numeric" value={formData.uniqueDigits} onChange={e => setFormData(p => ({ ...p, uniqueDigits: e.target.value }))} style={inputStyle} autoComplete="username"
                onFocus={e => (e.currentTarget.style.borderColor = "#6842e3")}
                onBlur={e => (e.currentTarget.style.borderColor = "#e5e7eb")} />
            </div>
          </div>
          <div>
            <label style={labelStyle} htmlFor="password">Password</label>
            <div style={{ position: "relative" }}>
              <Lock style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 18, height: 18, color: "#9ca3af" }} />
              <input id="password" type={showPassword ? "text" : "password"} placeholder="Enter your password" value={formData.password} onChange={e => setFormData(p => ({ ...p, password: e.target.value }))} style={{ ...inputStyle, paddingRight: 48 }} autoComplete="current-password"
                onFocus={e => (e.currentTarget.style.borderColor = "#6842e3")}
                onBlur={e => (e.currentTarget.style.borderColor = "#e5e7eb")} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", color: "#9ca3af" }}>
                {showPassword ? <EyeOff style={{ width: 18, height: 18 }} /> : <Eye style={{ width: 18, height: 18 }} />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loginMutation.isPending}
            style={{ width: "100%", padding: "16px", borderRadius: 16, border: "none", background: loginMutation.isPending ? "#c0b0ff" : "linear-gradient(135deg,#5733c7,#6842e3)", color: "white", fontSize: 16, fontWeight: 700, cursor: loginMutation.isPending ? "not-allowed" : "pointer", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif", WebkitTapHighlightColor: "transparent", transition: "transform 0.1s", marginTop: 4 }}
            onPointerDown={e => !loginMutation.isPending && (e.currentTarget.style.transform = "scale(0.97)")}
            onPointerUp={e => (e.currentTarget.style.transform = "scale(1)")}
            onPointerLeave={e => (e.currentTarget.style.transform = "scale(1)")}
          >
            {loginMutation.isPending ? "Signing in…" : "Sign In"}
          </button>
        </form>
        {isRestaurantDevice && (
          <button type="button" onClick={() => setUseFallback(false)} style={{ textAlign: "center", fontSize: 13, color: "#6842e3", margin: 0, background: "none", border: "none", cursor: "pointer", textDecoration: "underline", fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>
            Back to quick staff-number login
          </button>
        )}
        <p style={{ textAlign: "center", fontSize: 13, color: "#9ca3af", margin: 0, fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>
          Need help? Contact your administrator
        </p>
        <p style={{ textAlign: "center", fontSize: 11, color: "#d1d5db", margin: 0, fontFamily: "-apple-system,BlinkMacSystemFont,sans-serif" }}>© 2026 ReggyPOS. All rights reserved.</p>
      </div>
    </div>
  );
}

export default function AttendantLogin() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: "100dvh", background: "linear-gradient(160deg,#2d1d6b 0%,#151230 55%,#100e22 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 36, height: 36, border: "3px solid rgba(255,255,255,0.3)", borderTopColor: "white", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      </div>
    }>
      <AttendantLoginContent />
    </Suspense>
  );
}
