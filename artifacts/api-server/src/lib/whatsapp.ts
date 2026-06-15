import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  WASocket,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import path from "path";
import fs from "fs";
import { db, contactsTable, messagesTable, activityEventsTable, aiSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";
import { generateAiReply } from "./ai";

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const authDir = path.resolve(workspaceRoot, "artifacts/api-server/data/wa-auth");

type ConnectionState = "connected" | "disconnected" | "connecting" | "qr_pending";

interface WhatsAppState {
  socket: WASocket | null;
  state: ConnectionState;
  qr: string | null;
  phoneNumber: string | null;
  displayName: string | null;
}

const waState: WhatsAppState = {
  socket: null,
  state: "disconnected",
  qr: null,
  phoneNumber: null,
  displayName: null,
};

export function getWhatsAppState() {
  return {
    connected: waState.state === "connected",
    state: waState.state,
    qr: waState.qr,
    phoneNumber: waState.phoneNumber,
    displayName: waState.displayName,
  };
}

export async function disconnectWhatsApp() {
  if (waState.socket) {
    await waState.socket.logout().catch(() => {});
    waState.socket = null;
  }
  waState.state = "disconnected";
  waState.qr = null;
  waState.phoneNumber = null;
  waState.displayName = null;

  // Remove auth files so next connect starts fresh
  if (fs.existsSync(authDir)) {
    fs.rmSync(authDir, { recursive: true, force: true });
  }

  await db.insert(activityEventsTable).values({ type: "disconnected" });
}

export async function connectWhatsApp() {
  if (waState.state === "connected" || waState.state === "connecting") {
    return;
  }

  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }

  waState.state = "connecting";
  waState.qr = null;

  const { state: authState, saveCreds } = await useMultiFileAuthState(authDir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: {
      creds: authState.creds,
      keys: makeCacheableSignalKeyStore(authState.keys, logger as any),
    },
    printQRInTerminal: false,
    logger: logger as any,
    generateHighQualityLinkPreview: false,
    syncFullHistory: false,
    markOnlineOnConnect: true,
  });

  waState.socket = sock;

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      waState.qr = qr;
      waState.state = "qr_pending";
      logger.info("WhatsApp QR code generated");
    }

    if (connection === "open") {
      waState.state = "connected";
      waState.qr = null;
      waState.phoneNumber = sock.user?.id?.split(":")[0] ?? null;
      waState.displayName = sock.user?.name ?? null;
      logger.info({ phoneNumber: waState.phoneNumber }, "WhatsApp connected");
      await db.insert(activityEventsTable).values({ type: "connected" });
    }

    if (connection === "close") {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      logger.info({ statusCode, shouldReconnect }, "WhatsApp connection closed");

      waState.state = "disconnected";
      waState.socket = null;
      waState.phoneNumber = null;
      waState.displayName = null;

      if (shouldReconnect) {
        setTimeout(() => connectWhatsApp(), 3000);
      } else {
        waState.qr = null;
        if (fs.existsSync(authDir)) {
          fs.rmSync(authDir, { recursive: true, force: true });
        }
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages: newMessages, type }) => {
    if (type !== "notify") return;

    for (const msg of newMessages) {
      if (!msg.message) continue;

      const jid = msg.key.remoteJid;
      if (!jid || jid === "status@broadcast") continue;

      const fromMe = msg.key.fromMe ?? false;
      const body =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        "";

      if (!body) continue;

      // Store message in DB
      await db.insert(messagesTable).values({
        jid,
        fromMe,
        body,
        aiGenerated: false,
        status: "read",
        timestamp: new Date(Number(msg.messageTimestamp) * 1000),
      });

      // Upsert contact
      const pushName = msg.pushName ?? null;
      await db
        .insert(contactsTable)
        .values({
          jid,
          pushName,
          autoReply: false,
          typingSimulation: true,
          messageCount: 1,
          unreadCount: fromMe ? 0 : 1,
          lastMessageAt: new Date(),
        })
        .onConflictDoUpdate({
          target: contactsTable.jid,
          set: {
            pushName: pushName ?? undefined,
            messageCount: db.$count(messagesTable, eq(messagesTable.jid, jid)),
            unreadCount: fromMe ? 0 : undefined,
            lastMessageAt: new Date(),
            updatedAt: new Date(),
          },
        });

      if (!fromMe) {
        await db.insert(activityEventsTable).values({
          type: "incoming",
          jid,
          contactName: pushName,
          preview: body.slice(0, 80),
        });

        // Check if auto-reply is enabled for this contact
        const [contact] = await db
          .select()
          .from(contactsTable)
          .where(eq(contactsTable.jid, jid));

        if (contact?.autoReply) {
          await handleAutoReply(sock, jid, body, contact);
        }
      }
    }
  });
}

async function handleAutoReply(sock: WASocket, jid: string, incomingText: string, contact: any) {
  try {
    const settingsRows = await db.select().from(aiSettingsTable);
    const settings = settingsRows[0];

    if (!settings?.globalAutoReply) return;

    // Fetch recent conversation history
    const history = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.jid, jid))
      .orderBy(messagesTable.timestamp)
      .limit(20) as any[];

    const reply = await generateAiReply(incomingText, history, contact, settings);
    if (!reply) return;

    const typingSimulation = contact.typingSimulation ?? true;

    if (typingSimulation) {
      await sock.sendPresenceUpdate("composing", jid);
      const wpm = settings?.typingSpeedWpm ?? 60;
      const wordsInReply = reply.split(" ").length;
      const typingMs = Math.max(
        settings?.minTypingDelay ?? 1000,
        Math.min(
          settings?.maxTypingDelay ?? 8000,
          Math.round((wordsInReply / wpm) * 60 * 1000)
        )
      );
      await new Promise((resolve) => setTimeout(resolve, typingMs));
      await sock.sendPresenceUpdate("paused", jid);
    }

    await sock.sendMessage(jid, { text: reply });

    await db.insert(messagesTable).values({
      jid,
      fromMe: true,
      body: reply,
      aiGenerated: true,
      status: "sent",
      timestamp: new Date(),
    });

    await db.insert(activityEventsTable).values({
      type: "ai_reply",
      jid,
      contactName: contact.name ?? contact.pushName,
      preview: reply.slice(0, 80),
    });

    logger.info({ jid }, "AI reply sent");
  } catch (err) {
    logger.error({ err, jid }, "Failed to send AI reply");
  }
}

export async function sendManualMessage(
  jid: string,
  body: string,
  simulateTyping: boolean
) {
  if (!waState.socket || waState.state !== "connected") {
    throw new Error("WhatsApp not connected");
  }

  if (simulateTyping) {
    const settingsRows = await db.select().from(aiSettingsTable);
    const settings = settingsRows[0];

    await waState.socket.sendPresenceUpdate("composing", jid);
    const wpm = settings?.typingSpeedWpm ?? 60;
    const wordsInMsg = body.split(" ").length;
    const typingMs = Math.max(
      settings?.minTypingDelay ?? 1000,
      Math.min(settings?.maxTypingDelay ?? 8000, Math.round((wordsInMsg / wpm) * 60 * 1000))
    );
    await new Promise((resolve) => setTimeout(resolve, typingMs));
    await waState.socket.sendPresenceUpdate("paused", jid);
  }

  await waState.socket.sendMessage(jid, { text: body });

  const [msg] = await db
    .insert(messagesTable)
    .values({
      jid,
      fromMe: true,
      body,
      aiGenerated: false,
      status: "sent",
      timestamp: new Date(),
    })
    .returning();

  await db.insert(activityEventsTable).values({
    type: "manual_reply",
    jid,
    preview: body.slice(0, 80),
  });

  return msg;
}
