# Stageworks 1.3 operator manual

**Developed by Arunesh · A digital product by Lenlu Groups**

Stageworks mixes a local show on a desktop computer. The desk, the audience output and the optional phone controls have separate jobs. **Program** is the picture sent to the audience. **Preview** is the selected source. **Remote** sends commands to the desktop. No account, browser extension or cloud connection is required.

## Stageworks 1.3 suite

The Windows x64 installer adds **Stageworks** and **Stageworks Converter** to the Lenlu Groups Start menu. Use **Stageworks → Video converter** for batch jobs and previews. See the [converter guide](Converter.md) for formats, lossless settings and limitations.

- Master opacity controls picture only. Master audio controls the program mix and recording. Blackout silences both. Type a value and press Enter or move focus to apply. The transport and row faders use percentages. The inspectors use native parameter units.
- Browse local folders in Files. Use **…** to pick a directory, **↑** to go up, **♥** to pin a location and **⊞** to switch views. Drag clips to move or swap. Hold Ctrl while dropping to copy. Hover on a deck tab for 400 ms to switch decks.
- Use the effect stack in Clip, Layer, Group or Composition. Drag a row by its handle to reorder processing. Use **Layer → Blend modes** to select a mixer or compile a local GLSL expression. WebGL 2 is required for the extra modes.
- **Stageworks → Audio Preferences** routes program and preview, selects FFT and LTC inputs and scans VST folders. Device and channel support depend on Chromium and the OS. Buffer size is a latency request. Native ASIO and VST hosting are unavailable.
- **Output → Fixture Editor** creates profiles. Choose **Close & save**, then apply **Art-Net lighting** to start output. Static channels follow the pixel data.
- **Stageworks → Check for Updates** checks the latest stable GitHub release. The updater requires a matching SHA-256 digest. Save before installing. Automatic relaunch targets the bundled Windows setup, a writable Stageworks.app or the standard Stageworks-linux-x64 directory. Other verified packages open in the file manager. Private builds may use the STAGEWORKS_GITHUB_TOKEN environment variable.

## 1. Prepare the computer

1. Choose the package for the show machine. Windows x64 has a per-user installer and a portable ZIP. Extract the entire portable folder before launching Stageworks.exe. A Mac with an M-series chip uses arm64. An Intel Mac uses x64. Drag the app from the matching DMG to Applications. On Linux x64 extract the tar.gz and run Stageworks in a graphical session.
2. Compare the download with SHA256SUMS.txt. On Windows use Get-FileHash followed by the downloaded file path in PowerShell. On macOS use shasum -a 256 and on Linux use sha256sum. Stop if the hash differs. The Windows preview is unsigned and the Mac build is ad-hoc signed without notarization. Follow your organization's application approval policy.
3. Connect power. Attach projectors before launching and choose **Extend** in the operating system. A mirrored display will show the controls. Set the desk monitor as primary. Choose the audio output before starting the app.
4. Keep media on a local drive with space for captures. Copy cloud placeholders to disk. Do a rehearsal with the same display count, graphics mode, effects and recording settings you intend to use.
5. Open Stageworks. The First light demo runs immediately. Leave the audience output closed while preparing. If the header is crowded, maximize the window. The reference layout is 1920 × 1080. The mixer also adapts to smaller windows.

## 2. A first mix in five minutes

1. Move the A/B fader to the middle, raise Master and make sure the bottom strip does not show BLACKOUT. Starting from the demo, press **1** to launch the first column. Watch Program.
2. Hold **Shift** and click a different thumbnail. Preview changes while the active clip stays on air. Click the picture without Shift to launch it. The clip title can also be clicked for inspection.
3. Click a spare slot, open **Sources**, search for Starfield, then double-click its card. This assigns **and launches** the source. To keep it off air during preparation, mute that layer's picture and audio first.
4. Select Screen blending for a foreground particle layer. Lower its opacity until the background is visible. Try M to hide the picture, then restore it. Use the speaker separately to mute sound.
5. Tap the rhythm several times. Select one beat in the quantization control, press Resync on a downbeat and launch a column just before the next beat. Change to immediate timing for unsynchronized cues.
6. In **Composition**, choose **Save show**. Use a distinct rehearsal filename. Before moving computers use **Collect show and media**. Keep the collected show and its media folder together.

## 3. Understand what changes the live picture

The top band contains the application menus. The next band reports the active backend, measured frame rate and system information. The upper matrix holds ten columns per deck. The left edge of each row controls its layer. The transport separates the matrix from the lower panels.

| Gesture | Result |
|---|---|
| Shift-click a cell | Inspect without launching |
| Right-click a cell | Select it and show editing commands without launching |
| Click a populated picture | Trigger the selected source on its layer |
| Click an empty slot | Select an assignment destination |
| Click a column header | Cue each populated, participating layer in that column |
| Change deck | Browse another bank while active sources keep playing |
| Click the layer × | Eject that layer from the mix and keep its slot assignment |
| Clear slot | Remove the assignment. An active slot stops. The media file remains on disk |
| Stop | Eject active sources. Play can relaunch the selected column |
| Pause | Freeze active transports, then use Play to resume |
| B | Black out Program and mute the master mix while playback advances |

A layer's active clip can belong to another deck. An empty cell in a launched column leaves that layer playing. Eject the layer explicitly when a scene requires silence or transparency. Selecting a source is safe for inspection, but editing settings on a currently playing clip changes its output.

## 4. Workspace and monitors

Choose **Workspace** in the menu strip or **View → Workspace & preview**. The changes take effect as you work. Done closes the panel.

- Drag the horizontal seam immediately above transport to trade space between the matrix and lower panels. Drag a lower panel's right seam to resize the adjacent pair. Double-click a seam to restore the original sizes.
- Turn off a panel to redistribute space. Keep at least one panel visible. Use **Move left** repeatedly to change order. To move a panel right, move the neighbor on its right to the left.
- Choose **Both**, **Program** or **Preview**. Double-click a monitor picture to enlarge it. Escape leaves that fullscreen view. The Program grid is a desk overlay for checking alignment.
- Monitor widths of 160, 320, 640 and 960 pixels control the internal preview canvas. Set 12 or 24 FPS for lighter monitoring, or 30 or 60 for closer movement inspection. These controls leave the projector dimensions unchanged.
- **Fit** preserves the entire image with borders as needed. **Fill** crops to cover the monitor. **Stretch** fills the rectangle by changing the aspect ratio. These choices affect media preview. Use the layer's fit control to change the live image.
- Type a name and choose **Save layout**. The same name updates that saved layout. Pick a stored name and choose **Load layout** or **Delete layout**. **Reset to default** restores the current workspace and leaves saved presets available. The desk remembers its last layout on this computer separately from the show.

Example layouts: for a single operator, use Both with all four panels. For a dedicated output check, choose Program, hide the inspectors, and widen the monitors. For preparation, choose Preview, keep the library visible, and increase preview width to 640.

## 5. GPU permission and smooth playback

Open **GPU**. Stageworks asks the local runtime for adapter information. Where it can, it lists the active and available devices. A driver may expose hardware IDs instead of names. If the runtime blocks adapter inspection, the panel reports that information is unavailable.

1. Start in Canvas 2D and note FPS for a repeatable scene. Canvas and media playback can still use normal operating system acceleration.
2. To allow WebGPU compositing, select System default, High performance or Power saving and press **Allow & apply**. This records the preference for future launches. High performance usually favors a discrete adapter. Power saving typically favors integrated graphics. The driver and OS determine the actual device. A named physical GPU cannot be forced from WebGPU.
3. Check the engine report while playing. An unavailable adapter or unsupported effect can cause a Canvas 2D fallback even with permission. For a specific Windows adapter, configure the executable in Windows Graphics settings, restart the app and check the GPU page again.
4. Enable the optional additional WebCodecs decoder only for a comparison test. Relaunch the timed clip after changing it. Standard media playback remains responsible for audio. An extra decoder can increase memory use and reduce smoothness. Disable it if it does not improve your workload.
5. To withdraw WebGPU permission, select Canvas 2D and apply. To avoid extra decoding, also uncheck the decoder and relaunch the video.

If the rate drops, stop recording first. Try 320-pixel monitors at 12 FPS, remove heavy blur and shader passes, reduce the number of simultaneous movies, then test 1280 × 720 at 30 FPS. Close output windows before changing their format. Keep CPU and memory headroom. A dash in GPU telemetry means no reading is available. Some load and memory readings require NVIDIA's system utility.

Switching windows or minimizing the controller should leave an open output playing. The app disables background throttling, requests protection against app suspension and schedules fallback frames when animation callbacks stall. It cannot override forced sleep, logout, a lost graphics device, a disconnected cable, driver failure or process termination. Disable scheduled sleep and disruptive updates for a show according to local policy. Test the real display with the desk covered for at least a minute.

## 6. Media, clip editing and two-sided trim

Open **Files** to import local media into the library. Filter by type or search by filename. Drag to a cell or double-click a card to replace and launch the selected slot. **Clip → Import into slot** starts at the selected cell and fills available cells in the row for a batch. Check the destination before importing. A still or generator has no finite media trim.

**To loop seconds 2.5 through 7.25 of a movie**

1. Shift-click the movie. Right-click it and choose **Preview and trim**, or use the Clip menu. The separate dialog is silent. Wait for duration and the two sliders.
2. Drag **Trim start** to the first wanted frame. Use **In at playhead** to place that edge at the current player position. Enter 2.5 in In for a precise time in seconds.
3. Drag **Trim end** to the last wanted point. Use **Out at playhead** or enter 7.25 in Out. The colored bar marks the selected span. The end control previews just before the boundary.
4. Choose **Apply range**. The range is 4.75 seconds. In must be at least zero and strictly less than Out. Out cannot exceed the file duration. A blank Out means the end of the file.
5. Select looping in the clip inspector and launch the slot. Check both boundaries. With Once, playback stops at the out point. Save the show to retain the edit. Another assignment of the same file can have a different range.
6. To undo a trim inside the dialog, choose **Full length** and apply. To discard edits, close the dialog without applying. The source file is unchanged.

Cue buttons are separate from trim points. Move the preview scrubber, click an empty cue to store the position and click a stored cue to recall it. Shift-click replaces a cue. Keep cue positions within the selected range. Long intervals between encoded keyframes can make reverse playback and seeks visibly uneven.

Use Forward for audio. Reverse, Ping pong and Random perform silent video seeks. Fit to beats in Performance tools changes the speed so the selected length follows the beat count. Zero returns to normal speed. For cameras, choose **Clip → Live input**, select the input and start it. Stop all cameras releases the devices. Reopen camera cues manually after loading a show.

## 7. Editing a set

Right-click a track for layer commands, a column for scene commands, the deck selector for bank commands, or a library card for selection and launch. Right-click transport to access playback commands, a range slider for minimum, midpoint and maximum, or a monitor for output and preview commands. Text fields use native editing actions. Commands can be disabled when their target is unavailable.

- **Clip:** Copy and Paste copy the assignment, including settings. Paste into a spare cell to stage a variant. Pasting over the active slot stops that slot. Cut also clears the original. The clipboard lives inside this app.
- **Layer:** Duplicate copies all assignments and starts the copy ejected. Check the new layer's routing and MIDI assignments before use. Move up brings the layer toward the foreground. Up to eight layers are supported.
- **Column:** Duplicate searches to the right for an empty column and wraps around the deck. Clear removes that column's assignments after confirmation. To add more than ten scenes, use another deck.
- **Deck:** Add, rename, duplicate or remove a bank. Duplicate copies assignments into a new bank and leaves the original clips playing. There are up to sixteen banks. Save a copy of the show before removing a deck.
- **Labels:** Choose Label & color from the relevant menu. A clip display label does not rename the source file. Layer names appear in the left controls. Column names appear above the cells. Group names are visible in Launch rules.
- **Effects:** Copy a clip, layer, group or composition effect and paste the shader look and amount at another supported level. The ordered master chain has its own editor and history.
- **History:** Composition Undo and Redo restore snapshots of show edits. Rapid edits are grouped, up to 60 snapshots. Restoring a snapshot relaunches active clips and can reset playheads and camera activity. Use during preparation. These commands are disabled during recording. Saved files, external hardware, remote sessions and workspace presets have independent lifetimes.

## 8. Timing, routing and effects

The internal tempo accepts 20–500 BPM. Tap uses recent intervals. Resync places beat one now. Quantize controls the next launch boundary from a quarter beat up to four four-beat bars. One quarter of a beat corresponds to a sixteenth note in 4/4. At 120 BPM one beat lasts half a second and one bar lasts two seconds.

**Launch rules** let a cue override its surroundings. Start with transport timing and normal column participation. The app applies the group, then layer, then column, then clip overrides. Inherit skips that level. A clip set to Immediate can launch instantly while the rest of its column waits. Ignore column leaves an ambient layer running while other layers change. Direct clip triggers still work. Restart on rise retriggers an active clip when its layer opacity is raised from zero in the desk. Fader settings inherit through group, layer and clip.

Set group membership in **Stageworks → Performance tools and notes**. Group zero is independent. Groups 1–4 share opacity and shader choices. Eject group stops its members. A/B routing is separate. Assign a background to A and an alternate to B. Slide toward A for the first, toward B for the second. Leave titles on Thru. The fader changes both assigned picture and audio. M hides picture, S isolates soloed layers, B on a row bypasses it, and the speaker controls audio. The keyboard B acts on the whole show.

The composition inspector sets master, speed, volume and pan. The layer inspector handles positioning, rotation, zoom, fit, blend and image adjustments. The clip inspector adds per-source transforms and transport. Try Screen for bright particles, Add for light trails and Multiply for dark texture. Start effects at low amounts. Performance tools also offer waveform modulation and Bass, Mid and High analysis. Start with the program audio, then choose a microphone only if needed. The analysis input does not feed the master recording.

Use **Composition → Effect chain** for up to eight ordered shader passes. Order matters. Compare the same two effects in both orders before saving a preset. Shader looks require WebGL 2. High blur and multiple passes cost frame time. Check the result on Program and the real screen.

## 9. Displays, slices and recording

Select **Output → Display and corner pin**. Choose 640 × 360, 1280 × 720 or 1920 × 1080 at 30 or 60 FPS. Select the extended screen. Open output and confirm the audience sees the mix. Escape in that window closes it. Ctrl+Shift+D closes display outputs. Closing the desk ends the application.

Use a grid or test pattern before aligning. Move one corner at a time using percentages. Keep the corners in perimeter order and avoid crossing edges. Reset corners if the picture disappears. **Screens and slices** lets you open other displays, crop a region of the input and place it on part of an output. Start with a full-frame slice. For a two-way split, use the left 50 percent of the input for the first display and the right 50 percent for the second. Leave both output rectangles full size. Adjust masks, rotation and overlap only after confirming the crops.

Use the **Record** browser tab to save a PNG or start WebM capture. Stop recording and choose a file. Wait for confirmation before quitting. Capture includes Program and its mixed audio. Projector corner pin and the preview listening channel stay outside the recording. A capture approaches its save dialog at about 230 MiB. Reopen a short test recording in an empty slot before committing to a take. Preview audio uses the listening output selected in Audio Preferences. Keep it at zero when that device also feeds the venue.

## 10. Password-protected phone remote

1. Connect the show computer and phone to the same trusted private network. Avoid guest Wi-Fi that isolates clients. No internet connection is needed. Leave the service stopped when unused.
2. On the desktop click **Remote**. For a test on the same PC select 127.0.0.1. For a phone choose the computer's wired or Wi-Fi LAN address. The loopback address on a phone refers to the phone itself.
3. Keep port 8765 unless another service uses it. Choose an available port from 1024 to 65535. Enter a unique 10–128 character password on the desktop. Choose **Start remote**. On a later start a blank password keeps the existing one.
4. If the OS requests network access, restrict it to the intended private network. Do not expose the service through router port forwarding. The displayed address begins with HTTPS. Scan the QR code with your phone or enter the exact address including the port. The QR contains the address only.
5. The desktop generates a local self-signed certificate. A browser may warn that the issuer is unknown. Compare the certificate's SHA-256 fingerprint against the entire value shown by Stageworks. If it differs, or you cannot verify the certificate, stop and use a client that exposes certificate details. Do not install a general trust certificate or disable browser security.
6. Enter the password on the verified remote page. Choose **Connect**. Check that the displayed deck and BPM match the desk. On a rehearsal scene try Blackout, then Restore. Confirm the local keyboard B can still restore the mix.
7. Launch columns 1–10, use Play, Pause, Next, Stop or Resync, and adjust Master, A/B and Volume. Slider changes are sent when released. The displayed state refreshes periodically. The phone cannot open files, run terminal commands or operate other applications.
8. Return in the same browser profile at the same host. A secure HttpOnly cookie remembers authentication for up to 30 days. Private tabs, blocked cookies, clearing browser data, a different host or a changed password may require signing in again. The server must be started again after restarting Stageworks.
9. **Sign out** clears this browser's cookie. **Stop remote** closes the listener and keeps trusted sessions for later. **Stop & revoke sessions** invalidates all cookies and stops the service. If a device is lost, revoke sessions and enter a new password when restarting. Repeated failed logins trigger a temporary limit. Wait one minute before trying again.

Troubleshooting: if no page opens, check the selected interface, current DHCP address, private firewall rule and client isolation. A VPN may route the private subnet elsewhere. If the page opens but shows disconnected, check Remote on the desktop and refresh the displayed URL. A changed host can create a new certificate. Verify the fingerprint again. Closing the dialog with Done leaves a running service online.

## 11. External controllers

- **Keyboard:** 1 through 9 and 0 cue columns 1 through 10. Change the ten keys in Performance tools. B toggles blackout. Use Ctrl on Windows/Linux and Command on Mac for N new, O open, S save, Shift+S collect, K add deck, L add layer, comma workspace, C/X/V copy/cut/paste slot, Z undo, Shift+Z redo. Text entry and open dialogs take priority.
- **MIDI:** Enable input in Output settings. Notes 36–45 launch the ten columns. CC 7 controls master. Click a layer parameter diamond, move a controller and check the assigned CC. Click an assigned diamond to clear it. Follow MIDI beat clock expects 24 pulses per quarter note.
- **OSC:** Enable the localhost UDP listener in Output settings. Port 7000 is the default. Send a single integer or float message to /stage/column with 1–10, /stage/master with 0–1, or /stage/blackout with 0 or 1.
- **Art-Net:** Open Output → Art-Net lighting. For input select an interface and zero-based universe. Channels 1 and 2 set Master and A/B. Channel 3 blacks out at 128 or higher. Channel 4 accepts column numbers 1–10. Channels 5–12 set layer opacities from bottom to top. For output use a dedicated unicast destination. Verify the pixel order and starting universe with a short strip. RGB spans 170 pixels per universe and RGBW spans 128. Confirm the blackout reaches fixtures before stopping.
- **LTC:** Use an isolated timecode signal on the selected analysis input. Assign a forward non-drop HH:MM:SS:FF code in Performance tools and rehearse the exact transition. A matching frame cues the first match on each layer of the selected deck.
- **Local API:** The optional loopback API in Performance tools uses its own bearer token. It is separate from the phone service. Keep the token private. Consult the repository README for request examples.

## 12. Troubleshooting and shutdown

| Symptom | Check in this order |
|---|---|
| Program black | Blackout, Master, solo, bypass, opacity, A/B side, active clip, display crop |
| One clip missing | File location, codec, preview, layer fit, trim range, clip speed |
| No sound | Forward mode, speaker mute, volume, master, A/B, OS output and whether the source has audio |
| Program changes late | Quantization, Launch rules, pending beat, transition duration, device speed |
| Unexpected relaunch | Fader start, MIDI, timecode, OSC, remote operators |
| Missing panel | Workspace visibility, saved layout, reset to default |
| Stuttering | Lower monitor FPS, compare GPU modes, disable extra decoding, simplify effects, reduce program resolution |
| Projector frozen | Check Program first, then the OS display arrangement, cable, open output windows and sleep state |

For a fault during a performance, keep a known-good generator in a spare column and a backup feed available. Before shutdown, black out the show, finish and verify recording, stop the remote, release cameras and audio inputs, save or collect the show and close the outputs. Quit Stageworks last. For a support report include the app version, OS, adapter, active renderer, output size, measured FPS and the smallest reproducible sequence. Omit passwords, session cookies and private media.
