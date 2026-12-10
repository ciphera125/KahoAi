// The Express app: middleware in the order a request meets it, then the routes.
// No listen() here, so tests drive it directly and server.js decides how to run it.
import { refuseNulls, stripNulls } from "./middleware/noNulls.js";
import express from "express";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { config } from "./config/env.js";
import { pool } from "./db/pool.js";
import { logger } from "./utils/logger.js";
import { adminHostCheck, adminOriginCheck, apiHeaders, hostCheck, jsonOnly, originCheck } from "./middleware/security.js";
import { requireApiKey } from "./middleware/apiKey.js";
import publicApiRouter from "./routes/publicApi.js";
import { adminLimiter, ipLimiter, sessionLimiter } from "./middleware/rateLimit.js";
import { requireServiceToken } from "./middleware/internal.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import apiRouter from "./routes/index.js";
import { maskUrl } from "./services/googleAuth.js";
import adminRouter from "./routes/admin.js";
import internalRouter from "./routes/internal.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy ? 1 : false);
  app.use(pinoHttp({ logger, genReqId: (req) => req.headers["x-request-id"]?.slice(0, 64) || randomUUID(),
    serializers: { req: (req) => ({ ...req, url: maskUrl(req.url) }) }, // Google's code and our state never reach the log
    autoLogging: config.NODE_ENV !== "test" }));

  app.get("/healthz", (_req, res) => res.json({ ok: true }));
  app.get("/readyz", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ ok: true, db: true });
    } catch {
      res.status(503).json({ ok: false, db: false });
    }
  });

  // A bulk call's list (up to 5000 rows) is the one large body.
  const small = express.json({ limit: "64kb" }), large = express.json({ limit: "1mb" });
  const json = (req, res, next) => (req.method === "POST" && req.path === "/bulk-calls" ? large : small)(req, res, next);
  // Another system's API, by key. Mounted before /api so it does not go through the
  // browser's checks: a machine client sends no Origin and carries no cookies.
  app.use("/api/v1", apiHeaders, ipLimiter, express.json({ limit: "256kb" }), refuseNulls, requireApiKey, publicApiRouter);
  // The admin site: its own pages' origin and address, its own cookie, its own limits. Before /api, which would otherwise answer first.
  app.use("/api/admin", apiHeaders, adminHostCheck, adminOriginCheck, ipLimiter, adminLimiter, jsonOnly,
    express.json({ limit: "64kb" }), cookieParser(), refuseNulls, adminRouter, notFound, errorHandler);
  app.use("/api", apiHeaders, hostCheck, originCheck, ipLimiter, sessionLimiter, jsonOnly,
    json, cookieParser(), refuseNulls, apiRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

/** The voice service's API, on its own port (INTERNAL_PORT, 127.0.0.1 by
 * default), so it is never reachable through the public one. */
export function createInternalApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(pinoHttp({ logger, autoLogging: config.NODE_ENV !== "test" }));
  app.use("/internal/v1", requireServiceToken, express.json({ limit: "512kb" }), stripNulls, internalRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
