import cors from "cors";
import express from "express";
import { defineRoom, defineServer } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import {
  ENE_CONSTANTS,
  type PlayerReportSubmission,
  type RoomLookupResponse,
  type SessionFeedbackSubmission,
} from "@ene/shared-types";
import { SlidingWindowRateLimiter, isValidRoomCode, normalizeRoomCode } from "@ene/utilities";
import { VillaRoom, lookupRoomByCode } from "./rooms/VillaRoom.js";
import { persistenceService } from "./persistence/PersistenceService.js";
import { captureServerError } from "./utilities/telemetry.js";

const reportLimiter = new SlidingWindowRateLimiter(5, 60_000);

const PORT = Number(process.env.PORT ?? 2567);
const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ??
  process.env.CORS_ORIGINS ??
  "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,capacitor://localhost,http://localhost"
)
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

export const server = defineServer({
  transport: new WebSocketTransport(),
  rooms: {
    villa: defineRoom(VillaRoom),
  },
  express: (app) => {
    app.use(
      cors({
        origin: (origin, callback) => {
          if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
            callback(null, true);
            return;
          }
          // Allow LAN testing and Cloudflare Quick Tunnels during development
          if (
            process.env.NODE_ENV !== "production" &&
            (/^https?:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(origin) ||
              /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(origin))
          ) {
            callback(null, true);
            return;
          }
          callback(null, false);
        },
        credentials: true,
      })
    );
    app.use(express.json({ limit: "64kb" }));

    app.get("/health", (_req, res) => {
      res.json({
        ok: true,
        service: "ene-multiplayer-server",
        version: "0.2.0",
        persistenceMode: persistenceService.getMode(),
        maxPlayersPerRoom: ENE_CONSTANTS.MAX_PLAYERS,
        timestamp: new Date().toISOString(),
      });
    });

    app.get("/api/players/:playerId/history", async (req, res) => {
      const playerId = String(req.params.playerId ?? "").trim();
      if (playerId.length < 2) {
        res.status(400).json({ error: "Invalid playerId." });
        return;
      }
      try {
        const history = await persistenceService.getPlayerHistory(playerId);
        res.json(history);
      } catch (err) {
        console.warn("[ENE] history lookup failed:", err);
        res.status(500).json({ error: "Unable to load player history." });
      }
    });

    app.post("/api/feedback", async (req, res) => {
      const body = req.body as Partial<SessionFeedbackSubmission> | undefined;
      if (!body || typeof body.playerId !== "string" || body.playerId.trim().length < 2) {
        res.status(400).json({ error: "Missing playerId." });
        return;
      }
      try {
        await persistenceService.saveFeedback({
          sessionId: typeof body.sessionId === "string" ? body.sessionId : undefined,
          playerId: body.playerId,
          favouriteActivity: String(body.favouriteActivity ?? ""),
          mostBoringActivity: String(body.mostBoringActivity ?? ""),
          everyoneInvolved: String(body.everyoneInvolved ?? ""),
          easyToUnderstand: String(body.easyToUnderstand ?? ""),
          wouldPlayAgain: String(body.wouldPlayAgain ?? ""),
          suggestions: String(body.suggestions ?? ""),
        });
        res.json({ ok: true });
      } catch (err) {
        captureServerError(err, { route: "/api/feedback" });
        console.warn("[ENE] feedback save failed:", err);
        res.status(500).json({ error: "Unable to save feedback." });
      }
    });

    app.post("/api/reports", async (req, res) => {
      const body = req.body as Partial<PlayerReportSubmission> | undefined;
      if (
        !body ||
        typeof body.reporterId !== "string" ||
        typeof body.reportedPlayerId !== "string" ||
        typeof body.reason !== "string" ||
        body.reason.trim().length < 2
      ) {
        res.status(400).json({ error: "Invalid report payload." });
        return;
      }
      if (!reportLimiter.allow(body.reporterId)) {
        res.status(429).json({ error: "Too many reports submitted. Please wait a minute." });
        return;
      }
      try {
        await persistenceService.savePlayerReport({
          reporterId: body.reporterId,
          reportedPlayerId: body.reportedPlayerId,
          reportedName: String(body.reportedName ?? "Guest"),
          roomCode: typeof body.roomCode === "string" ? body.roomCode : undefined,
          reason: body.reason.trim(),
          details: typeof body.details === "string" ? body.details.trim() : undefined,
        });
        res.json({ ok: true });
      } catch (err) {
        captureServerError(err, { route: "/api/reports" });
        res.status(500).json({ error: "Unable to submit report." });
      }
    });

    app.get("/api/rooms/:code", (req, res) => {
      const normalized = normalizeRoomCode(req.params.code ?? "");
      if (!isValidRoomCode(normalized)) {
        const body: RoomLookupResponse = {
          exists: false,
          error: `Room code must be ${ENE_CONSTANTS.ROOM_CODE_LENGTH} letters or numbers.`,
        };
        res.status(400).json(body);
        return;
      }

      const found = lookupRoomByCode(normalized);
      if (!found) {
        const body: RoomLookupResponse = {
          exists: false,
          error: `No active villa found for code "${normalized}".`,
        };
        res.status(404).json(body);
        return;
      }

      const body: RoomLookupResponse = {
        exists: true,
        roomId: found.roomId,
        roomCode: found.roomCode,
        playerCount: found.playerCount,
        maxPlayers: found.maxPlayers,
        phase: found.phase as RoomLookupResponse["phase"],
      };
      res.json(body);
    });
  },
});

server
  .listen(PORT)
  .then(() => {
    console.log(`[ENE] Multiplayer server listening on ws://localhost:${PORT}`);
    console.log(`[ENE] Health check: http://localhost:${PORT}/health`);
  })
  .catch((err) => {
    console.error("[ENE] Failed to start multiplayer server:", err);
    process.exit(1);
  });
