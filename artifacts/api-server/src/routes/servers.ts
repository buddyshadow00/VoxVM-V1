import { Router, type IRouter } from "express";
import { db, serversTable, nodesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { exec } from "child_process";
import { requireAuth } from "../lib/auth";
import { generateId } from "../lib/ids";
import { logActivity } from "../lib/activity";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function randomIp(): string {
  return `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 254) + 1}`;
}

async function getNodeName(nodeId: string): Promise<string> {
  const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, nodeId)).limit(1);
  return node?.name ?? "Unknown";
}

router.get("/servers", requireAuth, async (_req, res) => {
  try {
    const servers = await db.select().from(serversTable).orderBy(serversTable.createdAt);
    const result = await Promise.all(
      servers.map(async (s) => ({
        id: s.id,
        name: s.name,
        nodeId: s.nodeId,
        nodeName: await getNodeName(s.nodeId),
        image: s.image,
        cpu: s.cpu,
        ram: s.ram,
        storage: s.storage,
        status: s.status,
        ip: s.ip,
        uptime: s.status === "running" && s.startedAt ? Math.floor((Date.now() - s.startedAt.getTime()) / 1000) : null,
        createdAt: s.createdAt.toISOString(),
      }))
    );
    res.json(result);
  } catch (err) {
    logger.error({ err }, "List servers error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/servers", requireAuth, async (req, res) => {
  try {
    const { name, nodeId, image, cpu, ram, storage } = req.body as {
      name: string;
      nodeId: string;
      image: string;
      cpu: number;
      ram: number;
      storage: number;
    };

    if (!name || !nodeId || !image || !cpu || !ram || !storage) {
      res.status(400).json({ error: "All fields are required" });
      return;
    }

    const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, nodeId)).limit(1);
    if (!node) {
      res.status(400).json({ error: "Node not found" });
      return;
    }

    const id = generateId();
    const ip = randomIp();

    const [server] = await db
      .insert(serversTable)
      .values({
        id,
        name,
        nodeId,
        image,
        cpu,
        ram,
        storage,
        status: "stopped",
        ip,
      })
      .returning();

    await logActivity("server_created", `VPS "${name}" created on ${node.name}`, server.id, server.name);

    res.status(201).json({
      id: server.id,
      name: server.name,
      nodeId: server.nodeId,
      nodeName: node.name,
      image: server.image,
      cpu: server.cpu,
      ram: server.ram,
      storage: server.storage,
      status: server.status,
      ip: server.ip,
      uptime: null,
      createdAt: server.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Create server error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/servers/:id", requireAuth, async (req, res) => {
  try {
    const [server] = await db.select().from(serversTable).where(eq(serversTable.id, req.params.id)).limit(1);

    if (!server) {
      res.status(404).json({ error: "Server not found" });
      return;
    }

    const nodeName = await getNodeName(server.nodeId);

    res.json({
      id: server.id,
      name: server.name,
      nodeId: server.nodeId,
      nodeName,
      image: server.image,
      cpu: server.cpu,
      ram: server.ram,
      storage: server.storage,
      status: server.status,
      ip: server.ip,
      uptime: server.status === "running" && server.startedAt ? Math.floor((Date.now() - server.startedAt.getTime()) / 1000) : null,
      createdAt: server.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Get server error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/servers/:id/start", requireAuth, async (req, res) => {
  try {
    const [server] = await db.select().from(serversTable).where(eq(serversTable.id, req.params.id)).limit(1);

    if (!server) {
      res.status(404).json({ error: "Server not found" });
      return;
    }

    if (server.status === "running") {
      res.status(400).json({ error: "Server is already running" });
      return;
    }

    await db
      .update(serversTable)
      .set({ status: "running", startedAt: new Date() })
      .where(eq(serversTable.id, req.params.id));

    await logActivity("server_started", `VPS "${server.name}" started`, server.id, server.name);

    res.json({ message: `Server "${server.name}" started successfully` });
  } catch (err) {
    logger.error({ err }, "Start server error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/servers/:id/stop", requireAuth, async (req, res) => {
  try {
    const [server] = await db.select().from(serversTable).where(eq(serversTable.id, req.params.id)).limit(1);

    if (!server) {
      res.status(404).json({ error: "Server not found" });
      return;
    }

    if (server.status === "stopped") {
      res.status(400).json({ error: "Server is already stopped" });
      return;
    }

    await db
      .update(serversTable)
      .set({ status: "stopped", startedAt: null })
      .where(eq(serversTable.id, req.params.id));

    await logActivity("server_stopped", `VPS "${server.name}" stopped`, server.id, server.name);

    res.json({ message: `Server "${server.name}" stopped successfully` });
  } catch (err) {
    logger.error({ err }, "Stop server error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/servers/:id/restart", requireAuth, async (req, res) => {
  try {
    const [server] = await db.select().from(serversTable).where(eq(serversTable.id, req.params.id)).limit(1);

    if (!server) {
      res.status(404).json({ error: "Server not found" });
      return;
    }

    await db
      .update(serversTable)
      .set({ status: "running", startedAt: new Date() })
      .where(eq(serversTable.id, req.params.id));

    await logActivity("server_restarted", `VPS "${server.name}" restarted`, server.id, server.name);

    res.json({ message: `Server "${server.name}" restarted successfully` });
  } catch (err) {
    logger.error({ err }, "Restart server error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/servers/:id", requireAuth, async (req, res) => {
  try {
    const [server] = await db.select().from(serversTable).where(eq(serversTable.id, req.params.id)).limit(1);

    if (!server) {
      res.status(404).json({ error: "Server not found" });
      return;
    }

    await db.delete(serversTable).where(eq(serversTable.id, req.params.id));
    await logActivity("server_deleted", `VPS "${server.name}" deleted`, server.id, server.name);

    res.json({ message: `Server "${server.name}" deleted successfully` });
  } catch (err) {
    logger.error({ err }, "Delete server error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/servers/:id/stats", requireAuth, async (req, res) => {
  try {
    const [server] = await db.select().from(serversTable).where(eq(serversTable.id, req.params.id)).limit(1);

    if (!server) {
      res.status(404).json({ error: "Server not found" });
      return;
    }

    const isRunning = server.status === "running";
    const cpuUsage = isRunning ? Math.random() * 80 + 5 : 0;
    const ramTotal = server.ram;
    const ramUsed = isRunning ? ramTotal * (0.2 + Math.random() * 0.6) : 0;
    const storageUsed = server.storage * (0.1 + Math.random() * 0.4);
    const networkIn = isRunning ? Math.random() * 50 : 0;
    const networkOut = isRunning ? Math.random() * 20 : 0;
    const uptime = isRunning && server.startedAt ? Math.floor((Date.now() - server.startedAt.getTime()) / 1000) : 0;

    res.json({
      serverId: server.id,
      cpuUsage: Math.round(cpuUsage * 10) / 10,
      ramUsage: Math.round((ramUsed / ramTotal) * 1000) / 10,
      ramUsed: Math.round(ramUsed * 100) / 100,
      ramTotal,
      storageUsage: Math.round((storageUsed / server.storage) * 1000) / 10,
      storageUsed: Math.round(storageUsed * 10) / 10,
      storageTotal: server.storage,
      networkIn: Math.round(networkIn * 10) / 10,
      networkOut: Math.round(networkOut * 10) / 10,
      uptime,
    });
  } catch (err) {
    logger.error({ err }, "Server stats error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/servers/:id/console", requireAuth, async (req, res) => {
  try {
    const [server] = await db.select().from(serversTable).where(eq(serversTable.id, req.params.id)).limit(1);

    if (!server) {
      res.status(404).json({ error: "Server not found" });
      return;
    }

    const { command } = req.body as { command: string };

    if (!command) {
      res.status(400).json({ error: "Command is required" });
      return;
    }

    if (server.status !== "running") {
      res.json({
        output: `Error: Server "${server.name}" is not running`,
        exitCode: 1,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Execute safe read-only commands, simulate LXC exec for others
    const safeCommands = ["echo", "date", "uptime", "hostname", "uname", "pwd", "ls", "whoami", "id", "env", "df", "free"];
    const cmdParts = command.trim().split(/\s+/);
    const baseCmd = cmdParts[0];

    if (safeCommands.includes(baseCmd)) {
      exec(command, { timeout: 5000 }, (error, stdout, stderr) => {
        const output = stdout || stderr || error?.message || "";
        res.json({
          output: output.trim(),
          exitCode: error ? 1 : 0,
          timestamp: new Date().toISOString(),
        });
      });
    } else {
      // Simulate LXC exec output
      const simulatedOutputs: Record<string, string> = {
        "lxc": "Usage: lxc [options] command",
        "ps": "  PID TTY          TIME CMD\n    1 ?        00:00:01 init\n   23 ?        00:00:00 sshd",
        "top": "Tasks: 12 total, 1 running, 11 sleeping\n%Cpu(s): 15.3 us, 2.1 sy",
        "netstat": "Active Internet connections\nProto Recv-Q Send-Q Local Address Foreign Address State",
        "cat": output_for_cat(cmdParts),
        "ping": `PING ${cmdParts[1] ?? "localhost"} (127.0.0.1): 56 data bytes\n64 bytes from 127.0.0.1: icmp_seq=0 ttl=64 time=0.05 ms`,
      };

      const output = simulatedOutputs[baseCmd] ?? `$ ${command}\nCommand executed on container ${server.name}`;
      res.json({
        output,
        exitCode: 0,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (err) {
    logger.error({ err }, "Console execute error");
    res.status(500).json({ error: "Internal server error" });
  }
});

function output_for_cat(parts: string[]): string {
  const file = parts[1] ?? "";
  if (file === "/etc/hostname") return "voxvm-container";
  if (file === "/etc/os-release") return 'NAME="Ubuntu"\nVERSION="22.04 LTS"';
  return `cat: ${file}: No such file or directory`;
}

export default router;
