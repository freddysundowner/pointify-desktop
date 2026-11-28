import type { Express } from "express";
import { createServer, type Server } from "http";
import { registerAllRoutes } from "./routes/index.js";
import { networkMonitor, getNetworkStatus, isOnline, isOffline } from "./network-monitor.js";

export async function registerRoutes(app: Express): Promise<Server> {
  // Register all organized routes
  registerAllRoutes(app);

  // Network monitoring API endpoints
  app.get("/api/network/status", (req, res) => {
    res.json({
      status: getNetworkStatus(),
      isOnline: isOnline(),
      isOffline: isOffline(),
      timestamp: new Date().toISOString()
    });
  });
  app.get('/api/config', (req, res) => {
    res.json({
      googleMapsApiKey: process.env.VITE_GOOGLE_MAPS_API_KEY
    });
  });
  // Demo mode: login pages pre-fill these accounts when they are set in .env.
  // Leave them empty on a real installation.
  app.get('/api/demo-login', (_req, res) => {
    const e = process.env;
    const owner = e.DEMO_OWNER_EMAIL && e.DEMO_OWNER_PASSWORD ? { email: e.DEMO_OWNER_EMAIL, password: e.DEMO_OWNER_PASSWORD } : null;
    const staff = e.DEMO_STAFF_PIN && e.DEMO_STAFF_PASSWORD ? { pin: e.DEMO_STAFF_PIN, password: e.DEMO_STAFF_PASSWORD } : null;
    res.json({ enabled: !!(owner || staff), owner, staff });
  });
  app.get("/api/network/stats", (req, res) => {
    res.json(networkMonitor.getStats());
  });

  app.post("/api/network/check", async (req, res) => {
    try {
      const status = await networkMonitor.forceCheck();
      res.json({
        status,
        isOnline: status === 'online',
        isOffline: status === 'offline',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({
        error: "Failed to check network status",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
