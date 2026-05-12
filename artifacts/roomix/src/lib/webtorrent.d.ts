declare module 'webtorrent' {
  interface TorrentFile {
    name: string;
    renderTo(element: HTMLVideoElement | string, callback?: (err: Error | null, element: Element) => void): void;
    getBlobURL(callback: (err: Error | null, url: string) => void): void;
  }
  interface Torrent {
    files: TorrentFile[];
    on(event: string, callback: (...args: any[]) => void): this;
  }
  class WebTorrent {
    constructor(opts?: object);
    add(torrentId: string, callback?: (torrent: Torrent) => void): Torrent;
    remove(torrentId: string, callback?: (err: Error | null) => void): void;
    destroy(callback?: (err: Error | null) => void): void;
  }
  export default WebTorrent;
}
