import { useState, useRef, useEffect } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Send, Smile } from "lucide-react";

const EMOJIS = [
  "😀","😂","😍","😭","🥹","😎","🤔","😤",
  "🔥","❤️","💯","👍","👎","👀","🎉","💀",
  "🤣","🙏","😱","🤯","🫶","🎬","🍿","🎵",
  "😅","🥶","🥵","😴","🤢","😈","🤷","😬",
  "🫡","🤫","🥳","😤","💪","👏","🫠","✨",
  "🎮","📺","🎥","🎭","🎶","⚡","💫","🌙",
];

export function ChatPanel() {
  const { messages, socket, roomId, typingUsers } = useRoomContext();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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

  const insertEmoji = (emoji: string) => {
    setInput((prev) => prev + emoji);
    inputRef.current?.focus();
  };

  return (
    <div className="flex flex-col h-full bg-card border-t border-border">
      <div className="px-3 py-2 border-b border-border flex items-center gap-2 shrink-0">
        <span className="font-medium text-sm">Chat</span>
        <span className="text-[10px] text-muted-foreground ml-auto opacity-60">
          /pause · /skip · /sync
        </span>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-4 py-3 space-y-3">
          {messages.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">
              Say hello to the room!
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

      <div className="p-3 border-t border-border bg-sidebar/50 shrink-0">
        {typingUsers.length > 0 && (
          <div className="text-[10px] text-muted-foreground animate-pulse mb-1.5">
            {typingUsers.join(", ")} {typingUsers.length > 1 ? "are" : "is"} typing...
          </div>
        )}
        <form onSubmit={handleSend} className="flex items-center gap-1.5">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="w-8 h-8 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <Smile className="w-4 h-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="start"
              className="w-72 p-2 bg-popover border-border"
            >
              <div className="grid grid-cols-8 gap-1">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => insertEmoji(emoji)}
                    className="text-xl w-8 h-8 flex items-center justify-center rounded hover:bg-accent transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          <Input
            ref={inputRef}
            value={input}
            onChange={handleTyping}
            placeholder="Message room..."
            className="flex-1 bg-background border-border h-9 text-sm"
          />
          <Button
            type="submit"
            size="icon"
            variant="ghost"
            className="w-8 h-8 shrink-0 text-muted-foreground hover:text-primary"
            disabled={!input.trim()}
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
