import { Router, type IRouter } from "express";
import { db, panelSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { requireAuth } from "../lib/auth";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const SETTINGS_ID = "singleton";

async function ensureSettings() {
  const [existing] = await db.select().from(panelSettingsTable).where(eq(panelSettingsTable.id, SETTINGS_ID)).limit(1);
  if (!existing) {
    await db.insert(panelSettingsTable).values({
      id: SETTINGS_ID,
      panelName: "VoxVM",
      maintenanceMode: false,
      allowRegistration: false,
      sessionTimeout: 86400,
      maxServersPerUser: 10,
      theme: "dark",
      apiKey: randomBytes(32).toString("hex"),
    });
  }
  return existing;
}

router.get("/panel/settings", requireAuth, async (_req, res) => {
  try {
    await ensureSettings();
    const [settings] = await db.select().from(panelSettingsTable).where(eq(panelSettingsTable.id, SETTINGS_ID)).limit(1);

    res.json({
      panelName: settings.panelName,
      maintenanceMode: settings.maintenanceMode,
      allowRegistration: settings.allowRegistration,
      sessionTimeout: settings.sessionTimeout,
      maxServersPerUser: settings.maxServersPerUser,
      theme: settings.theme,
      apiKey: settings.apiKey,
    });
  } catch (err) {
    logger.error({ err }, "Get panel settings error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/panel/settings", requireAuth, async (req, res) => {
  try {
    await ensureSettings();

    const { panelName, maintenanceMode, allowRegistration, sessionTimeout, maxServersPerUser, theme } = req.body as {
      panelName?: string;
      maintenanceMode?: boolean;
      allowRegistration?: boolean;
      sessionTimeout?: number;
      maxServersPerUser?: number;
      theme?: string;
    };

    const updates: Record<string, unknown> = {};
    if (panelName !== undefined) updates.panelName = panelName;
    if (maintenanceMode !== undefined) updates.maintenanceMode = maintenanceMode;
    if (allowRegistration !== undefined) updates.allowRegistration = allowRegistration;
    if (sessionTimeout !== undefined) updates.sessionTimeout = sessionTimeout;
    if (maxServersPerUser !== undefined) updates.maxServersPerUser = maxServersPerUser;
    if (theme !== undefined) updates.theme = theme;

    const [settings] = await db
      .update(panelSettingsTable)
      .set(updates)
      .where(eq(panelSettingsTable.id, SETTINGS_ID))
      .returning();

    res.json({
      panelName: settings.panelName,
      maintenanceMode: settings.maintenanceMode,
      allowRegistration: settings.allowRegistration,
      sessionTimeout: settings.sessionTimeout,
      maxServersPerUser: settings.maxServersPerUser,
      theme: settings.theme,
      apiKey: settings.apiKey,
    });
  } catch (err) {
    logger.error({ err }, "Update panel settings error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
