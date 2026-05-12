import { useState, useRef, useEffect } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Hash } from "lucide-react";

export function ChatPanel() {
  const { messages, socket, roomId, username, typingUsers } = useRoomContext();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !socket) return;

    // Handle commands
    if (input.startsWith('/')) {
      const cmd = input.slice(1).toLowerCase();
      if (cmd === 'pause') socket.emit('vote-start', { roomId, action: 'pause' });
      else if (cmd === 'play') socket.emit('media-play', { roomId, timestamp: 0 }); // Note: Need accurate timestamp here ideally
      else if (cmd === 'skip') socket.emit('vote-start', { roomId, action: 'skip' });
      else if (cmd === 'sync') socket.emit('resync-request', { roomId });
    } else {
      socket.emit('send-message', { roomId, message: input.trim() });
    }
    
    setInput("");
    socket.emit('typing-stop', { roomId });
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    if (!socket) return;
    
    socket.emit('typing-start', { roomId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing-stop', { roomId });
    }, 2000);
  };

  return (
    <div className="flex flex-col h-full bg-card border-t border-border">
      <div className="p-3 border-b border-border flex items-center gap-2">
        <Hash className="w-5 h-5 text-muted-foreground" />
        <h3 className="font-medium">Room Chat</h3>
      </div>
      
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4" ref={scrollRef}>
          {messages.map((msg, i) => (
            <div key={i} className={msg.isSystem ? "text-center" : "flex flex-col gap-1"}>
              {msg.isSystem ? (
                <span className="text-xs text-muted-foreground bg-accent/50 px-2 py-1 rounded-md inline-block max-w-fit mx-auto">
                  <span className="font-medium">{msg.username}</span> {msg.message}
                </span>
              ) : (
                <div className="flex flex-col">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-primary">{msg.username}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-sm text-card-foreground leading-relaxed break-words">{msg.message}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>

      <div className="p-4 border-t border-border bg-sidebar/50">
        <form onSubmit={handleSend} className="relative flex items-center">
          <Input 
            value={input}
            onChange={handleTyping}
            placeholder={`Message room...`}
            className="pr-12 bg-background border-border h-11"
          />
          <Button 
            type="submit" 
            size="icon" 
            variant="ghost" 
            className="absolute right-1 w-9 h-9 text-muted-foreground hover:text-primary"
            disabled={!input.trim()}
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
        {typingUsers.length > 0 && (
          <div className="absolute -top-6 left-4 text-xs text-muted-foreground animate-pulse">
            {typingUsers.join(', ')} {typingUsers.length > 1 ? 'are' : 'is'} typing...
          </div>
        )}
      </div>
    </div>
  );
}
