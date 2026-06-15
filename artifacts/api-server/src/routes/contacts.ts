import { Router, type IRouter } from "express";
import { db, contactsTable } from "@workspace/db";
import { eq, ilike, and, SQL } from "drizzle-orm";
import {
  ListContactsQueryParams,
  GetContactParams,
  UpdateContactParams,
  UpdateContactBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/contacts", async (req, res): Promise<void> => {
  const parsed = ListContactsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, autoReplyOnly } = parsed.data;

  const conditions: SQL[] = [];
  if (search) {
    conditions.push(ilike(contactsTable.name, `%${search}%`));
  }
  if (autoReplyOnly === true || autoReplyOnly === "true" as any) {
    conditions.push(eq(contactsTable.autoReply, true));
  }

  const contacts = conditions.length > 0
    ? await db.select().from(contactsTable).where(and(...conditions))
    : await db.select().from(contactsTable);

  const sorted = contacts.sort((a, b) => {
    const aTime = a.lastMessageAt?.getTime() ?? 0;
    const bTime = b.lastMessageAt?.getTime() ?? 0;
    return bTime - aTime;
  });

  res.json(sorted.map(serializeContact));
});

router.get("/contacts/:jid", async (req, res): Promise<void> => {
  const params = GetContactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [contact] = await db
    .select()
    .from(contactsTable)
    .where(eq(contactsTable.jid, params.data.jid));

  if (!contact) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }

  res.json(serializeContact(contact));
});

router.patch("/contacts/:jid", async (req, res): Promise<void> => {
  const params = UpdateContactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateContactBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(contactsTable)
    .where(eq(contactsTable.jid, params.data.jid));

  if (!existing) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }

  const updateData: Partial<typeof contactsTable.$inferInsert> = {};
  if (body.data.autoReply !== undefined) updateData.autoReply = body.data.autoReply;
  if (body.data.typingSimulation !== undefined) updateData.typingSimulation = body.data.typingSimulation;
  if ("customPersona" in body.data) updateData.customPersona = body.data.customPersona ?? null;

  const [updated] = await db
    .update(contactsTable)
    .set(updateData)
    .where(eq(contactsTable.jid, params.data.jid))
    .returning();

  res.json(serializeContact(updated));
});

function serializeContact(c: typeof contactsTable.$inferSelect) {
  return {
    jid: c.jid,
    name: c.name ?? null,
    pushName: c.pushName ?? null,
    autoReply: c.autoReply,
    typingSimulation: c.typingSimulation,
    customPersona: c.customPersona ?? null,
    lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
    messageCount: c.messageCount,
    unreadCount: c.unreadCount,
  };
}

export default router;
