import { pgTable, text, integer, timestamp, primaryKey } from "drizzle-orm/pg-core";

export const likesTable = pgTable("likes", {
  videoId: integer("video_id").notNull(),
  userId: text("user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.videoId, table.userId] }),
]);

export type Like = typeof likesTable.$inferSelect;
