import { Router } from "express";
import { db } from "@workspace/db";
import { tournamentStateTable, logosStateTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { broadcast } from "../ws.js";

const router = Router();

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

async function getOrCreateState() {
  const rows = await db.select().from(tournamentStateTable).where(eq(tournamentStateTable.id, 1));
  if (rows.length === 0) {
    await db.insert(tournamentStateTable).values({ id: 1, state: DEFAULT_STATE });
    return DEFAULT_STATE;
  }
  return rows[0].state;
}

async function getOrCreateLogos() {
  const rows = await db.select().from(logosStateTable).where(eq(logosStateTable.id, 1));
  if (rows.length === 0) {
    await db.insert(logosStateTable).values({ id: 1, logos: DEFAULT_LOGOS });
    return DEFAULT_LOGOS;
  }
  return rows[0].logos;
}

router.get("/state", async (req, res) => {
  const state = await getOrCreateState();
  res.json(state);
});

router.post("/state", async (req, res) => {
  const newState = req.body;
  await db
    .insert(tournamentStateTable)
    .values({ id: 1, state: newState })
    .onConflictDoUpdate({ target: tournamentStateTable.id, set: { state: newState, updatedAt: new Date() } });
  broadcast({ type: "state", data: newState });
  res.json(newState);
});

router.delete("/state", async (req, res) => {
  await db
    .insert(tournamentStateTable)
    .values({ id: 1, state: DEFAULT_STATE })
    .onConflictDoUpdate({ target: tournamentStateTable.id, set: { state: DEFAULT_STATE, updatedAt: new Date() } });
  broadcast({ type: "state", data: DEFAULT_STATE });
  res.json(DEFAULT_STATE);
});

router.get("/logos", async (req, res) => {
  const logos = await getOrCreateLogos();
  res.json(logos);
});

router.post("/logos", async (req, res) => {
  const newLogos = req.body;
  await db
    .insert(logosStateTable)
    .values({ id: 1, logos: newLogos })
    .onConflictDoUpdate({ target: logosStateTable.id, set: { logos: newLogos, updatedAt: new Date() } });
  broadcast({ type: "logos", data: newLogos });
  res.json(newLogos);
});

export default router;
