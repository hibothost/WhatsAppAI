import OpenAI from "openai";
import { db, styleProfileTable, messagesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface ConversationMessage {
  fromMe: boolean;
  body: string;
}

interface ContactSettings {
  customPersona?: string | null;
}

interface AiSettings {
  model: string;
  systemPromptExtra?: string | null;
}

export async function generateAiReply(
  incomingText: string,
  history: ConversationMessage[],
  contact: ContactSettings,
  settings: AiSettings
): Promise<string | null> {
  try {
    const profileRows = await db.select().from(styleProfileTable);
    const profile = profileRows[0];

    let systemPrompt = buildSystemPrompt(profile, contact, settings);

    const chatHistory = history.slice(-15).map((m) => ({
      role: m.fromMe ? ("user" as const) : ("assistant" as const),
      content: m.body,
    }));

    const response = await openai.chat.completions.create({
      model: settings.model || "gpt-4o-mini",
      max_tokens: 300,
      messages: [
        { role: "system", content: systemPrompt },
        ...chatHistory,
        { role: "user", content: incomingText },
      ],
    });

    return response.choices[0]?.message?.content ?? null;
  } catch (err) {
    logger.error({ err }, "Failed to generate AI reply");
    return null;
  }
}

function buildSystemPrompt(profile: any, contact: ContactSettings, settings: AiSettings): string {
  let prompt = `You are replying to a WhatsApp message on behalf of the user. You must sound exactly like the user — not like an AI assistant.

CRITICAL RULES:
- Never reveal you are an AI
- Never be overly formal or use corporate language
- Sound like a real person texting casually
- Keep replies concise and natural, like real WhatsApp messages
- Do not use bullet points or structured formatting
- Reply only with the message text, nothing else
`;

  if (profile?.analyzed && profile.sampleCount > 0) {
    const traits = JSON.parse(profile.traits || "[]");
    const phrases = JSON.parse(profile.commonPhrases || "[]");

    prompt += `\nWRITING STYLE (mimic this exactly):
- Average message length: ~${profile.avgMessageLength} characters
- Uses emoji: ${profile.usesEmoji ? "yes, occasionally" : "no, rarely or never"}
- Key traits: ${traits.join(", ") || "casual, conversational"}
- Common phrases/patterns: ${phrases.slice(0, 5).join(", ") || "none identified yet"}
`;
  }

  if (contact.customPersona) {
    prompt += `\nADDITIONAL CONTEXT: ${contact.customPersona}\n`;
  }

  if (settings.systemPromptExtra) {
    prompt += `\nEXTRA INSTRUCTIONS: ${settings.systemPromptExtra}\n`;
  }

  return prompt;
}

export async function analyzeMessageStyle(): Promise<{
  analyzed: boolean;
  sampleCount: number;
  traits: string[];
  avgMessageLength: number;
  usesEmoji: boolean;
  commonPhrases: string[];
  updatedAt: Date;
}> {
  const myMessages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.fromMe, true))
    .orderBy(messagesTable.timestamp)
    .limit(500) as any[];

  if (myMessages.length < 5) {
    return {
      analyzed: false,
      sampleCount: myMessages.length,
      traits: [],
      avgMessageLength: 0,
      usesEmoji: false,
      commonPhrases: [],
      updatedAt: new Date(),
    };
  }

  const sampleMessages = myMessages
    .map((m: any) => m.body)
    .filter((b: string) => b.length > 1)
    .slice(-200);

  const prompt = `Analyze these WhatsApp messages written by one person and extract their texting style. Return a JSON object with:
- traits: array of 3-5 short strings describing their writing style (e.g. "uses lowercase", "short sentences", "adds lol often")
- avgMessageLength: number (average characters per message)
- usesEmoji: boolean
- commonPhrases: array of up to 8 phrases, words, or patterns they use frequently

Messages:
${sampleMessages.join("\n---\n")}

Return only valid JSON, no markdown.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 500,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw.replace(/```json?|```/g, "").trim());

    const result = {
      analyzed: true,
      sampleCount: sampleMessages.length,
      traits: parsed.traits ?? [],
      avgMessageLength: parsed.avgMessageLength ?? Math.round(sampleMessages.join("").length / sampleMessages.length),
      usesEmoji: parsed.usesEmoji ?? false,
      commonPhrases: parsed.commonPhrases ?? [],
      updatedAt: new Date(),
    };

    // Upsert profile
    const existing = await db.select().from(styleProfileTable);
    if (existing.length > 0) {
      await db
        .update(styleProfileTable)
        .set({
          analyzed: result.analyzed,
          sampleCount: result.sampleCount,
          traits: JSON.stringify(result.traits),
          avgMessageLength: result.avgMessageLength,
          usesEmoji: result.usesEmoji,
          commonPhrases: JSON.stringify(result.commonPhrases),
          updatedAt: result.updatedAt,
        })
        .where(eq(styleProfileTable.id, existing[0].id));
    } else {
      await db.insert(styleProfileTable).values({
        analyzed: result.analyzed,
        sampleCount: result.sampleCount,
        traits: JSON.stringify(result.traits),
        avgMessageLength: result.avgMessageLength,
        usesEmoji: result.usesEmoji,
        commonPhrases: JSON.stringify(result.commonPhrases),
        updatedAt: result.updatedAt,
      });
    }

    return result;
  } catch (err) {
    logger.error({ err }, "Failed to analyze style");
    throw err;
  }
}

export function parseWhatsAppExport(chatText: string): Array<{ fromMe: boolean; body: string; jid?: string }> {
  const lines = chatText.split("\n");
  const messages: Array<{ fromMe: boolean; body: string }> = [];

  // WhatsApp export format: [DD/MM/YYYY, HH:MM:SS] Name: message
  // or MM/DD/YYYY, H:MM AM - Name: message
  const pattern1 = /^\[?(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?[]\s*-?\s*(.+?):\s+(.+)$/i;

  let myName: string | null = null;
  const nameCounts: Record<string, number> = {};

  for (const line of lines) {
    const match = line.match(pattern1);
    if (match) {
      const name = match[2].trim();
      nameCounts[name] = (nameCounts[name] || 0) + 1;
    }
  }

  // Heuristic: the name with most messages is likely the user
  const sorted = Object.entries(nameCounts).sort((a, b) => b[1] - a[1]);
  myName = sorted[0]?.[0] ?? null;

  for (const line of lines) {
    const match = line.match(pattern1);
    if (match) {
      const name = match[2].trim();
      const body = match[3].trim();
      if (body === "<Media omitted>" || body.startsWith("This message was deleted")) continue;
      messages.push({ fromMe: name === myName, body });
    }
  }

  return messages;
}
