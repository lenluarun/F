import { dragMedia } from "./Browser";

let hover: number | undefined,
  dragged: [number, number] | null = null;
function leave() {
  window.clearTimeout(hover);
  hover = undefined;
}
import { Numeric } from "./Numeric";
import { Art, Tag, useInfo } from "./Artwork";
import {
  host,
  useDesk,
  tab,
  colors,
  blends,
  type Layer,
  type Clip,
  keyOf,
} from "../model";
import { SpeakerIcon } from "../assets/icons";
const columns = Array.from({ length: 10 }, (_, i) => i);
function CellCaption({ clip }: { clip: Clip }) {
  const meta = useInfo(clip);
  const t = meta.duration;
  return (
    <span className="clipTitle">
      {t
        ? String(Math.floor(t / 60)).padStart(2, "0") +
          ":" +
          String(Math.floor(t % 60)).padStart(2, "0") +
          " · "
        : ""}
      {clip.label || clip.name}
    </span>
  );
}
function Row({ l, i }: { l: Layer; i: number }) {
  const s = useDesk((x) => x.snap),
    base = s.show.bank * 10,
    select = () => {
      host.clipboardScope = "Layer";
      host.choose(i, s.si);
      tab("left", "Layer");
    };
  const change = (key: string, value: unknown) =>
    host.changeLayer(i, key, value);
  const clickFlag = (
    key: "videoMute" | "solo" | "bypass",
    name: string,
    label: string,
  ) => (
    <button
      title={label}
      aria-label={label + " " + l.name}
      aria-pressed={l[key]}
      onClick={() => change(key, !l[key])}
    >
      {name}
    </button>
  );
  function drop(e: React.DragEvent, col: number) {
    e.preventDefault();
    leave();
    if (dragged) {
      host.dropCell(...dragged, i, col, e.ctrlKey || e.metaKey);
      dragged = null;
      return;
    }
    const effect = e.dataTransfer.getData("text/stageworks-effect");
    if (effect) {
      host.addFX(i, col, effect);
      return;
    }
    const item = e.dataTransfer.getData("text/stageworks-asset"),
      c =
        dragMedia || [...s.assets, ...s.presets].find((a) => keyOf(a) === item);
    if (c) host.assign(c, i, col);
  }
  return (
    <div className="track" data-row={i}>
      <div className={"trackCtrl " + (s.li === i ? "chosen" : "")}>
        <span className="colorBar" style={{ background: l.color || colors[i] }}>
          L{i + 1}
        </span>
        <div className="trackTools">
          <div>
            <button className="trackName" onClick={select}>
              {l.name}
            </button>
            <span>Opacity</span>
            <input
              aria-label={l.name + " opacity"}
              type="range"
              value={l.opacity}
              min="0"
              max="1"
              step=".01"
              onChange={(e) => change("opacity", +e.target.value)}
            />
            <Numeric
              name={l.name + " opacity %"}
              value={l.opacity * 100}
              min={0}
              max={100}
              step={1}
              edit={(v) => change("opacity", v / 100)}
            />
            <button
              aria-label={"Eject " + l.name}
              onClick={() => host.eject(i)}
            >
              ×
            </button>
          </div>
          <div>
            {clickFlag("videoMute", "M", "Mute picture")}
            {clickFlag("solo", "S", "Solo")}
            {clickFlag("bypass", "B", "Bypass layer")}
            <button
              title="Crossfader bus"
              onClick={() =>
                change(
                  "side",
                  l.side === "Thru" ? "A" : l.side === "A" ? "B" : "Thru",
                )
              }
            >
              {l.side === "Thru" ? "A | B" : l.side}
            </button>
            <select
              aria-label={l.name + " blend"}
              value={l.blend}
              onChange={(e) => change("blend", e.target.value)}
            >
              {Object.entries(blends).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              title="Layer effects"
              onClick={() => {
                select();
                tab("right", "Effects");
              }}
            >
              ＋
            </button>
            <button
              title="Layer audio"
              aria-pressed={!l.muted}
              onClick={() => change("muted", !l.muted)}
            >
              <SpeakerIcon active={!l.muted} />
            </button>
          </div>
        </div>
      </div>
      <div className="cellRow">
        {columns.map((col) => {
          const c = l.clips[base + col];
          return (
            <button
              key={col}
              style={
                c?.color ? { borderBottom: "3px solid " + c.color } : undefined
              }
              data-col={col}
              draggable={!!c}
              onDragStart={(e) => {
                dragged = [i, base + col];
                e.dataTransfer.effectAllowed = "copyMove";
                e.dataTransfer.setData(
                  "text/stageworks-slot",
                  JSON.stringify(dragged),
                );
              }}
              onDragEnd={() => {
                dragged = null;
                leave();
              }}
              onPointerDown={(e) => {
                if (c?.trigger === "Piano" && e.button === 0 && !e.shiftKey) {
                  host.choose(i, col, true);
                  const release = () => {
                    host.releasePiano(c);
                    window.removeEventListener("pointerup", release);
                    window.removeEventListener("blur", release);
                    window.removeEventListener("pointercancel", release);
                  };
                  window.addEventListener("pointerup", release);
                  window.addEventListener("blur", release);
                  window.addEventListener("pointercancel", release);
                }
              }}
              className={
                "cell " +
                (l.active === base + col ? "playing " : "") +
                ((s.li === i && s.si === col) ||
                host.selection === "all" ||
                (host.selection && c)
                  ? "selected"
                  : "")
              }
              aria-label={
                l.name + ", column " + (col + 1) + ", " + (c?.name || "empty")
              }
              title={(c?.name || "Empty slot") + " · Shift-click to inspect"}
              onClick={(e) => {
                host.selection = "";
                host.clipboardScope = "Clip";
                if (c?.trigger === "Piano" && !e.shiftKey) return;
                host.choose(
                  i,
                  col,
                  !!c &&
                    !e.shiftKey &&
                    !(e.target as Element).closest(".clipTitle"),
                );
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => drop(e, col)}
            >
              {c && (
                <>
                  <Art clip={c} />
                  <Tag clip={c} />
                  <CellCaption clip={c} />
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
export function Deck() {
  const s = useDesk((x) => x.snap);
  return (
    <section className="upper">
      <div className="colHead">
        <div className="deckTitle">
          {s.show.banks.length === 1 ? (
            <b>Layer stack</b>
          ) : (
            <div className="deckTabs">
              {s.show.banks.map((name, n) => (
                <button
                  key={n}
                  title={name}
                  aria-pressed={n === s.show.bank}
                  onClick={() => {
                    host.clipboardScope = "Deck";
                    host.selectBank(n);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDragEnter={() => {
                    leave();
                    if (dragged)
                      hover = window.setTimeout(() => host.selectBank(n), 400);
                  }}
                  onDragLeave={leave}
                  onDrop={leave}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <select
            aria-label="Active deck"
            value={s.show.bank}
            onChange={(e) => host.selectBank(+e.target.value)}
          >
            {s.show.banks.map((n, i) => (
              <option value={i} key={i}>
                {n}
              </option>
            ))}
          </select>
          <button title="Add deck" onClick={() => host.command("addBank")}>
            ＋
          </button>
        </div>
        <div className="cellRow">
          {columns.map((i) => (
            <button
              style={{
                borderTopColor:
                  s.show.columnRules[s.show.bank * 10 + i]?.color || undefined,
              }}
              data-col={i}
              className={"col " + (s.si === i ? "active" : "")}
              key={i}
              onClick={() => {
                host.clipboardScope = "Column";
                host.column(i);
              }}
              aria-label={"Launch column " + (i + 1)}
            >
              <strong>
                {s.show.columnRules[s.show.bank * 10 + i]?.label ||
                  "COL " + (i + 1)}
                <small>＋</small>
              </strong>
              <span>
                {s.show.quant ? "Quantized" : "Immediate"} <i>BPM</i>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="rows">
        {s.show.layers.map((l, i) => <Row key={i} l={l} i={i} />).reverse()}
      </div>
    </section>
  );
}
