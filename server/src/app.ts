import "express-async-errors";
import express from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import pinoHttp from "pino-http";
import { logger } from "./utils/logger";
import { apiRouter } from "./routes";
import { httpErrorBoundary } from "./middlewares/httpErrorBoundary";
import type { Response } from "express";

type PinoResponse = Response & { responseTime: number };

const app = express();

// Middleware
app.use(
  cors({
    origin: process.env["FRONTEND_URL"] ?? "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json({ limit: "10mb" }));

app.use((req, res, next) => {
  const inboundTraceId = req.header("x-trace-id");
  req.traceId = inboundTraceId && inboundTraceId.trim() ? inboundTraceId : randomUUID();
  res.setHeader("x-trace-id", req.traceId);
  next();
});

app.use(
  pinoHttp({
    logger,
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "debug";
    },

    // Compact, single-line
    customSuccessMessage(req, res) {
      return `${req.method} ${req.url} → ${res.statusCode}`;
    },
    customErrorMessage(req, res, err) {
      return `${req.method} ${req.url} → ${res.statusCode} — ${err.message}`;
    },

    // Strip everything except what's actually useful
    serializers: {
      req(req) {
        return {
          method: req.method,
          url: req.url,
          traceId: req.traceId,
        };
      },
      res(res) {
        return {
          status: res.statusCode,
        };
      },
    },

    // Include response time under a clean key
    customProps(req, res) {
      return {
        traceId: req.traceId,
        responseTime: `${(res as PinoResponse).responseTime}ms`,
      };
    },
  }),
);

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", traceId: req.traceId, timestamp: new Date().toISOString() });
});

// Routes
app.use("/api", apiRouter);

// Error handler
app.use(httpErrorBoundary);

export { app };
