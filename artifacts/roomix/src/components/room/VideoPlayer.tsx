import { useState, useRef, useEffect, useCallback } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import {
  Play, Pause, Volume2, VolumeX, Maximize, Loader2,
  RotateCcw, Subtitles, Wifi, AlertTriangle,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

declare const WebTorrent: any;

// One shared WebTorrent client — recreated on demand
let wtClient: any = null;
function getWtClient() {
  if (!wtClient || wtClient.destroyed) {
    wtClient = new WebTorrent();
  }
  return wtClient;
}

function formatTime(sec: number) {
  if (!isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B/s`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB/s`;
  return `${(n / 1024 / 1024).toFixed(1)} MB/s`;
}

async function searchAndLoadSubtitles(
  videoEl: HTMLVideoElement,
  torrentName: string,
): Promise<boolean> {
  try {
    const res = await fetch(`/api/subtitles?q=${encodeURIComponent(torrentName)}&lang=eng`);
    if (!res.ok) return false;
    const results: { downloadLink: string }[] = await res.json();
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

interface TorrentStats {
  progress: number;   // 0–1
  peers: number;
  speed: number;      // bytes/s
  status: string;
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
  const [torrentStats, setTorrentStats] = useState<TorrentStats | null>(null);
  const [torrentError, setTorrentError] = useState<string | null>(null);

  const [subtitleActive, setSubtitleActive] = useState(false);
  const [hasSubtitles, setHasSubtitles] = useState(false);

  // Active torrent ref for cleanup
  const activeTorrentRef = useRef<any>(null);

  // ── Media loading ────────────────────────────────────────
  useEffect(() => {
    if (!state?.currentMedia) return;

    const mediaUrl = state.currentMedia;
    const video = videoRef.current;
    if (!video) return;

    // Reset state
    setIsLoading(true);
    setTorrentError(null);
    setTorrentStats(null);
    setHasSubtitles(false);
    setSubtitleActive(false);
    Array.from(video.querySelectorAll("track[data-roomix]")).forEach((t) => t.remove());

    // Remove previous active torrent
    if (activeTorrentRef.current) {
      try { activeTorrentRef.current.destroy(); } catch {}
      activeTorrentRef.current = null;
    }

    if (mediaUrl.startsWith("magnet:") || mediaUrl.endsWith(".torrent")) {
      // ── WebTorrent path ────────────────────────────────
      const client = getWtClient();

      client.on("error", (err: Error) => {
        setTorrentError(`WebTorrent error: ${err.message}`);
        setIsLoading(false);
      });

      setTorrentStats({ progress: 0, peers: 0, speed: 0, status: "Connecting to peers…" });

      const torrent = client.add(mediaUrl, (t: any) => {
        activeTorrentRef.current = t;

        // Find a playable file
        const EXTS = /\.(mp4|mkv|webm|mov|avi|m4v|ogv)$/i;
        const file =
          t.files.find((f: any) => EXTS.test(f.name)) ||
          t.files.reduce((a: any, b: any) => (a.length > b.length ? a : b), t.files[0]);

        if (!file) {
          setTorrentError("No playable video file found in this torrent.");
          setIsLoading(false);
          return;
        }

        // Deselect other files to save bandwidth
        t.files.forEach((f: any) => { if (f !== file) f.deselect(); });

        // Progress ticker
        const statsInterval = setInterval(() => {
          setTorrentStats({
            progress: t.progress,
            peers: t.numPeers,
            speed: t.downloadSpeed,
            status: t.progress < 1 ? "Downloading…" : "Streaming",
          });
        }, 1000);

        t.once("done", () => clearInterval(statsInterval));

        // Use renderTo for true streaming playback via MediaSource
        file.renderTo(video, { autoplay: false }, (err: Error | null) => {
          clearInterval(statsInterval);
          if (err) {
            // Fallback: blob URL (requires near-complete download)
            setTorrentStats({ progress: 0, peers: t.numPeers, speed: t.downloadSpeed, status: "Buffering (fallback)…" });
            file.getBlobURL((blobErr: Error | null, url: string) => {
              if (blobErr || !url) {
                setTorrentError("Could not load the video. Try a different magnet link.");
                setIsLoading(false);
              } else {
                video.src = url;
                setIsLoading(false);
                setTorrentStats(null);
              }
            });
          } else {
            setIsLoading(false);
            setTorrentStats(null);
          }
        });

        // Subtitle auto-search
        const name = t.name || file.name.replace(/\.[^.]+$/, "");
        searchAndLoadSubtitles(video, name).then((found) => {
          setHasSubtitles(found);
          if (found) setSubtitleActive(true);
        });
      });

      // Show peer-discovery progress even before torrent is ready
      const earlyInterval = setInterval(() => {
        if (!torrent || torrent.destroyed) { clearInterval(earlyInterval); return; }
        setTorrentStats((prev) => ({
          progress: torrent.progress ?? 0,
          peers: torrent.numPeers ?? 0,
          speed: torrent.downloadSpeed ?? 0,
          status: prev?.status ?? "Connecting to peers…",
        }));
      }, 800);
      torrent.once("ready", () => clearInterval(earlyInterval));

      // Timeout: warn if no peers found after 20 s
      const timeout = setTimeout(() => {
        if (!activeTorrentRef.current) return;
        if (activeTorrentRef.current.numPeers === 0) {
          setTorrentError("No peers found. This torrent may not have WebRTC-compatible seeders. Try a public WebTorrent-compatible magnet (e.g. Sintel).");
          setIsLoading(false);
        }
      }, 20_000);

      return () => {
        clearTimeout(timeout);
        clearInterval(earlyInterval);
      };
    } else {
      // ── Direct URL path ─────────────────────────────────
      video.src = mediaUrl;
      video.load();
      video.oncanplay = () => setIsLoading(false);
      video.onerror = () => {
        setIsLoading(false);
        setTorrentError("Could not load this URL. Check the link and try again.");
      };
    }

    return () => {
      if (activeTorrentRef.current) {
        try { activeTorrentRef.current.destroy(); } catch {}
        activeTorrentRef.current = null;
      }
    };
  }, [state?.currentMedia]);

  // ── Playback sync from server state ─────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !state) return;

    if (state.isPlaying && video.paused) {
      video.play().catch(() => null);
    } else if (!state.isPlaying && !video.paused) {
      video.pause();
    }
    if (Math.abs(video.currentTime - state.currentTimestamp) > 1) {
      video.currentTime = state.currentTimestamp;
    }
  }, [state?.isPlaying, state?.currentTimestamp]);

  // ── Host heartbeat: broadcast position every 5 s ────────
  useEffect(() => {
    if (!socket || !state?.currentMedia) return;
    const isController = state.controlMode === "shared" || socket.id === state.hostId;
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
    Array.from(video.textTracks).forEach((t) => { t.mode = next ? "showing" : "hidden"; });
    setSubtitleActive(next);
  }, [subtitleActive]);

  // ── Controls ─────────────────────────────────────────────
  const canControl =
    !state ||
    state.controlMode === "shared" ||
    socket?.id === state.hostId;

  const togglePlay = () => {
    if (!socket || !canControl) return;
    const video = videoRef.current;
    if (!video) return;
    if (isPlayingLocal) {
      socket.emit("media-pause", { roomId, timestamp: video.currentTime });
    } else {
      socket.emit("media-play", { roomId, timestamp: video.currentTime });
    }
  };

  const handleSeek = (value: number[]) => {
    if (!socket || !canControl) return;
    socket.emit("media-seek", { roomId, timestamp: value[0] });
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else containerRef.current.requestFullscreen();
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-black overflow-hidden group flex items-center justify-center"
    >
      {!state?.currentMedia ? (
        <div className="flex flex-col items-center text-muted-foreground select-none">
          <Play className="w-12 h-12 mb-4 opacity-20" />
          <p className="text-sm opacity-50">Add a URL or magnet link to start watching</p>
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

          {/* ── Loading / torrent stats overlay ─── */}
          {(isLoading || torrentStats) && !torrentError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm z-10 gap-4 px-8">
              <Loader2 className="w-10 h-10 animate-spin text-primary" />

              {torrentStats && (
                <div className="w-full max-w-xs space-y-3 text-center">
                  <p className="text-sm font-medium text-white">{torrentStats.status}</p>

                  {/* Progress bar */}
                  <div className="w-full bg-white/10 rounded-full h-1.5">
                    <div
                      className="bg-primary h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${Math.round(torrentStats.progress * 100)}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-xs text-white/60">
                    <span className="flex items-center gap-1">
                      <Wifi className="w-3 h-3" />
                      {torrentStats.peers} peer{torrentStats.peers !== 1 ? "s" : ""}
                    </span>
                    <span>{Math.round(torrentStats.progress * 100)}%</span>
                    <span>{formatBytes(torrentStats.speed)}</span>
                  </div>

                  {torrentStats.peers === 0 && (
                    <p className="text-xs text-yellow-400/80">
                      Searching for peers… this may take a moment.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Error overlay ────────────────────── */}
          {torrentError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 px-8 gap-4 text-center">
              <AlertTriangle className="w-10 h-10 text-red-400" />
              <p className="text-sm text-white/90 max-w-sm">{torrentError}</p>
              <p className="text-xs text-white/40 max-w-sm">
                Works best with public-domain torrents that have WebRTC-capable seeders.
                Try: <span className="font-mono text-primary/80">magnet:?xt=urn:btih:08ada5a7a6183aae1e09d831df6748d566095a10</span> (Sintel)
              </p>
            </div>
          )}

          {/* ── Controls bar ──────────────────────── */}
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
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={togglePlay}
                  className="text-white hover:bg-white/20 h-8 w-8"
                >
                  {isPlayingLocal ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </Button>

                <div className="flex items-center gap-1 group/vol">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const next = !isMuted;
                      setIsMuted(next);
                      if (videoRef.current) videoRef.current.muted = next;
                    }}
                    className="text-white hover:bg-white/20 h-8 w-8"
                  >
                    {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </Button>
                  <div className="w-0 overflow-hidden group-hover/vol:w-20 transition-all duration-200">
                    <Slider
                      value={[isMuted ? 0 : volume]}
                      max={1}
                      step={0.01}
                      onValueChange={(v) => {
                        setVolume(v[0]);
                        if (videoRef.current) {
                          videoRef.current.volume = v[0];
                          videoRef.current.muted = false;
                          setIsMuted(false);
                        }
                      }}
                      className="w-20"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {torrentStats && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1 text-xs text-white/50 px-2">
                        <Wifi className="w-3 h-3" />
                        {torrentStats.peers}p · {Math.round(torrentStats.progress * 100)}%
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      {torrentStats.peers} peers · {formatBytes(torrentStats.speed)}
                    </TooltipContent>
                  </Tooltip>
                )}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => socket?.emit("resync-request", { roomId })}
                      className="text-white hover:bg-white/20 h-8 w-8"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Sync to host</TooltipContent>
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

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleFullscreen}
                  className="text-white hover:bg-white/20 h-8 w-8"
                >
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
