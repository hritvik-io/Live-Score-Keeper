import { WebSocketServer, WebSocket } from "ws";
import type { IncomingMessage } from "http";
import type { Server } from "http";
import { db } from "@workspace/db";
import { tournamentStateTable, logosStateTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./lib/logger.js";

let wss: WebSocketServer | null = null;

const DEFAULT_STATE = {
  setup: false,
  teams: [],
  categories: [
    {
      id: "mens",
      label: "Men's Doubles",
      numTeams: 16,
      numGroups: 4,
      groups: [],
      matches: [],
      knockoutGenerated: false,
    },
    {
      id: "mixed",
      label: "Mixed Doubles",
      numTeams: 8,
      numGroups: 2,
      groups: [],
      matches: [],
      knockoutGenerated: false,
    },
  ],
};

const DEFAULT_LOGOS = {
  funrun: null,
  picklewars: null,
  always: null,
};

async function getCurrentState() {
  try {
    const rows = await db.select().from(tournamentStateTable).where(eq(tournamentStateTable.id, 1));
    return rows.length > 0 ? rows[0].state : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

async function getCurrentLogos() {
  try {
    const rows = await db.select().from(logosStateTable).where(eq(logosStateTable.id, 1));
    return rows.length > 0 ? rows[0].logos : DEFAULT_LOGOS;
  } catch {
    return DEFAULT_LOGOS;
  }
}

export function initWebSocket(server: Server) {
  wss = new WebSocketServer({ server, path: "/api/ws" });

  wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
    logger.info({ url: req.url }, "WebSocket client connected");

    // Push current state to the newly connected client
    try {
      const [state, logos] = await Promise.all([getCurrentState(), getCurrentLogos()]);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "state", data: state }));
        ws.send(JSON.stringify({ type: "logos", data: logos }));
      }
    } catch (err) {
      logger.error({ err }, "Failed to send initial state to WebSocket client");
    }

    ws.on("close", () => {
      logger.info("WebSocket client disconnected");
    });

    ws.on("error", (err) => {
      logger.error({ err }, "WebSocket error");
    });
  });

  logger.info("WebSocket server initialized at /api/ws");
}

export function broadcast(payload: { type: string; data: unknown }) {
  if (!wss) return;
  const message = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}
