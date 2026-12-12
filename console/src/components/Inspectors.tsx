import { Numeric } from "./Numeric";
import React from "react";
import { blends, host, tab, useDesk, type Layer, type Params } from "../model";
import { Art, useInfo } from "./Artwork";
import { cueHead } from "./Monitors";
export function Tabs({
  items,
  active,
  onChange,
}: {
  items: string[];
  active: string;
  onChange: (s: string) => void;
}) {
  return (
    <div className="tabs">
      {items.map((n) => (
        <button key={n} aria-pressed={n === active} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}
export function Section({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  return (
    <details open>
      <summary>{name}</summary>
      <div>{children}</div>
    </details>
  );
}
function Slider({
  name,
  value,
  min,
  max,
  step = 0.01,
  edit,
  learn,
  mapped,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  edit: (v: number) => void;
  learn?: () => void;
  mapped?: boolean;
}) {
  return (
    <div className="control">
      <label>
        {name}
        <input
          aria-label={name}
          type="range"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => edit(+e.target.value)}
        />
      </label>
      <Numeric {...{ name, value, min, max, step, edit }} />
      {learn && (
        <button
          className="diamond"
          title={"Learn or clear MIDI assignment for " + name}
          aria-pressed={!!mapped}
          onClick={learn}
        >
          {mapped ? "◆" : "◇"}
        </button>
      )}
    </div>
  );
}
const transforms = [
  ["panX", "Position X", -1, 1],
  ["panY", "Position Y", -1, 1],
  ["zoom", "Scale", 0.2, 3],
  ["rotate", "Rotation", -180, 180],
] as const;
export function LeftInspector() {
  const s = useDesk((x) => x.snap),
    left = useDesk((x) => x.left),
    l = s.show.layers[s.li];
  function parameter(k: keyof Layer, n: string, min: number, max: number) {
    return (
      <Slider
        key={k}
        name={n}
        value={Number(l[k])}
        min={min}
        max={max}
        edit={(v) => host.changeLayer(s.li, k, v)}
        learn={() => host.learn(k)}
        mapped={l.controls?.[k] !== undefined || s.learn === k}
      />
    );
  }
  return (
    <section className="dockPanel">
      <Tabs
        items={["Composition", "Layer", "Audio"]}
        active={left}
        onChange={(n) => tab("left", n)}
      />
      <div className="scroll">
        {left === "Composition" && (
          <Section name="Master">
            <Slider
              name="Master opacity"
              value={s.show.master}
              min={0}
              max={1}
              edit={(v) => host.changeShow("master", v)}
            />
            <Slider
              name="Show speed"
              value={s.show.speed}
              min={0.1}
              max={4}
              edit={(v) => host.changeShow("speed", v)}
            />
            <button
              aria-pressed={s.black}
              onClick={() => host.command("blackout")}
            >
              Blackout
            </button>
          </Section>
        )}
        {left !== "Layer" && (
          <Section name="Audio">
            <Slider
              name="Master volume"
              value={s.show.volume}
              min={0}
              max={1}
              edit={(v) => host.changeShow("volume", v)}
            />
            <Slider
              name="Stereo pan"
              value={s.show.pan}
              min={-1}
              max={1}
              edit={(v) => host.changeShow("pan", v)}
            />
            {left === "Audio" && parameter("volume", "Layer gain", 0, 1)}
          </Section>
        )}
        {left !== "Audio" && (
          <>
            <Section name={l.name + " · Video"}>
              {parameter("opacity", "Layer opacity", 0, 1)}
              <label className="line">
                <button onClick={() => host.command("blendModes")}>
                  Blend modes…
                </button>
                <select
                  value={l.blend}
                  onChange={(e) =>
                    host.changeLayer(s.li, "blend", e.target.value)
                  }
                >
                  {Object.entries(blends).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="line">
                Media fit
                <select
                  value={l.fit}
                  onChange={(e) =>
                    host.changeLayer(s.li, "fit", e.target.value)
                  }
                >
                  {["cover", "contain", "stretch"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </Section>
            <Section name={l.name + " · Transform"}>
              {transforms.map(([k, n, min, max]) => parameter(k, n, min, max))}
            </Section>
          </>
        )}
        {left === "Layer" && (
          <Section name="Transport">
            {parameter("speed", "Layer speed", 0.25, 4)}
            {parameter("volume", "Layer volume", 0, 1)}
            <button onClick={() => host.command("reset")}>
              Reset layer controls
            </button>
          </Section>
        )}
      </div>
    </section>
  );
}
export const effects = [
  ["hue", "Hue shift", -180, 180, 74],
  ["saturation", "Saturation", 0, 3, 1.8],
  ["brightness", "Brightness", 0, 2, 1.3],
  ["contrast", "Contrast", 0, 3, 1.7],
  ["blur", "Blur", 0, 16, 4],
  ["react", "Audio zoom", 0, 1, 0.5],
] as const;
export function applyEffect(k: string) {
  const e = effects.find(([key]) => key === k);
  if (e) {
    host.changeLayer(host.snapshot().li, e[0], e[4]);
    tab("right", "Effects");
  }
}
export function RightInspector() {
  const s = useDesk((x) => x.snap),
    right = useDesk((x) => x.right),
    clip = s.selected,
    l = s.show.layers[s.li],
    info = useInfo(clip),
    p = clip?.params || {};
  return (
    <section className="dockPanel">
      <Tabs
        items={["Clip", "Effects"]}
        active={right}
        onChange={(v) => tab("right", v)}
      />
      <div className="scroll">
        {right === "Effects" ? (
          <Section name={l.name + " · Effects"}>
            {effects.map(([k, n, min, max]) => (
              <Slider
                key={k}
                name={n}
                min={min}
                max={max}
                value={l[k]}
                edit={(v) => host.changeLayer(s.li, k, v)}
              />
            ))}
          </Section>
        ) : clip ? (
          <>
            <Section name="Media">
              <div className="clipCard">
                <div className="poster">
                  <Art clip={clip} />
                </div>
                <div>
                  <b>{clip.name}</b>
                  <small>
                    {clip.kind === "generator"
                      ? "Procedural source"
                      : clip.kind.toUpperCase()}{" "}
                    · {info.size || "Local media"}
                  </small>
                </div>
              </div>
            </Section>
            <Section name="Transport">
              <Slider
                name="Clip speed"
                min={0.1}
                max={4}
                value={p.speed ?? 1}
                edit={(v) => host.changeClip("speed", v)}
              />
              <div className="line">
                Duration{" "}
                <span>
                  {info.duration
                    ? info.duration.toFixed(2) + " s"
                    : clip.kind === "generator"
                      ? "Continuous"
                      : "—"}
                </span>
              </div>
              <div className="line">
                Loop mode{" "}
                <button
                  aria-pressed={p.loop ?? l.loop}
                  onClick={() => host.changeClip("loop", !(p.loop ?? l.loop))}
                >
                  {(p.loop ?? l.loop) ? "Loop" : "Once"}
                </button>
              </div>
              <div className="line">
                Cue points{" "}
                <div>
                  {[0, 1, 2, 3].map((n) => (
                    <button
                      key={n}
                      title="Click to jump. Shift-click to store preview position."
                      onClick={(e) => {
                        const save = e.shiftKey || clip.cues?.[n] == null;
                        const at = host.cuePoint(n, cueHead.time, save);
                        if (!save) cueHead.seek(at || 0);
                      }}
                      aria-pressed={clip.cues?.[n] != null}
                    >
                      {n + 1}
                    </button>
                  ))}
                </div>
              </div>
              <label className="line">
                Blend mode
                <select
                  value={p.blend || ""}
                  onChange={(e) => host.changeClip("blend", e.target.value)}
                >
                  <option value="">Layer determined</option>
                  {Object.entries(blends).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {["audio", "video"].includes(clip.kind) && (
                <button onClick={() => host.command("previewClip")}>
                  Trim clip…
                </button>
              )}
            </Section>
            <Section name="Clip transform">
              {transforms.map(([k, n, min, max]) => (
                <Slider
                  key={k}
                  name={n}
                  min={min}
                  max={max}
                  value={Number(p[k as keyof Params] ?? (k === "zoom" ? 1 : 0))}
                  edit={(v) => host.changeClip(k, v)}
                />
              ))}
            </Section>
          </>
        ) : (
          <p>Choose a clip to inspect.</p>
        )}
        <button
          className="dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            applyEffect(e.dataTransfer.getData("text/stageworks-effect"));
          }}
          onClick={() => tab("browser", "Effects")}
        >
          Drop a layer effect or browse effects…
        </button>
      </div>
    </section>
  );
}
