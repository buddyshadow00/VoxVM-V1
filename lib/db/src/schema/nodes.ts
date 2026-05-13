import { pgTable, text, timestamp, varchar, integer, real, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const nodesTable = pgTable("nodes", {
  id: text("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  hostname: varchar("hostname", { length: 255 }).notNull(),
  ip: varchar("ip", { length: 45 }).notNull(),
  cpuCores: integer("cpu_cores").notNull().default(1),
  totalRam: real("total_ram").notNull().default(0),
  totalStorage: real("total_storage").notNull().default(0),
  status: varchar("status", { length: 50 }).notNull().default("online"),
  isLocal: boolean("is_local").notNull().default(false),
  location: text("location"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertNodeSchema = createInsertSchema(nodesTable).omit({
  createdAt: true,
});

export type InsertNode = z.infer<typeof insertNodeSchema>;
export type Node = typeof nodesTable.$inferSelect;
