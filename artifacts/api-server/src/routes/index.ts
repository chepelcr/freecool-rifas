import { Router, type IRouter } from "express";
import healthRouter from "./health";
import settingsRouter from "./settings";
import rafflesRouter from "./raffles";
import ticketsRouter from "./tickets";
import ordersRouter from "./orders";
import adminRouter from "./admin";
import uploadRouter from "./upload";

const router: IRouter = Router();

router.use(healthRouter);
router.use(settingsRouter);
router.use(rafflesRouter);
router.use(ticketsRouter);
router.use(ordersRouter);
router.use(adminRouter);
router.use(uploadRouter);

export default router;
