import { v4 as uuidv4 } from "uuid";

export type ControlMode = "host" | "shared" | "vote";

export interface RoomUser {
  id: string;
  username: string;
  avatarId: number;
  peerId: string;
  isMuted: boolean;
  isCameraOn: boolean;
  isHost: boolean;
  socketId: string;
}

export interface QueueItem {
  url: string;
  title: string;
  addedBy: string;
}

export interface Vote {
  action: "pause" | "skip" | "sync";
  yes: Set<string>;
  no: Set<string>;
  startedBy: string;
  timer: ReturnType<typeof setTimeout> | null;
}

export interface Room {
  id: string;
  name: string;
  createdAt: string;
  hostId: string;
  controlMode: ControlMode;
  isLocked: boolean;
  users: Map<string, RoomUser>;
  queue: QueueItem[];
  currentMedia: string | null;
  currentTitle: string | null;
  currentTimestamp: number;
  isPlaying: boolean;
  vote: Vote | null;
  lastSyncAt: number;
}

const rooms = new Map<string, Room>();

function generateRoomName(): string {
  const adjectives = ["Cozy", "Dark", "Neon", "Quiet", "Secret", "Wild", "Deep", "Warm", "Chill", "Epic"];
  const nouns = ["Cinema", "Lounge", "Den", "Hideout", "Bunker", "Theater", "Cave", "Nest", "Studio", "Lair"];
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${nouns[Math.floor(Math.random() * nouns.length)]}`;
}

export function createRoom(name?: string): Room {
  const id = uuidv4().slice(0, 8);
  const room: Room = {
    id,
    name: name || generateRoomName(),
    createdAt: new Date().toISOString(),
    hostId: "",
    controlMode: "shared",
    isLocked: false,
    users: new Map(),
    queue: [],
    currentMedia: null,
    currentTitle: null,
    currentTimestamp: 0,
    isPlaying: false,
    vote: null,
    lastSyncAt: Date.now(),
  };
  rooms.set(id, room);
  return room;
}

export function getRoom(id: string): Room | undefined {
  return rooms.get(id);
}

export function getRoomPublic(room: Room) {
  return {
    id: room.id,
    name: room.name,
    createdAt: room.createdAt,
    userCount: room.users.size,
    controlMode: room.controlMode,
    isLocked: room.isLocked,
    currentMedia: room.currentMedia,
  };
}

export function addUserToRoom(room: Room, user: RoomUser): void {
  room.users.set(user.id, user);
  if (!room.hostId || !room.users.has(room.hostId)) {
    room.hostId = user.id;
    user.isHost = true;
  }
}

export function removeUserFromRoom(room: Room, userId: string): string | null {
  room.users.delete(userId);
  if (room.users.size === 0) {
    setTimeout(() => {
      if (rooms.get(room.id)?.users.size === 0) {
        rooms.delete(room.id);
      }
    }, 60_000);
    return null;
  }
  if (room.hostId === userId) {
    const newHost = Array.from(room.users.values())[0];
    room.hostId = newHost.id;
    newHost.isHost = true;
    return newHost.id;
  }
  return null;
}

export function getRoomUsers(room: Room): RoomUser[] {
  return Array.from(room.users.values());
}

export function getUserBySocketId(room: Room, socketId: string): RoomUser | undefined {
  return Array.from(room.users.values()).find((u) => u.socketId === socketId);
}

export function startVote(room: Room, action: Vote["action"], startedBy: string): Vote {
  const vote: Vote = {
    action,
    yes: new Set([startedBy]),
    no: new Set(),
    startedBy,
    timer: null,
  };
  room.vote = vote;
  return vote;
}

export function castVote(room: Room, userId: string, choice: "yes" | "no"): Vote | null {
  if (!room.vote) return null;
  room.vote.yes.delete(userId);
  room.vote.no.delete(userId);
  if (choice === "yes") {
    room.vote.yes.add(userId);
  } else {
    room.vote.no.add(userId);
  }
  return room.vote;
}

export function checkVoteResult(room: Room): boolean | null {
  if (!room.vote) return null;
  const total = room.users.size;
  const majority = Math.ceil(total / 2);
  if (room.vote.yes.size >= majority) return true;
  if (room.vote.no.size > total - majority) return false;
  return null;
}

export function clearVote(room: Room): void {
  if (room.vote?.timer) {
    clearTimeout(room.vote.timer);
  }
  room.vote = null;
}
