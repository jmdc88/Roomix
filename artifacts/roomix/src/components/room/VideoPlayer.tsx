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
  title: string,
): Promise<boolean> {
  try {
    const res = await fetch(`/api/subtitles?q=${encodeURIComponent(title)}&lang=eng`);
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

interface TorrentInfo {
  peers: number;
  progress: number;
  downloadSpeed: number;
  name: string | null;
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

  // Torrent state
  const [torrentLoading, setTorrentLoading] = useState(false);
  const [torrentInfo, setTorrentInfo] = useState<TorrentInfo | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isVideoLoading, setIsVideoLoading] = useState(false);

  const [subtitleActive, setSubtitleActive] = useState(false);
  const [hasSubtitles, setHasSubtitles] = useState(false);

  // Keep a ref to the active WebTorrent client so we can destroy it on cleanup
  const wtClientRef = useRef<any>(null);
  const statsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Use a ref for peer count so timeout callbacks read the live value (no stale closure)
  const peersRef = useRef(0);

  function destroyTorrentClient() {
    if (statsIntervalRef.current) {
      clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }
    if (wtClientRef.current) {
      try { wtClientRef.current.destroy(); } catch {}
      wtClientRef.current = null;
    }
  }

  // ── Media loading ─────────────────────────────────────────
  useEffect(() => {
    if (!state?.currentMedia) return;

    const mediaUrl = state.currentMedia;
    const video = videoRef.current;
    if (!video) return;

    // Reset previous state
    destroyTorrentClient();
    setStreamError(null);
    setTorrentInfo(null);
    setTorrentLoading(false);
    setHasSubtitles(false);
    setSubtitleActive(false);
    setIsVideoLoading(false);
    video.src = "";
    Array.from(video.querySelectorAll("track[data-roomix]")).forEach((t) => t.remove());

    const isMagnetUrl =
      mediaUrl.startsWith("magnet:") ||
      mediaUrl.startsWith("magnet%3A") ||
      mediaUrl.endsWith(".torrent");

    if (isMagnetUrl) {
      // ── Browser-side WebTorrent (CDN) ──────────────────────────────────────
      // Uses WebRTC data channels via wss:// trackers — works in Replit
      // because it's the browser connecting out, no inbound TCP needed.
      if (typeof WebTorrent === "undefined") {
        setStreamError("WebTorrent is not available. Please reload the page.");
        return;
      }

      setTorrentLoading(true);

      const VIDEO_EXTS = /\.(mp4|mkv|webm|mov|avi|m4v|ogv|ogg|mpg|mpeg)$/i;

      const client = new WebTorrent();
      wtClientRef.current = client;

      client.on("error", (err: Error) => {
        setTorrentLoading(false);
        setStreamError(`Torrent error: ${err.message}`);
      });

      const decodedMagnet = mediaUrl.startsWith("magnet%3A")
        ? decodeURIComponent(mediaUrl)
        : mediaUrl;

      client.add(decodedMagnet, (torrent: any) => {
        if (!wtClientRef.current) return; // component unmounted

        // Find largest video file
        const videoFiles = torrent.files.filter((f: any) => VIDEO_EXTS.test(f.name));
        const file = (videoFiles.length > 0 ? videoFiles : torrent.files)
          .reduce((a: any, b: any) => (a.length > b.length ? a : b));

        // Render the torrent file directly to the <video> element
        // WebTorrent streams it via MediaSource/ObjectURL automatically
        file.renderTo(video, { autoplay: false }, (err: Error | null) => {
          if (!wtClientRef.current) return;
          if (err) {
            setTorrentLoading(false);
            setStreamError(`Could not render video: ${err.message}`);
            return;
          }
          setTorrentLoading(false);
          setIsVideoLoading(false);

          // Auto-search subtitles by torrent name
          const searchName =
            torrent.name?.replace(/\.[^.]+$/, "") ?? file.name?.replace(/\.[^.]+$/, "") ?? "";
          if (searchName) {
            searchAndLoadSubtitles(video, searchName).then((found) => {
              setHasSubtitles(found);
              if (found) setSubtitleActive(true);
            });
          }
        });

        // Live stats polling
        statsIntervalRef.current = setInterval(() => {
          if (!wtClientRef.current) return;
          peersRef.current = torrent.numPeers;
          setTorrentInfo({
            peers: torrent.numPeers,
            progress: torrent.progress,
            downloadSpeed: torrent.downloadSpeed,
            name: torrent.name ?? null,
          });
        }, 1000);

        // Initial stat update
        peersRef.current = torrent.numPeers;
        setTorrentInfo({
          peers: torrent.numPeers,
          progress: torrent.progress,
          downloadSpeed: torrent.downloadSpeed,
          name: torrent.name ?? null,
        });
      });

      // Show a "searching for peers" warning if nothing connects after 30 s
      // Uses peersRef so the callback always reads the current live value
      const peerTimeout = setTimeout(() => {
        if (wtClientRef.current && peersRef.current === 0) {
          setStreamError(
            "No peers found yet. This torrent may have limited seeders. " +
            "Keep waiting, or paste a direct .mp4 URL instead."
          );
        }
      }, 30_000);

      return () => {
        clearTimeout(peerTimeout);
        destroyTorrentClient();
      };

    } else {
      // ── Direct URL ──────────────────────────────────────────────────────────
      video.src = mediaUrl;
      video.load();
      setIsVideoLoading(true);

      video.oncanplay = () => setIsVideoLoading(false);
      video.onerror = () => {
        setIsVideoLoading(false);
        setStreamError("Could not load this URL. Check the link and try again.");
      };
    }

    return destroyTorrentClient;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.currentMedia]);

  // ── Playback sync from room state ─────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !state) return;
    if (state.isPlaying && video.paused) video.play().catch(() => null);
    else if (!state.isPlaying && !video.paused) video.pause();
    if (Math.abs(video.currentTime - state.currentTimestamp) > 1.5) {
      video.currentTime = state.currentTimestamp;
    }
  }, [state?.isPlaying, state?.currentTimestamp]);

  // ── Host heartbeat every 5 s ──────────────────────────────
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

  // ── Subtitle toggle ───────────────────────────────────────
  const toggleSubtitles = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const next = !subtitleActive;
    Array.from(video.textTracks).forEach((t) => { t.mode = next ? "showing" : "hidden"; });
    setSubtitleActive(next);
  }, [subtitleActive]);

  // ── Controls ──────────────────────────────────────────────
  const canControl =
    !state || state.controlMode === "shared" || socket?.id === state.hostId;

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

  const isMagnet =
    state?.currentMedia?.startsWith("magnet:") ||
    state?.currentMedia?.endsWith(".torrent");
  const showLoadingOverlay = torrentLoading || isVideoLoading;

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

          {/* ── Loading overlay ──────────────────────── */}
          {showLoadingOverlay && !streamError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 backdrop-blur-sm z-10 gap-5 px-8">
              <Loader2 className="w-10 h-10 animate-spin text-primary" />

              {torrentLoading && (
                <div className="w-full max-w-xs space-y-3 text-center">
                  <p className="text-sm font-semibold text-white">
                    {torrentInfo?.name
                      ? `Loading: ${torrentInfo.name}`
                      : torrentInfo && torrentInfo.peers > 0
                      ? "Connecting to seeders…"
                      : "Searching for peers…"}
                  </p>

                  {torrentInfo && torrentInfo.progress > 0 && (
                    <div className="w-full bg-white/10 rounded-full h-1.5">
                      <div
                        className="bg-primary h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.round(torrentInfo.progress * 100))}%` }}
                      />
                    </div>
                  )}

                  {torrentInfo && (
                    <div className="flex justify-center gap-4 text-xs text-white/60">
                      <span className="flex items-center gap-1">
                        <Wifi className="w-3 h-3" />
                        {torrentInfo.peers} peer{torrentInfo.peers !== 1 ? "s" : ""}
                      </span>
                      {torrentInfo.progress > 0 && (
                        <span>{Math.round(torrentInfo.progress * 100)}%</span>
                      )}
                      {torrentInfo.downloadSpeed > 0 && (
                        <span>{formatBytes(torrentInfo.downloadSpeed)}</span>
                      )}
                    </div>
                  )}

                  {(!torrentInfo || torrentInfo.peers === 0) && (
                    <p className="text-xs text-yellow-400/80">
                      Connecting via WebRTC & trackers…
                    </p>
                  )}
                </div>
              )}

              {isVideoLoading && !torrentLoading && (
                <p className="text-sm text-white/60">Buffering…</p>
              )}
            </div>
          )}

          {/* ── Soft peer-search warning ─────────────── */}
          {streamError && torrentLoading && (
            <div className="absolute bottom-20 left-4 right-4 z-20 bg-yellow-900/80 border border-yellow-600/50 rounded-xl p-3 text-xs text-yellow-200 backdrop-blur-sm">
              <p className="font-semibold mb-0.5 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Still searching…
              </p>
              <p className="opacity-80">{streamError}</p>
            </div>
          )}

          {/* ── Hard error ───────────────────────────── */}
          {streamError && !torrentLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 px-8 gap-4 text-center">
              <AlertTriangle className="w-10 h-10 text-red-400" />
              <p className="text-sm text-white/90 max-w-sm">{streamError}</p>
            </div>
          )}

          {/* ── Controls bar ─────────────────────────── */}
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
                {/* Live torrent stats badge */}
                {isMagnet && torrentInfo && torrentInfo.peers > 0 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1 text-xs text-white/50 px-2 cursor-default">
                        <Wifi className="w-3 h-3" />
                        {torrentInfo.peers}p
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      {torrentInfo.peers} peers · {formatBytes(torrentInfo.downloadSpeed)}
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
