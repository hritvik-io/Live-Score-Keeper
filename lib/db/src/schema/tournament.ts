import { pgTable, integer, jsonb, timestamp } from "drizzle-orm/pg-core";

export const tournamentStateTable = pgTable("tournament_state", {
  id: integer("id").primaryKey().default(1),
  state: jsonb("state").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const logosStateTable = pgTable("logos_state", {
  id: integer("id").primaryKey().default(1),
  logos: jsonb("logos").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type TournamentStateRow = typeof tournamentStateTable.$inferSelect;
export type LogosStateRow = typeof logosStateTable.$inferSelect;
