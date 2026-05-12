export type User = { 
  id: string; 
  username: string; 
  peerId: string; 
  avatarId: number;
  isMuted: boolean; 
  isCameraOn: boolean; 
  isHost: boolean 
};

export type QueueItem = { 
  url: string; 
  title: string; 
  addedBy: string 
};

export type ChatMessage = { 
  id: string; 
  userId: string; 
  username: string; 
  message: string; 
  timestamp: string; 
  isSystem: boolean 
};

export type VoteState = { 
  action: string; 
  yes: number; 
  no: number; 
  total: number; 
  timeLeft: number 
} | null;

export type RoomState = { 
  room: any;
  users: User[]; 
  queue: QueueItem[]; 
  currentMedia: string | null; 
  currentTimestamp: number; 
  isPlaying: boolean; 
  controlMode: 'host'|'shared'|'vote'; 
  hostId: string; 
  isLocked: boolean;
};
