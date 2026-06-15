import { Router, type IRouter } from "express";
import { db, styleProfileTable, aiSettingsTable, activityEventsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateAiSettingsBody } from "@workspace/api-zod";
import { analyzeMessageStyle } from "../lib/ai";
import { logger } from "../lib/logger";

const router: IRouter = Router();

async function getOrCreateSettings() {
  const rows = await db.select().from(aiSettingsTable);
  if (rows.length > 0) return rows[0];
  const [created] = await db.insert(aiSettingsTable).values({}).returning();
  return created;
}

async function getOrCreateProfile() {
  const rows = await db.select().from(styleProfileTable);
  if (rows.length > 0) return rows[0];
  const [created] = await db.insert(styleProfileTable).values({}).returning();
  return created;
}

function serializeProfile(p: typeof styleProfileTable.$inferSelect) {
  return {
    analyzed: p.analyzed,
    sampleCount: p.sampleCount,
    traits: JSON.parse(p.traits || "[]"),
    avgMessageLength: p.avgMessageLength,
    usesEmoji: p.usesEmoji,
    commonPhrases: JSON.parse(p.commonPhrases || "[]"),
    updatedAt: p.updatedAt?.toISOString() ?? null,
  };
}

function serializeSettings(s: typeof aiSettingsTable.$inferSelect) {
  return {
    globalAutoReply: s.globalAutoReply,
    typingSpeedWpm: s.typingSpeedWpm,
    minTypingDelay: s.minTypingDelay,
    maxTypingDelay: s.maxTypingDelay,
    model: s.model,
    systemPromptExtra: s.systemPromptExtra ?? null,
  };
}

router.get("/ai/style-profile", async (_req, res): Promise<void> => {
  const profile = await getOrCreateProfile();
  res.json(serializeProfile(profile));
});

router.get("/ai/settings", async (_req, res): Promise<void> => {
  const settings = await getOrCreateSettings();
  res.json(serializeSettings(settings));
});

router.patch("/ai/settings", async (req, res): Promise<void> => {
  const parsed = UpdateAiSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const settings = await getOrCreateSettings();
  const [updated] = await db
    .update(aiSettingsTable)
    .set(parsed.data)
    .where(eq(aiSettingsTable.id, settings.id))
    .returning();

  res.json(serializeSettings(updated));
});

router.post("/ai/analyze", async (_req, res): Promise<void> => {
  try {
    const result = await analyzeMessageStyle();

    await db.insert(activityEventsTable).values({
      type: "style_analyzed",
      preview: `Analyzed ${result.sampleCount} messages`,
    });

    res.json({
      analyzed: result.analyzed,
      sampleCount: result.sampleCount,
      traits: result.traits,
      avgMessageLength: result.avgMessageLength,
      usesEmoji: result.usesEmoji,
      commonPhrases: result.commonPhrases,
      updatedAt: result.updatedAt?.toISOString() ?? null,
    });
  } catch (err) {
    logger.error({ err }, "Analysis failed");
    res.status(500).json({ error: "Analysis failed" });
  }
});

export default router;
