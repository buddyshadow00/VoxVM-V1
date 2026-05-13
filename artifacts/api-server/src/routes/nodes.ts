import { Router, type IRouter } from "express";
import { db, nodesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import os from "os";
import { requireAuth } from "../lib/auth";
import { generateId } from "../lib/ids";
import { logActivity } from "../lib/activity";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/nodes", requireAuth, async (_req, res) => {
  try {
    const nodes = await db.select().from(nodesTable).orderBy(nodesTable.createdAt);
    res.json(
      nodes.map((n) => ({
        id: n.id,
        name: n.name,
        hostname: n.hostname,
        ip: n.ip,
        cpuCores: n.cpuCores,
        totalRam: n.totalRam,
        totalStorage: n.totalStorage,
        status: n.status,
        isLocal: n.isLocal,
        location: n.location,
        createdAt: n.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    logger.error({ err }, "List nodes error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/nodes", requireAuth, async (req, res) => {
  try {
    const { name, hostname, ip, location } = req.body as {
      name: string;
      hostname: string;
      ip: string;
      location?: string;
    };

    if (!name || !hostname || !ip) {
      res.status(400).json({ error: "name, hostname, and ip are required" });
      return;
    }

    const id = generateId();
    const [node] = await db
      .insert(nodesTable)
      .values({
        id,
        name,
        hostname,
        ip,
        cpuCores: 4,
        totalRam: 8,
        totalStorage: 100,
        status: "online",
        isLocal: false,
        location: location ?? null,
      })
      .returning();

    await logActivity("node_added", `Node "${name}" added`);

    res.status(201).json({
      id: node.id,
      name: node.name,
      hostname: node.hostname,
      ip: node.ip,
      cpuCores: node.cpuCores,
      totalRam: node.totalRam,
      totalStorage: node.totalStorage,
      status: node.status,
      isLocal: node.isLocal,
      location: node.location,
      createdAt: node.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Create node error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/nodes/:id", requireAuth, async (req, res) => {
  try {
    const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, req.params.id)).limit(1);

    if (!node) {
      res.status(404).json({ error: "Node not found" });
      return;
    }

    res.json({
      id: node.id,
      name: node.name,
      hostname: node.hostname,
      ip: node.ip,
      cpuCores: node.cpuCores,
      totalRam: node.totalRam,
      totalStorage: node.totalStorage,
      status: node.status,
      isLocal: node.isLocal,
      location: node.location,
      createdAt: node.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Get node error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/nodes/:id", requireAuth, async (req, res) => {
  try {
    const { name, hostname, ip, location } = req.body as {
      name?: string;
      hostname?: string;
      ip?: string;
      location?: string;
    };

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (hostname !== undefined) updates.hostname = hostname;
    if (ip !== undefined) updates.ip = ip;
    if (location !== undefined) updates.location = location;

    const [node] = await db
      .update(nodesTable)
      .set(updates)
      .where(eq(nodesTable.id, req.params.id))
      .returning();

    if (!node) {
      res.status(404).json({ error: "Node not found" });
      return;
    }

    res.json({
      id: node.id,
      name: node.name,
      hostname: node.hostname,
      ip: node.ip,
      cpuCores: node.cpuCores,
      totalRam: node.totalRam,
      totalStorage: node.totalStorage,
      status: node.status,
      isLocal: node.isLocal,
      location: node.location,
      createdAt: node.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Update node error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/nodes/:id", requireAuth, async (req, res) => {
  try {
    const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, req.params.id)).limit(1);

    if (!node) {
      res.status(404).json({ error: "Node not found" });
      return;
    }

    if (node.isLocal) {
      res.status(400).json({ error: "Cannot delete the local node" });
      return;
    }

    await db.delete(nodesTable).where(eq(nodesTable.id, req.params.id));
    await logActivity("node_deleted", `Node "${node.name}" deleted`);

    res.json({ message: "Node deleted successfully" });
  } catch (err) {
    logger.error({ err }, "Delete node error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/nodes/:id/stats", requireAuth, async (req, res) => {
  try {
    const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, req.params.id)).limit(1);

    if (!node) {
      res.status(404).json({ error: "Node not found" });
      return;
    }

    let cpuUsage: number;
    let ramUsed: number;
    let ramTotal: number;
    let networkIn: number;
    let networkOut: number;

    if (node.isLocal) {
      const cpus = os.cpus();
      let totalIdle = 0;
      let totalTick = 0;
      for (const cpu of cpus) {
        for (const type of Object.values(cpu.times)) totalTick += type;
        totalIdle += cpu.times.idle;
      }
      cpuUsage = totalTick > 0 ? ((totalTick - totalIdle) / totalTick) * 100 : 0;
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      ramUsed = (totalMem - freeMem) / 1024 / 1024 / 1024;
      ramTotal = totalMem / 1024 / 1024 / 1024;
      networkIn = Math.random() * 100;
      networkOut = Math.random() * 50;
    } else {
      cpuUsage = Math.random() * 60 + 10;
      ramUsed = Math.random() * node.totalRam * 0.7;
      ramTotal = node.totalRam;
      networkIn = Math.random() * 100;
      networkOut = Math.random() * 50;
    }

    const storageUsed = node.totalStorage * (0.3 + Math.random() * 0.3);

    res.json({
      nodeId: node.id,
      cpuUsage: Math.round(cpuUsage * 10) / 10,
      ramUsage: Math.round((ramUsed / ramTotal) * 1000) / 10,
      ramUsed: Math.round(ramUsed * 100) / 100,
      ramTotal: Math.round(ramTotal * 100) / 100,
      storageUsage: Math.round((storageUsed / node.totalStorage) * 1000) / 10,
      storageUsed: Math.round(storageUsed * 10) / 10,
      storageTotal: node.totalStorage,
      networkIn: Math.round(networkIn * 10) / 10,
      networkOut: Math.round(networkOut * 10) / 10,
    });
  } catch (err) {
    logger.error({ err }, "Node stats error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
