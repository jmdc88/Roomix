import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "wouter";
import { useGetRoom, getGetRoomQueryKey } from "@workspace/api-client-react";
import { RoomProvider, useRoomContext } from "@/contexts/RoomContext";
import { UsernameModal } from "@/components/room/UsernameModal";
import { Sidebar } from "@/components/room/Sidebar";
import { VideoPlayer } from "@/components/room/VideoPlayer";
import { ChatPanel } from "@/components/room/ChatPanel";
import { VoteModal } from "@/components/room/VoteModal";
import { WebcamGrid } from "@/components/room/WebcamGrid";
import { Mic, MicOff, Video, VideoOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const MIN_VIDEO_PX = 120;
const MIN_CHAT_PX = 80;

function RoomLayout() {
  const { setUsername, state, localStream, setLocalStream } = useRoomContext();
  const [micEnabled, setMicEnabled] = useState(false);
  const [camEnabled, setCamEnabled] = useState(false);
  const [hasJoined, setHasJoined] = useState(false);

  // Resizable split between video and chat
  const containerRef = useRef<HTMLDivElement>(null);
  const [videoFraction, setVideoFraction] = useState(0.58);
  const isDragging = useRef(false);

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const totalH = rect.height;
    const newVideoH = e.clientY - rect.top;
    const clampedFrac = Math.max(
      MIN_VIDEO_PX / totalH,
      Math.min((totalH - MIN_CHAT_PX) / totalH, newVideoH / totalH)
    );
    setVideoFraction(clampedFrac);
  }, []);

  const onMouseUp = useCallback(() => {
    isDragging.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [onMouseMove, onMouseUp]);

  const startResize = () => {
    isDragging.current = true;
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
  };

  useEffect(() => {
    async function updateMedia() {
      if (micEnabled || camEnabled) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: camEnabled,
            audio: micEnabled,
          });
          setLocalStream(stream);
        } catch {
          setMicEnabled(false);
          setCamEnabled(false);
        }
      } else {
        if (localStream) {
          localStream.getTracks().forEach((track) => track.stop());
          setLocalStream(null);
        }
      }
    }
    updateMedia();
  }, [micEnabled, camEnabled]);

  const handleJoin = (name: string, avatarId: number) => {
    localStorage.setItem("roomix_username", name);
    localStorage.setItem("roomix_avatar", String(avatarId));
    setUsername(name);
    setHasJoined(true);
  };

  if (!hasJoined) {
    return <UsernameModal onSubmit={handleJoin} />;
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

      {/* Main column: video + resizable chat */}
      <div ref={containerRef} className="flex-1 flex flex-col min-w-0 relative">
        {/* Video area */}
        <div
          className="flex-none bg-black overflow-hidden"
          style={{ height: `${videoFraction * 100}%` }}
        >
          <VideoPlayer />
        </div>

        {/* Drag handle */}
        <div
          onMouseDown={startResize}
          className="h-[5px] bg-border hover:bg-primary/60 cursor-row-resize transition-colors shrink-0 flex items-center justify-center group"
          title="Drag to resize"
        >
          <div className="w-12 h-[3px] rounded-full bg-muted-foreground/30 group-hover:bg-primary/70 transition-colors" />
        </div>

        {/* Chat area */}
        <div className="flex-1 min-h-0">
          <ChatPanel />
        </div>
      </div>

      {/* Floating Webcams */}
      <WebcamGrid />

      {/* Floating bottom AV bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-card/80 backdrop-blur-md border border-border rounded-full p-2 flex items-center gap-2 shadow-xl z-40">
        <Button
          variant="ghost"
          size="icon"
          className={`rounded-full h-11 w-11 ${
            micEnabled ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
          }`}
          onClick={() => setMicEnabled(!micEnabled)}
        >
          {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={`rounded-full h-11 w-11 ${
            camEnabled ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
          }`}
          onClick={() => setCamEnabled(!camEnabled)}
        >
          {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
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
      queryKey: getGetRoomQueryKey(roomId),
    },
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
          <p className="text-muted-foreground">
            This room doesn&apos;t exist or has expired.
          </p>
          <Button onClick={() => (window.location.href = "/")}>Return Home</Button>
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
