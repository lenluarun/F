# Stageworks 1.2 engineering inventory

This preview ships the Electron mixer. A separate native Qt player is available as source. The phase numbers identify delivery checkpoints. Open acceptance tests describe remaining work. The controller, cameras, native SDKs and target GPU need a dedicated lab.

## 1.2 acceptance notes

Run npm run build, then node --test tests/control.cjs tests/remote.cjs tests/ltc.cjs. The standalone Linux test tests/workspace.cjs accepts a packaged Electron executable as its argument. It needs Playwright Core and /usr/bin/chromium. It uses a disposable desktop profile, loopback HTTPS and a headless mobile viewport. Test-only TLS overrides handle the generated certificate. Operators should verify the QR address and fingerprint.

The controller uses one React desk. Named presets save panel order, visibility, monitor settings and dimensions. The renderer owns the mix and still shares its event loop with desk commands. A timer backs up the animation clock. This does not isolate playback from every long task or driver outage. A requested WebGPU power mode is a hint. Separate WebCodecs demux is optional.

The menu expansion covers slot clipboard, shader look transfer, show history, deck/layer/column duplication, launch rule inheritance, labels and colors. The project still has ten fixed slots per layer per bank, four fixed grouping buses, docked panels and English menus. Arbitrary column insertion, floating panels, a complete shortcut editor, every context action, all hardware protocols and full transactional history are outside this preview. Test a real phone, network, displays and hardware GPU before a live event.

## Build and verification for each phase

All paths below are relative to the repository root. Source files in the release ZIP include complete implementations for shipped work. Run the build in README.md for the target OS. For native playback, install CMake 3.21+, a C++20 toolchain and Qt 6.8.3 with Multimedia, Widgets and OpenGLWidgets. Set CMAKE_PREFIX_PATH to the Qt kit. Use the MSVC developer console on Windows or Xcode command line tools on macOS.

```sh
cmake -S native -B build/player -DCMAKE_BUILD_TYPE=Release
cmake --build build/player --config Release
node --test tests/control.cjs tests/ltc.cjs
```

Launch StagePlayer from the build folder (Release on Visual Studio). Press O for a local clip, D for the next display, Space to pause, arrows to seek and Escape to return. The Linux CI test requires the player to draw a decoded video frame within 20 seconds. The desktop tests take an absolute path to a packaged executable and require playwright-core 1.65.2. Run node tests/console.cjs and node tests/installed.cjs separately with this argument. The latter creates temporary local files, uses synthetic camera input and binds loopback UDP ports 6454 and 7000.

| Phase | Goal and IDs | Primary paths | Delivery and test |
|---|---|---|---|
|0|Inventory, dependency review, A–J|docs/Phases.md|Review open rows and dependency terms before commercial deployment.|
|1|Build and architecture, I J|native/CMakeLists.txt, .github/workflows/windows.yml, package.json|Build the native player and the desktop mixer. Qt migration is partial.|
|2|Decode to display, B1 E1|native/main.cpp, studio/output.html, console/src/engine/VideoFrames.ts|Play a supported MP4, verify cadence with a frame counter. CI uses WebM.|
|3|Grid, playback, A1–A8 J|studio/show.js, studio/app.js, studio/engine.js, console/src/components/Deck.tsx|Run both desktop suites. Verify timed seeks with a numbered clip.|
|4|Scoped effects, C1–C3|studio/performance.js, studio/chain.js, console/src/engine/compositor.wgsl|Run console test with TEST_GL=1 and a WebGL2 adapter. Check known RGB inversion.|
|5|Modulation, C4–C6|studio/tools.js, studio/meter-worklet.js|Feed a sweep and observe successive bass, mid and high responses.|
|6|Decks and groups, A9–A13|studio/console-host.js, console/src/components/Monitors.tsx|Eject a group while another group continues. Adjustment routing remains open.|
|7|Projection, E1–E9|studio/screens.js, studio/app.js, tests/installed.cjs|Check half-width rendered slice and corner pin. Additional projectors need field testing.|
|8|Video I/O, D1–D5|studio/inputs.js, studio/main.cjs|Simulate a camera and release it. Dedicated SDKs remain open.|
|9|Controllers, G1 G2 G5|studio/control.cjs, studio/bridge.cjs, tests/control.cjs|Verify local authentication, WebSocket messages, OSC and remapped keys.|
|10|Lighting, F1–F7|studio/artnet.cjs, studio/lighting.js|Verify UDP I/O and RGBW boundary with ArtSync.|
|11|Sync, G3 G4 C7|studio/ltc-worklet.js, tests/ltc.cjs|Decode synthetic 24, 25 and 30 fps LTC. DJ links and VST hosting remain open.|
|12|Extensibility, packaging, H1–H3 I1–I4|docs/Plugins.md, scripts/build_zip.py, scripts/package-native.mjs, build.ps1, packaging/Stageworks.iss|Verify chain round-trip, hashes, install and uninstall. Native plugins and endurance qualification remain open.|

## Acceptance register

P0 covers essential show operation. P1 covers production extensions and P2 covers specialized integrations. Partial rows identify the supported subset. Open rows are future acceptance criteria.

|ID|Feature|Module|Priority|Risk|Status and manual acceptance test|
|---|---|---|---|---|---|
|A1|Direction, scrub and tempo|Mixer|P0|Medium|Partial. Seek in Preview, set four beats, then reverse a numbered video. Reverse uses silent seeks.|
|A2|Concurrent grid|Deck|P0|Low|Trigger two rows and see both pictures with Screen.|
|A3|Transform and blend|Renderer|P0|Low|Rotate 90°, scale and fade a layer.|
|A4|Clip parameters|Inspector|P0|Medium|Trim, loop and apply a clip shader, then reopen.|
|A5|Playback modes|Mixer|P0|Medium|Select Once, Loop, Ping pong and Random. Check boundaries on numbered video.|
|A6|Quantize|Clock|P0|Medium|At 120 BPM queue one bar and check two-second boundaries.|
|A7|Blend family|Renderer|P0|Medium|Compare eight choices against color patches. Dodge and burn use Canvas.|
|A8|Column cue|Deck|P0|Low|Launch a populated column and verify one current clip per layer after fade.|
|A9|Independent preview|Monitors|P0|Low|Click a caption to inspect then the thumbnail to launch.|
|A10|Deck swap|Model|P0|Low|Switch banks and verify the playing cue continues.|
|A11|Groups|Mixer|P1|Medium|Partial. Assign two rows to group 1, set shared opacity, eject. Effects apply to each member individually.|
|A12|Adjustment layer|Renderer|P1|High|Open. Verify a router affects lower group members only.|
|A13|Fill|Inspector|P1|Low|Run Reset transform and fill on portrait footage. Check center crop.|
|B1|Movie codecs|Decoder|P0|High|Partial. Play WebM and supported MP4/MOV. AVI, DXV and native HAP need additional decoding.|
|B2|Sound, images, PDF|Decoder|P0|Medium|Partial. Play WAV and MP3, open PNG. AIFF and PDF require conversion.|
|B3|Compressed HAP upload|Renderer|P1|High|Open. Inspect texture format for BC1 or BC3 without RGB expansion.|
|B4|DXV and HAP variants|Decoder|P1|High|Partial. Convert three HAP variants and inspect with ffprobe. DXV playback remains open.|
|B5|Alpha|Renderer|P1|High|Partial. Composite transparent PNG over patterns. Final program is opaque.|
|B6|Media index and relink|Browser|P0|Medium|Partial. Inspect thumbnails, replace missing media via Import. Automated relinking remains open.|
|B7|Converter|Ingest|P1|Medium|Convert a four-second sample with scripts/ingest.py. Confirm duration.|
|C1|100+ visual choices|Effects|P1|Medium|30 GLSL looks, 9 original sources and 64 motion/shape presets. Try CRT, Edge Detection, Polka Dot, Polar Kaleido, Mirror Quad and Posterize.|
|C2|Effect scopes|Mixer|P0|Medium|Set one clip to monochrome and composition to CRT. Switch clips and check scope.|
|C3|Procedural sources|Patterns|P0|Low|Launch Cascade · Lines with no media attached.|
|C4|Timeline modulation|Modulation|P1|Medium|Partial. Choose ramp, reverse, triangle or random on a layer slider. Independent timeline editor remains open.|
|C5|Tempo and LFO|Clock|P0|Medium|Tap four beats and compare sine, square and triangle.|
|C6|FFT|Audio|P1|High|Partial. Connect input, map bass to zoom. One numeric layer binding at a time.|
|C7|VST3|Audio|P2|High|Open. Load a gain plugin, bypass and compare RMS.|
|C8|GLSL manifest|Effects|P1|Medium|Partial. Apply JSON in Effect chain. File watching and arbitrary shader loading remain open.|
|D1|NDI|IO|P2|High|Open. Loop RGBA video between independent endpoints and measure latency.|
|D2|Spout and Syphon|IO|P2|High|Open. Send and receive an OS-native texture.|
|D3|DeckLink, AJA, Datapath|IO|P2|High|Open. Check each vendor input and output against reference timing.|
|D4|USB camera|IO|P0|Medium|Start and stop a selected camera. Verify capture indicator clears.|
|D5|Network video settings|IO|P2|High|Open. Enable a sender and verify discovery.|
|E1|Fullscreen targeting|Output|P0|Medium|Select a display, open it, press Escape. Ctrl+Shift+D closes all outputs.|
|E2|Screens and slices|Mapping|P1|High|Add slices to separate displays. Change input X and check output position stays fixed.|
|E3|Warp, polygons and masks|Mapping|P1|High|Partial. Verify corner pin on primary and four mask presets. Free points, curves and multi-select remain open.|
|E4|Helpers|Mapping|P1|Low|Partial. Verify 8×8 grid. Slice identification remains open.|
|E5|Transform shortcuts|Mapping|P1|Low|Partial. Center, mirror, reorder, match and fill halves with buttons. Context menu remains open.|
|E6|Mapping keys|Mapping|P1|Medium|Partial. Ctrl+D duplicates a slice. Pointer constraints remain open.|
|E7|Edge blending|Mapping|P1|High|Partial. Align complementary horizontal feathers. Gamma correction and wrap-around remain open.|
|E8|Slice transform effect|Effects|P1|High|Open. Route source to masked polygon and fixture targets.|
|E9|Test card|Mapping|P0|Low|Verify moving diagonal over color bars.|
|F1|Art-Net|Lighting|P0|Medium|Capture ArtDmx at the target address.|
|F2|Virtual universes|Lighting|P1|Medium|Partial. Patch 171 RGB pixels. Check the second universe and brightness. Independent universe controls remain open.|
|F3|Fixture editor|Lighting|P1|High|Partial. Set grid width, RGBW and serpentine. Free placement and dummy channels remain open.|
|F4|Nodes|Lighting|P1|Medium|Partial. Send to manual unicast IP. Discovery and broadcast remain open.|
|F5|Patch view|Lighting|P1|Medium|Partial. Flip pixels and adjust contrast. Overlap view remains open.|
|F6|ArtSync|Lighting|P1|Medium|Verify opcode 0x5200 after universe packets. Check requested delay rounded to send ticks.|
|F7|DMX input|Lighting|P0|Medium|Change master with channel one.|
|G1|MIDI and OSC|Control|P0|Medium|Partial. Learn a layer CC and send /stage/master. Full controller mapping remains open.|
|G2|REST and WebSocket|Control|P1|Medium|Partial. Verify documented transport and mixer subset. Full UI parity remains open.|
|G3|LTC|Sync|P1|High|Partial. Send forward non-drop code through default input to trigger the current bank. No continuous chase.|
|G4|DJ protocols|Sync|P2|High|Open. Compare BPM and track identity against each hardware deck.|
|G5|Keys|Control|P1|Low|Partial. Assign ten column keys and reopen. Global key editor remains open.|
|H1|FFGL and ISF|Plugins|P2|High|Open. Test ABI, shader compatibility and crash containment.|
|H2|Graph editor|Plugins|P2|High|Partial. Reorder a linear effect chain and export JSON. Branching, custom transitions and native export remain open.|
|H3|Marketplace manifest|Plugins|P2|Low|Inspect docs/content.json and apply its effect payload.|
|I1|Grid and monitors|UI|P0|Low|Check 40 cells and independent previews at 1920×1080.|
|I2|Inspectors|UI|P0|Low|Change clip, layer and composition settings independently.|
|I3|Browser|UI|P0|Low|Partial. Search Files, Sources and Effects in the right dock. Left dock placement remains open.|
|I4|Preferences and notes|UI|P1|Medium|Partial. Save notes and inspect output, audio, DMX and MIDI controls. Registration stub and scaled-display certification remain open.|
|J1|Versioned shows|Persistence|P0|Medium|Partial. Open a v1 eight-column project, collect media and reopen. Named sections remain open.|

## Architecture and timing

The studio uses an isolated, sandboxed renderer. studio/main.cjs owns dialogs, media registrations, display windows, telemetry and local sockets. studio/bridge.cjs exposes named requests to the controller window. Local files are streamed through opaque stage-media URLs with byte ranges. The show model is plain versioned JSON in studio/show.js. studio/console-host.js connects React and Zustand to the same show as the classic UI. Command coverage and undo are partial. The project has no global event log.

studio/app.js uses monotonically timed animation callbacks and the selected frame-rate limit. A late tick advances time once and skips missed presentations. The media element provides the media clock and audio. console/src/engine/VideoFrames.ts queues packets for WebCodecs, seeks to keyframes, closes superseded frames and uses native playback when timestamps diverge. The renderer owns VideoFrames. studio/engine.js composites through WebGPU after opt-in when supported, falling back to Canvas for filters and device errors. WebGL2 runs the named shader passes. Intermediate canvas copies and readbacks cost bandwidth. Test with actual assets and the performance computer before a show. The output is opaque and capture uses Chromium WebM.

studio/meter-worklet.js runs in the audio worklet and estimates intersample peaks with four phases. Its metering messages still allocate. studio/ltc-worklet.js decodes forward timecode edges. The microphone supplies analysis only and stays out of the master. The separate Qt player uses QMediaPlayer and QVideoSink, holds the latest frame, and draws to QOpenGLWidget with CPU image conversion. Its GL context is owned by the Qt GUI thread. The requested dedicated native render thread, compressed HAP uploads and allocation-free master pipeline remain open.

## Qualification and risk

A four-hour acceptance run requires the intended computer and content. Record CPU, GPU, resident memory, frame intervals and output video before and after a steady-state warmup. Alternate eight 4K HAP layers every sixteen bars. Trigger a numbered visual with a synchronized LED and measure onset with a high-speed camera. Reject crashes, sustained memory growth, burst drops, GPU usage at or above 70% or latency of two or more frames. This release has no qualifying 4K HAP path or measured latency claim. Run the preview at up to 1080p. Software rendering on a cloud host cannot establish physical display timing.

Open deployment inputs include the target GPU, licensed SDKs, projector layout, interface hardware and signing identities. Apple notarization requires a Developer ID and Apple credentials. Test hot-unplug recovery on the target display and camera. Keep live control on trusted interfaces. Secure a show backup before migrating it.

## Dependency and integration review

|Component|Terms and obligations|
|---|---|
|Electron, Chromium, Node|MIT and component-specific notices. Distribute Electron LICENSE and LICENSES.chromium.html with the runtime.|
|React, React DOM, scheduler, Zustand, ws|MIT. Preserve copyright and license texts in studio/licenses and studio/desk.|
|Mediabunny|MPL 2.0. Preserve notices and provide the corresponding covered source including changes. See the exact package link in THIRD-PARTY.txt.|
|Vite, esbuild, Tailwind, packager, TypeScript, Playwright|Build tools under MIT, BSD or Apache 2.0 as applicable. Preserve relevant notices when redistributing tool binaries. Package versions are locked in package-lock.json.|
|Qt 6 and Qt Multimedia|Native source target only. Review module-specific LGPLv3, GPL or commercial terms. LGPL distribution requires notices, relinking rights and appropriate source access.|
|FFmpeg|Ingest invokes a separate local executable. LGPL by default for many builds. GPL options change obligations. Nonfree builds can prohibit redistribution. Check enabled libraries and patents.|
|HAP, Snappy|Vidvox HAP and Snappy have permissive BSD-style notices. Retain them if integrated. The CLI uses the user's FFmpeg encoder.|
|DXV|No vendor SDK shipped. FFmpeg decoder availability grants no trademark, patent or encoder rights. Confirm applicable rights before distribution.|
|NDI, DeckLink, AJA, Datapath|No vendor runtime shipped. Check each SDK and driver agreement for binary redistribution and required attribution. AJA open components have their own licenses.|
|Spout, Syphon, FFGL, ISF|Pending integration. Pin exact SDK revisions and preserve library and individual shader licenses.|
|VST3 and JUCE|Review the selected SDK revision, Steinberg trademark rules and each plugin license. JUCE has separate AGPL/commercial terms.|
|DJ protocols and LTC|The LTC receiver is original. Check interoperability terms and local law for DJ protocols. Review open-source copyleft before incorporating third-party code.|
