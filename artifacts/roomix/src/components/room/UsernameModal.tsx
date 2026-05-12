import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnimalFace, ANIMALS } from "./AnimalAvatars";
import { cn } from "@/lib/utils";

const FUN_NAMES = ["CozyPanda", "SleepyFox", "ChillyPenguin", "WarmTurtle", "NeonCat", "MidnightOwl"];
const getRandomName = () => `${FUN_NAMES[Math.floor(Math.random() * FUN_NAMES.length)]}${Math.floor(Math.random() * 100)}`;

interface Props {
  onSubmit: (name: string, avatarId: number) => void;
}

export function UsernameModal({ onSubmit }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [avatarId, setAvatarId] = useState(0);

  useEffect(() => {
    const savedName = localStorage.getItem("roomix_username");
    const savedAvatar = localStorage.getItem("roomix_avatar");
    setName(savedName || getRandomName());
    setAvatarId(savedAvatar !== null ? Number(savedAvatar) : Math.floor(Math.random() * 10));
    setOpen(true);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim() || getRandomName();
    localStorage.setItem("roomix_username", trimmed);
    localStorage.setItem("roomix_avatar", String(avatarId));
    setOpen(false);
    onSubmit(trimmed, avatarId);
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md border-border bg-card" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-xl">Join the room</DialogTitle>
          <DialogDescription>Pick an avatar and set your display name.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {/* Avatar grid */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Choose your avatar</Label>
            <div className="grid grid-cols-5 gap-2">
              {ANIMALS.map((animal) => (
                <button
                  key={animal.id}
                  type="button"
                  onClick={() => setAvatarId(animal.id)}
                  className={cn(
                    "flex flex-col items-center gap-1 p-2 rounded-xl border transition-all",
                    avatarId === animal.id
                      ? "border-primary bg-primary/10 scale-105"
                      : "border-border hover:border-primary/50 hover:bg-accent"
                  )}
                >
                  <AnimalFace id={animal.id} size={40} />
                  <span className="text-[10px] text-muted-foreground">{animal.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Name input */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Display name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name..."
              className="bg-background text-base h-11"
              autoFocus
              maxLength={24}
            />
          </div>

          <Button type="submit" className="w-full h-11 text-base no-default-hover-elevate">
            Join Room
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
