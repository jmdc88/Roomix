import { Server as HttpServer } from "http";
import { Server as SocketServer } from "socket.io";
import { logger } from "./logger";
import {
  getRoom,
  addUserToRoom,
  removeUserFromRoom,
  getRoomUsers,
  getUserBySocketId,
  getRoomPublic,
  startVote,
  castVote,
  checkVoteResult,
  clearVote,
  type RoomUser,
} from "./roomManager";

export function attachSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
  });

  const VOTE_DURATION_MS = 30_000;

  io.on("connection", (socket) => {
    logger.info({ socketId: socket.id }, "Socket connected");

    let currentRoomId: string | null = null;

    socket.on(
      "join-room",
      ({
        roomId,
        username,
        avatarId,
        peerId,
      }: {
        roomId: string;
        username: string;
        avatarId: number;
        peerId: string;
      }) => {
        const room = getRoom(roomId);
        if (!room) {
          socket.emit("error", { message: "Room not found" });
          return;
        }

        if (room.isLocked) {
          socket.emit("error", { message: "Room is locked" });
          return;
        }

        const userId = socket.id;
        currentRoomId = roomId;

        const user: RoomUser = {
          id: userId,
          username: username || `Guest${Math.floor(Math.random() * 9999)}`,
          avatarId: typeof avatarId === "number" ? avatarId : 0,
          peerId,
          isMuted: false,
          isCameraOn: false,
          isHost: false,
          socketId: socket.id,
        };

        addUserToRoom(room, user);
        socket.join(roomId);

        logger.info({ roomId, userId, username: user.username }, "User joined room");

        // Send full room state to joining user
        socket.emit("room-state", {
          room: getRoomPublic(room),
          users: getRoomUsers(room).map((u) => ({ ...u, socketId: undefined })),
          queue: room.queue,
          currentMedia: room.currentMedia,
          currentTitle: room.currentTitle,
          currentTimestamp: room.currentTimestamp,
          isPlaying: room.isPlaying,
          controlMode: room.controlMode,
          hostId: room.hostId,
        });

        // Notify others
        socket.to(roomId).emit("user-joined", {
          user: {
            id: user.id,
            username: user.username,
            avatarId: user.avatarId,
            peerId: user.peerId,
            isMuted: false,
            isCameraOn: false,
            isHost: user.isHost,
          },
        });

        // System message
        io.to(roomId).emit("chat-message", {
          id: `sys-${Date.now()}`,
          userId: "system",
          username: "system",
          message: `${user.username} joined the room`,
          timestamp: new Date().toISOString(),
          isSystem: true,
        });
      }
    );

    socket.on("leave-room", ({ roomId }: { roomId: string }) => {
      handleLeave(roomId);
    });

    socket.on("disconnect", () => {
      if (currentRoomId) {
        handleLeave(currentRoomId);
      }
    });

    function handleLeave(roomId: string) {
      const room = getRoom(roomId);
      if (!room) return;

      const user = getUserBySocketId(room, socket.id);
      if (!user) return;

      const newHostId = removeUserFromRoom(room, user.id);
      socket.leave(roomId);

      logger.info({ roomId, userId: user.id }, "User left room");

      io.to(roomId).emit("user-left", { userId: user.id });

      if (newHostId) {
        io.to(roomId).emit("host-changed", { hostId: newHostId });
        io.to(roomId).emit("chat-message", {
          id: `sys-${Date.now()}`,
          userId: "system",
          username: "system",
          message: `${getRoomUsers(room).find((u) => u.id === newHostId)?.username ?? "Someone"} is now the host`,
          timestamp: new Date().toISOString(),
          isSystem: true,
        });
      }

      io.to(roomId).emit("chat-message", {
        id: `sys-${Date.now() + 1}`,
        userId: "system",
        username: "system",
        message: `${user.username} left the room`,
        timestamp: new Date().toISOString(),
        isSystem: true,
      });

      currentRoomId = null;
    }

    socket.on("send-message", ({ roomId, message }: { roomId: string; message: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const user = getUserBySocketId(room, socket.id);
      if (!user) return;

      io.to(roomId).emit("chat-message", {
        id: `msg-${Date.now()}-${Math.random()}`,
        userId: user.id,
        username: user.username,
        message,
        timestamp: new Date().toISOString(),
        isSystem: false,
      });
    });

    socket.on("typing-start", ({ roomId }: { roomId: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const user = getUserBySocketId(room, socket.id);
      if (!user) return;
      socket.to(roomId).emit("typing-update", {
        userId: user.id,
        username: user.username,
        isTyping: true,
      });
    });

    socket.on("typing-stop", ({ roomId }: { roomId: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const user = getUserBySocketId(room, socket.id);
      if (!user) return;
      socket.to(roomId).emit("typing-update", {
        userId: user.id,
        username: user.username,
        isTyping: false,
      });
    });

    // ── Playback controls ────────────────────────────────────

    function canControl(room: ReturnType<typeof getRoom>): boolean {
      if (!room) return false;
      const user = getUserBySocketId(room, socket.id);
      if (!user) return false;
      if (room.controlMode === "shared") return true;
      if (room.controlMode === "host" && user.isHost) return true;
      return false;
    }

    socket.on("media-play", ({ roomId, timestamp }: { roomId: string; timestamp: number }) => {
      const room = getRoom(roomId);
      if (!room || !canControl(room)) return;
      room.isPlaying = true;
      room.currentTimestamp = timestamp;
      room.lastSyncAt = Date.now();
      // Broadcast to ALL (including sender so sender's state stays consistent)
      io.to(roomId).emit("playback-play", { timestamp });
    });

    socket.on("media-pause", ({ roomId, timestamp }: { roomId: string; timestamp: number }) => {
      const room = getRoom(roomId);
      if (!room || !canControl(room)) return;
      room.isPlaying = false;
      room.currentTimestamp = timestamp;
      room.lastSyncAt = Date.now();
      io.to(roomId).emit("playback-pause", { timestamp });
    });

    socket.on("media-seek", ({ roomId, timestamp }: { roomId: string; timestamp: number }) => {
      const room = getRoom(roomId);
      if (!room || !canControl(room)) return;
      room.currentTimestamp = timestamp;
      room.lastSyncAt = Date.now();
      io.to(roomId).emit("playback-seek", { timestamp });
    });

    socket.on("media-skip", ({ roomId }: { roomId: string }) => {
      const room = getRoom(roomId);
      if (!room || !canControl(room)) return;
      if (room.queue.length === 0) {
        room.currentMedia = null;
        room.currentTitle = null;
        room.isPlaying = false;
        room.currentTimestamp = 0;
        io.to(roomId).emit("media-changed", { url: null, title: null });
        return;
      }
      const next = room.queue.shift()!;
      room.currentMedia = next.url;
      room.currentTitle = next.title;
      room.currentTimestamp = 0;
      room.isPlaying = true;
      io.to(roomId).emit("media-changed", { url: next.url, title: next.title });
      io.to(roomId).emit("queue-updated", { queue: room.queue });
    });

    socket.on("add-to-queue", ({ roomId, url, title }: { roomId: string; url: string; title: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const user = getUserBySocketId(room, socket.id);
      if (!user) return;

      const item = { url, title: title || url, addedBy: user.username };

      if (!room.currentMedia) {
        room.currentMedia = item.url;
        room.currentTitle = item.title;
        room.currentTimestamp = 0;
        room.isPlaying = true;
        io.to(roomId).emit("media-changed", { url: item.url, title: item.title });
      } else {
        room.queue.push(item);
        io.to(roomId).emit("queue-updated", { queue: room.queue });
      }
    });

    socket.on("remove-from-queue", ({ roomId, index }: { roomId: string; index: number }) => {
      const room = getRoom(roomId);
      if (!room || !canControl(room)) return;
      room.queue.splice(index, 1);
      io.to(roomId).emit("queue-updated", { queue: room.queue });
    });

    socket.on("resync-request", ({ roomId }: { roomId: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      socket.emit("resync", {
        timestamp: room.currentTimestamp,
        isPlaying: room.isPlaying,
        url: room.currentMedia,
      });
    });

    // ── Auto-sync heartbeat ──────────────────────────────────
    // The host (or controller in shared mode) sends their real current
    // timestamp every 5 s. The server relays it to everyone else so
    // all clients stay within 1 s of each other automatically.
    socket.on(
      "sync-heartbeat",
      ({
        roomId,
        timestamp,
        isPlaying,
      }: {
        roomId: string;
        timestamp: number;
        isPlaying: boolean;
      }) => {
        const room = getRoom(roomId);
        if (!room) return;

        const user = getUserBySocketId(room, socket.id);
        if (!user) return;

        // Only the host can drive heartbeats in host mode; anyone can in shared mode
        const isAuthorised =
          room.controlMode === "shared" || user.isHost;
        if (!isAuthorised) return;

        // Update server state so new joiners get the right position
        room.currentTimestamp = timestamp;
        room.isPlaying = isPlaying;
        room.lastSyncAt = Date.now();

        // Broadcast to all OTHER clients
        socket.to(roomId).emit("playback-sync", { timestamp, isPlaying });
      }
    );

    // ── Vote system ──────────────────────────────────────────

    socket.on("vote-start", ({ roomId, action }: { roomId: string; action: "pause" | "skip" | "sync" }) => {
      const room = getRoom(roomId);
      if (!room || room.controlMode !== "vote") return;
      if (room.vote) return;

      const user = getUserBySocketId(room, socket.id);
      if (!user) return;

      const vote = startVote(room, action, user.id);
      const total = room.users.size;

      io.to(roomId).emit("vote-update", {
        action,
        yes: vote.yes.size,
        no: vote.no.size,
        total,
        timeLeft: Math.ceil(VOTE_DURATION_MS / 1000),
      });

      vote.timer = setTimeout(() => {
        const result = checkVoteResult(room);
        const passed = result === true;
        io.to(roomId).emit("vote-result", { action, passed });
        if (passed) applyVoteAction(room, action, roomId);
        clearVote(room);
      }, VOTE_DURATION_MS);

      room.vote = vote;
    });

    socket.on("vote-cast", ({ roomId, vote: choice }: { roomId: string; vote: "yes" | "no" }) => {
      const room = getRoom(roomId);
      if (!room || !room.vote) return;
      const user = getUserBySocketId(room, socket.id);
      if (!user) return;

      castVote(room, user.id, choice);
      const total = room.users.size;

      io.to(roomId).emit("vote-update", {
        action: room.vote.action,
        yes: room.vote.yes.size,
        no: room.vote.no.size,
        total,
        timeLeft: 0,
      });

      const result = checkVoteResult(room);
      if (result !== null) {
        const action = room.vote.action;
        io.to(roomId).emit("vote-result", { action, passed: result });
        if (result) applyVoteAction(room, action, roomId);
        clearVote(room);
      }
    });

    function applyVoteAction(room: NonNullable<ReturnType<typeof getRoom>>, action: string, roomId: string) {
      if (action === "pause") {
        room.isPlaying = false;
        io.to(roomId).emit("playback-pause", { timestamp: room.currentTimestamp });
      } else if (action === "skip") {
        if (room.queue.length > 0) {
          const next = room.queue.shift()!;
          room.currentMedia = next.url;
          room.currentTitle = next.title;
          room.currentTimestamp = 0;
          room.isPlaying = true;
          io.to(roomId).emit("media-changed", { url: next.url, title: next.title });
          io.to(roomId).emit("queue-updated", { queue: room.queue });
        }
      } else if (action === "sync") {
        io.to(roomId).emit("resync", {
          timestamp: room.currentTimestamp,
          isPlaying: room.isPlaying,
          url: room.currentMedia,
        });
      }
    }

    // ── Host-only controls ───────────────────────────────────

    socket.on("set-control-mode", ({ roomId, mode }: { roomId: string; mode: "host" | "shared" | "vote" }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const user = getUserBySocketId(room, socket.id);
      if (!user?.isHost) return;
      room.controlMode = mode;
      io.to(roomId).emit("control-mode-changed", { mode });
    });

    socket.on("lock-room", ({ roomId, locked }: { roomId: string; locked: boolean }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const user = getUserBySocketId(room, socket.id);
      if (!user?.isHost) return;
      room.isLocked = locked;
      io.to(roomId).emit("room-locked", { locked });
    });

    socket.on("kick-user", ({ roomId, userId }: { roomId: string; userId: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const requester = getUserBySocketId(room, socket.id);
      if (!requester?.isHost) return;
      const targetUser = room.users.get(userId);
      if (!targetUser) return;
      const targetSocket = io.sockets.sockets.get(targetUser.socketId);
      if (targetSocket) {
        targetSocket.emit("user-kicked", { userId });
        targetSocket.leave(roomId);
      }
      removeUserFromRoom(room, userId);
      io.to(roomId).emit("user-left", { userId });
    });

    socket.on("mute-user", ({ roomId, userId }: { roomId: string; userId: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const requester = getUserBySocketId(room, socket.id);
      if (!requester?.isHost) return;
      const target = room.users.get(userId);
      if (!target) return;
      target.isMuted = true;
      io.to(roomId).emit("user-updated", { userId, isMuted: true });
    });

    socket.on("transfer-host", ({ roomId, userId }: { roomId: string; userId: string }) => {
      const room = getRoom(roomId);
      if (!room) return;
      const requester = getUserBySocketId(room, socket.id);
      if (!requester?.isHost) return;
      const target = room.users.get(userId);
      if (!target) return;
      requester.isHost = false;
      target.isHost = true;
      room.hostId = userId;
      io.to(roomId).emit("host-changed", { hostId: userId });
    });
  });

  return io;
}
