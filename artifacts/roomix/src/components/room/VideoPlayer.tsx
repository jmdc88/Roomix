import { useState, useRef, useEffect } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import { Play, Pause, Volume2, VolumeX, Maximize, Loader2, RotateCcw } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";

declare const WebTorrent: any;
let wtClient: any = null;

function formatTime(seconds: number) {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function VideoPlayer() {
  const { state, socket, roomId } = useRoomContext();
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [isPlayingLocal, setIsPlayingLocal] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Setup WebTorrent if needed
  useEffect(() => {
    if (!state?.currentMedia) return;
    
    const mediaUrl = state.currentMedia;
    const video = videoRef.current;
    if (!video) return;

    setIsLoading(true);

    if (mediaUrl.startsWith("magnet:")) {
      if (!wtClient) wtClient = new WebTorrent();
      
      wtClient.add(mediaUrl, (torrent: any) => {
        const file = torrent.files.find((f: any) => 
          f.name.endsWith(".mp4") || f.name.endsWith(".mkv") || f.name.endsWith(".webm")
        );
        if (file) {
          file.renderTo(video);
          setIsLoading(false);
        }
      });
    } else {
      video.src = mediaUrl;
      video.load();
      setIsLoading(false);
    }

    return () => {
      if (wtClient && mediaUrl.startsWith("magnet:")) {
        wtClient.remove(mediaUrl);
      }
    };
  }, [state?.currentMedia]);

  // Sync state from server
  useEffect(() => {
    if (!videoRef.current || !state) return;
    
    // Play/Pause sync
    if (state.isPlaying && videoRef.current.paused) {
      videoRef.current.play().catch(console.error);
      setIsPlayingLocal(true);
    } else if (!state.isPlaying && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlayingLocal(false);
    }

    // Time sync if drift is > 2 seconds
    if (Math.abs(videoRef.current.currentTime - state.currentTimestamp) > 2) {
      videoRef.current.currentTime = state.currentTimestamp;
    }
  }, [state?.isPlaying, state?.currentTimestamp]);

  const togglePlay = () => {
    if (!socket || !state) return;
    
    // Check permissions
    if (state.controlMode === 'host' && socket.id !== state.hostId) return;

    if (isPlayingLocal) {
      socket.emit('media-pause', { roomId, timestamp: currentTime });
    } else {
      socket.emit('media-play', { roomId, timestamp: currentTime });
    }
  };

  const handleSeek = (value: number[]) => {
    if (!socket || !state) return;
    if (state.controlMode === 'host' && socket.id !== state.hostId) return;

    const time = value[0];
    socket.emit('media-seek', { roomId, timestamp: time });
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      containerRef.current.requestFullscreen();
    }
  };

  const handleResync = () => {
    if (!socket) return;
    socket.emit('resync-request', { roomId });
  };

  return (
    <div ref={containerRef} className="relative w-full aspect-video bg-black rounded-lg overflow-hidden group flex flex-col justify-center items-center">
      {!state?.currentMedia ? (
        <div className="flex flex-col items-center text-muted-foreground">
          <Play className="w-12 h-12 mb-4 opacity-50" />
          <p>Add media to start watching</p>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            className="w-full h-full object-contain"
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onDurationChange={(e) => setDuration(e.currentTarget.duration)}
            onPlay={() => setIsPlayingLocal(true)}
            onPause={() => setIsPlayingLocal(false)}
            onClick={togglePlay}
          />

          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-10">
              <Loader2 className="w-10 h-10 animate-spin text-primary" />
            </div>
          )}

          {/* Controls overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 z-20">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono">{formatTime(currentTime)}</span>
              <Slider
                value={[currentTime]}
                max={duration || 100}
                step={1}
                onValueChange={handleSeek}
                className="flex-1 cursor-pointer"
              />
              <span className="text-xs font-mono text-muted-foreground">{formatTime(duration)}</span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={togglePlay} className="text-white hover:bg-white/20">
                  {isPlayingLocal ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </Button>
                
                <div className="flex items-center gap-2 group/volume w-32">
                  <Button variant="ghost" size="icon" onClick={() => setIsMuted(!isMuted)} className="text-white hover:bg-white/20">
                    {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </Button>
                  <Slider
                    value={[isMuted ? 0 : volume]}
                    max={1}
                    step={0.01}
                    onValueChange={(v) => {
                      setVolume(v[0]);
                      if (videoRef.current) videoRef.current.volume = v[0];
                    }}
                    className="w-0 opacity-0 group-hover/volume:w-20 group-hover/volume:opacity-100 transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={handleResync} className="text-white hover:bg-white/20 h-9">
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Sync
                </Button>
                <Button variant="ghost" size="icon" onClick={toggleFullscreen} className="text-white hover:bg-white/20">
                  <Maximize className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
