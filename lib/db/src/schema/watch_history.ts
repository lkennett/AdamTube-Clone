import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";

export const watchHistoryTable = pgTable("watch_history", {
  id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
  userId: text("user_id").notNull(),
  videoId: integer("video_id").notNull(),
  watchedAt: timestamp("watched_at", { withTimezone: true }).notNull().defaultNow(),
});
