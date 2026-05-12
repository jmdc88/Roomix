import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useGetRoom, getGetRoomQueryKey } from "@workspace/api-client-react";
import { RoomProvider, useRoomContext } from "@/contexts/RoomContext";
import { UsernameModal } from "@/components/room/UsernameModal";
import { Sidebar } from "@/components/room/Sidebar";
import { VideoPlayer } from "@/components/room/VideoPlayer";
import { ChatPanel } from "@/components/room/ChatPanel";
import { QueuePanel } from "@/components/room/QueuePanel";
import { VoteModal } from "@/components/room/VoteModal";
import { WebcamGrid } from "@/components/room/WebcamGrid";
import { Mic, MicOff, Video, VideoOff, LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

function RoomLayout() {
  const { username, setUsername, state, socket, roomId, localStream, setLocalStream } = useRoomContext();
  const [, setLocation] = useLocation();
  const [micEnabled, setMicEnabled] = useState(false);
  const [camEnabled, setCamEnabled] = useState(false);

  // Initialize media devices when toggled
  useEffect(() => {
    async function updateMedia() {
      if (micEnabled || camEnabled) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: camEnabled,
            audio: micEnabled
          });
          setLocalStream(stream);
        } catch (err) {
          console.error("Failed to get media", err);
          // Revert toggles if failed
          setMicEnabled(false);
          setCamEnabled(false);
        }
      } else {
        if (localStream) {
          localStream.getTracks().forEach(track => track.stop());
          setLocalStream(null);
        }
      }
    }
    updateMedia();
  }, [micEnabled, camEnabled]);

  const handleLeave = () => {
    if (socket) socket.emit('leave-room', { roomId });
    if (localStream) localStream.getTracks().forEach(track => track.stop());
    setLocation('/');
  };

  if (!username) {
    return <UsernameModal onSubmit={setUsername} />;
  }

  if (!state?.room) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Connecting to room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] w-full bg-background text-foreground overflow-hidden">
      <Sidebar />
      
      <div className="flex-1 flex flex-col min-w-0">
        <div className="p-4 flex-none bg-black">
          <VideoPlayer />
        </div>
        <div className="flex-1 min-h-0 bg-background">
          <ChatPanel />
        </div>
      </div>

      <QueuePanel />

      {/* Floating Webcams */}
      <WebcamGrid />

      {/* Floating Bottom Control Bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-card/80 backdrop-blur-md border border-border rounded-full p-2 flex items-center gap-2 shadow-xl z-40">
        <Button 
          variant="ghost" 
          size="icon" 
          className={`rounded-full h-12 w-12 ${micEnabled ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}
          onClick={() => setMicEnabled(!micEnabled)}
        >
          {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </Button>
        <Button 
          variant="ghost" 
          size="icon" 
          className={`rounded-full h-12 w-12 ${camEnabled ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}
          onClick={() => setCamEnabled(!camEnabled)}
        >
          {camEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
        </Button>
        <div className="w-px h-8 bg-border mx-2" />
        <Button 
          variant="destructive" 
          size="icon" 
          className="rounded-full h-12 w-12 no-default-hover-elevate"
          onClick={handleLeave}
        >
          <LogOut className="w-5 h-5" />
        </Button>
      </div>

      <VoteModal />
    </div>
  );
}

export default function Room() {
  const params = useParams();
  const roomId = params.roomId as string;
  const { data: roomData, isLoading, isError } = useGetRoom(roomId, {
    query: {
      enabled: !!roomId,
      queryKey: getGetRoomQueryKey(roomId)
    }
  });

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !roomData) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold">Room not found</h1>
          <p className="text-muted-foreground">The room you're looking for doesn't exist or has expired.</p>
          <Button onClick={() => window.location.href = '/'}>Return Home</Button>
        </div>
      </div>
    );
  }

  return (
    <RoomProvider roomId={roomId}>
      <RoomLayout />
    </RoomProvider>
  );
}
