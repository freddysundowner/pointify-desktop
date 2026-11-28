import { useEffect, useState } from "react";

export interface DemoLogins {
  owner: { email: string; password: string } | null;
  staff: { pin: string; password: string } | null;
}

let cache: Promise<DemoLogins | null> | null = null;

/** Demo accounts configured on the server (DEMO_* in .env), or null on a real install. */
export function useDemoLogins(): DemoLogins | null {
  const [demo, setDemo] = useState<DemoLogins | null>(null);
  useEffect(() => {
    cache ??= fetch("/api/demo-login")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.enabled ? { owner: d.owner, staff: d.staff } : null))
      .catch(() => null);
    let alive = true;
    cache.then((d) => alive && setDemo(d));
    return () => { alive = false; };
  }, []);
  return demo;
}
