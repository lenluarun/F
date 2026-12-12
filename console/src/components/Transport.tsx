import { Numeric } from "./Numeric";
import { useEffect, useRef } from "react";
import { host, useDesk } from "../model";
import { HeadphoneIcon } from "../assets/icons";
export function Meter({
  side,
  vertical = false,
}: {
  side: 0 | 1;
  vertical?: boolean;
}) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function paint() {
      const m = host.runtime.stereo,
        rms = m?.rms[side] ?? -90,
        peak = m?.peak[side] ?? -90,
        range = vertical ? 60 : 90;
      if (bar.current) {
        bar.current.style.setProperty(
          "--fill",
          Math.max(0, ((rms + range) / range) * 100) + "%",
        );
        bar.current.style.setProperty(
          "--peak",
          Math.min(100, Math.max(0, ((peak + range) / range) * 100)) + "%",
        );
        bar.current.title =
          (side ? "Right" : "Left") +
          " · " +
          rms.toFixed(1) +
          " dBFS RMS / " +
          peak.toFixed(1) +
          " dBTP";
      }
    }
    paint();
    window.addEventListener("studio-meter", paint);
    return () => window.removeEventListener("studio-meter", paint);
  }, [side, vertical]);
  return (
    <div
      ref={bar}
      className={"meter " + (vertical ? "vertical" : "")}
      aria-label={(side ? "Right" : "Left") + " audio level"}
    >
      <i />
      <b />
    </div>
  );
}
export function Transport() {
  const s = useDesk((x) => x.snap),
    sh = s.show;
  return (
    <div className="transport">
      <div className="tempo">
        <i className="led" />
        <label>
          BPM{" "}
          <Numeric
            name="Tempo BPM"
            min={20}
            max={500}
            step={0.5}
            value={sh.bpm}
            edit={(v) => host.changeShow("bpm", v)}
          />
        </label>
        <button onClick={() => host.command("tap")}>Tap</button>
        <button
          aria-label="Decrease tempo"
          onClick={() => host.changeShow("bpm", sh.bpm - 0.5)}
        >
          −
        </button>
        <button
          aria-label="Increase tempo"
          onClick={() => host.changeShow("bpm", sh.bpm + 0.5)}
        >
          +
        </button>
        <button
          title="MIDI clock settings"
          onClick={() => host.command("settings")}
        >
          Sync
        </button>
        <button
          title="Align beat one now"
          onClick={() => host.transport("sync")}
        >
          Resync
        </button>
        <select
          aria-label="Launch quantization"
          value={sh.quant}
          onChange={(e) => host.changeShow("quant", +e.target.value)}
        >
          {[
            [0, "Off"],
            [0.25, "¼ beat"],
            [0.5, "½ beat"],
            [1, "1 beat"],
            [2, "2 beats"],
            [4, "1 bar"],
            [8, "2 bars"],
            [16, "4 bars"],
          ].map(([v, n]) => (
            <option key={v} value={v}>
              Quantize · {n}
            </option>
          ))}
        </select>
      </div>
      <div className="buttons">
        {[
          ["play", "▶"],
          ["pause", "Ⅱ"],
          ["stop", "■"],
          ["next", "▸▏"],
        ].map(([k, g]) => (
          <button
            aria-label={"Transport " + k}
            key={k}
            onClick={() => host.transport(k)}
          >
            {g}
          </button>
        ))}
      </div>
      {(
        [
          ["cross", "A/B crossfader"],
          ["master", "Master opacity"],
          ["volume", "Master audio"],
        ] as const
      ).map(([key, name]) => (
        <div className="master" key={key}>
          <span>{name}</span>
          <Numeric
            name={name + " %"}
            min={0}
            max={100}
            step={1}
            value={sh[key] * 100}
            edit={(v) => host.changeShow(key, v / 100)}
          />
          <input
            aria-label={name}
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={sh[key]}
            onChange={(e) => host.changeShow(key, +e.target.value)}
          />
        </div>
      ))}
      <div className="stereo">
        <div>
          L<Meter side={0} />
        </div>
        <div>
          R<Meter side={1} />
        </div>
      </div>
      <label
        className="cueVol"
        title="Preview audio on the local listening device"
      >
        <HeadphoneIcon />
        <Numeric
          name="Preview volume %"
          value={s.cueVolume * 100}
          min={0}
          max={100}
          step={1}
          edit={(v) => host.setCueMix(v / 100)}
        />
        <input
          aria-label="Preview audio volume"
          type="range"
          min="0"
          max="1"
          step=".01"
          value={s.cueVolume}
          onChange={(e) => host.setCueMix(+e.target.value)}
        />
      </label>
    </div>
  );
}
