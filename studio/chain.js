"use strict";
function editChain() {
  const dialog = el("dialog");
  dialog.id = "chain";
  document.body.append(dialog);
  const undo = [],
    redo = [];
  function replace(nodes, history = true) {
    if (history) {
      undo.push(structuredClone(show.chain));
      if (undo.length > 64) undo.shift();
      redo.length = 0;
    }
    show.chain = nodes;
    mark();
    draw();
  }
  function draw() {
    const bar = el("div", "bar");
    bar.append(
      el("h2", "", "Composition · Effect chain"),
      el("span", "push"),
      button("Done", () => dialog.close(), "accent"),
    );
    const area = el("div", "inner");
    dialog.replaceChildren(bar, area);
    area.append(el("p", "", "Program input ↓"));
    show.chain.forEach((node, index) => {
      const row = el("div", "node");
      const select = el("select");
      for (const name of looks) select.add(option(name, name));
      select.value = node.look;
      const slider = el("input");
      slider.type = "range";
      slider.min = 0;
      slider.max = 1;
      slider.step = 0.01;
      slider.value = node.amount;
      const edit = (key, value) => {
        const next = structuredClone(show.chain);
        next[index][key] = value;
        replace(next);
      };
      select.onchange = () => edit("look", select.value);
      slider.onchange = () => edit("amount", slider.valueAsNumber);
      const up = button("↑", () => {
        const next = structuredClone(show.chain);
        next.splice(index - 1, 0, next.splice(index, 1)[0]);
        replace(next);
      });
      up.disabled = !index;
      row.append(
        select,
        slider,
        up,
        button("Remove", () =>
          replace(show.chain.filter((_, i) => index !== i)),
        ),
      );
      area.append(row);
    });
    const add = button("Add effect", () =>
      replace([...show.chain, { look: "Off", amount: 1 }]),
    );
    add.disabled = show.chain.length >= 8;
    const back = button("Undo", () => {
      redo.push(show.chain);
      replace(undo.pop(), false);
    });
    const forward = button("Redo", () => {
      undo.push(show.chain);
      replace(redo.pop(), false);
    });
    back.disabled = !undo.length;
    forward.disabled = !redo.length;
    const tools = el("div", "sliceButtons");
    tools.append(add, back, forward);
    const json = el("textarea");
    json.value = JSON.stringify(
      { format: "stageworks.effects", version: 1, nodes: show.chain },
      null,
      2,
    );
    const status = el(
      "p",
      "",
      "Copy this manifest to share, or paste another chain and apply it.",
    );
    tools.append(
      button("Apply JSON", () => {
        try {
          const data = JSON.parse(json.value);
          if (
            data.format !== "stageworks.effects" ||
            data.version !== 1 ||
            !Array.isArray(data.nodes) ||
            data.nodes.length > 8 ||
            data.nodes.some(
              (n) =>
                !looks.includes(n?.look) ||
                !Number.isFinite(n.amount) ||
                n.amount < 0 ||
                n.amount > 1,
            )
          )
            throw Error(
              "Expected up to eight known shader nodes with amounts from 0 to 1.",
            );
          replace(data.nodes.map(readLook));
        } catch (e) {
          status.textContent = e.message;
        }
      }),
    );
    area.append(
      el("p", "", "↓ Alignment and master output"),
      tools,
      status,
      json,
    );
  }
  dialog.onclose = () => dialog.remove();
  draw();
  dialog.showModal();
}
const chainButton = button("Effect chain", editChain);
chainButton.id = "effectChain";
chainButton.hidden = true;
document.body.append(chainButton);
