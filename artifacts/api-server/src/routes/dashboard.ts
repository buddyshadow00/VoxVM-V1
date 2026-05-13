import { Router, type IRouter } from "express";
import { db, usersTable, nodesTable, serversTable, activityTable } from "@workspace/db";
import { eq, desc, count } from "drizzle-orm";
import os from "os";
import { requireAuth } from "../lib/auth";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/dashboard", requireAuth, async (_req, res) => {
  try {
    const servers = await db.select().from(serversTable);
    const nodes = await db.select().from(nodesTable);

    const totalServers = servers.length;
    const runningServers = servers.filter((s) => s.status === "running").length;
    const stoppedServers = servers.filter((s) => s.status === "stopped").length;
    const totalNodes = nodes.length;
    const onlineNodes = nodes.filter((n) => n.status === "online").length;

    const cpus = os.cpus();
    const cpuCount = cpus.length;

    // Get CPU usage via idle times
    const cpuUsage = (() => {
      let totalIdle = 0;
      let totalTick = 0;
      for (const cpu of cpus) {
        for (const type of Object.values(cpu.times)) {
          totalTick += type;
        }
        totalIdle += cpu.times.idle;
      }
      return cpuCount > 0 ? Math.max(0, Math.min(100, ((totalTick - totalIdle) / totalTick) * 100)) : 0;
    })();

    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const ramUsage = (usedMem / totalMem) * 100;

    const uptimeSecs = os.uptime();

    // For storage, we'll simulate based on available info
    const storageTotal = 100;
    const storageUsed = 45;
    const storageUsage = (storageUsed / storageTotal) * 100;

    res.json({
      totalServers,
      runningServers,
      stoppedServers,
      totalNodes,
      onlineNodes,
      cpuUsage: Math.round(cpuUsage * 10) / 10,
      ramUsage: Math.round(ramUsage * 10) / 10,
      ramUsed: Math.round((usedMem / 1024 / 1024 / 1024) * 100) / 100,
      ramTotal: Math.round((totalMem / 1024 / 1024 / 1024) * 100) / 100,
      storageUsage: Math.round(storageUsage * 10) / 10,
      storageUsed,
      storageTotal,
      uptime: uptimeSecs,
    });
  } catch (err) {
    logger.error({ err }, "Dashboard stats error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/activity", requireAuth, async (_req, res) => {
  try {
    const events = await db
      .select()
      .from(activityTable)
      .orderBy(desc(activityTable.createdAt))
      .limit(20);

    res.json(
      events.map((e) => ({
        id: e.id,
        type: e.type,
        message: e.message,
        timestamp: e.createdAt.toISOString(),
        serverId: e.serverId,
        serverName: e.serverName,
      }))
    );
  } catch (err) {
    logger.error({ err }, "Dashboard activity error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
