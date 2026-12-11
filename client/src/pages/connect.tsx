import { useEffect, useState, type FormEvent } from "react";
import { Plug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Where another system sends an account owner: /connect?redirect_uri=…&code_challenge=…&state=… (or client_id=… when registered)
const LINK_PARAMS = ["client_id", "redirect_uri", "code_challenge", "scope", "webhook_url"];
type Details = { name: string; registered: boolean; site: string; permissions: { id: string; label: string }[]; events: { id: string; label: string }[] };

// what each permission means, in a few words
const SHORT: Record<string, string> = {
  "products.read": "see products and buying prices",
  "products.search": "search products",
  "stock.read": "see stock",
  "sales.read": "see sales",
  "sales.create": "record sales",
};

const summary = (details: Details) => {
  const ids = details.permissions.map((p) => p.id);
  // searching adds nothing to say when it can already see all products
  const words = ids.filter((id) => !(id === "products.search" && ids.includes("products.read"))).map((id) => SHORT[id] ?? id);
  if (details.events.length) words.push("get notified of changes");
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0];
};

const savedEmail = () => {
  try {
    return JSON.parse(localStorage.getItem("adminData") || "null")?.email || "";
  } catch {
    return "";
  }
};

export default function ConnectPage() {
  const [params] = useState(() => new URLSearchParams(window.location.search));
  const [link] = useState(() => Object.fromEntries(LINK_PARAMS.flatMap((k) => (params.get(k) ? [[k, params.get(k)!]] : []))));
  const redirectUri = params.get("redirect_uri") || "";
  const state = params.get("state") || "";

  const [details, setDetails] = useState<Details | null>(null);
  const [broken, setBroken] = useState("");
  const [email, setEmail] = useState(savedEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (window as any).__hideSplash?.();
  }, []);

  useEffect(() => {
    fetch(`/api/connect/app?${new URLSearchParams(link)}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message);
        setDetails(body);
      })
      .catch((e) => setBroken(e.message || "Could not open this connection link."));
  }, [link]);

  const allow = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/connect/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...link, state, email: email.trim(), password }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      window.location.assign(body.redirect);
    } catch (e: any) {
      setError(e.message || "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  // only offered once the address has been confirmed as this system's own
  const cancel = () => {
    const back = new URL(redirectUri);
    back.searchParams.set("error", "access_denied");
    if (state) back.searchParams.set("state", state);
    window.location.assign(back.toString());
  };

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-purple-50 to-white flex items-center justify-center p-3">
      <div className="w-full max-w-sm rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600">
          <Plug className="h-5 w-5 text-white" />
        </div>
        {broken ? (
          <p className="text-center text-sm text-gray-700" data-testid="text-connect-broken">{broken}</p>
        ) : !details ? (
          <p className="text-center text-sm text-gray-500">Loading…</p>
        ) : (
          <>
            <h1 className="break-words text-center text-lg font-semibold leading-snug text-gray-900">
              Connect {details.name} to your Pointify account
            </h1>
            <p className="mt-2 text-center text-sm text-gray-600" data-testid="text-connect-permissions">
              It can {summary(details)} in your shops.
            </p>
            <form onSubmit={allow} className="mt-4 space-y-2.5">
              <Input id="c-email" name="email" type="email" inputMode="email" autoComplete="email" required placeholder="Owner email" aria-label="Owner email" className="h-11 text-base" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input id="c-password" type="password" autoComplete="current-password" required placeholder="Password" aria-label="Password" className="h-11 text-base" value={password} onChange={(e) => setPassword(e.target.value)} />
              {/* a saved till login can be filled in by the browser: say what is wanted */}
              {email && !email.includes("@") && (
                <p className="text-xs text-amber-700">Use the owner's email, not a till number.</p>
              )}
              {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
              <Button type="submit" className="h-11 w-full bg-purple-600 hover:bg-purple-700" disabled={busy}>
                {busy ? "Connecting…" : "Allow and connect"}
              </Button>
            </form>
            <div className="mt-2 flex items-center justify-between text-sm">
              <button type="button" className="py-2 text-gray-600 hover:text-gray-900" onClick={cancel} disabled={busy}>
                Cancel
              </button>
              <a href="/signup" target="_blank" rel="noopener" className="py-2 font-medium text-purple-600 hover:underline">
                Create account
              </a>
            </div>
            <p className="mt-1 text-center text-xs text-gray-400">Disconnect anytime under Connected Apps.</p>
          </>
        )}
      </div>
    </div>
  );
}
