import { Router } from "express";
import { db, subscriptionsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

router.get("/channels/:userId/subscription-status", async (req, res): Promise<void> => {
  const { userId } = req.params;
  const subscriberId = req.query.subscriberId as string | undefined;

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.channelUserId, userId));

  let subscribed = false;
  if (subscriberId) {
    const existing = await db
      .select()
      .from(subscriptionsTable)
      .where(
        and(
          eq(subscriptionsTable.subscriberId, subscriberId),
          eq(subscriptionsTable.channelUserId, userId),
        ),
      )
      .limit(1);
    subscribed = existing.length > 0;
  }

  res.json({ subscriberCount: count, subscribed });
});

router.post("/channels/:userId/subscribe", async (req, res): Promise<void> => {
  const { userId } = req.params;
  const { subscriberId, subscribe } = req.body;

  if (!subscriberId) {
    res.status(400).json({ error: "subscriberId is required" });
    return;
  }
  if (subscriberId === userId) {
    res.status(400).json({ error: "Cannot subscribe to yourself" });
    return;
  }

  if (subscribe) {
    await db
      .insert(subscriptionsTable)
      .values({ subscriberId, channelUserId: userId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(subscriptionsTable)
      .where(
        and(
          eq(subscriptionsTable.subscriberId, subscriberId),
          eq(subscriptionsTable.channelUserId, userId),
        ),
      );
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.channelUserId, userId));

  res.json({ subscriberCount: count, subscribed: subscribe });
});

export default router;
