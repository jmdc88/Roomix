import { Router, type IRouter } from "express";
import healthRouter from "./health";
import roomsRouter from "./rooms";
import subtitlesRouter from "./subtitles";
import streamRouter from "./stream";

const router: IRouter = Router();

router.use(healthRouter);
router.use(roomsRouter);
router.use(subtitlesRouter);
router.use(streamRouter);

export default router;
