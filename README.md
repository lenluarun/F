# Lenlu Stageworks

Stageworks is a standalone desktop visual performance mixer from Lenlu Groups. Launch local clips to music, mix up to eight layers and send the composition fullscreen to a projector. The first launch opens **First light**, a playable show with 73 animated source choices and a small original sample pack.

**[Read the operator manual](docs/Manual.md)** · Developed by Arunesh for Lenlu Groups. In the app, choose **Help → User manual** for the offline edition.

## Smoother playback in 1.3.1

For simple full-frame layers, the mixer blends smaller sources at the largest input size and scales once to the selected output. Fine edges can look slightly different with nonlinear blends. Transforms, filters and custom mixers use the full program canvas. Video mute keeps the clip clock and audio running. During a fade, Stageworks can hold the previous clip for up to two seconds while the next one loads.

For more headroom, choose **Program** in the workspace monitor settings and set cue volume to zero. This pauses the hidden preview decoder. The program resolution and recording settings stay unchanged. In large folders, search covers the whole listing once loaded. Use **Show more** to display the next 100 entries.

## Stageworks 1.3 suite

The Windows x64 installer adds **Stageworks** and **Stageworks Converter** to the Lenlu Groups Start menu. Use **Stageworks → Video converter** for batch jobs and previews. See the [converter guide](docs/Converter.md) for formats, lossless settings and limitations.

- Master opacity controls picture only. Master audio controls the program mix and recording. Blackout silences both. Type a value and press Enter or move focus to apply. The transport and row faders use percentages. The inspectors use native parameter units.
- Browse local folders in Files. Use **…** to pick a directory, **↑** to go up, **♥** to pin a location and **⊞** to switch views. Drag clips to move or swap. Hold Ctrl while dropping to copy. Hover on a deck tab for 400 ms to switch decks.
- Use the effect stack in Clip, Layer, Group or Composition. Drag a row by its handle to reorder processing. Use **Layer → Blend modes** to select a mixer or compile a local GLSL expression. WebGL 2 is required for the extra modes.
- **Stageworks → Audio Preferences** routes program and preview, selects FFT and LTC inputs and scans VST folders. Device and channel support depend on Chromium and the OS. Buffer size is a latency request. Native ASIO and VST hosting are unavailable.
- **Output → Fixture Editor** creates profiles. Choose **Close & save**, then apply **Art-Net lighting** to start output. Static channels follow the pixel data.
- **Stageworks → Check for Updates** checks the latest stable GitHub release. The updater requires a matching SHA-256 digest. Save before installing. Automatic relaunch targets the bundled Windows setup, a writable Stageworks.app or the standard Stageworks-linux-x64 directory. Other verified packages open in the file manager. Private builds may use the STAGEWORKS_GITHUB_TOKEN environment variable.

## Changes in the 1.2 preview

- **Workspace** resizes and reorders the dock. Drag panel seams, save a preset and choose preview size, fit or frame rate.
- **GPU** lists local graphics information and requests permission for WebGPU. Canvas 2D is the default. Device preferences are subject to operating system support.
- **Remote** starts a password-protected HTTPS controller. Choose a LAN address, set a password and scan the displayed QR code. Check the certificate fingerprint before connecting. Stop and revoke sessions from the desk. Use only a trusted private network.
- Right-click clips, layers, monitors, columns and other surfaces for commands. Preview and trim has separate start and end handles. Launch rules support inherited timing, fader restart and column participation.
- The single desk starts directly. Background playback continues when the control window is minimized. Test your real projector and disable computer sleep during a show.

## Install on Windows

Use **Lenlu-Stageworks-Setup-1.3.1-x64.exe** from the Windows x64 artifact on the [builds page](https://github.com/lenluarun/stageworks/actions/workflows/windows.yml). Run the installer, then open **Lenlu Groups → Stageworks** in Start. The installer includes the application, media runtime, demo sources and this guide. It installs under your Windows account and runs offline. The distribution is unsigned.

For portable use, extract the entire Windows x64 ZIP and open **Stageworks.exe** inside the extracted folder. Keep its DLLs and resources alongside the executable. The target platform is 64-bit Windows 10 (build 19041 or later) and Windows 11. On a show computer, try your clips and displays at the intended resolution before going live.

## macOS, Linux and source

Use the arm64 build on Apple silicon or x64 on an Intel Mac. Open the DMG and drag Stageworks.app into Applications, or extract the ZIP. The build is ad-hoc signed and lacks Apple notarization. On x64 Linux, extract the tar.gz to a folder and run ./Stageworks from it. The program requires a graphical session and the system libraries supported by Electron 45. All three desktop packages contain the renderer, sample media and an offline studio.

The Source ZIP contains the full source, WGSL shaders, compiled frontend, sample pack and MANIFEST.json. Each manifest entry gives the SHA-256 digest for one archive member. Compare the downloaded archive's hash with SHA256SUMS.txt on the release page.

## Play your first show

1. Open Stageworks. **First light** starts with four layers, a running neon countdown and ten columns. Click a thumbnail to launch it. Click its title or Shift-click to inspect it in **Preview** while Program continues.
2. In **Files**, click **Import**, then drag a file to a slot or double-click to load it into the selected slot. Try **Sources** for animated generators. The library search and media-type filters work locally.
3. Move a layer opacity slider or try **Screen** blending. **M** mutes its picture, **S** solos it, **B** bypasses it, and the speaker button mutes its audio. **A | B** cycles crossfader routing. Press **1** through **9**, or **0** for column 10, to cue a whole column. Empty slots keep playing their current source.
4. Use **Tap** and select a quantize interval to launch on the next beat or bar. **Sync** opens MIDI clock settings. **Resync** aligns the downbeat now. In the Clip inspector, click an empty cue button to store the Preview playhead. Click it again to jump, or Shift-click to overwrite it.
5. Choose **Output → Display and corner pin** to select an extended display and set program resolution and frame rate. **Open output** sends the show there. Escape closes the output window. In **Record**, capture the mixed program and audio as WebM or save a PNG.
6. Choose **Composition → Save show** or **Collect show and media**. The studio reads eight-column Stageworks 1.0 projects and maps their assignments and active clips to ten-column decks. Save a new copy for use with 1.2.

The diamond beside a layer parameter learns a MIDI CC from the next controller movement. Click an assigned diamond to clear it. Preview audio has its own listening level on the selected preview device and stays outside the program recording. Timecode displays elapsed media time at 30 non-drop frames per second.

## Rendering and meters

Studio can use WebGPU for compositing after opt-in on compatible devices. The pipeline handles affine transforms, crossfader weights and six blend modes. With the additional decoder enabled, supported MP4, QuickTime and Matroska video tracks use renderer-local demuxing and WebCodecs when available; Chromium media playback handles audio and fallback picture. Eligible video frames go straight to the GPU as external textures. Layer filters or device loss use the Canvas 2D compositor. Frame rate is a target. Measured program FPS, CPU, system RAM and audio format appear in the header. NVIDIA GPU load and memory require nvidia-smi. Unavailable readings display a dash.

The master audio worklet measures left/right RMS and a four-times oversampled intersample-peak estimate at approximately 60 updates per second. A silent show reads silence. Open the layer inspector's Audio controls to change the mix.

## Desk controls

| Control | What it does |
| --- | --- |
| Clip slot | Launch a clip and select its layer. Shift-click selects the slot for editing. |
| Deck selector | Switch between up to 16 named decks. Live clips continue while you browse another deck. Each deck has ten columns per layer. |
| Layer name / square | Select or stop that layer. Click an empty slot to select an import destination. |
| Source library / Import media | Assign a generator or media file to the selected slot. A batch import fills subsequent empty slots, wrapping to the start of the row. The selected slot can be replaced. |
| Clear slot / Remove layer | Remove cue assignments from the show. Source media stays on disk. |
| Live input | Choose a Windows video device and start a webcam or capture card in the selected slot. Stop all cameras releases the devices. Reopening a show leaves camera cues stopped until you start them. |
| Preview / trim | Shift-click a slot, then open its silent preview while the live program continues. Set in and out points in seconds to play and loop a section of a video or audio clip. |
| Layer controls | Adjust opacity, audio gain, playback speed, zoom, pan, rotation, hue, saturation, brightness and contrast. Use Move up and Down to change the drawing order. Add blur or increase Audio zoom to make the layer pulse with the mixed audio. Select one of eight blend modes and choose cover, contain or stretch. |
| Loop / Mute / Pause / Position | Control local media playback. Pause also freezes an animated source. The position slider seeks through timed media. |
| A/B crossfader | Assign each layer to A, B or Thru. Moving the fader changes the picture opacity and audio level of the assigned layers. Thru layers keep their own levels. |
| Master / Blackout | Use separate picture and audio levels. The B key toggles blackout. Playback continues during blackout. |
| Output & control | Select 360p, 720p or 1080p at a 30 or 60 fps target, fullscreen display, four-corner perspective alignment, MIDI input or local OSC control. |
| Snapshot / Record | Save the program as PNG or record it with the mixed audio as WebM. Stop recording and choose a destination to keep it. Recording automatically moves to the save dialog at about 230 MiB. Corner pin applies only to the display. |

Supported file selections include MP4, M4V, MOV, WebM, PNG, JPEG, WebP, GIF, WAV, MP3, Ogg and M4A. Playback depends on the codec inside each audio or video file. VP8 video with Opus audio in WebM is covered by the installed-app test. If media is missing, reimport it into the affected slot and save the show again.

## External control

In **Output & control**, click **Enable MIDI** after connecting a controller. MIDI notes 36–45 on any channel launch columns 1–10. CC 7 sets master level from 0–127. Turn on **Follow MIDI beat clock** to follow an external 24-pulse-per-quarter-note clock for tempo and launch timing.

To use OSC, choose a free UDP port (default 7000) and click **Enable OSC**. Send a single OSC message from the same PC to 127.0.0.1. Supported argument tags are i (32-bit integer) and f (32-bit float).

| Address | Value |
| --- | --- |
| /stage/column | Column number 1–10 |
| /stage/master | Level 0–1 |
| /stage/blackout | 0 for live output, 1 for blackout |

### Art-Net and RGB fixtures

Open **Lighting** and choose one mode. Use **DMX control input** to listen for ArtDmx on UDP 6454. Select the interface on your show network and enter the console's zero-based universe. Channels 1 and 2 control master and A/B. Channel 3 switches blackout on at 128. Channel 4 accepts values 1–10 to cue a column. Channels 5–12 control the eight layer opacities, starting at the bottom.

For **RGB strip output**, choose a unicast destination, starting universe and pixel count from 1 to 4096. Leave columns at zero for a strip or enter a grid width. The sampler reads the center of each cell. Choose RGB, GRB, BRG or RGBW, set serpentine wiring or reverse the output. Patching starts at channel one and automatically spans universes without splitting pixels. RGB uses 170 pixels per universe, RGBW uses 128. Select 20–40 updates per second and an optional ArtSync packet after each frame. The default 40 ms delay is rounded up to a send tick. Apply after adjusting patch settings. On large arrays use dedicated unicast networking. Press B and wait for the output delay before stopping if your fixture holds the last look.

## Performance tools

Select a clip, then open **Stageworks → Performance tools and notes**. The Clip and Group menus also open this panel.

- Set Fit to beats to stretch a timed source over a number of beats. Zero uses normal speed. Use Forward for sound. Reverse, Ping pong and Random use silent video seeks and depend on keyframe density. Loop and Once are in the clip inspector.
- Choose a shader and amount for the clip, layer, group or composition. Shader looks need WebGL 2. Use **Composition → Effect chain** for up to eight extra passes, undo, redo and JSON exchange. See [Content SDK](docs/Plugins.md).
- Select a layer parameter, modulation source, cycle length and depth. Bass, Mid and High use the program mix until you connect the default audio input. The external signal feeds analysis only. Disconnect it in the same panel.
- Assign multiple layers to the same group number for shared picture opacity, effect settings and ejection. Group 0 leaves the layer independent.
- Store cue notes or change the ten column keys. For forward non-drop LTC, assign HH:MM:SS:FF to a clip and connect the default audio input to a timecode source. A matching frame launches the first matching clip in each layer on the current deck. Disconnect the input when finished.
- Under **Output → Screens and slices**, choose a display, open it, then add a slice. Input percentages crop the program. Output percentages, rotation, masks and left/right feather place it. Use Ctrl+D to duplicate. Remove all slices for full-frame output. The primary output also supports corner pinning. Escape closes the focused display. Ctrl+Shift+D closes all. Alignment overlays in Performance tools also appear in recordings and lighting samples.

### Local control API

Start the optional server in Performance tools. Select the token field and copy it. Keep this token private. Native clients connect to 127.0.0.1 at the displayed port with an Authorization header containing Bearer followed by a space and the token. Browser-origin requests are rejected. GET /state reads the mix. POST /command accepts JSON such as `{"action":"column","value":2}`. WebSocket /live sends state at four updates per second and receives the same commands. Supported actions include play, pause, stop, next, sync, column (1–10), bpm (30–300), blackout (boolean) and master, cross or volume (0–1). Stop the server to invalidate access.

### Media preparation

With Python 3 and a separate FFmpeg installation, run `python scripts/ingest.py input.mov output.webm` for studio playback. Use `python scripts/ingest.py input.mov output.mov --format hap_q` for a HAP-capable player. Other export choices are hap and hap_alpha. Existing destinations are protected.

## Scope

The 1.3 preview includes the Electron studio with 16 decks, eight layers, 30 GLSL looks, nine original generators and 64 shape/motion presets. The separate Qt single-clip player is supplied as source. Native HAP/DXV acceleration, dedicated capture and sharing SDKs, DJ links, VST3 and FFGL hosting and the four-hour 4K qualification remain open. The macOS packages require a macOS version supported by Electron 45. See [phase inventory, architecture, licensing and acceptance tests](docs/Phases.md).

## Build and verification

Install Node.js 24 and Python 3. Run **npm ci**, **python scripts/generate_mock_media.py**, then **npm run electron:dev** to build and open the desktop studio on Windows, Linux or macOS. **npm run package:zip** rebuilds, archives and verifies the source distribution. The optional **--video** flag for the sample generator rebuilds the bundled VP8 loop using FFmpeg. On Linux and macOS, **npm run build** followed by **node scripts/package-native.mjs** creates a standalone native package for the host.

On x64 Windows, install PowerShell 7 and Inno Setup 6. Run **pwsh -File ./build.ps1** in the project directory. The build downloads the pinned Electron runtime, FFmpeg tools and executable branding tool, verifies their SHA-256 hashes and creates the installer, portable ZIP and SHA256SUMS.txt in dist. The installed app uses local application files and opens its own windows.

The Windows workflow installs the EXE, launches the actual application and exercises simulated camera capture and device release, clip trimming, Art-Net input and output, multiple decks, crossfader assignment, layer order, clip cues, local video and audio decoding, blackout, OSC, fullscreen output pixels, corner pin settings, PNG export, WebM recording, media collection, show reopening and uninstallation. The driver supplies fixture paths to the native file dialogs. Physical projectors, camera drivers, lighting fixtures and MIDI controllers require an on-device check. Electron and Chromium license notices ship alongside the portable executable and in the installation directory.
