import { createContext, useContext, useEffect, useReducer, useState, ReactNode } from 'react';
import type { RoomState, ChatMessage, VoteState, User, QueueItem } from '@/lib/types';
import { io, Socket } from 'socket.io-client';
import Peer from 'peerjs';

type RoomAction =
  | { type: 'SET_STATE'; payload: RoomState }
  | { type: 'USER_JOINED'; payload: User }
  | { type: 'USER_LEFT'; payload: string }
  | { type: 'SET_QUEUE'; payload: QueueItem[] }
  | { type: 'MEDIA_CHANGED'; payload: { url: string; title: string } }
  | { type: 'SET_PLAYING'; payload: boolean }
  | { type: 'SET_TIMESTAMP'; payload: number }
  | { type: 'HOST_CHANGED'; payload: string }
  | { type: 'ROOM_LOCKED'; payload: boolean }
  | { type: 'CONTROL_MODE_CHANGED'; payload: 'host' | 'shared' | 'vote' }
  | { type: 'USER_UPDATED'; payload: { userId: string; isMuted?: boolean; isCameraOn?: boolean } };

const initialState: RoomState = {
  room: null,
  users: [],
  queue: [],
  currentMedia: null,
  currentTimestamp: 0,
  isPlaying: false,
  controlMode: 'shared',
  hostId: '',
  isLocked: false,
};

function roomReducer(state: RoomState, action: RoomAction): RoomState {
  switch (action.type) {
    case 'SET_STATE':
      return { ...action.payload };
    case 'USER_JOINED':
      return { ...state, users: [...state.users.filter(u => u.id !== action.payload.id), action.payload] };
    case 'USER_LEFT':
      return { ...state, users: state.users.filter((u) => u.id !== action.payload) };
    case 'USER_UPDATED':
      return {
        ...state,
        users: state.users.map((u) =>
          u.id === action.payload.userId ? { ...u, ...action.payload } : u
        ),
      };
    case 'SET_QUEUE':
      return { ...state, queue: action.payload };
    case 'MEDIA_CHANGED':
      return { ...state, currentMedia: action.payload.url, currentTimestamp: 0, isPlaying: true };
    case 'SET_PLAYING':
      return { ...state, isPlaying: action.payload };
    case 'SET_TIMESTAMP':
      return { ...state, currentTimestamp: action.payload };
    case 'HOST_CHANGED':
      return {
        ...state,
        hostId: action.payload,
        users: state.users.map((u) => ({ ...u, isHost: u.id === action.payload })),
      };
    case 'ROOM_LOCKED':
      return { ...state, isLocked: action.payload };
    case 'CONTROL_MODE_CHANGED':
      return { ...state, controlMode: action.payload };
    default:
      return state;
  }
}

type RoomContextType = {
  state: RoomState;
  messages: ChatMessage[];
  voteState: VoteState;
  socket: Socket | null;
  peer: Peer | null;
  username: string;
  avatarId: number;
  setUsername: (name: string) => void;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  typingUsers: string[];
  roomId: string;
  setLocalStream: (stream: MediaStream | null) => void;
};

export const RoomContext = createContext<RoomContextType | null>(null);

export function useRoomContext() {
  const context = useContext(RoomContext);
  if (!context) throw new Error('useRoomContext must be used within a RoomProvider');
  return context;
}

export function RoomProvider({ children, roomId }: { children: ReactNode; roomId: string }) {
  const [state, dispatch] = useReducer(roomReducer, initialState);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [voteState, setVoteState] = useState<VoteState>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  // Start empty — the join modal sets these before socket connects
  const [username, setUsername] = useState('');
  const [avatarId, setAvatarId] = useState(0);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [peer, setPeer] = useState<Peer | null>(null);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  // Wrap setUsername so it also picks up avatarId from localStorage
  const handleSetUsername = (name: string) => {
    setUsername(name);
    const stored = localStorage.getItem('roomix_avatar');
    setAvatarId(stored !== null ? Number(stored) : 0);
  };

  useEffect(() => {
    // Don't connect until the user has submitted the join modal
    if (!username || !roomId) return;

    const currentAvatarId = Number(localStorage.getItem('roomix_avatar') ?? '0');

    const newSocket = io({ path: '/socket.io' });
    const newPeer = new Peer();

    newSocket.on('connect', () => {
      newPeer.on('open', (peerId) => {
        newSocket.emit('join-room', { roomId, username, avatarId: currentAvatarId, peerId });
      });
    });

    newSocket.on('room-state', (s: RoomState) => {
      dispatch({ type: 'SET_STATE', payload: s });
    });

    newSocket.on('user-joined', ({ user }: { user: User }) => {
      dispatch({ type: 'USER_JOINED', payload: user });
    });

    newSocket.on('user-left', ({ userId }: { userId: string }) => {
      dispatch({ type: 'USER_LEFT', payload: userId });
    });

    newSocket.on('user-updated', (p: { userId: string; isMuted?: boolean; isCameraOn?: boolean }) => {
      dispatch({ type: 'USER_UPDATED', payload: p });
    });

    newSocket.on('chat-message', (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    });

    newSocket.on('playback-play', ({ timestamp }: { timestamp: number }) => {
      dispatch({ type: 'SET_PLAYING', payload: true });
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
    });

    newSocket.on('playback-pause', ({ timestamp }: { timestamp: number }) => {
      dispatch({ type: 'SET_PLAYING', payload: false });
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
    });

    newSocket.on('playback-seek', ({ timestamp }: { timestamp: number }) => {
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
    });

    // Periodic sync heartbeat from the controller
    newSocket.on('playback-sync', ({ timestamp, isPlaying }: { timestamp: number; isPlaying: boolean }) => {
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
      dispatch({ type: 'SET_PLAYING', payload: isPlaying });
    });

    newSocket.on('queue-updated', ({ queue }: { queue: QueueItem[] }) => {
      dispatch({ type: 'SET_QUEUE', payload: queue });
    });

    newSocket.on('media-changed', ({ url, title }: { url: string; title: string }) => {
      dispatch({ type: 'MEDIA_CHANGED', payload: { url, title } });
    });

    newSocket.on('vote-update', (vote: VoteState) => setVoteState(vote));
    newSocket.on('vote-result', () => setVoteState(null));

    newSocket.on('host-changed', ({ hostId }: { hostId: string }) => {
      dispatch({ type: 'HOST_CHANGED', payload: hostId });
    });

    newSocket.on('room-locked', ({ locked }: { locked: boolean }) => {
      dispatch({ type: 'ROOM_LOCKED', payload: locked });
    });

    newSocket.on('control-mode-changed', ({ mode }: { mode: 'host' | 'shared' | 'vote' }) => {
      dispatch({ type: 'CONTROL_MODE_CHANGED', payload: mode });
    });

    newSocket.on('user-kicked', ({ userId }: { userId: string }) => {
      if (newSocket.id === userId) window.location.href = '/';
    });

    newSocket.on('typing-update', ({ username: typingName, isTyping }: { userId: string; username: string; isTyping: boolean }) => {
      setTypingUsers((prev) =>
        isTyping
          ? prev.includes(typingName) ? prev : [...prev, typingName]
          : prev.filter((u) => u !== typingName)
      );
    });

    newSocket.on('resync', ({ timestamp, isPlaying }: { timestamp: number; isPlaying: boolean }) => {
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
      dispatch({ type: 'SET_PLAYING', payload: isPlaying });
    });

    setSocket(newSocket);
    setPeer(newPeer);

    return () => {
      newSocket.disconnect();
      newPeer.destroy();
    };
  }, [roomId, username]);

  // Answer WebRTC calls
  useEffect(() => {
    if (!peer || !localStream) return;
    peer.on('call', (call) => {
      call.answer(localStream);
      call.on('stream', (remoteStream) => {
        setRemoteStreams((prev) => ({ ...prev, [call.peer]: remoteStream }));
      });
    });
  }, [peer, localStream]);

  // Call new users when they join
  useEffect(() => {
    if (!peer || !localStream || !socket) return;
    const handler = ({ user }: { user: User }) => {
      if (user.peerId && user.peerId !== peer.id) {
        const call = peer.call(user.peerId, localStream);
        call?.on('stream', (remoteStream) => {
          setRemoteStreams((prev) => ({ ...prev, [user.peerId]: remoteStream }));
        });
      }
    };
    socket.on('user-joined', handler);
    return () => { socket.off('user-joined', handler); };
  }, [peer, localStream, socket]);

  return (
    <RoomContext.Provider
      value={{
        state,
        messages,
        voteState,
        socket,
        peer,
        username,
        avatarId,
        setUsername: handleSetUsername,
        localStream,
        remoteStreams,
        typingUsers,
        roomId,
        setLocalStream,
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}
