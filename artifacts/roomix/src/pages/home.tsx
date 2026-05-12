import { useLocation } from "wouter";
import { useCreateRoom } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Loader2, Play, Sun, Moon } from "lucide-react";
import { motion } from "framer-motion";
import { useTheme } from "@/contexts/ThemeContext";

export default function Home() {
  const [, setLocation] = useLocation();
  const createRoom = useCreateRoom();
  const { theme, toggleTheme } = useTheme();

  const handleCreateRoom = () => {
    createRoom.mutate(
      { data: {} },
      {
        onSuccess: (room) => {
          setLocation(`/room/${room.id}`);
        },
      }
    );
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-background relative overflow-hidden">
      {/* Theme toggle */}
      <div className="absolute top-4 right-4">
        <Button variant="ghost" size="icon" onClick={toggleTheme} className="text-muted-foreground hover:text-foreground">
          {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </Button>
      </div>

      {/* Background ambient light */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-purple-500/10 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="z-10 flex flex-col items-center text-center px-4 max-w-3xl"
      >
        <div className="flex items-center space-x-1 mb-12 select-none">
          <span className="text-3xl font-bold tracking-tight">roo</span>
          <div className="bg-gradient px-2 py-1 rounded-xl">
            <span className="text-3xl font-bold tracking-tight text-white">mix</span>
          </div>
        </div>

        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-tight">
          Watch together. <br className="hidden md:block" />
          <span className="text-muted-foreground">Hang out together.</span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-xl">
          Create a private room, invite friends, and sync media instantly.
        </p>

        <div className="flex flex-col items-center gap-4">
          <Button
            size="lg"
            className="rounded-full px-8 h-14 text-lg bg-foreground text-background hover:opacity-90 transition-all font-medium border-0 no-default-hover-elevate"
            onClick={handleCreateRoom}
            disabled={createRoom.isPending}
          >
            {createRoom.isPending ? (
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            ) : (
              <Play className="w-5 h-5 mr-2 fill-current" />
            )}
            Create Room
          </Button>
          <span className="text-sm text-muted-foreground font-medium">No account required.</span>
        </div>

        <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8 text-left border-t border-border/50 pt-12 w-full max-w-4xl">
          <div className="space-y-2">
            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium mb-4">1</div>
            <h3 className="font-medium">Create a room</h3>
            <p className="text-sm text-muted-foreground">One click to start a private session.</p>
          </div>
          <div className="space-y-2">
            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium mb-4">2</div>
            <h3 className="font-medium">Share the invite link</h3>
            <p className="text-sm text-muted-foreground">Send the URL to your friends to join instantly.</p>
          </div>
          <div className="space-y-2">
            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium mb-4">3</div>
            <h3 className="font-medium">Paste a magnet link or video URL and watch</h3>
            <p className="text-sm text-muted-foreground">Syncs perfectly for everyone in the room.</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
