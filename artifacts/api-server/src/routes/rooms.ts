import { Router, type IRouter } from "express";
import { createRoom, getRoom, getRoomPublic } from "../lib/roomManager";
import { CreateRoomBody, GetRoomParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/rooms", async (req, res): Promise<void> => {
  const parsed = CreateRoomBody.safeParse(req.body ?? {});
  const name = parsed.success ? parsed.data.name : undefined;

  const room = createRoom(name);
  req.log.info({ roomId: room.id }, "Room created");
  res.status(201).json(getRoomPublic(room));
});

router.get("/rooms/:roomId", async (req, res): Promise<void> => {
  const params = GetRoomParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid room ID" });
    return;
  }

  const room = getRoom(params.data.roomId);
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  res.json(getRoomPublic(room));
});

export default router;
