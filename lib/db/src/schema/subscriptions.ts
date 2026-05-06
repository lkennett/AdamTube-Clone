import { pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

export const subscriptionsTable = pgTable(
  "subscriptions",
  {
    subscriberId: text("subscriber_id").notNull(),
    channelUserId: text("channel_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.subscriberId, t.channelUserId)],
);

export type Subscription = typeof subscriptionsTable.$inferSelect;
