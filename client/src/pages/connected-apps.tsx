import { useState, type FormEvent } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/useAuth";

type Connection = {
  id: string;
  name: string;
  permissions: { id: string; label: string }[];
  createdAt: string;
  lastUsedAt: string | null;
};

const when = (value: string | null) => (value ? new Date(value).toLocaleString() : "never");

export default function ConnectedAppsPage() {
  const { admin } = useAuth();
  const [ticket, setTicket] = useState("");
  const [password, setPassword] = useState("");
  const [list, setList] = useState<Connection[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState("");

  const call = async (path: string, init: RequestInit = {}, token = ticket) => {
    const res = await fetch(`/api/connect${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    const body = await res.json();
    if (!res.ok) {
      if (res.status === 401 && token) setTicket("");
      throw new Error(body.message || "Something went wrong");
    }
    return body;
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  };

  const load = async (token: string) => setList((await call("/connections", {}, token)).data);

  const open = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      const { ticket: token } = await call("/session", { method: "POST", body: JSON.stringify({ email: (admin as any)?.email, password }) }, "");
      await load(token);
      setTicket(token);
      setPassword("");
    });
  };

  const disconnect = (id: string) =>
    run(async () => {
      await call(`/connections/${id}/disconnect`, { method: "POST" });
      setConfirming("");
      await load(ticket);
    });

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl space-y-4 p-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Connected Apps</h1>
          <p className="text-sm text-gray-600">Other systems that can reach your Pointify data.</p>
        </div>
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        {!ticket ? (
          <form onSubmit={open} className="max-w-sm space-y-3 rounded-xl border bg-white p-4">
            <div className="space-y-1.5">
              <Label htmlFor="a-password">Enter your password to continue</Label>
              <Input id="a-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="bg-purple-600 hover:bg-purple-700" disabled={busy}>
              {busy ? "Checking…" : "Show connected apps"}
            </Button>
          </form>
        ) : !list.length ? (
          <p className="rounded-xl border bg-white p-6 text-center text-sm text-gray-500">Nothing is connected to your account.</p>
        ) : (
          list.map((c) => (
            <div key={c.id} className="rounded-xl border bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold text-gray-900">{c.name}</p>
                {confirming === c.id ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => disconnect(c.id)}>Yes, disconnect</Button>
                    <Button size="sm" variant="outline" onClick={() => setConfirming("")}>Keep</Button>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" className="text-red-600" onClick={() => setConfirming(c.id)}>Disconnect</Button>
                )}
              </div>
              <p className="mt-1 text-sm text-gray-700">{c.permissions.map((p) => p.label).join(", ")}</p>
              <p className="mt-1 text-xs text-gray-500">Connected {when(c.createdAt)} · Last used {when(c.lastUsedAt)}</p>
            </div>
          ))
        )}
      </div>
    </DashboardLayout>
  );
}
