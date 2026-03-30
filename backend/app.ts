import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { ValidationEngine } from "./scanner/validation_engine";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Scanner route
  app.post("/api/scans", async (req, res) => {
    const { targetUrl, scanType } = req.body;
    try {
      const engine = new ValidationEngine(targetUrl);
      const scanData = await engine.run();
      const results = scanData.results;
      res.json({ 
        message: `Scan completed for ${targetUrl}`, 
        scanId: Date.now().toString(),
        techStack: scanData.techStack,
        results: results,
        severityHits: {
          critical: results.filter(r => r.severity === 'Critical').length,
          high: results.filter(r => r.severity === 'High').length,
          medium: results.filter(r => r.severity === 'Medium').length,
          low: results.filter(r => r.severity === 'Low').length
        }
      });
    } catch (error) {
      console.error("Scan error:", error);
      res.status(500).json({ error: "Scan failed" });
    }
  });

  // Real-time Scanner route (SSE)
  app.get("/api/scans/stream", async (req, res) => {
    const targetUrl = req.query.targetUrl as string;
    const maxPages = parseInt(req.query.maxPages as string) || 50;
    if (!targetUrl) {
      return res.status(400).json({ error: "targetUrl is required" });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering for Nginx
    res.flushHeaders();

    const sendEvent = (data: any) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Send initial event to confirm connection
    sendEvent({ type: 'log', message: 'Connection established. Scan engine starting...' });
    sendEvent({ type: 'progress', progress: 1 });

    // Heartbeat to keep connection alive
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 10000); // 10 seconds is safer than 15

    req.on('close', () => {
      clearInterval(heartbeat);
    });

    try {
      const engine = new ValidationEngine(targetUrl, (progressData) => {
        sendEvent(progressData);
      });
      
      // Stop engine if client disconnects
      req.on('close', () => {
        engine.stop();
        clearInterval(heartbeat);
      });

      const scanData = await engine.run(maxPages);
      const results = scanData.results;
      
      sendEvent({ 
        type: 'complete', 
        results,
        techStack: scanData.techStack,
        severityHits: {
          critical: results.filter(r => r.severity === 'Critical').length,
          high: results.filter(r => r.severity === 'High').length,
          medium: results.filter(r => r.severity === 'Medium').length,
          low: results.filter(r => r.severity === 'Low').length
        }
      });
      res.end();
    } catch (error) {
      clearInterval(heartbeat);
      console.error("Stream scan error:", error);
      sendEvent({ type: 'error', message: "Scan failed" });
      res.end();
    } finally {
      clearInterval(heartbeat);
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
      root: path.resolve(__dirname, "../frontend"),
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
