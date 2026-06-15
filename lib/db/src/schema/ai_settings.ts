import { pgTable, text, boolean, integer, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const aiSettingsTable = pgTable("ai_settings", {
  id: serial("id").primaryKey(),
  globalAutoReply: boolean("global_auto_reply").notNull().default(false),
  typingSpeedWpm: integer("typing_speed_wpm").notNull().default(60),
  minTypingDelay: integer("min_typing_delay").notNull().default(1000),
  maxTypingDelay: integer("max_typing_delay").notNull().default(5000),
  model: text("model").notNull().default("gpt-4o-mini"),
  systemPromptExtra: text("system_prompt_extra"),
});

export const insertAiSettingsSchema = createInsertSchema(aiSettingsTable).omit({ id: true });
export type InsertAiSettings = z.infer<typeof insertAiSettingsSchema>;
export type AiSettings = typeof aiSettingsTable.$inferSelect;
