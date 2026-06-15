import { Router, type IRouter } from "express";
import { db, messagesTable, contactsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import {
  ListMessagesQueryParams,
  SendMessageBody,
  ImportMessagesBody,
} from "@workspace/api-zod";
import { sendManualMessage } from "../lib/whatsapp";
import { parseWhatsAppExport, analyzeMessageStyle } from "../lib/ai";

const router: IRouter = Router();

router.get("/messages", async (req, res): Promise<void> => {
  const parsed = ListMessagesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { jid, limit = 50, offset = 0 } = parsed.data;

  if (!jid) {
    res.status(400).json({ error: "jid is required" });
    return;
  }

  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.jid, jid))
    .orderBy(desc(messagesTable.timestamp))
    .limit(limit ?? 50)
    .offset(offset ?? 0);

  res.json(msgs.reverse().map(serializeMessage));
});

router.post("/messages/send", async (req, res): Promise<void> => {
  const parsed = SendMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { jid, body, simulateTyping = false } = parsed.data;

  try {
    const msg = await sendManualMessage(jid, body, simulateTyping);
    res.status(201).json(serializeMessage(msg));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/messages/import", async (req, res): Promise<void> => {
  const parsed = ImportMessagesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { chatText, jid } = parsed.data;

  const extracted = parseWhatsAppExport(chatText);
  let imported = 0;
  let myMessages = 0;

  for (const m of extracted) {
    const targetJid = jid ?? "imported@imported";
    await db.insert(messagesTable).values({
      jid: targetJid,
      fromMe: m.fromMe,
      body: m.body,
      aiGenerated: false,
      status: "read",
      timestamp: new Date(),
    }).onConflictDoNothing();

    imported++;
    if (m.fromMe) myMessages++;
  }

  // Auto-trigger analysis after import
  if (myMessages >= 5) {
    analyzeMessageStyle().catch(() => {});
  }

  res.json({ imported, myMessages });
});

function serializeMessage(m: typeof messagesTable.$inferSelect) {
  return {
    id: m.id,
    jid: m.jid,
    fromMe: m.fromMe,
    body: m.body,
    timestamp: m.timestamp.toISOString(),
    aiGenerated: m.aiGenerated,
    status: m.status,
  };
}

export default router;
