import { Router, type IRouter } from "express";
import { exec } from "child_process";
import { requireAuth } from "../lib/auth";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const ALLOWED_COMMANDS = [
  "echo", "date", "uptime", "hostname", "uname", "pwd", "ls", "whoami",
  "id", "env", "df", "free", "ps", "top", "cat", "ping", "netstat",
  "ifconfig", "ip", "lxc", "incus", "systemctl",
];

router.post("/terminal", requireAuth, async (req, res) => {
  try {
    const { command } = req.body as { command: string };

    if (!command || typeof command !== "string") {
      res.status(400).json({ error: "Command is required" });
      return;
    }

    const trimmed = command.trim();
    if (!trimmed) {
      res.json({ output: "", exitCode: 0, timestamp: new Date().toISOString() });
      return;
    }

    const baseCmd = trimmed.split(/\s+/)[0];

    if (!ALLOWED_COMMANDS.includes(baseCmd)) {
      res.json({
        output: `${baseCmd}: permission denied (command not in allowed list)`,
        exitCode: 1,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    exec(trimmed, { timeout: 10000, maxBuffer: 1024 * 512 }, (error, stdout, stderr) => {
      const output = stdout || stderr || error?.message || "";
      res.json({
        output: output.trimEnd(),
        exitCode: error ? 1 : 0,
        timestamp: new Date().toISOString(),
      });
    });
  } catch (err) {
    logger.error({ err }, "Terminal execute error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
