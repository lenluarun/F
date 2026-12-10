# Lenlu Stageworks

Stageworks is a standalone Windows visual performance mixer from Lenlu Groups. Launch local clips to music, mix up to eight layers and send the composition fullscreen to a projector. The first launch opens **First light**, a playable show with six built-in animated sources.

## Install on Windows

Download **Lenlu-Stageworks-Setup-1.0.0-x64.exe** from the [Stageworks release](https://github.com/lenluarun/F/releases/tag/stageworks-v1.0.0). Run the installer, then open **Lenlu Groups → Stageworks** in Start. The installer includes the application, media runtime, demo sources and this guide. It installs under your Windows account and runs offline. The distribution is unsigned.

For portable use, extract the entire Windows x64 ZIP and open **Stageworks.exe** inside the extracted folder. Keep its DLLs and resources alongside the executable. The target platform is 64-bit Windows 10 (build 19041 or later) and Windows 11. On a show computer, try your clips and displays at the intended resolution before going live.

## Play your first show

1. Start Stageworks. The program monitor begins playing the animated **Helix** source.
2. Press **1–8** or click a numbered column header to launch its assigned clips together. An empty slot in a launched column keeps the current clip on that layer playing.
3. Click **＋ Layer**, select a slot in the new row, then choose **Import media**. Importing starts the first selected file immediately. For another built-in animation, click a source in the library. Higher rows draw over lower rows.
4. Try **Screen** blending and lower the layer opacity. Change the launch mode to **Next beat** or **Next bar**, tap **Tap BPM** at least twice and select a fade time.
5. Connect a monitor or projector in Windows **Extend** mode. Open **Output & control**, choose the display and click **Done**, then **Open output**. Press **Esc** in the output window to close it. On a single screen, the output covers the desk until you close it.
6. Click **Save show** to store your cues and settings. Use **Collect media** to save a copy with the source files alongside it. Move the resulting show and its adjacent media folder together.

## Desk controls

| Control | What it does |
| --- | --- |
| Clip slot | Launch a clip and select its layer. Shift-click selects the slot for editing. |
| Deck selector | Switch between up to 16 named decks. Live clips continue while you browse another deck. Each deck has eight columns per layer. |
| Layer name / square | Select or stop that layer. Click an empty slot to select an import destination. |
| Source library / Import media | Assign a generator or media file to the selected slot. A batch import fills subsequent empty slots, wrapping to the start of the row. The selected slot can be replaced. |
| Clear slot / Remove layer | Remove cue assignments from the show. Source media stays on disk. |
| Layer controls | Adjust opacity, audio gain, playback speed, zoom, pan, rotation, hue, saturation, brightness and contrast. Use Move up and Down to change the drawing order. Add blur or increase Audio zoom to make the layer pulse with the mixed audio. Select one of six blend modes and choose cover, contain or stretch. |
| Loop / Mute / Pause / Position | Control local media playback. Pause also freezes an animated source. The position slider seeks through timed media. |
| A/B crossfader | Assign each layer to A, B or Thru. Moving the fader changes the picture opacity and audio level of the assigned layers. Thru layers keep their own levels. |
| Master / Blackout | Control overall picture and audio level. The B key toggles blackout. Playback continues during blackout. |
| Output & control | Select 360p, 720p or 1080p at a 30 fps target, fullscreen display, four-corner perspective alignment, MIDI input or local OSC control. |
| Snapshot / Record | Save the program as PNG or record it with the mixed audio as WebM. Stop recording and choose a destination to keep it. Recording automatically moves to the save dialog at about 230 MiB. Corner pin applies only to the display. |

Supported file selections include MP4, M4V, MOV, WebM, PNG, JPEG, WebP, GIF, WAV, MP3, Ogg and M4A. Playback depends on the codec inside each audio or video file. VP8 video with Opus audio in WebM is covered by the installed-app test. If media is missing, reimport it into the affected slot and save the show again.

## External control

In **Output & control**, click **Enable MIDI** after connecting a controller. MIDI notes 36–43 on any channel launch columns 1–8. CC 7 sets master level from 0–127.

To use OSC, choose a free UDP port (default 7000) and click **Enable OSC**. Send a single OSC message from the same PC to 127.0.0.1. Supported argument tags are i (32-bit integer) and f (32-bit float).

| Address | Value |
| --- | --- |
| /stage/column | Column number 1–8 |
| /stage/master | Level 0–1 |
| /stage/blackout | 0 for live output, 1 for blackout |

## Scope

Stageworks 1.0 has up to 16 eight-column decks, up to eight layers, six procedural sources and one fullscreen program output with a four-corner pin. It uses its own .stageworks show format. Resolume Arena projects, DXV, Wire/FFGL plugins, NDI/Spout, Art-Net/DMX, SMPTE timecode, multi-projector slicing and edge blending are outside this version. This is an independent Lenlu Groups product.

## Build and verification

On x64 Windows, install PowerShell 7 and Inno Setup 6. Run **pwsh -File ./build.ps1** in the project directory. The build downloads the pinned Electron runtime and executable branding tool, verifies their SHA-256 hashes and creates the installer, portable ZIP and SHA256SUMS.txt in dist. The installed app uses local application files and opens its own windows.

The Windows workflow installs the EXE, launches the actual application and exercises multiple decks, crossfader assignment, layer order, clip cues, local video and audio decoding, blackout, OSC, fullscreen output pixels, corner pin settings, PNG export, WebM recording, media collection, show reopening and uninstallation. The driver supplies fixture paths to the native file dialogs. Physical projectors and MIDI controllers require an on-device check. Electron and Chromium license notices ship alongside the portable executable and in the installation directory.
