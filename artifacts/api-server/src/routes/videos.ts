import { Router } from "express";
import { db, videosTable, commentsTable, likesTable, subscriptionsTable, watchHistoryTable } from "@workspace/db";
import { eq, desc, sql, ilike, or, inArray } from "drizzle-orm";
import {
  CreateVideoBody,
  UpdateVideoBody,
  ListVideosQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/videos", async (req, res): Promise<void> => {
  const parsed = ListVideosQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { search, userId, subscribedBy } = parsed.data;
  let query = db.select().from(videosTable).$dynamic();
  if (search) {
    query = query.where(
      or(
        ilike(videosTable.title, `%${search}%`),
        ilike(videosTable.description, `%${search}%`),
      )!,
    );
  }
  if (userId) {
    query = query.where(eq(videosTable.userId, userId));
  }
  if (subscribedBy) {
    const subs = await db
      .select({ channelUserId: subscriptionsTable.channelUserId })
      .from(subscriptionsTable)
      .where(eq(subscriptionsTable.subscriberId, subscribedBy));
    const channelIds = subs.map((s) => s.channelUserId);
    if (channelIds.length === 0) {
      res.json([]);
      return;
    }
    query = query.where(inArray(videosTable.userId, channelIds));
  }
  const videos = await query.orderBy(desc(videosTable.createdAt));
  res.json(videos.map(formatVideo));
});

router.post("/videos", async (req, res): Promise<void> => {
  const parsed = CreateVideoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [video] = await db.insert(videosTable).values(parsed.data).returning();
  res.status(201).json(formatVideo(video));
});

router.get("/videos/feed/trending", async (_req, res): Promise<void> => {
  const videos = await db
    .select()
    .from(videosTable)
    .orderBy(desc(videosTable.viewCount))
    .limit(20);
  res.json(videos.map(formatVideo));
});

router.get("/videos/feed/stats", async (_req, res): Promise<void> => {
  const [{ totalVideos }] = await db
    .select({ totalVideos: sql<number>`count(*)::int` })
    .from(videosTable);
  const [{ totalViews }] = await db
    .select({ totalViews: sql<number>`coalesce(sum(view_count),0)::int` })
    .from(videosTable);
  const [{ totalLikes }] = await db
    .select({ totalLikes: sql<number>`coalesce(sum(like_count),0)::int` })
    .from(videosTable);
  const uniqueUserIds = await db
    .selectDistinct({ userId: videosTable.userId })
    .from(videosTable);
  res.json({
    totalVideos,
    totalViews,
    totalLikes,
    totalMembers: uniqueUserIds.length,
  });
});

router.get("/videos/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [video] = await db.select().from(videosTable).where(eq(videosTable.id, id));
  if (!video) { res.status(404).json({ error: "Not found" }); return; }
  res.json(formatVideo(video));
});

router.patch("/videos/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = UpdateVideoBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [video] = await db.update(videosTable).set(parsed.data).where(eq(videosTable.id, id)).returning();
  if (!video) { res.status(404).json({ error: "Not found" }); return; }
  res.json(formatVideo(video));
});

router.delete("/videos/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(videosTable).where(eq(videosTable.id, id));
  res.status(204).end();
});

router.post("/videos/:id/view", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { userId } = req.body as { userId?: string };
  const [video] = await db
    .update(videosTable)
    .set({ viewCount: sql`${videosTable.viewCount} + 1` })
    .where(eq(videosTable.id, id))
    .returning();
  if (!video) { res.status(404).json({ error: "Not found" }); return; }
  if (userId) {
    await db.insert(watchHistoryTable).values({ userId, videoId: id });
  }
  res.json(formatVideo(video));
});

router.get("/history", async (req, res): Promise<void> => {
  const userId = req.query.userId as string | undefined;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }
  const rows = await db
    .select({ video: videosTable })
    .from(watchHistoryTable)
    .innerJoin(videosTable, eq(watchHistoryTable.videoId, videosTable.id))
    .where(eq(watchHistoryTable.userId, userId))
    .orderBy(desc(watchHistoryTable.watchedAt))
    .limit(100);
  const seen = new Set<number>();
  const unique = rows.filter(({ video }) => {
    if (seen.has(video.id)) return false;
    seen.add(video.id);
    return true;
  });
  res.json(unique.map(({ video }) => formatVideo(video)));
});

router.get("/videos/:id/comments", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const comments = await db
    .select()
    .from(commentsTable)
    .where(eq(commentsTable.videoId, id))
    .orderBy(desc(commentsTable.createdAt));
  res.json(comments.map(formatComment));
});

router.post("/videos/:id/comments", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = req.body;
  if (!parsed.userId || !parsed.text) {
    res.status(400).json({ error: "userId and text are required" });
    return;
  }
  const [comment] = await db.insert(commentsTable).values({
    videoId: id,
    userId: parsed.userId,
    userName: parsed.userName,
    userAvatarUrl: parsed.userAvatarUrl ?? null,
    text: parsed.text,
  }).returning();
  await db.update(videosTable)
    .set({ commentCount: sql`${videosTable.commentCount} + 1` })
    .where(eq(videosTable.id, id));
  res.status(201).json(formatComment(comment));
});

router.post("/videos/:id/like", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { userId, liked } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  if (liked) {
    await db.insert(likesTable).values({ videoId: id, userId }).onConflictDoNothing();
    const [video] = await db
      .update(videosTable)
      .set({ likeCount: sql`${videosTable.likeCount} + 1` })
      .where(eq(videosTable.id, id))
      .returning();
    res.json({ likeCount: video?.likeCount ?? 0, liked: true });
  } else {
    await db.delete(likesTable).where(
      sql`video_id = ${id} AND user_id = ${userId}`,
    );
    const [video] = await db
      .update(videosTable)
      .set({ likeCount: sql`greatest(${videosTable.likeCount} - 1, 0)` })
      .where(eq(videosTable.id, id))
      .returning();
    res.json({ likeCount: video?.likeCount ?? 0, liked: false });
  }
});

function formatVideo(v: typeof videosTable.$inferSelect) {
  return {
    id: v.id,
    title: v.title,
    description: v.description ?? null,
    videoPath: v.videoPath,
    thumbnailPath: v.thumbnailPath ?? null,
    userId: v.userId,
    userName: v.userName,
    userAvatarUrl: v.userAvatarUrl ?? null,
    viewCount: v.viewCount,
    likeCount: v.likeCount,
    commentCount: v.commentCount,
    duration: v.duration ?? null,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
  };
}

function formatComment(c: typeof commentsTable.$inferSelect) {
  return {
    id: c.id,
    videoId: c.videoId,
    userId: c.userId,
    userName: c.userName,
    userAvatarUrl: c.userAvatarUrl ?? null,
    text: c.text,
    createdAt: c.createdAt.toISOString(),
  };
}

export default router;
