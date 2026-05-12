import { Router } from "express";
import { gunzip } from "zlib";
import { promisify } from "util";
import { logger } from "../lib/logger";

const router = Router();
const gunzipAsync = promisify(gunzip);

function srtToVtt(srt: string): string {
  const vtt = srt
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return "WEBVTT\n\n" + vtt.trim();
}

router.get("/subtitles", async (req, res) => {
  const { q, lang = "eng" } = req.query as { q?: string; lang?: string };
  if (!q) {
    res.status(400).json({ error: "q parameter required" });
    return;
  }

  try {
    const encoded = encodeURIComponent(q);
    const url = `https://rest.opensubtitles.org/search/query-${encoded}/sublanguageid-${lang}`;
    const response = await fetch(url, {
      headers: { "User-Agent": "Roomix v1.0", "X-User-Agent": "Roomix v1.0" },
    });

    if (!response.ok) {
      res.status(502).json({ error: "OpenSubtitles request failed" });
      return;
    }

    const data = (await response.json()) as any[];
    const results = data.slice(0, 8).map((s: any) => ({
      id: s.IDSubtitleFile,
      fileName: s.SubFileName,
      language: s.SubLanguageID,
      downloadLink: s.SubDownloadLink,
      rating: s.SubRating,
      downloads: Number(s.SubDownloadsCnt),
    }));

    res.json(results);
  } catch (err) {
    logger.error({ err }, "Subtitle search error");
    res.status(502).json({ error: "Subtitle search failed" });
  }
});

router.get("/subtitles/vtt", async (req, res) => {
  const { url } = req.query as { url?: string };
  if (!url) {
    res.status(400).json({ error: "url parameter required" });
    return;
  }

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Roomix v1.0" },
    });
    if (!response.ok) {
      res.status(502).json({ error: "Subtitle download failed" });
      return;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    let text: string;

    try {
      const decompressed = await gunzipAsync(buffer);
      text = decompressed.toString("utf-8");
    } catch {
      text = buffer.toString("utf-8");
    }

    const vtt = srtToVtt(text);
    res.setHeader("Content-Type", "text/vtt; charset=utf-8");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(vtt);
  } catch (err) {
    logger.error({ err }, "Subtitle VTT conversion error");
    res.status(502).json({ error: "Subtitle conversion failed" });
  }
});

export default router;
