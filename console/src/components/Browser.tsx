import { memo, useMemo, useState, useEffect, useRef } from "react";
import {
  useDesk,
  tab,
  host,
  keyOf,
  type Clip,
  type Listing,
  type Folder,
} from "../model";
import { Tabs, applyEffect, effects } from "./Inspectors";
import { Art, useInfo } from "./Artwork";
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
function fileLabel(c: Clip) {
  const kb = (c.bytes || 0) / 1024;
  return (
    (kb < 1024 ? kb.toFixed(1) + " KB" : (kb / 1024).toFixed(1) + " MB") +
    " · " +
    dateFormat.format(c.modified).replace(/ (\d\d),/, " '$1")
  );
}
function FolderRow({
  folder,
  open,
  render,
}: {
  folder: Folder;
  open: (dir: string) => void;
  render: (rows: Listing["rows"]) => React.ReactNode;
}) {
  const [rows, set] = useState<Listing["rows"] | null>(null);
  return (
    <div className="folder">
      <button
        aria-expanded={!!rows}
        onClick={() => {
          if (rows) set(null);
          else
            void readFolder(folder.dir, "expand")
              .then((d) => set(d.rows))
              .catch(report);
        }}
      >
        {rows ? "▾" : "▸"}
      </button>
      <button onClick={() => open(folder.dir)}>▱ {folder.name}</button>
      {rows && <div>{render(rows)}</div>}
    </div>
  );
}
const report = (e: Error) => host.notice(e.message, true);
async function readFolder(
  dir: string,
  mode = "open",
  current = () => true,
  first?: (data: Listing) => void,
) {
  const data = await host.browse(mode, dir);
  if (current() && data.rows.length < data.total)
    first?.({ ...data, rows: data.rows.slice() });
  while (current() && data.rows.length < data.total) {
    const more = await host.browse(mode, dir, data.rows.length);
    if (!more.rows.length) break;
    data.rows.push(...more.rows);
  }
  return data;
}
export let dragMedia: Clip | null = null;
const Card = memo(function Card({
  c,
  selected,
  select,
}: {
  c: Clip;
  selected: boolean;
  select: (id: string) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "60px" },
    );
    obs.observe(ref.current!);
    return () => obs.disconnect();
  }, []);
  const meta = useInfo(visible ? c : null);
  return (
    <button
      ref={ref}
      data-id={c.id}
      className={"asset " + (selected ? "picked" : "")}
      draggable
      onDragStart={(e) => {
        dragMedia = c;
        e.dataTransfer.setData("text/stageworks-asset", keyOf(c));
      }}
      onDragEnd={() => (dragMedia = null)}
      onClick={() => select(keyOf(c))}
      onDoubleClick={() => host.assign(c)}
      title="Double-click or drag into a clip slot"
    >
      <div className="poster">{visible && <Art clip={c} />}</div>
      <span>
        <b>{c.name}</b>
        <small>
          {c.modified ? fileLabel(c) : c.kind.toUpperCase()}
          {meta.size ? " · " + meta.size : ""}
          {meta.duration ? " · " + meta.duration.toFixed(1) + " s" : ""}
        </small>
      </span>
    </button>
  );
});
export function Browser() {
  const s = useDesk((x) => x.snap),
    active = useDesk((x) => x.browser),
    [filter, setFilter] = useState("All"),
    [q, setQ] = useState(""),
    [picked, pick] = useState("");
  const [directory, setDirectory] = useState<Listing | null>(null),
    [state, update] = useState<Partial<Listing>>({}),
    [grid, layout] = useState(false),
    [help, toggle] = useState(true);
  const version = useRef(0);
  const [limit, setLimit] = useState(100);
  useEffect(() => setLimit(100), [directory, filter, q, active]);
  async function navigate(path: string) {
    const token = ++version.current;
    let opened = false;
    function display(data: Listing | null) {
      if (data) update(data);
      setDirectory(data);
      if (!opened) {
        setQ("");
        setFilter("All");
        opened = true;
      }
    }
    try {
      if (path === "pick")
        path = (await host.browse("pick")) as unknown as string;
      if (path == null) return;
      const data = path
        ? await readFolder(
            path,
            "open",
            () => token === version.current,
            display,
          )
        : null;
      if (token !== version.current) return;
      display(data);
    } catch (e) {
      report(e as Error);
    }
  }
  useEffect(() => {
    void host.browse("roots").then(update).catch(report);
    const locate = async () => {
      const c = host.snapshot().selected;
      if (c?.id) {
        tab("browser", "Files");
        await navigate(
          (await host.browse("locate", c.id)) as unknown as string,
        );
        pick(c.id);
        setQ(c.name);
      }
    };
    window.addEventListener("locate-media", locate);
    return () => window.removeEventListener("locate-media", locate);
  }, []);
  const path = directory?.dir || "",
    favorite = state.favorites?.includes(path);
  const items =
    active === "Sources" ? s.presets : (directory?.rows ?? s.assets);
  function render(rows: Listing["rows"]): React.ReactNode {
    const matches = rows.filter(
      (c) =>
        c.name.toLowerCase().includes(q.toLowerCase()) &&
        ("dir" in c ||
          active === "Sources" ||
          filter === "All" ||
          c.kind ===
            (
              { Images: "image", Video: "video", Audio: "audio" } as Record<
                string,
                string
              >
            )[filter]),
    );
    return (
      <>
        {matches
          .slice(0, limit)
          .map((c) =>
            "dir" in c ? (
              <FolderRow
                key={c.dir}
                folder={c}
                open={navigate}
                render={render}
              />
            ) : (
              <Card
                key={keyOf(c)}
                c={c}
                selected={picked === keyOf(c)}
                select={pick}
              />
            ),
          )}
        {matches.length > limit && (
          <button onClick={() => setLimit(limit + 100)}>
            Show more · {matches.length - limit} remaining
          </button>
        )}
      </>
    );
  }
  const listing = useMemo(
    () => (["Files", "Sources"].includes(active) ? render(items) : null),
    [items, q, filter, active, picked, limit],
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
              {active === "Sources" ? (
                "Stageworks / Generators"
              ) : (
                <>
                  <button
                    title="Up directory"
                    disabled={!path || path === directory?.parent}
                    onClick={() => void navigate(directory!.parent)}
                  >
                    ↑
                  </button>
                  <select
                    aria-label="Browse folders"
                    title={path || "Library"}
                    value={path}
                    onChange={(e) => void navigate(e.target.value)}
                  >
                    <option value="">Library</option>
                    {(
                      [
                        ["Favorites", state.favorites],
                        ["Recent", state.recent],
                        ["Drives & folders", state.roots],
                      ] as const
                    ).map(([label, dirs]) => (
                      <optgroup label={label} key={label}>
                        {dirs?.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <button
                    title="Open folder"
                    onClick={() => void navigate("pick")}
                  >
                    …
                  </button>
                  <button
                    title="Favorite folder"
                    disabled={!path}
                    aria-pressed={!!favorite}
                    onClick={() =>
                      void host
                        .browse("favorite", path)
                        .then(update)
                        .catch(report)
                    }
                  >
                    ♥
                  </button>
                  <button
                    title="Thumbnail grid"
                    aria-pressed={grid}
                    onClick={() => layout(!grid)}
                  >
                    ⊞
                  </button>
                </>
              )}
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
          <div
            className={
              "scroll cards" + (grid && active === "Files" ? " tiles" : "")
            }
          >
            {listing}
          </div>
          <div className="browserFoot">
            {items.length} {items.length === 1 ? "item" : "items"} ·{" "}
            <button onClick={() => toggle(!help)}>
              Active clip {help ? "▾" : "▸"}
            </button>
            {help && (
              <div>
                <button
                  style={{ float: "right" }}
                  onClick={() => toggle(false)}
                >
                  ×
                </button>
                {s.selected?.label || s.selected?.name || "Empty slot"} ·{" "}
                {s.show.layers[s.li].active === s.show.bank * 10 + s.si
                  ? "Live"
                  : "Preview"}{" "}
                · Drag to assign or double-click to launch.
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="scroll actions">
          {active === "Effects" ? (
            <>
              {host.looks.map((look) => (
                <button
                  key={look}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/stageworks-effect", look)
                  }
                  onClick={() => host.addFX(s.li, s.si, look)}
                >
                  ◇　{look}
                </button>
              ))}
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
