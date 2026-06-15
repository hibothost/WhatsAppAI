import { pgTable, text, boolean, integer, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const styleProfileTable = pgTable("style_profile", {
  id: serial("id").primaryKey(),
  analyzed: boolean("analyzed").notNull().default(false),
  sampleCount: integer("sample_count").notNull().default(0),
  traits: text("traits").notNull().default("[]"),
  avgMessageLength: integer("avg_message_length").notNull().default(0),
  usesEmoji: boolean("uses_emoji").notNull().default(false),
  commonPhrases: text("common_phrases").notNull().default("[]"),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
});

export const insertStyleProfileSchema = createInsertSchema(styleProfileTable).omit({ id: true });
export type InsertStyleProfile = z.infer<typeof insertStyleProfileSchema>;
export type StyleProfile = typeof styleProfileTable.$inferSelect;
