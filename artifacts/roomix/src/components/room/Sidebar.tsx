import { useRoomContext } from "@/contexts/RoomContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Mic, MicOff, Video, VideoOff, Crown, Copy, Check, Settings, UserMinus, ShieldAlert, Key, Unlock } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function Sidebar() {
  const { state, socket, roomId } = useRoomContext();
  const [copied, setCopied] = useState(false);

  const copyInvite = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isLocalHost = socket?.id === state?.hostId;

  const handleControlModeChange = (mode: 'host' | 'shared' | 'vote') => {
    if (!socket) return;
    socket.emit('set-control-mode', { roomId, mode });
  };

  const handleLockToggle = (locked: boolean) => {
    if (!socket) return;
    socket.emit('lock-room', { roomId, locked });
  };

  const handleKickUser = (userId: string) => {
    if (!socket) return;
    socket.emit('kick-user', { roomId, userId });
  };

  const handleMuteUser = (userId: string) => {
    if (!socket) return;
    socket.emit('mute-user', { roomId, userId });
  };

  const handleTransferHost = (userId: string) => {
    if (!socket) return;
    socket.emit('transfer-host', { roomId, userId });
  };

  return (
    <div className="w-64 border-r border-border bg-sidebar flex flex-col h-full shrink-0 relative z-10">
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-lg truncate pr-2">
            {state?.room?.name || "Room"}
          </h2>
          {isLocalHost && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="w-8 h-8 shrink-0 text-muted-foreground hover:text-foreground">
                  <Settings className="w-4 h-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 bg-card border-border p-4">
                <h4 className="font-medium text-sm mb-4 flex items-center gap-2">
                  <Crown className="w-4 h-4 text-yellow-500" />
                  Host Controls
                </h4>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Control Mode</Label>
                    <Select value={state?.controlMode} onValueChange={handleControlModeChange}>
                      <SelectTrigger className="h-9">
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
                    <div className="space-y-0.5">
                      <Label className="text-xs text-muted-foreground">Room Lock</Label>
                      <p className="text-[10px] text-muted-foreground">Prevent new users</p>
                    </div>
                    <Switch checked={state?.isLocked} onCheckedChange={handleLockToggle} />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>
        <Button 
          variant="secondary" 
          className="w-full justify-between bg-background border border-border hover:bg-background/80 no-default-hover-elevate text-muted-foreground"
          onClick={copyInvite}
        >
          <span className="truncate mr-2 text-xs">{window.location.href.replace(/^https?:\/\//, '')}</span>
          {copied ? <Check className="w-4 h-4 text-green-500 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
        </Button>
      </div>

      <ScrollArea className="flex-1 p-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 px-2 flex justify-between items-center">
            <span>Online — {state?.users.length || 0}</span>
            {state?.isLocked && <LockIcon />}
          </div>
          {state?.users.map((user) => (
            <div 
              key={user.id} 
              className="flex items-center justify-between p-2 rounded-md hover:bg-accent group transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="w-8 h-8 border border-border">
                  <AvatarFallback className="bg-primary/20 text-primary text-xs">
                    {user.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium truncate">{user.username}</span>
                    {user.id === state.hostId && (
                      <Tooltip>
                        <TooltipTrigger>
                          <Crown className="w-3.5 h-3.5 text-yellow-500" />
                        </TooltipTrigger>
                        <TooltipContent>Host</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-1 text-muted-foreground shrink-0">
                {user.isMuted ? <MicOff className="w-3.5 h-3.5 text-red-400" /> : <Mic className="w-3.5 h-3.5" />}
                {user.isCameraOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5 opacity-50" />}
                
                {isLocalHost && user.id !== socket?.id && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="w-6 h-6 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Settings className="w-3.5 h-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                      <DropdownMenuItem onClick={() => handleMuteUser(user.id)}>
                        <MicOff className="w-4 h-4 mr-2" /> Mute User
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleTransferHost(user.id)}>
                        <Crown className="w-4 h-4 mr-2 text-yellow-500" /> Make Host
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleKickUser(user.id)} className="text-destructive focus:bg-destructive/10">
                        <UserMinus className="w-4 h-4 mr-2" /> Kick User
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
