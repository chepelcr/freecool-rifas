import { Router, type IRouter } from "express";
import { db, siteSettingsTable } from "@workspace/db";
import { UpdateSettingsBody } from "@workspace/api-zod";
import { requireAdmin } from "./middleware";

const router: IRouter = Router();

// Ensure a single settings row always exists
async function ensureSettings() {
  const existing = await db.select().from(siteSettingsTable).limit(1);
  if (existing.length === 0) {
    await db.insert(siteSettingsTable).values({
      siteName: "Rifa.cr",
      primaryColor: "#c0392b",
      secondaryColor: "#f39c12",
    });
  }
  return db.select().from(siteSettingsTable).limit(1).then((r) => r[0]);
}

router.get("/settings", async (req, res): Promise<void> => {
  try {
    const settings = await ensureSettings();
    res.json({
      id: settings.id,
      siteName: settings.siteName,
      logoUrl: settings.logoUrl ?? null,
      primaryColor: settings.primaryColor,
      secondaryColor: settings.secondaryColor,
      contactWhatsapp: settings.contactWhatsapp ?? null,
      contactInstagram: settings.contactInstagram ?? null,
      contactFacebook: settings.contactFacebook ?? null,
      heroBannerText: settings.heroBannerText ?? null,
      sinpeNumber: settings.sinpeNumber ?? null,
      updatedAt: settings.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/settings", requireAdmin, async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const existing = await ensureSettings();
    const { eq } = await import("drizzle-orm");
    const [updated] = await db
      .update(siteSettingsTable)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(siteSettingsTable.id, existing.id))
      .returning();

    res.json({
      id: updated.id,
      siteName: updated.siteName,
      logoUrl: updated.logoUrl ?? null,
      primaryColor: updated.primaryColor,
      secondaryColor: updated.secondaryColor,
      contactWhatsapp: updated.contactWhatsapp ?? null,
      contactInstagram: updated.contactInstagram ?? null,
      contactFacebook: updated.contactFacebook ?? null,
      heroBannerText: updated.heroBannerText ?? null,
      sinpeNumber: updated.sinpeNumber ?? null,
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to update settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
