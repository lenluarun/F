import { useState } from "react";
import { useDesk, tab, host, keyOf, type Clip } from "../model";
import { Tabs, applyEffect, effects } from "./Inspectors";
import { Art, useInfo } from "./Artwork";
function Card({
  c,
  selected,
  select,
}: {
  c: Clip;
  selected: boolean;
  select: () => void;
}) {
  const meta = useInfo(c);
  return (
    <button
      className={"asset " + (selected ? "picked" : "")}
      draggable
      onDragStart={(e) =>
        e.dataTransfer.setData("text/stageworks-asset", keyOf(c))
      }
      onClick={select}
      onDoubleClick={() => host.assign(c)}
      title="Double-click or drag into a clip slot"
    >
      <div className="poster">
        <Art clip={c} />
      </div>
      <span>
        <b>{c.name}</b>
        <small>
          {c.kind.toUpperCase()}
          {meta.size ? " · " + meta.size : ""}
          {meta.duration ? " · " + meta.duration.toFixed(1) + " s" : ""}
        </small>
      </span>
    </button>
  );
}
export function Browser() {
  const s = useDesk((x) => x.snap),
    active = useDesk((x) => x.browser),
    [filter, setFilter] = useState("All"),
    [q, setQ] = useState(""),
    [picked, pick] = useState("");
  const items = (active === "Sources" ? s.presets : s.assets).filter(
    (c) =>
      (active === "Sources" ||
        filter === "All" ||
        c.kind ===
          (
            { Video: "video", Audio: "audio", Images: "image" } as Record<
              string,
              string
            >
          )[filter]) &&
      c.name.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <section className="dockPanel library">
      <Tabs
        items={["Files", "Compositions", "Effects", "Sources", "Record"]}
        active={active}
        onChange={(n) => tab("browser", n)}
      />
      {["Files", "Sources"].includes(active) ? (
        <>
          <div className="search">
            <div className="crumb">
              <span>▱</span>{" "}
              {active === "Sources"
                ? "Stageworks / Generators"
                : "Library / Media"}
              {active === "Files" && (
                <button
                  aria-label="Import files to library"
                  onClick={() =>
                    void host
                      .importLibrary()
                      .catch((e) => host.notice(e.message, true))
                  }
                >
                  ＋ Import
                </button>
              )}
            </div>
            <input
              aria-label="Search media"
              placeholder="⌕  Search media…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {active === "Files" && (
              <div>
                {["All", "Video", "Audio", "Images"].map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="scroll cards">
            {items.map((c) => (
              <Card
                key={keyOf(c)}
                c={c}
                selected={picked === keyOf(c)}
                select={() => pick(keyOf(c))}
              />
            ))}
            {!items.length && <p>No matching media.</p>}
          </div>
          <div className="browserFoot">
            {items.length} {active === "Sources" ? "sources" : "files"} ·
            Double-click or drag into a slot
          </div>
        </>
      ) : (
        <div className="scroll actions">
          {active === "Effects" ? (
            <>
              {effects.map(([k, n]) => (
                <button
                  key={k}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/stageworks-effect", k)
                  }
                  onClick={() => applyEffect(k)}
                >
                  ◇　{n}
                </button>
              ))}
            </>
          ) : active === "Compositions" ? (
            <>
              <h3>
                {s.title}
                {s.dirty ? " •" : ""}
              </h3>
              {[
                ["New composition", "newShow"],
                ["Open show…", "open"],
                ["Save show…", "save"],
                ["Collect media…", "collect"],
              ].map(([name, id]) => (
                <button key={id} onClick={() => host.command(id)}>
                  {name}
                </button>
              ))}
            </>
          ) : (
            <>
              <h3>Program capture</h3>
              <button onClick={() => host.command("record")}>
                {s.rec ? "■ Stop and save recording" : "● Record WebM"}
              </button>
              <button onClick={() => host.command("shot")}>
                Save PNG snapshot
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
