import { Router, type IRouter } from "express";
import { db, contactsTable, messagesTable, activityEventsTable } from "@workspace/db";
import { eq, gte, and, count } from "drizzle-orm";
import { getWhatsAppState } from "../lib/whatsapp";

const router: IRouter = Router();

router.get("/stats", async (_req, res): Promise<void> => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfToday.getDate() - 7);

  const [allContacts] = await db.select({ count: count() }).from(contactsTable);
  const [autoReplyEnabled] = await db
    .select({ count: count() })
    .from(contactsTable)
    .where(eq(contactsTable.autoReply, true));

  const [messagesToday] = await db
    .select({ count: count() })
    .from(messagesTable)
    .where(gte(messagesTable.timestamp, startOfToday));

  const [messagesThisWeek] = await db
    .select({ count: count() })
    .from(messagesTable)
    .where(gte(messagesTable.timestamp, startOfWeek));

  const [aiRepliesTotal] = await db
    .select({ count: count() })
    .from(messagesTable)
    .where(and(eq(messagesTable.aiGenerated, true), eq(messagesTable.fromMe, true)));

  const state = getWhatsAppState();

  res.json({
    totalContacts: Number(allContacts.count),
    autoReplyEnabled: Number(autoReplyEnabled.count),
    messagesToday: Number(messagesToday.count),
    messagesThisWeek: Number(messagesThisWeek.count),
    aiRepliesTotal: Number(aiRepliesTotal.count),
    connected: state.connected,
  });
});

router.get("/stats/activity", async (req, res): Promise<void> => {
  const limitRaw = req.query.limit;
  const limit = limitRaw ? Math.min(Number(limitRaw), 100) : 20;

  const events = await db
    .select()
    .from(activityEventsTable)
    .orderBy(activityEventsTable.timestamp)
    .limit(isNaN(limit) ? 20 : limit);

  res.json(
    events.reverse().map((e) => ({
      id: e.id,
      type: e.type,
      contactName: e.contactName ?? null,
      jid: e.jid ?? null,
      preview: e.preview ?? null,
      timestamp: e.timestamp.toISOString(),
    }))
  );
});

export default router;
