import { db } from "@workspace/db";
import { activityTable } from "@workspace/db";
import { generateId } from "./ids";

export async function logActivity(
  type: string,
  message: string,
  serverId?: string,
  serverName?: string
) {
  try {
    await db.insert(activityTable).values({
      id: generateId(),
      type,
      message,
      serverId: serverId ?? null,
      serverName: serverName ?? null,
    });
  } catch {
    // Non-critical, don't throw
  }
}
