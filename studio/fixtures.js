"use strict";
const makeFixture = () => ({
  name: "LED 16",
  width: 16,
  height: 1,
  format: "RGB",
  gamma: 2.5,
  snake: false,
  static: [],
});
let activeFixture = null;
function fixtureEditor() {
  const profiles = JSON.parse(localStorage.getItem("fixtures") || "null") || [
    makeFixture(),
  ];
  const box = el("dialog", "prefs fixtures"),
    left = el("section"),
    middle = el("section"),
    right = el("section"),
    list = el("select"),
    grid = el("div", "pixelGrid"),
    footprint = el("p");
  list.size = 10;
  let index = Math.max(
    0,
    profiles.findIndex((p) => p.name === activeFixture?.name),
  );
  const current = () => profiles[index];
  function update() {
    const p = current(),
      channels = p.format.length;
    const count = p.width * p.height;
    footprint.textContent =
      count + " pixels · Channels 1 – " + (count * channels + p.static.length);
    grid.style.gridTemplateColumns =
      "repeat(" + p.width + ", minmax(38px,1fr))";
    grid.replaceChildren();
    if (count > 4096) {
      footprint.textContent = "Maximum 4096 pixels";
      return;
    }
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const j =
        p.snake && Math.floor(i / p.width) % 2
          ? i + p.width - 1 - 2 * (i % p.width)
          : i;
      const cell = el("span", "", String((j + 1) * channels));
      cell.title = "Pixel " + (j + 1) + " · " + p.format;
      frag.append(cell);
    }
    grid.append(frag);
  }
  function draw() {
    const p = current();
    list.replaceChildren(...profiles.map((f, i) => option(i, f.name)));
    list.value = index;
    middle.replaceChildren(el("h2", "", "Fixture parameters"), footprint);
    function field(title, key, type, min, max, step) {
      const row = el("label", "field", title),
        input = el(type === "select" ? "select" : "input");
      if (type === "select")
        for (const v of ["RGB", "RGBA", "RGBW", "GRB", "BGR", "L"])
          input.add(option(v, v === "L" ? "Luminance" : v));
      else input.type = type;
      if (min) Object.assign(input, { min, max, step });
      input.value = p[key];
      input.oninput = () => {
        if (min && (!input.validity.valid || input.value === "")) return;
        p[key] = min ? input.valueAsNumber : input.value;
        list.options[index].text = p.name;
        update();
      };
      if (type === "number")
        row.append(
          button("−", () => {
            input.stepDown();
            input.oninput();
          }),
        );
      row.append(input);
      if (type === "number")
        row.append(
          button("+", () => {
            input.stepUp();
            input.oninput();
          }),
        );
      middle.append(row);
    }
    field("Name", "name", "text");
    field("Width", "width", "number", 1, 4096, 1);
    field("Height", "height", "number", 1, 4096, 1);
    field("Color format", "format", "select");
    field("Gamma", "gamma", "range", 1, 4, 0.1);
    middle.append(
      button((p.snake ? "" : "✓ ") + "→ Progressive", () => {
        p.snake = false;
        draw();
      }),
      button((p.snake ? "✓ " : "") + "⇄ Snake", () => {
        p.snake = true;
        draw();
      }),
      el("h3", "", "Static channels after pixels"),
    );
    for (const [i, channel] of p.static.entries()) {
      const row = el("div", "field"),
        name = el("input"),
        value = el("input");
      name.value = channel.name;
      name.oninput = () => (channel.name = name.value);
      Object.assign(value, {
        type: "number",
        min: 0,
        max: 255,
        value: channel.value,
      });
      value.oninput = () => {
        if (value.validity.valid) channel.value = +value.value;
      };
      row.append(
        name,
        value,
        button("−", () => {
          p.static.splice(i, 1);
          draw();
        }),
      );
      middle.append(row);
    }
    const more = button("+ Control channel", () => {
      p.static.push({ name: "Dimmer", value: 255 });
      draw();
    });
    more.disabled = p.static.length >= 32;
    middle.append(more);
    update();
  }
  function save() {
    if (
      profiles.some((p) => p.width * p.height > 4096 || !p.name.trim()) ||
      box.querySelector(":invalid")
    ) {
      footprint.textContent = "Check profile names, dimensions and levels.";
      return;
    }
    localStorage.setItem("fixtures", JSON.stringify(profiles));
    const p = (activeFixture = current());
    $("pixels").value = p.width * p.height;
    $("fixtureCols").value = p.width;
    $("colorOrder").value = p.format;
    $("snake").checked = p.snake;
    $("fixtureName").textContent =
      p.name + " · γ " + p.gamma + " · " + p.static.length + " static";
    box.close();
  }
  list.onchange = () => {
    index = +list.value;
    draw();
  };
  left.append(
    el("h2", "", "Fixtures"),
    list,
    button("+", () => {
      profiles.push({ ...makeFixture(), name: "LED " + (profiles.length + 1) });
      index = profiles.length - 1;
      draw();
    }),
    button("−", () => {
      profiles.splice(index, 1);
      if (!profiles.length) profiles.push(makeFixture());
      index = 0;
      draw();
    }),
  );
  right.append(
    el("h2", "", "Pixels"),
    button("Close & save", save, "accent"),
    grid,
    el(
      "p",
      "",
      "Each block shows the last channel of the pixel. Apply Art-Net to start sending.",
    ),
  );
  box.append(left, middle, right);
  document.body.append(box);
  box.onclose = () => box.remove();
  draw();
  box.showModal();
}
$("fixtureEditor").onclick = fixtureEditor;
$("resetFixture").onclick = () => {
  activeFixture = null;
  $("fixtureName").textContent = "Linear · No static channels";
};
