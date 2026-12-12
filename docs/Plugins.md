# Stageworks content SDK

Version 1 accepts declarative effect chains. Open Composition → Effect chain. Select Add effect, choose a shader and set its amount. Move a node upward to change processing order. Undo and Redo operate on the current editor session. Copy the JSON for reuse in another show. Paste the following example and click Apply JSON to mirror and then tint the program.

```json
{"format":"stageworks.effects","version":1,"nodes":[{"look":"Mirror Quad","amount":1},{"look":"Sepia","amount":0.55}]}
```

Each node consumes the previous RGBA image and outputs a new image of the same dimensions. Use an exact shader label from the selector and a numeric amount from 0 to 1. Up to eight nodes can run after the composition shader and before alignment and final master fade. An empty list bypasses the chain. Unknown effects, invalid amounts and unsupported versions are rejected before replacing the current list. The chain is saved with the show.

The example catalog in content.json defines the catalog format, version and an items array. Each item has a stable ID, display title, publisher, minimum application version, type and payload. Copy only the payload object into the editor. Distribution is manual. Executable plugins, arbitrary shaders, FFGL and ISF imports require future hosts.
