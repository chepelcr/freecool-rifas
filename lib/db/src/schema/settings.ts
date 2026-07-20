import { pgTable, text, uuid, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const siteSettingsTable = pgTable("site_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteName: text("site_name").notNull().default("Rifa.cr"),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").notNull().default("#c0392b"),
  secondaryColor: text("secondary_color").notNull().default("#f39c12"),
  contactWhatsapp: text("contact_whatsapp"),
  contactInstagram: text("contact_instagram"),
  contactFacebook: text("contact_facebook"),
  heroBannerText: text("hero_banner_text"),
  sinpeNumber: text("sinpe_number"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSiteSettingsSchema = createInsertSchema(siteSettingsTable).omit({ id: true, updatedAt: true });
export type InsertSiteSettings = z.infer<typeof insertSiteSettingsSchema>;
export type SiteSettings = typeof siteSettingsTable.$inferSelect;
