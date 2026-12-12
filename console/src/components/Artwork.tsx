import { useEffect, useState } from "react";
import { host, keyOf, type Clip, useDesk } from "../model";
type Info = { src?: string; size?: string; duration?: number; waves?: string };
const info = new Map<string, Info>(),
  jobs = new Map<string, Promise<Info>>();
async function probe(c: Clip): Promise<Info> {
  if (c.kind === "generator")
    return {
      src: host.snapshot().thumbs[c.name],
      size: "GEN",
      duration: c.name === "Timecode" ? 3600 : undefined,
    };
  if (c.kind === "camera") return { size: "LIVE" };
  const url = host.mediaURL(c);
  if (c.kind === "image") {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.src = url;
    await im.decode();
    return { src: url, size: im.naturalWidth + "×" + im.naturalHeight };
  }
  const m = document.createElement(c.kind);
  m.crossOrigin = "anonymous";
  m.preload = "auto";
  m.muted = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("metadata timeout")), 9000);
      m.onloadeddata = () => {
        clearTimeout(timer);
        resolve();
      };
      m.onerror = () => {
        clearTimeout(timer);
        reject(Error("codec unavailable"));
      };
      m.src = url;
    });
    const result: Info = {
      duration: Number.isFinite(m.duration) ? m.duration : undefined,
    };
    if (m instanceof HTMLVideoElement) {
      const cv = document.createElement("canvas");
      cv.width = 200;
      cv.height = 112;
      cv.getContext("2d")!.drawImage(m, 0, 0, 200, 112);
      result.src = cv.toDataURL();
      result.size = m.videoWidth + "×" + m.videoHeight;
    } else if (c.name.toLowerCase().endsWith(".wav")) {
      const r = await fetch(url, { headers: { Range: "bytes=0-352843" } });
      if (r.status === 206) {
        const bytes = await r.arrayBuffer(),
          v = new DataView(bytes);
        let off = 12,
          channels = 0,
          bits = 0,
          pcm = false;
        while (off + 8 <= v.byteLength) {
          const tag = String.fromCharCode(...new Uint8Array(bytes, off, 4)),
            n = v.getUint32(off + 4, true);
          if (tag === "fmt " && off + 24 <= v.byteLength) {
            pcm = v.getUint16(off + 8, true) === 1;
            channels = v.getUint16(off + 10, true);
            bits = v.getUint16(off + 22, true);
          }
          if (tag === "data" && pcm && channels && bits === 16) {
            const start = off + 8,
              count = Math.floor(
                Math.min(n, v.byteLength - start) / (channels * 2),
              );
            let d = "";
            for (let x = 0; x < 100; x++) {
              let peak = 0;
              for (
                let i = Math.floor((x * count) / 100);
                i < Math.floor(((x + 1) * count) / 100);
                i += 3
              )
                peak = Math.max(
                  peak,
                  Math.abs(v.getInt16(start + i * channels * 2, true)) / 32768,
                );
              const y = Math.max(0.5, peak * 25);
              d += "M" + x + " " + (25 - y) + "v" + 2 * y;
            }
            result.waves = d;
            break;
          }
          off += 8 + n + (n % 2);
        }
      }
    }
    return result;
  } finally {
    m.onloadeddata = null;
    m.onerror = null;
    m.removeAttribute("src");
    m.load();
  }
}
export function useInfo(c?: Clip | null) {
  const key = c ? keyOf(c) : "";
  const [, set] = useState(0);
  useEffect(() => {
    if (!c || info.has(key)) return;
    let active = true;
    let p = jobs.get(key);
    if (!p) {
      p = probe(c).catch(() => ({}));
      jobs.set(key, p);
    }
    void p.then((v) => {
      info.set(key, v);
      jobs.delete(key);
      if (active) set((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, [key]);
  return (key && info.get(key)) || ({} as Info);
}
export function Art({ clip }: { clip: Clip }) {
  const i = useInfo(clip),
    thumb = useDesk((s) => s.snap.thumbs[clip.name]);
  if (clip.thumbnail || i.src || thumb)
    return (
      <img draggable={false} alt="" src={clip.thumbnail || i.src || thumb} />
    );
  if (i.waves)
    return (
      <svg
        className="wave"
        viewBox="0 0 100 50"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={i.waves} fill="none" stroke="currentColor" strokeWidth=".9" />
      </svg>
    );
  return (
    <span className="typeIcon">
      {clip.kind === "audio" ? "♫" : clip.kind === "camera" ? "◉" : "▷"}
    </span>
  );
}
export function Tag({ clip }: { clip: Clip }) {
  const i = useInfo(clip);
  return (
    <small className="badge">
      {clip.kind === "generator"
        ? "GEN"
        : clip.kind === "audio"
          ? "AUD"
          : i.size || clip.kind.toUpperCase()}
    </small>
  );
}
