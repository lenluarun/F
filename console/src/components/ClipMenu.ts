import { host, tab } from "../model";
export function clipMenu(
  box: HTMLElement,
  dismiss: () => void,
  preview: HTMLCanvasElement | null,
) {
  const c = host.snapshot().selected;
  function action(
    parent: HTMLElement,
    name: string,
    fn: () => unknown,
    disabled = false,
  ) {
    const b = document.createElement("button");
    b.textContent = name;
    b.disabled = disabled;
    b.onclick = () => {
      dismiss();
      void Promise.resolve(fn()).catch((e) => host.notice(e.message, true));
    };
    parent.append(b);
    return b;
  }
  function submenu(name: string) {
    const d = document.createElement("details"),
      s = document.createElement("summary");
    s.textContent = name;
    d.append(s);
    box.append(d);
    return d;
  }
  function choices(
    title: string,
    key: string,
    values: (string | [string, unknown])[],
  ) {
    const group = submenu(title);
    for (const choice of values) {
      const [name, value] =
        typeof choice === "string" ? [choice, choice] : choice;
      action(group, name, () => host.edit(key, value));
    }
  }
  const title = document.createElement("strong");
  title.textContent = c?.label || c?.name || "Empty slot";
  title.title = c?.id || title.textContent;
  box.append(title);
  if (c) {
    choices("Beat Snap", "snap", [
      ["Inherit", null],
      ["Immediate", 0],
      ...[0.25, 0.5, 1, 2, 4, 8, 16].map(
        (n) => [n + " beats", n] as [string, number],
      ),
    ]);
    choices("Transport", "transport", [
      "Timeline",
      "BPM Sync",
      "SMPTE",
      "Autopilot",
    ]);
    choices("Target", "target", ["Own Layer", "Active Layer", "Free Layer"]);
    choices("Trigger Style", "trigger", ["Normal", "Piano"]);
    for (const [key, label] of [
      ["fader", "Fader Start"],
      ["ignore", "Ignore Column Trigger"],
    ])
      choices(label, key, [
        ["Inherit", null],
        ["On", true],
        ["Off", false],
      ]);
    choices("Resize", "fit", [
      ["Fill", "cover"],
      ["Fit", "contain"],
      ["Stretch", "stretch"],
      ["Original", "original"],
    ]);
    const thumb = submenu("Thumbnail");
    action(thumb, "Update from playhead", () => {
      if (preview) {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 90;
        canvas.getContext("2d")!.drawImage(preview, 0, 0, 160, 90);
        host.edit("thumbnail", canvas.toDataURL("image/jpeg", 0.86));
      }
    });
    action(thumb, "Load image…", async () => {
      const url = await host.mediaAction("thumbnail");
      if (url && host.snapshot().selected === c) host.edit("thumbnail", url);
    });
    action(thumb, "Revert", () => host.edit("thumbnail", undefined));
    action(box, (c.persistent ? "✓ " : "") + "Persistent", () =>
      host.edit("persistent", !c.persistent),
    );
    if (c.file) {
      action(box, "Show in Explorer", () => host.mediaAction("reveal", c.id));
      action(box, "Show in File Browser", () =>
        window.dispatchEvent(new Event("locate-media")),
      );
      action(box, "Convert media…", () => host.mediaAction("convert", c.id));
      if (c.kind === "video") {
        action(box, c.stripVideo ? "Restore video" : "Strip Video", () =>
          host.edit("stripVideo", !c.stripVideo),
        );
        const b = action(
          box,
          c.stripAudio ? "Restore audio" : "Strip Audio",
          () => host.edit("stripAudio", !c.stripAudio),
          true,
        );
        void host
          .mediaAction("probe", c.id)
          .then((info) => (b.disabled = !(info as { audio?: string }).audio))
          .catch(() => (b.title = "Media probe unavailable"));
      }
    }
  }
  action(box, "Select All  ·  Ctrl+A", () => host.command("selectAll"));
  action(box, "Select All Including Empty  ·  Ctrl+Alt+A", () =>
    host.command("selectEmpty"),
  );
  action(box, "Create Blank", () => host.edit("blank", true), !!c);
  action(box, "Rename…", () => host.command("labelClip"), !c);
  action(box, "Snapshot  ·  Ctrl+Alt+P", () => host.command("shot"));
  action(box, "Render To File · Program", () => host.command("record"));
  action(box, "New Source", () => tab("browser", "Sources"));
  action(box, "New Effect", () => tab("browser", "Effects"));
}
export function swatches(box: HTMLElement, dismiss: () => void) {
  const row = document.createElement("div");
  row.className = "swatches";
  for (const [hex, title] of [
    ["", "Default"],
    ["#f59e0b", "Orange"],
    ["#22c55e", "Green"],
    ["#14b8a6", "Teal"],
    ["#3b82f6", "Blue"],
    ["#ec4899", "Pink"],
  ]) {
    const b = document.createElement("button");
    b.title = title;
    b.style.backgroundColor = hex || "#444";
    b.textContent = (host.snapshot().selected?.color || "") === hex ? "✓" : "";
    b.onclick = () => {
      host.edit("color", hex);
      dismiss();
    };
    row.append(b);
  }
  box.append(row);
}
