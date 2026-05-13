import { pgTable, text, boolean, integer, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const panelSettingsTable = pgTable("panel_settings", {
  id: text("id").primaryKey().default("singleton"),
  panelName: varchar("panel_name", { length: 100 }).notNull().default("VoxVM"),
  maintenanceMode: boolean("maintenance_mode").notNull().default(false),
  allowRegistration: boolean("allow_registration").notNull().default(false),
  sessionTimeout: integer("session_timeout").notNull().default(86400),
  maxServersPerUser: integer("max_servers_per_user").notNull().default(10),
  theme: varchar("theme", { length: 50 }).notNull().default("dark"),
  apiKey: text("api_key"),
});

export const insertPanelSettingsSchema = createInsertSchema(panelSettingsTable);

export type InsertPanelSettings = z.infer<typeof insertPanelSettingsSchema>;
export type PanelSettings = typeof panelSettingsTable.$inferSelect;
