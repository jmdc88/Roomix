import { useState, useRef, useEffect } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send } from "lucide-react";

export function ChatPanel() {
  const { messages, socket, roomId, username, typingUsers } = useRoomContext();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !socket) return;

    if (input.startsWith("/")) {
      const cmd = input.slice(1).toLowerCase().trim();
      if (cmd === "pause") socket.emit("vote-start", { roomId, action: "pause" });
      else if (cmd === "play") socket.emit("media-play", { roomId, timestamp: 0 });
      else if (cmd === "skip") socket.emit("media-skip", { roomId });
      else if (cmd === "sync") socket.emit("resync-request", { roomId });
    } else {
      socket.emit("send-message", { roomId, message: input.trim() });
    }

    setInput("");
    socket.emit("typing-stop", { roomId });
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    if (!socket) return;
    socket.emit("typing-start", { roomId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing-stop", { roomId });
    }, 2000);
  };

  return (
    <div className="flex flex-col h-full bg-card border-t border-border">
      <div className="p-3 border-b border-border flex items-center gap-2 shrink-0">
        <span className="text-base">💬</span>
        <h3 className="font-medium text-sm">Room Chat</h3>
        <span className="text-[10px] text-muted-foreground ml-auto">
          /pause · /skip · /sync
        </span>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-4 py-3 space-y-3">
          {messages.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">
              👋 Say hello to the room!
            </p>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={msg.isSystem ? "text-center" : "flex flex-col gap-0.5"}>
              {msg.isSystem ? (
                <span className="text-xs text-muted-foreground bg-accent/40 px-2 py-0.5 rounded-md inline-block max-w-fit mx-auto">
                  {msg.message}
                </span>
              ) : (
                <div className="flex flex-col">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-primary">{msg.username}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-card-foreground leading-relaxed break-words">
                    {msg.message}
                  </p>
                </div>
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <div className="p-3 border-t border-border bg-sidebar/50 shrink-0 relative">
        {typingUsers.length > 0 && (
          <div className="text-[10px] text-muted-foreground animate-pulse mb-1.5">
            ✏️ {typingUsers.join(", ")} {typingUsers.length > 1 ? "are" : "is"} typing...
          </div>
        )}
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <Input
            value={input}
            onChange={handleTyping}
            placeholder="Message room... (or /skip, /sync)"
            className="flex-1 bg-background border-border h-9 text-sm"
          />
          <Button
            type="submit"
            size="icon"
            variant="ghost"
            className="w-9 h-9 shrink-0 text-muted-foreground hover:text-primary"
            disabled={!input.trim()}
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
