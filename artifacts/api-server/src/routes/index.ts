import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import nodesRouter from "./nodes";
import serversRouter from "./servers";
import usersRouter from "./users";
import profileRouter from "./profile";
import panelRouter from "./panel";
import terminalRouter from "./terminal";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(dashboardRouter);
router.use(nodesRouter);
router.use(serversRouter);
router.use(usersRouter);
router.use(profileRouter);
router.use(panelRouter);
router.use(terminalRouter);

export default router;
