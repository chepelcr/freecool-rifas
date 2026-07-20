import { Router, type IRouter } from "express";
import { eq, and, inArray, or, ilike } from "drizzle-orm";
import { db, ordersTable, ticketsTable, rafflesTable } from "@workspace/db";
import {
  ListOrdersQueryParams,
  LookupOrdersQueryParams,
  GetOrderParams,
  ApproveOrderParams,
  RejectOrderParams,
  CreateOrderBody,
  RejectOrderBody,
} from "@workspace/api-zod";
import { requireAdmin } from "./middleware";

const router: IRouter = Router();

function serializeOrder(o: typeof ordersTable.$inferSelect, raffleTitle?: string | null) {
  return {
    id: o.id,
    raffleId: o.raffleId,
    raffleTitle: raffleTitle ?? null,
    userInfo: o.userInfo as { name: string; phone: string; cedula: string },
    ticketNumbers: o.ticketNumbers as string[],
    totalAmount: parseFloat(String(o.totalAmount)),
    paymentScreenshotUrl: o.paymentScreenshotUrl ?? null,
    status: o.status,
    rejectionReason: o.rejectionReason ?? null,
    createdAt: o.createdAt.toISOString(),
  };
}

async function getRaffleTitlesMap(raffleIds: string[]): Promise<Map<string, string>> {
  if (raffleIds.length === 0) return new Map();
  const raffles = await db.select({ id: rafflesTable.id, title: rafflesTable.title })
    .from(rafflesTable)
    .where(inArray(rafflesTable.id, raffleIds));
  return new Map(raffles.map((r) => [r.id, r.title]));
}

router.get("/orders", requireAdmin, async (req, res): Promise<void> => {
  const params = ListOrdersQueryParams.safeParse(req.query);
  try {
    let orders = await db.select().from(ordersTable).orderBy(ordersTable.createdAt);
    if (params.success) {
      if (params.data.status) orders = orders.filter((o) => o.status === params.data.status);
      if (params.data.raffleId) orders = orders.filter((o) => o.raffleId === params.data.raffleId);
    }
    const raffleIds = [...new Set(orders.map((o) => o.raffleId))];
    const titlesMap = await getRaffleTitlesMap(raffleIds);
    res.json(orders.map((o) => serializeOrder(o, titlesMap.get(o.raffleId))));
  } catch (err) {
    req.log.error({ err }, "Failed to list orders");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/orders", async (req, res): Promise<void> => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { raffleId, userInfo, ticketNumbers, lockToken, paymentScreenshotUrl } = parsed.data;

  try {
    const now = new Date();
    // Verify lock token is valid
    const lockedTickets = await db.select().from(ticketsTable).where(
      and(
        eq(ticketsTable.raffleId, raffleId),
        inArray(ticketsTable.ticketNumber, ticketNumbers as string[]),
        eq(ticketsTable.lockToken, lockToken)
      )
    );

    const validLocks = lockedTickets.filter(
      (t) => t.status === "locked" && t.lockedUntil && t.lockedUntil > now
    );

    if (validLocks.length !== ticketNumbers.length) {
      res.status(409).json({ error: "Lock expired or invalid. Please re-select your tickets." });
      return;
    }

    // Get raffle price
    const [raffle] = await db.select().from(rafflesTable).where(eq(rafflesTable.id, raffleId));
    if (!raffle) {
      res.status(404).json({ error: "Raffle not found" });
      return;
    }

    const totalAmount = parseFloat(String(raffle.ticketPrice)) * ticketNumbers.length;

    // Create order
    const [order] = await db.insert(ordersTable).values({
      raffleId,
      userInfo,
      ticketNumbers: ticketNumbers as string[],
      totalAmount: String(totalAmount),
      paymentScreenshotUrl,
      status: "pending",
    }).returning();

    // Mark tickets as pending
    await db.update(ticketsTable)
      .set({ status: "pending", orderId: order.id, lockToken: null, lockedUntil: null })
      .where(and(
        eq(ticketsTable.raffleId, raffleId),
        inArray(ticketsTable.ticketNumber, ticketNumbers as string[])
      ));

    res.status(201).json(serializeOrder(order, raffle.title));
  } catch (err) {
    req.log.error({ err }, "Failed to create order");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Must be before /orders/:id to avoid route conflict
router.get("/orders/lookup", async (req, res): Promise<void> => {
  const params = LookupOrdersQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const q = params.data.query?.trim();
  if (!q) {
    res.json([]);
    return;
  }
  try {
    const all = await db.select().from(ordersTable).orderBy(ordersTable.createdAt);
    const matched = all.filter((o) => {
      const info = o.userInfo as { name?: string; phone?: string; cedula?: string };
      return (
        (info.cedula && info.cedula.includes(q)) ||
        (info.phone && info.phone.includes(q))
      );
    });
    const raffleIds = [...new Set(matched.map((o) => o.raffleId))];
    const titlesMap = await getRaffleTitlesMap(raffleIds);
    res.json(matched.map((o) => serializeOrder(o, titlesMap.get(o.raffleId))));
  } catch (err) {
    req.log.error({ err }, "Failed to lookup orders");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/orders/:id", async (req, res): Promise<void> => {
  const params = GetOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.id));
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    const [raffle] = await db.select({ title: rafflesTable.title }).from(rafflesTable).where(eq(rafflesTable.id, order.raffleId));
    res.json(serializeOrder(order, raffle?.title));
  } catch (err) {
    req.log.error({ err }, "Failed to get order");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/orders/:id/approve", requireAdmin, async (req, res): Promise<void> => {
  const params = ApproveOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.id));
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const [updated] = await db.update(ordersTable)
      .set({ status: "approved" })
      .where(eq(ordersTable.id, order.id))
      .returning();

    // Mark tickets as sold
    await db.update(ticketsTable)
      .set({ status: "sold" })
      .where(and(
        eq(ticketsTable.raffleId, order.raffleId),
        inArray(ticketsTable.ticketNumber, order.ticketNumbers as string[])
      ));

    // Update raffle sold count
    const soldCount = await db.select().from(ticketsTable).where(
      and(eq(ticketsTable.raffleId, order.raffleId), eq(ticketsTable.status, "sold"))
    );
    await db.update(rafflesTable)
      .set({ ticketsSold: soldCount.length, updatedAt: new Date() })
      .where(eq(rafflesTable.id, order.raffleId));

    const [raffle] = await db.select({ title: rafflesTable.title }).from(rafflesTable).where(eq(rafflesTable.id, order.raffleId));
    res.json(serializeOrder(updated, raffle?.title));
  } catch (err) {
    req.log.error({ err }, "Failed to approve order");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/orders/:id/reject", requireAdmin, async (req, res): Promise<void> => {
  const params = RejectOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = RejectOrderBody.safeParse(req.body ?? {});
  try {
    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.id));
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const rejectionReason = parsed.success ? (parsed.data.reason ?? null) : null;
    const [updated] = await db.update(ordersTable)
      .set({ status: "rejected", rejectionReason })
      .where(eq(ordersTable.id, order.id))
      .returning();

    // Free up tickets
    await db.update(ticketsTable)
      .set({ status: "available", orderId: null, lockToken: null, lockedUntil: null })
      .where(and(
        eq(ticketsTable.raffleId, order.raffleId),
        inArray(ticketsTable.ticketNumber, order.ticketNumbers as string[])
      ));

    const [raffle] = await db.select({ title: rafflesTable.title }).from(rafflesTable).where(eq(rafflesTable.id, order.raffleId));
    res.json(serializeOrder(updated, raffle?.title));
  } catch (err) {
    req.log.error({ err }, "Failed to reject order");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
