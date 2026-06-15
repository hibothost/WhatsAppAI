import { Router, type IRouter } from "express";
import healthRouter from "./health";
import whatsappRouter from "./whatsapp";
import contactsRouter from "./contacts";
import messagesRouter from "./messages";
import aiRouter from "./ai";
import statsRouter from "./stats";

const router: IRouter = Router();

router.use(healthRouter);
router.use(whatsappRouter);
router.use(contactsRouter);
router.use(messagesRouter);
router.use(aiRouter);
router.use(statsRouter);

export default router;
