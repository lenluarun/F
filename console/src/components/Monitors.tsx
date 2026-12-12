import { useEffect, useRef, useState } from "react";
import { host, useDesk, keyOf, tc, type Clip } from "../model";
import { Meter } from "./Transport";
import { useInfo } from "./Artwork";
export const cueHead = { time: 0, seek: (_t: number) => {} };
export function Monitors() {
  const s = useDesk((x) => x.snap),
    clip = s.selected,
    id = clip ? keyOf(clip) : "",
    info = useInfo(clip);
  const pg = useRef<HTMLCanvasElement>(null),
    pv = useRef<HTMLCanvasElement>(null),
    timeRef = useRef<HTMLSpanElement>(null),
    position = useRef<HTMLInputElement>(null),
    scrub = useRef<HTMLInputElement>(null);
  const [grid, setGrid] = useState(false),
    [playing, setPlaying] = useState(true),
    control = useRef({ playing, volume: s.cueVolume });
  control.current = { playing, volume: s.cueVolume };
  useEffect(() => {
    let raf = 0,
      last = performance.now(),
      next = last,
      previewStamp = -1,
      phase = 0,
      media: HTMLMediaElement | HTMLImageElement | undefined;
    const gc = pg.current!.getContext("2d")!,
      pc = pv.current!.getContext("2d")!;
    if (clip && ["image", "audio", "video"].includes(clip.kind)) {
      media =
        clip.kind === "image"
          ? new Image()
          : document.createElement(clip.kind as "audio" | "video");
      media.crossOrigin = "anonymous";
      if (media instanceof HTMLMediaElement) {
        media.muted = true;
        media.loop = true;
      }
      media.src = host.mediaURL(clip);
    }
    cueHead.seek = (t) => {
      phase = Math.max(0, t);
      if (media instanceof HTMLMediaElement && Number.isFinite(media.duration))
        media.currentTime = Math.min(phase, media.duration);
    };
    let release: (() => void) | undefined;
    let wasPlaying: boolean | undefined;
    const draw = (t: number) => {
      const settings = host.runtime.monitor;
      const interval = 1000 / (settings?.fps || 24);
      if (t + 0.8 < next) {
        raf = requestAnimationFrame(draw);
        return;
      }
      next += (1 + Math.floor((t + 0.8 - next) / interval)) * interval;
      const visible = !settings?.off?.includes(0);
      const preview = visible && settings?.monitor !== "Program";
      const width = settings?.quality || 320;
      for (const ctx of [gc, pc])
        if (ctx.canvas.width !== width) {
          previewStamp = -1;
          ctx.canvas.width = width;
          ctx.canvas.height = (width * 9) / 16;
          ctx.setTransform(width / 320, 0, 0, width / 320, 0, 0);
        }
      if (visible && settings?.monitor !== "Preview")
        gc.drawImage(host.program, 0, 0, 320, 180);
      const elapsed = (t - last) / 1000;
      last = t;
      if (control.current.playing) phase += elapsed;
      const stamp = clip?.name === "Timecode" ? Math.floor(phase) : phase;
      if (preview && (clip?.kind !== "generator" || stamp !== previewStamp)) {
        pc.fillStyle = "#060910";
        pc.fillRect(0, 0, 320, 180);
        if (clip?.kind === "generator") {
          host.drawPreset(pc, clip.name, 320, 180, phase);
          previewStamp = stamp;
        }
      }
      if (media instanceof HTMLMediaElement) {
        if (control.current.volume > 0 && !release)
          release = host.routePreview(media);
        const volume = control.current.volume;
        if (media.volume !== volume) media.volume = volume;
        if (media.muted !== (volume === 0)) media.muted = volume === 0;
        const shouldPlay = control.current.playing && (preview || volume > 0);
        if (wasPlaying !== shouldPlay) {
          wasPlaying = shouldPlay;
          if (wasPlaying) void media.play().catch(() => {});
          else media.pause();
        }
        if (
          media.readyState >= 1 &&
          (media.currentTime < (clip?.inPoint || 0) ||
            (clip?.outPoint && media.currentTime >= clip.outPoint))
        )
          media.currentTime = clip?.inPoint || 0;
        phase = media.currentTime;
      }
      const camera =
        preview && clip?.kind === "camera"
          ? host.runtime.tracks.get(
              useDesk.getState().snap.show.layers[useDesk.getState().snap.li],
            )?.now.el
          : null;
      const source = camera instanceof HTMLVideoElement ? camera : media;
      const w =
        source instanceof HTMLVideoElement
          ? source.videoWidth
          : source instanceof HTMLImageElement
            ? source.naturalWidth
            : 0;
      const h =
        source instanceof HTMLVideoElement
          ? source.videoHeight
          : source instanceof HTMLImageElement
            ? source.naturalHeight
            : 0;
      if (
        preview &&
        w &&
        h &&
        (source instanceof HTMLImageElement ||
          source instanceof HTMLVideoElement)
      ) {
        const z = (settings?.fit === "Fill" ? Math.max : Math.min)(
          320 / w,
          180 / h,
        );
        if (settings?.fit === "Stretch") pc.drawImage(source, 0, 0, 320, 180);
        else
          pc.drawImage(
            source,
            (320 - w * z) / 2,
            (180 - h * z) / 2,
            w * z,
            h * z,
          );
      }
      if (preview && clip?.kind === "audio") {
        pc.fillStyle = "#5ce7e2";
        pc.font = "16px monospace";
        pc.textAlign = "center";
        pc.fillText(tc(phase), 160, 95);
      }
      cueHead.time = phase;
      if (position.current && !position.current.matches(":focus"))
        position.current.value = phase.toFixed(2);
      if (scrub.current && document.activeElement !== scrub.current)
        scrub.current.value = String(
          phase % (Number(scrub.current.max) || 3600),
        );
      const tr = [...host.runtime.tracks.values()].at(-1);
      if (timeRef.current)
        timeRef.current.textContent = tc(
          tr?.now.el instanceof HTMLMediaElement
            ? tr.now.el.currentTime
            : tr?.now.phase || 0,
        );
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      release?.();
      cancelAnimationFrame(raf);
      cueHead.seek = () => {};
      if (media instanceof HTMLMediaElement) {
        media.pause();
        media.removeAttribute("src");
        media.load();
      } else media?.removeAttribute("src");
    };
  }, [id]);
  const duration = info.duration || 3600;
  return (
    <section className="monitors">
      <div className="monTitle">
        <b>Program monitor</b>
        <span>Composition</span>
        <button
          aria-label="Toggle alignment grid"
          aria-pressed={grid}
          onClick={() => setGrid(!grid)}
        >
          ⊞
        </button>
      </div>
      <div
        className="monitorPic"
        onDoubleClick={(e) => {
          if (document.fullscreenElement) void document.exitFullscreen();
          else
            void e.currentTarget.querySelector(".screen")?.requestFullscreen();
        }}
      >
        <Meter vertical side={0} />
        <div className={"screen " + (grid ? "gridOn" : "")}>
          <canvas width="320" height="180" ref={pg} />
          <span ref={timeRef} className="tc" />
        </div>
        <Meter vertical side={1} />
      </div>
      <div className="readout">
        <span>
          {s.show.width}×{(s.show.width * 9) / 16}
        </span>
        <button onClick={() => host.command("output")}>
          {s.output ? "Close output" : "Open output ↗"}
        </button>
      </div>
      <div className="monTitle">
        <b>Preview monitor</b>
        <span>{clip?.name || "Empty slot"}</span>
      </div>
      <div
        className="monitorPic"
        onDoubleClick={(e) => {
          if (document.fullscreenElement) void document.exitFullscreen();
          else
            void e.currentTarget.querySelector(".screen")?.requestFullscreen();
        }}
      >
        <div className="screen">
          <canvas width="320" height="180" ref={pv} />
        </div>
      </div>
      <div className="readout">
        <button
          aria-label="Play or pause preview"
          onClick={() => setPlaying(!playing)}
        >
          {playing ? "Ⅱ" : "▶"}
        </button>
        {[0, 1].map((n) => (
          <button
            key={n}
            onClick={() => cueHead.seek(clip?.cues?.[n] ?? (duration * n) / 2)}
          >
            Cue {n + 1}
          </button>
        ))}
        <input
          type="range"
          ref={scrub}
          aria-label="Preview playhead"
          min="0"
          max={duration}
          step=".01"
          defaultValue="0"
          onInput={(e) => cueHead.seek(+e.currentTarget.value)}
        />
        <input
          ref={position}
          aria-label="Preview seconds"
          className="numeric"
          type="number"
          min="0"
          step=".01"
          max={duration}
          onBlur={(e) => {
            if (Number.isFinite(e.target.valueAsNumber))
              cueHead.seek(
                Math.max(0, Math.min(duration, e.target.valueAsNumber)),
              );
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </div>
    </section>
  );
}
