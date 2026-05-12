import { useRoomContext } from "@/contexts/RoomContext";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { motion, AnimatePresence } from "framer-motion";

export function VoteModal() {
  const { voteState, socket, roomId } = useRoomContext();

  if (!voteState || !socket) return null;

  const handleVote = (vote: 'yes' | 'no') => {
    socket.emit('vote-cast', { roomId, vote });
  };

  const actionText = {
    pause: "Pause media?",
    skip: "Skip current media?",
    sync: "Resync players?"
  }[voteState.action] || "Vote started";

  const totalVotesCast = voteState.yes + voteState.no;
  const progress = totalVotesCast > 0 ? (voteState.yes / totalVotesCast) * 100 : 50;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0, y: -50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="fixed top-24 left-1/2 -translate-x-1/2 z-50 w-80 bg-card border border-primary/30 rounded-xl shadow-2xl overflow-hidden backdrop-blur-xl"
      >
        <div className="p-4">
          <h3 className="text-lg font-bold text-center mb-1">{actionText}</h3>
          <p className="text-xs text-center text-muted-foreground mb-4">
            {voteState.timeLeft} seconds remaining
          </p>

          <div className="flex gap-2 mb-4">
            <Button 
              variant="outline" 
              className="flex-1 border-green-500/30 hover:bg-green-500/10 text-green-500 no-default-hover-elevate"
              onClick={() => handleVote('yes')}
            >
              Yes ({voteState.yes})
            </Button>
            <Button 
              variant="outline" 
              className="flex-1 border-red-500/30 hover:bg-red-500/10 text-red-500 no-default-hover-elevate"
              onClick={() => handleVote('no')}
            >
              No ({voteState.no})
            </Button>
          </div>

          <Progress value={progress} className="h-2" />
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
