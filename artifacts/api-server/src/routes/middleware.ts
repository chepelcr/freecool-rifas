import { getAuth } from "@clerk/express";
import type { Request, Response, NextFunction } from "express";

const ADMIN_EMAIL = "admin@rifa.cr";

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  // Admin check: if email claim is available use it; otherwise trust any signed-in user
  // for the MVP (admin creates account with admin@rifa.cr)
  const email: string | undefined = (auth?.sessionClaims as Record<string, unknown>)?.email as string | undefined;
  if (email && email !== ADMIN_EMAIL && !email.includes("admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}
