import { pgTable, text, uuid, timestamp, integer, decimal, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const rafflesTable = pgTable("raffles", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  prizes: jsonb("prizes").notNull().default([]),
  ticketPrice: decimal("ticket_price", { precision: 12, scale: 2 }).notNull(),
  totalTickets: integer("total_tickets").notNull(),
  ticketsSold: integer("tickets_sold").notNull().default(0),
  drawDate: timestamp("draw_date", { withTimezone: true }),
  minimumSoldPercentage: integer("minimum_sold_percentage").notNull().default(85),
  images: text("images").array().notNull().default([]),
  status: text("status", { enum: ["draft", "active", "paused", "completed"] }).notNull().default("draft"),
  winnerTicketNumber: text("winner_ticket_number"),
  winnerName: text("winner_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertRaffleSchema = createInsertSchema(rafflesTable).omit({ id: true, ticketsSold: true, createdAt: true, updatedAt: true });
export type InsertRaffle = z.infer<typeof insertRaffleSchema>;
export type Raffle = typeof rafflesTable.$inferSelect;
