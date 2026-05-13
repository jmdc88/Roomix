import { Router } from "express";
import path from "node:path";
import { logger } from "../lib/logger";

const router = Router();

// HTTP-accessible public trackers (no UDP needed — Replit allows outbound HTTPS/HTTP)
const PUBLIC_HTTP_TRACKERS = [
  "http://tracker.opentrackr.org:1337/announce",
  "http://tracker.openbittorrent.com:80/announce",
  "http://open.tracker.cl:1337/announce",
  "http://tracker.torrent.eu.org:451/announce",
  "http://tracker4.itzmx.com:2710/announce",
  "https://tracker.gbitt.info/announce",
  "https://tracker.tamersunion.org:443/announce",
  "https://trackme.rollo.me/announce",
  "https://tracker2.dler.org:80/announce",
];

let WebTorrentClass: any;
let wtClient: any;

async function getClient(): Promise<any> {
  if (!WebTorrentClass) {
    const mod = await import("webtorrent");
    WebTorrentClass = mod.default ?? mod;
  }

  if (!wtClient || wtClient.destroyed) {
    wtClient = new WebTorrentClass({
      maxConns: 100,
      // Disable DHT — it uses UDP which Replit blocks outbound
      dht: false,
      // Disable WebRTC — browser-only feature, wastes resources on server
      webRTC: false,
      // Keep TCP tracker (HTTP-based) enabled — this works in Replit
      tracker: {
        announce: PUBLIC_HTTP_TRACKERS,
      },
    });

    wtClient.on("error", (err: Error) => {
      logger.error({ err }, "WebTorrent client error");
    });

    logger.info("WebTorrent server client started (HTTP trackers, no DHT/WebRTC)");
  }

  return wtClient;
}

const EXTS = /\.(mp4|mkv|webm|mov|avi|m4v|ogv|ogg|mpg|mpeg|ts|flv)$/i;
const MIME: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
  ".mov": "video/quicktime",
  ".m4v": "video/mp4",
  ".ogv": "video/ogg",
  ".ogg": "video/ogg",
  ".mpg": "video/mpeg",
  ".mpeg": "video/mpeg",
  ".ts": "video/mp2t",
  ".flv": "video/x-flv",
};

function getMime(filename: string): string {
  return MIME[path.extname(filename).toLowerCase()] ?? "video/mp4";
}

function getBestFile(torrent: any): any {
  const videos: any[] = torrent.files.filter((f: any) => EXTS.test(f.name));
  const pool: any[] = videos.length > 0 ? videos : torrent.files;
  return pool.reduce((a: any, b: any) => (a.length > b.length ? a : b));
}

// One Promise per inflight magnet so we don't double-add
const pending = new Map<string, Promise<any>>();

async function ensureTorrent(magnet: string, client: any, timeoutMs = 90_000): Promise<any> {
  const existing = client.get(magnet);
  if (existing?.ready) return existing;
  if (pending.has(magnet)) return pending.get(magnet)!;

  const p = new Promise<any>((resolve, reject) => {
    // Inject HTTP trackers alongside any in the magnet link
    const opts = {
      path: "/tmp/roomix-stream",
      announce: PUBLIC_HTTP_TRACKERS,
    };

    const t = client.add(magnet, opts, (torrent: any) => {
      pending.delete(magnet);
      logger.info({ name: torrent.name, peers: torrent.numPeers }, "Torrent ready");
      resolve(torrent);
    });

    t.on("error", (err: Error) => {
      pending.delete(magnet);
      logger.warn({ err }, "Torrent error");
      reject(err);
    });

    // Progress logging
    let lastPeers = -1;
    const statsInterval = setInterval(() => {
      if (!t || t.destroyed) { clearInterval(statsInterval); return; }
      if (t.numPeers !== lastPeers) {
        lastPeers = t.numPeers;
        logger.info({ peers: t.numPeers, progress: (t.progress * 100).toFixed(1) + "%" }, "Torrent stats");
      }
    }, 5000);
    t.once("ready", () => clearInterval(statsInterval));

    const timer = setTimeout(() => {
      clearInterval(statsInterval);
      if (!t.ready) {
        pending.delete(magnet);
        reject(new Error(`No peers found after ${timeoutMs / 1000}s. The torrent may not be actively seeded.`));
      }
    }, timeoutMs);

    t.once("ready", () => clearTimeout(timer));
  });

  pending.set(magnet, p);
  return p;
}

// ── GET /api/stream/status?magnet=… ─────────────────────────────────────────
router.get("/stream/status", async (req, res): Promise<void> => {
  const magnet = req.query["magnet"] as string | undefined;
  if (!magnet) {
    res.status(400).json({ error: "magnet is required" });
    return;
  }

  try {
    const client = await getClient();
    const existing = client.get(magnet);

    if (!existing) {
      // Kick off loading in background
      ensureTorrent(magnet, client).catch((err) => {
        logger.warn({ err }, "Background torrent load failed");
      });
      res.json({ status: "loading", progress: 0, peers: 0, name: null, fileName: null });
      return;
    }

    const file = existing.ready ? getBestFile(existing) : null;
    res.json({
      status: existing.ready ? "ready" : "loading",
      progress: existing.progress ?? 0,
      peers: existing.numPeers ?? 0,
      downloadSpeed: existing.downloadSpeed ?? 0,
      name: existing.name ?? null,
      fileName: file?.name ?? null,
      fileSize: file?.length ?? null,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/stream?magnet=… ─────────────────────────────────────────────────
router.get("/stream", async (req, res): Promise<void> => {
  const magnet = req.query["magnet"] as string | undefined;
  if (!magnet) {
    res.status(400).json({ error: "magnet is required" });
    return;
  }

  let torrent: any;
  try {
    const client = await getClient();
    torrent = await ensureTorrent(magnet, client);
  } catch (err: any) {
    logger.warn({ err }, "Stream: torrent failed");
    res.status(504).json({ error: err.message ?? "Could not connect to torrent" });
    return;
  }

  const file = getBestFile(torrent);
  if (!file) {
    res.status(404).json({ error: "No playable video file found in torrent" });
    return;
  }

  const total: number = file.length;
  const mime = getMime(file.name as string);
  const rangeHeader = req.headers.range;

  logger.info({ name: torrent.name, file: file.name, total, mime, peers: torrent.numPeers }, "Stream: serving");

  res.setHeader("Content-Type", mime);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Torrent-File", encodeURIComponent(file.name as string));
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (rangeHeader) {
    const [rawStart, rawEnd] = rangeHeader.replace(/bytes=/, "").split("-");
    const start = parseInt(rawStart, 10);
    const end = rawEnd
      ? Math.min(parseInt(rawEnd, 10), total - 1)
      : Math.min(start + 4 * 1024 * 1024 - 1, total - 1);
    const length = end - start + 1;

    res.status(206);
    res.setHeader("Content-Length", length);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);

    const stream = file.createReadStream({ start, end });
    stream.pipe(res);
    req.on("close", () => { try { stream.destroy(); } catch {} });
  } else {
    res.status(200);
    res.setHeader("Content-Length", total);

    const stream = file.createReadStream();
    stream.pipe(res);
    req.on("close", () => { try { stream.destroy(); } catch {} });
  }
});

export default router;
