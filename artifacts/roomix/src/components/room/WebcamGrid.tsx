import { useEffect, useRef } from "react";
import { useRoomContext } from "@/contexts/RoomContext";

export function WebcamGrid() {
  const { localStream, remoteStreams, state } = useRoomContext();

  const streams = [
    ...(localStream ? [{ id: 'local', stream: localStream, username: 'You', isMuted: false }] : []),
    ...Object.entries(remoteStreams).map(([peerId, stream]) => {
      const user = state?.users.find(u => u.peerId === peerId);
      return {
        id: peerId,
        stream,
        username: user?.username || 'Unknown',
        isMuted: user?.isMuted || false
      };
    })
  ].slice(0, 4); // Max 4 tiles

  if (streams.length === 0) return null;

  return (
    <div className="absolute bottom-24 right-6 flex flex-col gap-3 z-30 pointer-events-none">
      {streams.map((item) => (
        <VideoTile key={item.id} {...item} />
      ))}
    </div>
  );
}

function VideoTile({ stream, username, isMuted, id }: { stream: MediaStream, username: string, isMuted: boolean, id: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative w-48 aspect-video bg-black rounded-lg overflow-hidden border border-border shadow-xl pointer-events-auto">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={id === 'local'} // Mute local video to prevent feedback
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-2 left-2 bg-black/60 px-2 py-0.5 rounded text-[10px] text-white backdrop-blur-sm flex items-center gap-1">
        {username}
        {isMuted && <span className="text-red-400"> (Muted)</span>}
      </div>
    </div>
  );
}
