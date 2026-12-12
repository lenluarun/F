# Lenlu Stageworks

Stageworks is a standalone desktop visual performance mixer from Lenlu Groups. Launch local clips to music, mix up to eight layers and send the composition fullscreen to a projector. The first launch opens **First light**, a playable show with nine built-in animated sources and a small original sample pack.

## Install on Windows

Download **Lenlu-Stageworks-Setup-1.1.0-x64.exe** from the [Stageworks release](https://github.com/lenluarun/F/releases/tag/stageworks-v1.1.0). Run the installer, then open **Lenlu Groups → Stageworks** in Start. The installer includes the application, media runtime, demo sources and this guide. It installs under your Windows account and runs offline. The distribution is unsigned.

For portable use, extract the entire Windows x64 ZIP and open **Stageworks.exe** inside the extracted folder. Keep its DLLs and resources alongside the executable. The target platform is 64-bit Windows 10 (build 19041 or later) and Windows 11. On a show computer, try your clips and displays at the intended resolution before going live.

## macOS, Linux and source

Use the arm64 build on Apple silicon or x64 on an Intel Mac. Open the DMG and drag Stageworks.app into Applications, or extract the ZIP. The build is ad-hoc signed and lacks Apple notarization. On x64 Linux, extract the tar.gz to a folder and run ./Stageworks from it. The program requires a graphical session and the system libraries supported by Electron 45. All three desktop packages contain the renderer, sample media and an offline studio.

The Source ZIP contains the full source, WGSL shaders, compiled frontend, sample pack and MANIFEST.json. Each manifest entry gives the SHA-256 digest for one archive member. Compare the downloaded archive's hash with SHA256SUMS.txt on the release page.

## Play your first show

1. Open Stageworks. **First light** starts with four layers, a running neon countdown and ten columns. Click a populated slot to launch it. Shift-click to inspect it in **Preview** while Program continues.
2. In **Files**, click **Import**, then drag a file to a slot or double-click to load it into the selected slot. Try **Sources** for animated generators. The library search and media-type filters work locally.
3. Move a layer opacity slider or try **Screen** blending. **M** mutes its picture, **S** solos it, **B** bypasses it, and the speaker button mutes its audio. **A | B** cycles crossfader routing. Press **1** through **9**, or **0** for column 10, to cue a whole column. Empty slots keep playing their current source.
4. Use **Tap** and select a quantize interval to launch on the next beat or bar. **Sync** opens MIDI clock settings. **Resync** aligns the downbeat now. In the Clip inspector, click an empty cue button to store the Preview playhead. Click it again to jump, or Shift-click to overwrite it.
5. Choose **Output → Display and corner pin** to select an extended display and set program resolution and frame rate. **Open output** sends the show there. Escape closes the output window. In **Record**, capture the mixed program and audio as WebM or save a PNG.
6. Choose **Composition → Save show** or **Collect show and media**. The studio reads eight-column Stageworks 1.0 projects and maps their assignments and active clips to ten-column decks. Save a new copy for use with 1.1.

The Studio and Classic desks share playback, media, cues, settings and the show file. Switch under **View → Classic desk** and return using **Studio desk**. The diamond beside a layer parameter learns a MIDI CC from the next controller movement. Click an assigned diamond to clear it. Preview audio has its own listening level on the default output device and stays outside the program recording. Timecode displays elapsed media time at 30 non-drop frames per second.

## Rendering and meters

Studio uses WebGPU for compositing when the device supports it. The pipeline handles affine transforms, crossfader weights and six blend modes. Common MP4, QuickTime and Matroska video tracks use renderer-local demuxing and WebCodecs when available; Chromium media playback handles audio and fallback picture. Eligible video frames go straight to the GPU as external textures. Layer filters or device loss use the Canvas 2D compositor. Frame rate is a target. Measured program FPS, CPU, system RAM and audio format appear in the header. NVIDIA GPU load and memory require nvidia-smi. Unavailable readings display a dash.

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
| Layer controls | Adjust opacity, audio gain, playback speed, zoom, pan, rotation, hue, saturation, brightness and contrast. Use Move up and Down to change the drawing order. Add blur or increase Audio zoom to make the layer pulse with the mixed audio. Select one of six blend modes and choose cover, contain or stretch. |
| Loop / Mute / Pause / Position | Control local media playback. Pause also freezes an animated source. The position slider seeks through timed media. |
| A/B crossfader | Assign each layer to A, B or Thru. Moving the fader changes the picture opacity and audio level of the assigned layers. Thru layers keep their own levels. |
| Master / Blackout | Control overall picture and audio level. The B key toggles blackout. Playback continues during blackout. |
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

For **RGB strip output**, enter your fixture's unicast IPv4 address, universe and pixel count (1–170). Stageworks samples the middle row of the program left to right and sends the colors at a 20 Hz target. Set the fixture to three consecutive channels per pixel, starting at channel 1. Press B to send black before turning the sender off if the fixture holds its last look. Hardware needs to support ArtDmx. Input and output use one universe and run one mode at a time.

## Scope

Stageworks 1.1 has up to 16 ten-column decks, up to eight layers, nine procedural sources and one fullscreen program output with a four-corner pin. It uses its own .stageworks show format. Resolume Arena projects, DXV, Wire/FFGL plugins, NDI/Spout, SMPTE timecode, multi-projector slicing and edge blending are outside this version. This is an independent Lenlu Groups product.

## Build and verification

Install Node.js 24 and Python 3. Run **npm ci**, **python scripts/generate_mock_media.py**, then **npm run electron:dev** to build and open the desktop studio on Windows, Linux or macOS. **npm run package:zip** rebuilds, archives and verifies the source distribution. The optional **--video** flag for the sample generator rebuilds the bundled VP8 loop using FFmpeg. On Linux and macOS, **npm run build** followed by **node scripts/package-native.mjs** creates a standalone native package for the host.

On x64 Windows, install PowerShell 7 and Inno Setup 6. Run **pwsh -File ./build.ps1** in the project directory. The build downloads the pinned Electron runtime and executable branding tool, verifies their SHA-256 hashes and creates the installer, portable ZIP and SHA256SUMS.txt in dist. The installed app uses local application files and opens its own windows.

The Windows workflow installs the EXE, launches the actual application and exercises simulated camera capture and device release, clip trimming, Art-Net input and output, multiple decks, crossfader assignment, layer order, clip cues, local video and audio decoding, blackout, OSC, fullscreen output pixels, corner pin settings, PNG export, WebM recording, media collection, show reopening and uninstallation. The driver supplies fixture paths to the native file dialogs. Physical projectors, camera drivers, lighting fixtures and MIDI controllers require an on-device check. Electron and Chromium license notices ship alongside the portable executable and in the installation directory.
