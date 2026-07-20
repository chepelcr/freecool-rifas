import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, ordersTable, ticketsTable, rafflesTable } from "@workspace/db";
import { requireAdmin } from "./middleware";

const router: IRouter = Router();

router.get("/admin/dashboard", requireAdmin, async (req, res): Promise<void> => {
  try {
    const [raffles, orders, tickets] = await Promise.all([
      db.select().from(rafflesTable),
      db.select().from(ordersTable).orderBy(ordersTable.createdAt),
      db.select().from(ticketsTable),
    ]);

    const approvedOrders = orders.filter((o) => o.status === "approved");
    const totalRevenue = approvedOrders.reduce((sum, o) => sum + parseFloat(String(o.totalAmount)), 0);
    const soldTickets = tickets.filter((t) => t.status === "sold");
    const availableTickets = tickets.filter((t) => t.status === "available");
    const pendingOrders = orders.filter((o) => o.status === "pending");
    const activeRaffles = raffles.filter((r) => r.status === "active");
    const recentOrders = orders.slice(-10).reverse();

    // Per-raffle metrics
    const raffleMetrics = raffles.map((r) => {
      const raffleOrders = orders.filter((o) => o.raffleId === r.id);
      const raffleApproved = raffleOrders.filter((o) => o.status === "approved");
      const raffleRevenue = raffleApproved.reduce((sum, o) => sum + parseFloat(String(o.totalAmount)), 0);
      const raffleSold = tickets.filter((t) => t.raffleId === r.id && t.status === "sold");
      const rafflePending = raffleOrders.filter((o) => o.status === "pending");
      return {
        raffleId: r.id,
        title: r.title,
        totalRevenue: raffleRevenue,
        ticketsSold: raffleSold.length,
        totalTickets: r.totalTickets,
        pendingOrders: rafflePending.length,
      };
    });

    res.json({
      totalRevenue,
      totalTicketsSold: soldTickets.length,
      totalTicketsAvailable: availableTickets.length,
      pendingVerifications: pendingOrders.length,
      totalRaffles: raffles.length,
      activeRaffles: activeRaffles.length,
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        raffleId: o.raffleId,
        raffleTitle: null,
        userInfo: o.userInfo as { name: string; phone: string; cedula: string },
        ticketNumbers: o.ticketNumbers as string[],
        totalAmount: parseFloat(String(o.totalAmount)),
        paymentScreenshotUrl: o.paymentScreenshotUrl ?? null,
        status: o.status,
        rejectionReason: o.rejectionReason ?? null,
        createdAt: o.createdAt.toISOString(),
      })),
      raffleMetrics,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
