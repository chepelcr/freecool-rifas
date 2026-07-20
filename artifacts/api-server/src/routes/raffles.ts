import { Router, type IRouter } from "express";
import { eq, inArray } from "drizzle-orm";
import { db, rafflesTable, ticketsTable } from "@workspace/db";
import {
  ListRafflesQueryParams,
  GetRaffleParams,
  UpdateRaffleParams,
  DeleteRaffleParams,
  RunDrawParams,
  CreateRaffleBody,
  UpdateRaffleBody,
} from "@workspace/api-zod";
import { requireAdmin } from "./middleware";

const router: IRouter = Router();

function serializeRaffle(r: typeof rafflesTable.$inferSelect) {
  return {
    id: r.id,
    title: r.title,
    description: r.description ?? null,
    prizes: Array.isArray(r.prizes) ? r.prizes : [],
    ticketPrice: parseFloat(String(r.ticketPrice)),
    totalTickets: r.totalTickets,
    ticketsSold: r.ticketsSold,
    drawDate: r.drawDate ? r.drawDate.toISOString() : null,
    minimumSoldPercentage: r.minimumSoldPercentage,
    images: r.images ?? [],
    status: r.status,
    winnerTicketNumber: r.winnerTicketNumber ?? null,
    winnerName: r.winnerName ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

router.get("/raffles", async (req, res): Promise<void> => {
  const params = ListRafflesQueryParams.safeParse(req.query);
  try {
    let query = db.select().from(rafflesTable);
    const raffles = await query;
    const filtered = params.success && params.data.status
      ? raffles.filter((r) => r.status === params.data.status)
      : raffles;
    res.json(filtered.map(serializeRaffle));
  } catch (err) {
    req.log.error({ err }, "Failed to list raffles");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/raffles", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateRaffleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const { ticketPrice, drawDate, prizes, images, status, minimumSoldPercentage, ...rest } = parsed.data;
    const [raffle] = await db.insert(rafflesTable).values({
      ...rest,
      ticketPrice: String(ticketPrice),
      drawDate: drawDate ? new Date(drawDate) : null,
      prizes: prizes ?? [],
      images: images ?? [],
      status: status ?? "draft",
      minimumSoldPercentage: minimumSoldPercentage ?? 85,
    }).returning();

    // Generate tickets
    const totalTickets = raffle.totalTickets;
    const batchSize = 500;
    for (let i = 0; i < totalTickets; i += batchSize) {
      const batch = [];
      for (let j = i; j < Math.min(i + batchSize, totalTickets); j++) {
        batch.push({
          raffleId: raffle.id,
          ticketNumber: String(j).padStart(4, "0"),
          status: "available" as const,
        });
      }
      await db.insert(ticketsTable).values(batch);
    }

    res.status(201).json(serializeRaffle(raffle));
  } catch (err) {
    req.log.error({ err }, "Failed to create raffle");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/raffles/:id", async (req, res): Promise<void> => {
  const params = GetRaffleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const [raffle] = await db.select().from(rafflesTable).where(eq(rafflesTable.id, params.data.id));
    if (!raffle) {
      res.status(404).json({ error: "Raffle not found" });
      return;
    }
    res.json(serializeRaffle(raffle));
  } catch (err) {
    req.log.error({ err }, "Failed to get raffle");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/raffles/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateRaffleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateRaffleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const { ticketPrice, drawDate, prizes, images, ...rest } = parsed.data;
    const updateData: Record<string, unknown> = { ...rest, updatedAt: new Date() };
    if (ticketPrice !== undefined) updateData.ticketPrice = String(ticketPrice);
    if (drawDate !== undefined) updateData.drawDate = drawDate ? new Date(drawDate) : null;
    if (prizes !== undefined) updateData.prizes = prizes;
    if (images !== undefined) updateData.images = images;

    const [updated] = await db.update(rafflesTable).set(updateData).where(eq(rafflesTable.id, params.data.id)).returning();
    if (!updated) {
      res.status(404).json({ error: "Raffle not found" });
      return;
    }
    res.json(serializeRaffle(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to update raffle");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/raffles/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteRaffleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const [deleted] = await db.delete(rafflesTable).where(eq(rafflesTable.id, params.data.id)).returning();
    if (!deleted) {
      res.status(404).json({ error: "Raffle not found" });
      return;
    }
    res.sendStatus(204);
  } catch (err) {
    req.log.error({ err }, "Failed to delete raffle");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/raffles/:id/draw", requireAdmin, async (req, res): Promise<void> => {
  const params = RunDrawParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const [raffle] = await db.select().from(rafflesTable).where(eq(rafflesTable.id, params.data.id));
    if (!raffle) {
      res.status(404).json({ error: "Raffle not found" });
      return;
    }

    // Get all sold tickets
    const soldTickets = await db.select()
      .from(ticketsTable)
      .where(eq(ticketsTable.raffleId, params.data.id));
    const eligibleTickets = soldTickets.filter((t) => t.status === "sold");

    if (eligibleTickets.length === 0) {
      res.status(400).json({ error: "No eligible sold tickets to draw from" });
      return;
    }

    // Cryptographically secure random selection
    const { webcrypto } = await import("node:crypto");
    const randomBytes = new Uint32Array(1);
    webcrypto.getRandomValues(randomBytes);
    const winnerIndex = randomBytes[0] % eligibleTickets.length;
    const winnerTicket = eligibleTickets[winnerIndex];

    // Get the order for the winner ticket to get the name
    const { ordersTable } = await import("@workspace/db");
    const allOrders = await db.select().from(ordersTable).where(
      eq(ordersTable.raffleId, params.data.id)
    );
    const winnerOrder = allOrders.find(
      (o) => o.status === "approved" && (o.ticketNumbers as string[]).includes(winnerTicket.ticketNumber)
    );
    const userInfo = winnerOrder?.userInfo as { name?: string } | null;
    const winnerName = userInfo?.name ?? "Unknown";

    // Update raffle with winner
    const [updatedRaffle] = await db.update(rafflesTable)
      .set({
        status: "completed",
        winnerTicketNumber: winnerTicket.ticketNumber,
        winnerName,
        updatedAt: new Date(),
      })
      .where(eq(rafflesTable.id, params.data.id))
      .returning();

    res.json({
      winnerTicketNumber: winnerTicket.ticketNumber,
      winnerName,
      raffle: serializeRaffle(updatedRaffle),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to run draw");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
