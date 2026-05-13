import { pgTable, text, timestamp, varchar, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const serversTable = pgTable("servers", {
  id: text("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  nodeId: text("node_id").notNull(),
  image: varchar("image", { length: 100 }).notNull(),
  cpu: integer("cpu").notNull().default(1),
  ram: real("ram").notNull().default(512),
  storage: real("storage").notNull().default(10),
  status: varchar("status", { length: 50 }).notNull().default("stopped"),
  ip: varchar("ip", { length: 45 }).notNull(),
  startedAt: timestamp("started_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertServerSchema = createInsertSchema(serversTable).omit({
  createdAt: true,
  startedAt: true,
});

export type InsertServer = z.infer<typeof insertServerSchema>;
export type Server = typeof serversTable.$inferSelect;
