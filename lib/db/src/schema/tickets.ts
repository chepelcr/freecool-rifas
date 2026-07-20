import { pgTable, text, uuid, timestamp, index, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { rafflesTable } from "./raffles";

export const ticketsTable = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  raffleId: uuid("raffle_id").notNull().references(() => rafflesTable.id, { onDelete: "cascade" }),
  ticketNumber: text("ticket_number").notNull(),
  status: text("status", { enum: ["available", "pending", "sold", "locked"] }).notNull().default("available"),
  orderId: uuid("order_id"),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lockToken: text("lock_token"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  raffleTicketUniq: unique("raffle_ticket_unique").on(table.raffleId, table.ticketNumber),
  raffleIdIdx: index("tickets_raffle_id_idx").on(table.raffleId),
  statusIdx: index("tickets_status_idx").on(table.status),
}));

export const insertTicketSchema = createInsertSchema(ticketsTable).omit({ id: true, updatedAt: true });
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type Ticket = typeof ticketsTable.$inferSelect;
