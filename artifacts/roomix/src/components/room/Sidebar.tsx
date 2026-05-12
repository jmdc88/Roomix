import { useCallback, useEffect, useRef, useState } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import { useTheme } from "@/contexts/ThemeContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Mic, MicOff, Video, VideoOff, Crown, Copy, Check,
  Settings, UserMinus, ShieldAlert, Plus, Trash2,
  SkipForward, ListMusic, HelpCircle, LogOut, Sun, Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";

const MIN_SECTION_PX = 80;

export function Sidebar() {
  const { state, socket, roomId, localStream } = useRoomContext();
  const { theme, toggleTheme } = useTheme();
  const [copied, setCopied] = useState(false);
  const [queueUrl, setQueueUrl] = useState("");
  const [, setLocation] = useLocation();

  // Resizable split between users and queue
  const sidebarRef = useRef<HTMLDivElement>(null);
  const [usersFraction, setUsersFraction] = useState(0.42);
  const isDragging = useRef(false);

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging.current || !sidebarRef.current) return;
    const rect = sidebarRef.current.getBoundingClientRect();
    // Subtract header height (~100px for room name + invite button)
    const headerH = 100;
    const available = rect.height - headerH;
    const relY = e.clientY - rect.top - headerH;
    const frac = Math.max(
      MIN_SECTION_PX / available,
      Math.min((available - MIN_SECTION_PX) / available, relY / available)
    );
    setUsersFraction(frac);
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

  const copyInvite = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isLocalHost = socket?.id === state?.hostId;

  const handleControlModeChange = (mode: "host" | "shared" | "vote") => {
    if (!socket) return;
    socket.emit("set-control-mode", { roomId, mode });
  };

  const handleLockToggle = (locked: boolean) => {
    if (!socket) return;
    socket.emit("lock-room", { roomId, locked });
  };

  const handleKickUser = (userId: string) => {
    if (!socket) return;
    socket.emit("kick-user", { roomId, userId });
  };

  const handleMuteUser = (userId: string) => {
    if (!socket) return;
    socket.emit("mute-user", { roomId, userId });
  };

  const handleTransferHost = (userId: string) => {
    if (!socket) return;
    socket.emit("transfer-host", { roomId, userId });
  };

  const handleSkip = () => {
    if (!socket) return;
    socket.emit("media-skip", { roomId });
  };

  const handleRemoveFromQueue = (index: number) => {
    if (!socket) return;
    socket.emit("remove-from-queue", { roomId, index });
  };

  const handleAddToQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queueUrl.trim() || !socket) return;
    const title = queueUrl.startsWith("magnet:") ? "Magnet Torrent" : queueUrl.split("/").pop() || "Video Link";
    socket.emit("add-to-queue", { roomId, url: queueUrl.trim(), title });
    setQueueUrl("");
  };

  const handleLeave = () => {
    if (socket) socket.emit("leave-room", { roomId });
    if (localStream) localStream.getTracks().forEach((t) => t.stop());
    setLocation("/");
  };

  return (
    <div ref={sidebarRef} className="w-64 border-r border-border bg-sidebar flex flex-col h-full shrink-0 relative z-10">
      {/* Header */}
      <div className="p-4 border-b border-border shrink-0">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-base truncate pr-1 flex-1">
            {state?.room?.name || "Room"}
          </h2>

          <div className="flex items-center gap-1 shrink-0">
            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="w-7 h-7 text-muted-foreground hover:text-foreground"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </Button>

            {/* Settings gear */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-7 h-7 text-muted-foreground hover:text-foreground"
                >
                  <Settings className="w-3.5 h-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-60 bg-card border-border p-4" align="end">
                <h4 className="font-medium text-sm mb-4">Settings</h4>

                {isLocalHost && (
                  <div className="space-y-4 mb-4">
                    <p className="text-xs font-semibold text-yellow-500 flex items-center gap-1">
                      <Crown className="w-3 h-3" /> Host Controls
                    </p>

                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Control Mode</Label>
                      <Select value={state?.controlMode} onValueChange={handleControlModeChange}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Select mode" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="shared">Shared (Anyone)</SelectItem>
                          <SelectItem value="vote">Vote (Democracy)</SelectItem>
                          <SelectItem value="host">Host Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-xs text-muted-foreground">Room Lock</Label>
                        <p className="text-[10px] text-muted-foreground">Prevent new users</p>
                      </div>
                      <Switch checked={state?.isLocked} onCheckedChange={handleLockToggle} />
                    </div>

                    <div className="h-px bg-border" />
                  </div>
                )}

                <Button
                  variant="destructive"
                  size="sm"
                  className="w-full no-default-hover-elevate"
                  onClick={handleLeave}
                >
                  <LogOut className="w-3.5 h-3.5 mr-2" />
                  Leave Room
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <Button
          variant="secondary"
          className="w-full justify-between bg-background border border-border hover:bg-background/80 no-default-hover-elevate text-muted-foreground"
          onClick={copyInvite}
        >
          <span className="truncate mr-2 text-xs">
            {window.location.href.replace(/^https?:\/\//, "")}
          </span>
          {copied ? (
            <Check className="w-4 h-4 text-green-500 shrink-0" />
          ) : (
            <Copy className="w-4 h-4 shrink-0" />
          )}
        </Button>
      </div>

      {/* Users — resizable top section */}
      <div
        className="flex flex-col min-h-0 overflow-hidden"
        style={{ height: `${usersFraction * 100}%` }}
      >
        <div className="px-3 pt-3 pb-1 shrink-0">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex justify-between items-center">
            <span>Online — {state?.users.length || 0}</span>
            {state?.isLocked && <LockIcon />}
          </div>
        </div>
        <ScrollArea className="flex-1 px-3 pb-2">
          <div className="space-y-0.5">
            {state?.users.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between p-1.5 rounded-md hover:bg-accent group transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar className="w-6 h-6 border border-border shrink-0">
                    <AvatarFallback className="bg-primary/20 text-primary text-[10px]">
                      {user.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-sm truncate">{user.username}</span>
                    {user.id === state.hostId && (
                      <Tooltip>
                        <TooltipTrigger>
                          <Crown className="w-3 h-3 text-yellow-500 shrink-0" />
                        </TooltipTrigger>
                        <TooltipContent>Host</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 text-muted-foreground shrink-0">
                  {user.isMuted ? <MicOff className="w-3 h-3 text-red-400" /> : <Mic className="w-3 h-3" />}
                  {user.isCameraOn ? <Video className="w-3 h-3" /> : <VideoOff className="w-3 h-3 opacity-30" />}

                  {isLocalHost && user.id !== socket?.id && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-5 h-5 ml-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Settings className="w-3 h-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-36">
                        <DropdownMenuItem onClick={() => handleMuteUser(user.id)}>
                          <MicOff className="w-3.5 h-3.5 mr-2" /> Mute
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleTransferHost(user.id)}>
                          <Crown className="w-3.5 h-3.5 mr-2 text-yellow-500" /> Make Host
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleKickUser(user.id)}
                          className="text-destructive focus:bg-destructive/10"
                        >
                          <UserMinus className="w-3.5 h-3.5 mr-2" /> Kick
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Drag handle between users and queue */}
      <div
        onMouseDown={startResize}
        className="h-[5px] bg-border hover:bg-primary/50 cursor-row-resize transition-colors shrink-0 flex items-center justify-center group"
      >
        <div className="w-8 h-[3px] rounded-full bg-muted-foreground/30 group-hover:bg-primary/60 transition-colors" />
      </div>

      {/* Queue — fills remaining space */}
      <div className="flex flex-col min-h-0 flex-1 overflow-hidden">
        <div className="px-3 pt-2.5 pb-2 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <ListMusic className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Queue
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="icon" className="w-5 h-5 text-muted-foreground">
                    <HelpCircle className="w-3.5 h-3.5" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-52 text-xs bg-card border-border">
                  <p className="font-medium mb-1">Supported formats:</p>
                  <ul className="list-disc list-inside space-y-0.5 text-muted-foreground ml-1">
                    <li>Direct links (.mp4, .webm)</li>
                    <li>Magnet URI links</li>
                  </ul>
                </PopoverContent>
              </Popover>
              {state?.currentMedia && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-5 h-5 text-muted-foreground hover:text-primary"
                      onClick={handleSkip}
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Skip to next</TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>

          <form onSubmit={handleAddToQueue} className="flex gap-1.5">
            <Input
              value={queueUrl}
              onChange={(e) => setQueueUrl(e.target.value)}
              placeholder="Paste URL or magnet..."
              className="flex-1 bg-background text-xs h-8"
            />
            <Button type="submit" size="icon" className="h-8 w-8 shrink-0 no-default-hover-elevate">
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </form>
        </div>

        <ScrollArea className="flex-1 px-3 pb-3">
          {state?.currentMedia && (
            <div className="mb-2.5">
              <div className="text-[10px] font-semibold text-primary uppercase tracking-wider mb-1">
                Now Playing
              </div>
              <div className="bg-primary/10 border border-primary/20 rounded-md p-2">
                <p className="text-xs font-medium text-primary truncate" title={state.currentMedia}>
                  {state.currentMedia.startsWith("magnet:") ? "Magnet Stream" : state.currentMedia.split("/").pop()}
                </p>
              </div>
            </div>
          )}

          {(!state?.queue || state.queue.length === 0) ? (
            <div className="text-center text-xs text-muted-foreground py-4 border border-dashed border-border rounded-md">
              Queue is empty
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                Up Next
              </div>
              {state.queue.map((item, i) => (
                <div
                  key={i}
                  className="group relative bg-background border border-border rounded-md p-2 hover:border-primary/40 transition-colors"
                >
                  <p className="text-xs font-medium truncate pr-5" title={item.title}>
                    {item.title}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">by {item.addedBy}</p>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-1.5 right-1 w-5 h-5 opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/20 transition-opacity"
                    onClick={() => handleRemoveFromQueue(i)}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}

function LockIcon() {
  return (
    <Tooltip>
      <TooltipTrigger>
        <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
      </TooltipTrigger>
      <TooltipContent>Room is locked</TooltipContent>
    </Tooltip>
  );
}
