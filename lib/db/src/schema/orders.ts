import { pgTable, text, uuid, timestamp, decimal, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { rafflesTable } from "./raffles";

export const ordersTable = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  raffleId: uuid("raffle_id").notNull().references(() => rafflesTable.id),
  userInfo: jsonb("user_info").notNull(), // { name, phone, cedula }
  ticketNumbers: text("ticket_numbers").array().notNull(),
  totalAmount: decimal("total_amount", { precision: 12, scale: 2 }).notNull(),
  paymentScreenshotUrl: text("payment_screenshot_url"),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  raffleIdIdx: index("orders_raffle_id_idx").on(table.raffleId),
  statusIdx: index("orders_status_idx").on(table.status),
}));

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;
