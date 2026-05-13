declare module "webtorrent" {
  interface TorrentFile {
    name: string;
    length: number;
    path: string;
    select(): void;
    deselect(): void;
    createReadStream(opts?: { start?: number; end?: number }): NodeJS.ReadableStream;
    getBlobURL(cb: (err: Error | null, url: string) => void): void;
    renderTo(elem: HTMLElement | string, opts?: Record<string, unknown>, cb?: (err: Error | null) => void): void;
  }

  interface Torrent {
    infoHash: string;
    name: string;
    ready: boolean;
    progress: number;
    numPeers: number;
    downloadSpeed: number;
    uploadSpeed: number;
    files: TorrentFile[];
    destroyed: boolean;
    on(event: string, cb: (...args: any[]) => void): this;
    once(event: string, cb: (...args: any[]) => void): this;
    destroy(cb?: (err?: Error) => void): void;
  }

  interface Options {
    maxConns?: number;
    path?: string;
    [key: string]: unknown;
  }

  class WebTorrent {
    constructor(opts?: Options);
    destroyed: boolean;
    add(
      magnet: string,
      opts?: Record<string, unknown>,
      cb?: (torrent: Torrent) => void
    ): Torrent;
    get(magnet: string): Torrent | null;
    remove(magnet: string, cb?: (err?: Error) => void): void;
    destroy(cb?: (err?: Error) => void): void;
    on(event: string, cb: (...args: any[]) => void): this;
    once(event: string, cb: (...args: any[]) => void): this;
  }

  export default WebTorrent;
}
