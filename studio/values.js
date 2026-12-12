"use strict";
// Native dialogs also have sliders created when a panel opens.
function bindNumbers(root) {
  for (const slider of root.querySelectorAll(
    "input[type=range]:not([data-number]):not(#leftEdge):not(#rightEdge)",
  )) {
    slider.dataset.number = "1";
    const value = el("input", "exact");
    value.type = "number";
    value.setAttribute(
      "aria-label",
      (slider.parentNode.textContent.trim().slice(0, 35) ||
        slider.id ||
        "Amount") + " value",
    );
    for (const key of ["min", "max", "step", "value"]) value[key] = slider[key];
    slider.after(value);
    slider.addEventListener("input", () => (value.value = slider.value));
    value.onchange = () => {
      if (value.value !== "") {
        slider.value = value.value;
        for (const type of ["input", "change"])
          slider.dispatchEvent(new Event(type, { bubbles: true }));
      }
      value.value = slider.value;
    };
    value.onkeydown = (e) => {
      if (e.key === "Enter") value.blur();
    };
  }
}
bindNumbers(document);
new MutationObserver((records) => {
  for (const record of records)
    if (record.addedNodes.length && record.target instanceof Element)
      bindNumbers(record.target);
}).observe(document.body, { childList: true, subtree: true });
