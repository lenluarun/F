import { useEffect, useState } from "react";
import { host, keyOf, type Clip } from "../model";
type Info = { src?: string; size?: string; duration?: number; waves?: string };
type Job = { clip: Clip; listeners: Set<() => void> };
const info = new Map<string, Info>(),
  jobs = new Map<string, Job>();
const pending = new Set<string>();
let running = 0,
  scheduled = false;
function schedule() {
  if (scheduled || running >= 2 || !pending.size) return;
  scheduled = true;
  requestIdleCallback(
    () => {
      scheduled = false;
      const key = pending.values().next().value;
      if (!key) return;
      pending.delete(key);
      const job = jobs.get(key)!;
      running++;
      void probe(job.clip)
        .catch(() => ({}))
        .then((result) => {
          running--;
          jobs.delete(key);
          if (info.size >= 512) info.delete(info.keys().next().value!);
          info.set(key, result);
          job.listeners.forEach((notify) => notify());
          schedule();
        });
      schedule();
    },
    { timeout: 80 },
  );
}
async function probe(c: Clip): Promise<Info> {
  if (c.kind === "generator") {
    const cv = document.createElement("canvas");
    cv.width = 160;
    cv.height = 90;
    host.drawPreset(cv.getContext("2d")!, c.name, 160, 90, 1);
    return {
      src: cv.toDataURL(),
      size: "GEN",
      duration: c.name === "Timecode" ? 3600 : undefined,
    };
  }
  if (c.kind === "camera") return { size: "LIVE" };
  const url = host.mediaURL(c);
  if (c.kind === "image") {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.src = url;
    await im.decode();
    const cv = document.createElement("canvas");
    const scale = Math.min(1, 200 / im.naturalWidth, 200 / im.naturalHeight);
    cv.width = Math.max(1, Math.round(im.naturalWidth * scale));
    cv.height = Math.max(1, Math.round(im.naturalHeight * scale));
    cv.getContext("2d")!.drawImage(im, 0, 0, cv.width, cv.height);
    return {
      src: cv.toDataURL(),
      size: im.naturalWidth + "×" + im.naturalHeight,
    };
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
  const [local, set] = useState<{ key: string; result: Info }>();
  const found =
    info.get(key) ?? (local?.key === key ? local.result : undefined);
  useEffect(() => {
    if (!c) return;
    const notify = () => set({ key, result: info.get(key)! });
    if (info.has(key)) {
      notify();
      return;
    }
    let job = jobs.get(key);
    if (!job) {
      job = { clip: c, listeners: new Set() };
      jobs.set(key, job);
      pending.add(key);
      schedule();
    }
    job.listeners.add(notify);
    return () => {
      job.listeners.delete(notify);
      if (!job.listeners.size && pending.delete(key)) jobs.delete(key);
    };
  }, [key]);
  return found || ({} as Info);
}
export function Art({ clip }: { clip: Clip }) {
  const i = useInfo(clip);
  if (clip.thumbnail || i.src)
    return <img draggable={false} alt="" src={clip.thumbnail || i.src} />;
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
