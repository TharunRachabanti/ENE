import cors from "cors";
import express from "express";
import { defineRoom, defineServer } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ENE_CONSTANTS, type RoomLookupResponse } from "@ene/shared-types";
import { isValidRoomCode, normalizeRoomCode } from "@ene/utilities";
import { VillaRoom, lookupRoomByCode } from "./rooms/VillaRoom.js";

const PORT = Number(process.env.PORT ?? 2567);
const allowedOrigins = (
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
          // Allow LAN testing on local private networks during development
          if (
            process.env.NODE_ENV !== "production" &&
            /^https?:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(origin)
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
        version: "0.1.0",
        maxPlayersPerRoom: ENE_CONSTANTS.MAX_PLAYERS,
        timestamp: new Date().toISOString(),
      });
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
