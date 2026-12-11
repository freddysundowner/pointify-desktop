import type { Express, Request, Response } from "express";

// "Connect Pointify" and "Connected apps". Passed straight to the live API, which is where outside systems connect:
// it checks the owner's password itself, so nothing here trusts who the browser says it is.
const API = `${process.env.CONNECT_API_URL || "https://api.pointifypos.com"}/integrations/connect`;

async function forward(req: Request, res: Response, method: "GET" | "POST", path: string) {
  try {
    const upstream = await fetch(API + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}),
      },
      body: method === "POST" ? JSON.stringify(req.body ?? {}) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    res.status(upstream.status).json(await upstream.json());
  } catch {
    res.status(502).json({ message: "Could not reach Pointify. Check your internet and try again." });
  }
}

export function registerConnectRoutes(app: Express) {
  app.get("/api/connect/app", (req, res) => {
    const query = new URLSearchParams();
    for (const name of ["client_id", "redirect_uri", "code_challenge", "scope", "webhook_url"]) {
      if (typeof req.query[name] === "string") query.set(name, req.query[name] as string);
    }
    return forward(req, res, "GET", `/app?${query}`);
  });
  app.post("/api/connect/approve", (req, res) => forward(req, res, "POST", "/approve"));
  app.post("/api/connect/session", (req, res) => forward(req, res, "POST", "/session"));
  app.get("/api/connect/connections", (req, res) => forward(req, res, "GET", "/connections"));
  app.post("/api/connect/connections/:id/disconnect", (req, res) =>
    forward(req, res, "POST", `/connections/${encodeURIComponent(req.params.id)}/disconnect`),
  );
}
