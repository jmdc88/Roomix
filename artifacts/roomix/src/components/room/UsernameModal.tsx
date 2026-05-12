import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const FUN_NAMES = ["CozyPanda", "SleepyFox", "ChillyPenguin", "WarmTurtle", "NeonCat", "MidnightOwl"];
const getRandomName = () => `${FUN_NAMES[Math.floor(Math.random() * FUN_NAMES.length)]}${Math.floor(Math.random() * 100)}`;

export function UsernameModal({ onSubmit }: { onSubmit: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("roomix_username");
    if (!saved) {
      setName(getRandomName());
      setOpen(true);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    localStorage.setItem("roomix_username", name.trim());
    setOpen(false);
    onSubmit(name.trim());
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md border-border bg-card">
        <DialogHeader>
          <DialogTitle className="text-xl">What should we call you?</DialogTitle>
          <DialogDescription>
            Choose a display name for this session.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <Input 
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Display Name"
            className="bg-background text-lg h-12"
            autoFocus
          />
          <Button type="submit" className="w-full h-12 text-lg no-default-hover-elevate">
            Join Room
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
