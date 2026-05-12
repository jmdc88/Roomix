import { useState, useRef, useEffect, useCallback } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import { Play, Pause, Volume2, VolumeX, Maximize, Loader2, RotateCcw, Subtitles } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

declare const WebTorrent: any;
let wtClient: any = null;

function formatTime(seconds: number) {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

async function searchAndLoadSubtitles(
  videoEl: HTMLVideoElement,
  torrentName: string
): Promise<boolean> {
  try {
    const res = await fetch(`/api/subtitles?q=${encodeURIComponent(torrentName)}&lang=eng`);
    if (!res.ok) return false;
    const results: { downloadLink: string; fileName: string }[] = await res.json();
    if (!results.length) return false;

    const vttRes = await fetch(`/api/subtitles/vtt?url=${encodeURIComponent(results[0].downloadLink)}`);
    if (!vttRes.ok) return false;

    const vttText = await vttRes.text();
    const blob = new Blob([vttText], { type: "text/vtt" });
    const blobUrl = URL.createObjectURL(blob);

    Array.from(videoEl.querySelectorAll("track[data-roomix]")).forEach((t) => t.remove());

    const track = document.createElement("track");
    track.setAttribute("data-roomix", "subtitle");
    track.kind = "subtitles";
    track.srclang = "en";
    track.label = "English (auto)";
    track.src = blobUrl;
    track.default = true;
    videoEl.appendChild(track);

    // Give browser a tick to register the track then enable it
    setTimeout(() => {
      Array.from(videoEl.textTracks).forEach((t) => {
        if (t.label === "English (auto)") t.mode = "showing";
      });
    }, 200);

    return true;
  } catch {
    return false;
  }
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
  const [subtitleActive, setSubtitleActive] = useState(false);
  const [hasSubtitles, setHasSubtitles] = useState(false);

  // ── Media loading ────────────────────────────────────────
  useEffect(() => {
    if (!state?.currentMedia) return;

    const mediaUrl = state.currentMedia;
    const video = videoRef.current;
    if (!video) return;

    setIsLoading(true);
    setHasSubtitles(false);
    setSubtitleActive(false);
    Array.from(video.querySelectorAll("track[data-roomix]")).forEach((t) => t.remove());

    if (mediaUrl.startsWith("magnet:")) {
      if (!wtClient) wtClient = new WebTorrent();
      wtClient.add(mediaUrl, (torrent: any) => {
        const file = torrent.files.find((f: any) =>
          f.name.endsWith(".mp4") || f.name.endsWith(".mkv") || f.name.endsWith(".webm")
        );
        if (file) {
          file.renderTo(video);
          setIsLoading(false);
          const searchName = torrent.name || file.name.replace(/\.[^.]+$/, "");
          searchAndLoadSubtitles(video, searchName).then((found) => {
            setHasSubtitles(found);
            if (found) setSubtitleActive(true);
          });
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

  // ── Play / pause / seek sync from server state ───────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !state) return;

    if (state.isPlaying && video.paused) {
      video.play().catch(() => null);
    } else if (!state.isPlaying && !video.paused) {
      video.pause();
    }

    // Correct drift > 1 second
    if (Math.abs(video.currentTime - state.currentTimestamp) > 1) {
      video.currentTime = state.currentTimestamp;
    }
  }, [state?.isPlaying, state?.currentTimestamp]);

  // ── Host heartbeat: broadcast current position every 5 s ─
  useEffect(() => {
    if (!socket || !state?.currentMedia) return;

    const isController =
      state.controlMode === "shared" || socket.id === state.hostId;
    if (!isController) return;

    const id = setInterval(() => {
      const video = videoRef.current;
      if (!video) return;
      socket.emit("sync-heartbeat", {
        roomId,
        timestamp: video.currentTime,
        isPlaying: !video.paused,
      });
    }, 5000);

    return () => clearInterval(id);
  }, [socket, roomId, state?.hostId, state?.controlMode, state?.currentMedia]);

  // ── Subtitle toggle ──────────────────────────────────────
  const toggleSubtitles = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const next = !subtitleActive;
    Array.from(video.textTracks).forEach((t) => {
      t.mode = next ? "showing" : "hidden";
    });
    setSubtitleActive(next);
  }, [subtitleActive]);

  // ── Controls ─────────────────────────────────────────────
  const togglePlay = () => {
    if (!socket || !state) return;
    if (state.controlMode === "host" && socket.id !== state.hostId) return;
    const video = videoRef.current;
    if (!video) return;
    if (isPlayingLocal) {
      socket.emit("media-pause", { roomId, timestamp: video.currentTime });
    } else {
      socket.emit("media-play", { roomId, timestamp: video.currentTime });
    }
  };

  const handleSeek = (value: number[]) => {
    if (!socket || !state) return;
    if (state.controlMode === "host" && socket.id !== state.hostId) return;
    socket.emit("media-seek", { roomId, timestamp: value[0] });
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
    socket.emit("resync-request", { roomId });
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-black overflow-hidden group flex flex-col justify-center items-center"
    >
      {!state?.currentMedia ? (
        <div className="flex flex-col items-center text-muted-foreground">
          <Play className="w-12 h-12 mb-4 opacity-30" />
          <p className="text-sm">Add media to start watching</p>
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
          <div className="absolute bottom-0 left-0 right-0 px-4 pt-8 pb-3 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 z-20">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-white/80">{formatTime(currentTime)}</span>
              <Slider
                value={[currentTime]}
                max={duration || 100}
                step={1}
                onValueChange={handleSeek}
                className="flex-1 cursor-pointer"
              />
              <span className="text-xs font-mono text-white/60">{formatTime(duration)}</span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" onClick={togglePlay} className="text-white hover:bg-white/20 h-8 w-8">
                  {isPlayingLocal ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </Button>

                <div className="flex items-center gap-1 group/vol">
                  <Button variant="ghost" size="icon" onClick={() => setIsMuted(!isMuted)} className="text-white hover:bg-white/20 h-8 w-8">
                    {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </Button>
                  <div className="w-0 overflow-hidden group-hover/vol:w-20 transition-all duration-200">
                    <Slider
                      value={[isMuted ? 0 : volume]}
                      max={1}
                      step={0.01}
                      onValueChange={(v) => {
                        setVolume(v[0]);
                        if (videoRef.current) videoRef.current.volume = v[0];
                      }}
                      className="w-20"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={handleResync} className="text-white hover:bg-white/20 h-8 w-8">
                      <RotateCcw className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Force sync to host</TooltipContent>
                </Tooltip>

                {hasSubtitles && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleSubtitles}
                        className={`h-8 w-8 hover:bg-white/20 ${subtitleActive ? "text-primary" : "text-white/50"}`}
                      >
                        <Subtitles className="w-4 h-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{subtitleActive ? "Hide subtitles" : "Show subtitles"}</TooltipContent>
                  </Tooltip>
                )}

                <Button variant="ghost" size="icon" onClick={toggleFullscreen} className="text-white hover:bg-white/20 h-8 w-8">
                  <Maximize className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
