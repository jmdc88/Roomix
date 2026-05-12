import { useState } from "react";
import { useRoomContext } from "@/contexts/RoomContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, ListMusic, Trash2, HelpCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function QueuePanel() {
  const { state, socket, roomId } = useRoomContext();
  const [url, setUrl] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !socket) return;
    
    // Very basic title inference
    const title = url.startsWith('magnet:') ? 'Magnet Torrent' : url.split('/').pop() || 'Video Link';
    
    socket.emit('add-to-queue', { roomId, url: url.trim(), title });
    setUrl("");
  };

  const handleRemove = (index: number) => {
    if (!socket) return;
    socket.emit('remove-from-queue', { roomId, index });
  };

  return (
    <div className="w-72 border-l border-border bg-sidebar flex flex-col h-full shrink-0">
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ListMusic className="w-5 h-5" />
            <h2 className="font-semibold text-lg">Queue</h2>
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="w-6 h-6 text-muted-foreground">
                <HelpCircle className="w-4 h-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 text-sm bg-card border-border">
              <p className="font-medium mb-1">Supported Formats:</p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                <li>Direct links (.mp4, .webm)</li>
                <li>Magnet URI links (streams automatically)</li>
              </ul>
            </PopoverContent>
          </Popover>
        </div>
        
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input 
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste URL or magnet..."
            className="flex-1 bg-background text-xs h-9"
          />
          <Button type="submit" size="icon" className="h-9 w-9 shrink-0 no-default-hover-elevate">
            <Plus className="w-4 h-4" />
          </Button>
        </form>
      </div>

      <ScrollArea className="flex-1 p-3">
        {state?.currentMedia && (
          <div className="mb-6">
            <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-2 px-1">
              Now Playing
            </div>
            <div className="bg-primary/10 border border-primary/20 rounded-md p-3">
              <p className="text-sm font-medium text-primary truncate" title={state.currentMedia}>
                {state.currentMedia.startsWith('magnet:') ? 'Magnet Stream' : state.currentMedia.split('/').pop()}
              </p>
            </div>
          </div>
        )}

        <div>
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">
            Up Next
          </div>
          {(!state?.queue || state.queue.length === 0) ? (
            <div className="text-center text-sm text-muted-foreground py-8 px-4 border border-dashed border-border rounded-md">
              Queue is empty
            </div>
          ) : (
            <div className="space-y-2">
              {state.queue.map((item, i) => (
                <div key={i} className="group relative bg-background border border-border rounded-md p-3 hover:border-primary/50 transition-colors">
                  <p className="text-sm font-medium truncate pr-6" title={item.title}>{item.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">Added by {item.addedBy}</p>
                  
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-2 right-2 w-6 h-6 opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/20 transition-opacity"
                    onClick={() => handleRemove(i)}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
