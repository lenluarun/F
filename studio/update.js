"use strict";
function updateDialog() {
  const dialog = el("dialog", "prefs"),
    status = el("p", "", "Checking GitHub Releases…"),
    meter = el("progress");
  meter.hidden = true;
  meter.style.width = "100%";
  dialog.append(
    el("h2", "", "Stageworks updates"),
    button("Close", () => dialog.close()),
    status,
    meter,
  );
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  dialog.id = "updates";
  stage
    .update("check")
    .then((result) => {
      if (result.current) {
        status.textContent = "You are up to date";
        return;
      }
      status.textContent = result.title;
      for (const line of result.notes.split("\n")) {
        const heading = line.match(/^#{1,6} (.*)/);
        dialog.append(
          el(
            heading ? "h3" : "p",
            "",
            heading ? heading[1] : line.replace(/^[-*] /, "• "),
          ),
        );
      }
      dialog.append(
        el("p", "", result.asset || "No compatible installer found."),
      );
      if (!result.asset) return;
      const install = button(
        "Install Update Now",
        async () => {
          if (rec || savingCapture) {
            status.textContent = "Finish recording before updating.";
            return;
          }
          if (dirty) {
            if (!confirm("Save changes before updating?")) return;
            $("save").click();
            status.textContent =
              "After saving, choose Install Update Now again.";
            return;
          }
          install.disabled = true;
          try {
            status.textContent = (await stage.update("install")) || "Ready";
          } catch (e) {
            status.textContent = e.message;
          } finally {
            install.disabled = false;
          }
        },
        "accent",
      );
      dialog.append(install);
    })
    .catch((e) => (status.textContent = e.message));
}
stage.onUpdateProgress((bytes, total) => {
  const meter = document.querySelector("#updates progress");
  if (meter) {
    meter.hidden = false;
    meter.max = total;
    meter.value = bytes;
    meter.previousSibling.textContent =
      [bytes, total].map((n) => (n / 1048576).toFixed(1) + " MB").join(" / ") +
      " · " +
      Math.floor((100 * bytes) / total) +
      "%";
  }
});
const updateButton = button("Check for Updates…", updateDialog);
updateButton.id = "checkUpdates";
updateButton.hidden = true;
document.body.append(updateButton);
