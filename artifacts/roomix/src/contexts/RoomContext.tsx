import { createContext, useContext, useEffect, useReducer, useState, useRef, ReactNode } from 'react';
import type { RoomState, ChatMessage, VoteState, User, QueueItem } from '@/lib/types';
import { io, Socket } from 'socket.io-client';
import Peer from 'peerjs';

type RoomAction =
  | { type: 'SET_STATE'; payload: RoomState }
  | { type: 'USER_JOINED'; payload: User }
  | { type: 'USER_LEFT'; payload: string }
  | { type: 'ADD_MESSAGE'; payload: ChatMessage }
  | { type: 'SET_QUEUE'; payload: QueueItem[] }
  | { type: 'MEDIA_CHANGED'; payload: { url: string; title: string } }
  | { type: 'SET_PLAYING'; payload: boolean }
  | { type: 'SET_TIMESTAMP'; payload: number }
  | { type: 'VOTE_UPDATE'; payload: VoteState }
  | { type: 'VOTE_RESULT'; payload: { action: string; passed: boolean } }
  | { type: 'HOST_CHANGED'; payload: string }
  | { type: 'ROOM_LOCKED'; payload: boolean }
  | { type: 'CONTROL_MODE_CHANGED'; payload: 'host' | 'shared' | 'vote' }
  | { type: 'TYPING_UPDATE'; payload: string[] };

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
    case 'SET_QUEUE':
      return { ...state, queue: action.payload };
    case 'MEDIA_CHANGED':
      return { ...state, currentMedia: action.payload.url, currentTimestamp: 0, isPlaying: true };
    case 'SET_PLAYING':
      return { ...state, isPlaying: action.payload };
    case 'SET_TIMESTAMP':
      return { ...state, currentTimestamp: action.payload };
    case 'HOST_CHANGED':
      return { ...state, hostId: action.payload };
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
  
  const [username, setUsername] = useState(() => localStorage.getItem('roomix_username') || '');
  const [socket, setSocket] = useState<Socket | null>(null);
  const [peer, setPeer] = useState<Peer | null>(null);
  
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  useEffect(() => {
    if (!username || !roomId) return;

    const newSocket = io({ path: '/socket.io' }); // Assumes same host
    const newPeer = new Peer();

    newSocket.on('connect', () => {
      newPeer.on('open', (peerId) => {
        newSocket.emit('join-room', { roomId, username, peerId });
      });
    });

    newSocket.on('room-state', (initialRoomState: RoomState) => {
      dispatch({ type: 'SET_STATE', payload: initialRoomState });
    });

    newSocket.on('user-joined', ({ user }) => {
      dispatch({ type: 'USER_JOINED', payload: user });
      setMessages((prev) => [...prev, {
        id: Math.random().toString(),
        userId: user.id,
        username: user.username,
        message: 'joined the room.',
        timestamp: new Date().toISOString(),
        isSystem: true
      }]);
    });

    newSocket.on('user-left', ({ userId }) => {
      dispatch({ type: 'USER_LEFT', payload: userId });
    });

    newSocket.on('chat-message', (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    });

    newSocket.on('playback-play', ({ timestamp }) => {
      dispatch({ type: 'SET_PLAYING', payload: true });
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
    });

    newSocket.on('playback-pause', ({ timestamp }) => {
      dispatch({ type: 'SET_PLAYING', payload: false });
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
    });

    newSocket.on('playback-seek', ({ timestamp }) => {
      dispatch({ type: 'SET_TIMESTAMP', payload: timestamp });
    });

    newSocket.on('queue-updated', ({ queue }) => {
      dispatch({ type: 'SET_QUEUE', payload: queue });
    });

    newSocket.on('media-changed', ({ url, title }) => {
      dispatch({ type: 'MEDIA_CHANGED', payload: { url, title } });
    });

    newSocket.on('vote-update', (vote: VoteState) => {
      setVoteState(vote);
    });

    newSocket.on('vote-result', ({ action, passed }) => {
      setVoteState(null);
    });

    newSocket.on('host-changed', ({ hostId }) => {
      dispatch({ type: 'HOST_CHANGED', payload: hostId });
    });

    newSocket.on('room-locked', ({ locked }) => {
      dispatch({ type: 'ROOM_LOCKED', payload: locked });
    });

    newSocket.on('control-mode-changed', ({ mode }) => {
      dispatch({ type: 'CONTROL_MODE_CHANGED', payload: mode });
    });

    newSocket.on('user-kicked', ({ userId }) => {
      if (newSocket.id === userId) {
        window.location.href = '/';
      }
    });

    newSocket.on('typing-update', ({ typingUsers }) => {
      setTypingUsers(typingUsers.filter((u: string) => u !== username));
    });

    newSocket.on('resync', ({ timestamp, isPlaying }) => {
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

  useEffect(() => {
    if (!peer || !localStream) return;

    peer.on('call', (call) => {
      call.answer(localStream);
      call.on('stream', (remoteStream) => {
        setRemoteStreams((prev) => ({ ...prev, [call.peer]: remoteStream }));
      });
    });

  }, [peer, localStream]);

  // Call new users
  useEffect(() => {
    if (!peer || !localStream || !socket) return;
    
    const handleUserJoined = ({ user }: { user: User }) => {
      if (user.peerId && user.peerId !== peer.id) {
        const call = peer.call(user.peerId, localStream);
        call?.on('stream', (remoteStream) => {
          setRemoteStreams((prev) => ({ ...prev, [user.peerId]: remoteStream }));
        });
      }
    };

    socket.on('user-joined', handleUserJoined);
    return () => {
      socket.off('user-joined', handleUserJoined);
    };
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
        setUsername,
        localStream,
        remoteStreams,
        typingUsers,
        roomId,
        setLocalStream
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}
