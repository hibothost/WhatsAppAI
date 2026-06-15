import { Router, type IRouter } from "express";
import { connectWhatsApp, getWhatsAppState, disconnectWhatsApp } from "../lib/whatsapp";
import {
  GetWhatsappStatusResponse,
  GetWhatsappQrResponse,
  DisconnectWhatsappResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/whatsapp/status", async (_req, res): Promise<void> => {
  const state = getWhatsAppState();
  res.json(
    GetWhatsappStatusResponse.parse({
      connected: state.connected,
      state: state.state,
      phoneNumber: state.phoneNumber ?? null,
      displayName: state.displayName ?? null,
    })
  );
});

router.get("/whatsapp/qr", async (_req, res): Promise<void> => {
  const state = getWhatsAppState();

  if (state.state === "disconnected") {
    connectWhatsApp().catch(() => {});
  }

  res.json(
    GetWhatsappQrResponse.parse({
      qr: state.qr ?? null,
      state: state.state,
    })
  );
});

router.post("/whatsapp/disconnect", async (_req, res): Promise<void> => {
  await disconnectWhatsApp();
  res.json(DisconnectWhatsappResponse.parse({ success: true }));
});

export default router;
