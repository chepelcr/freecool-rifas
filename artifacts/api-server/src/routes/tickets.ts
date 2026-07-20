import { Router, type IRouter } from "express";
import { eq, and, inArray } from "drizzle-orm";
import { db, ticketsTable } from "@workspace/db";
import {
  GetRaffleTicketsParams,
  LockTicketsParams,
  LockTicketsBody,
} from "@workspace/api-zod";
import { randomUUID } from "node:crypto";

const router: IRouter = Router();

const LOCK_DURATION_MS = 10 * 60 * 1000; // 10 minutes

router.get("/raffles/:raffleId/tickets", async (req, res): Promise<void> => {
  const params = GetRaffleTicketsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const now = new Date();
    // Auto-expire locks
    const tickets = await db.select().from(ticketsTable).where(eq(ticketsTable.raffleId, params.data.raffleId));

    const normalized = tickets.map((t) => {
      if (t.status === "locked" && t.lockedUntil && t.lockedUntil < now) {
        return { ticketNumber: t.ticketNumber, status: "available" as const };
      }
      return { ticketNumber: t.ticketNumber, status: t.status as "available" | "pending" | "sold" | "locked" };
    });

    res.json({
      tickets: normalized,
      total: normalized.length,
      page: 1,
      pageSize: normalized.length,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/raffles/:raffleId/lock", async (req, res): Promise<void> => {
  const params = LockTicketsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = LockTicketsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { raffleId } = params.data;
  const { ticketNumbers } = parsed.data;

  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + LOCK_DURATION_MS);
    const lockToken = randomUUID();

    // Check availability (accounting for expired locks)
    const existing = await db.select().from(ticketsTable).where(
      and(
        eq(ticketsTable.raffleId, raffleId),
        inArray(ticketsTable.ticketNumber, ticketNumbers)
      )
    );

    const unavailable = existing.filter((t) => {
      if (t.status === "available") return false;
      if (t.status === "locked" && t.lockedUntil && t.lockedUntil < now) return false;
      return true;
    });

    if (unavailable.length > 0) {
      res.status(409).json({
        error: "Some tickets are already taken",
        takenTickets: unavailable.map((t) => t.ticketNumber),
      });
      return;
    }

    // Lock the tickets
    for (const ticketNumber of ticketNumbers) {
      await db.update(ticketsTable)
        .set({ status: "locked", lockedUntil: expiresAt, lockToken })
        .where(and(
          eq(ticketsTable.raffleId, raffleId),
          eq(ticketsTable.ticketNumber, ticketNumber)
        ));
    }

    res.json({
      lockToken,
      expiresAt: expiresAt.toISOString(),
      ticketNumbers,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to lock tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
