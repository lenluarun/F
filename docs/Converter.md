# Stageworks Converter 1.3

Open **Stageworks Converter** from the Windows Start menu or **Stageworks → Video converter** on the desk. In the portable folder use **Stageworks Converter.cmd**. Both apps share the Electron runtime. The Windows bundle includes FFmpeg and FFprobe 9.1, the build configuration, source reference and GPLv3 notice in `resources/tools`. Linux, macOS and source builds use the local FFmpeg and FFprobe on PATH.

## Convert media for a show

1. Drop local video files and stills into the queue. **Image sequence** combines frames of one image type in numeric filename order. Choose a frame rate or leave it at zero for 30 fps for stills and sequences. Each ordinary video keeps its original rate at zero.
2. Select a job to inspect its first source. **Prepare preview** plays compatible WebM, MP4, M4V, MKV and Ogg clips directly. For other sources, including DXV, Converter makes a temporary VP9 preview up to 640 pixels wide. This faster preview uses compression independently of export quality. Allow time and disk space for long files. Selecting another job cancels preview preparation. Previewing a sequence displays its first image.
3. Choose **Stageworks playback** to create a WebM for the desk. To keep the source dimensions, leave both size fields at zero. Specifying both dimensions stretches the picture to fit. Enter trim times in seconds. Zero for Out keeps the rest of the clip. Save a named preset to reuse settings.
4. Choose a destination or keep **Beside originals**. Press **Start queue**. Settings apply to waiting jobs together. Files get a format suffix and, if needed, a number to avoid overwriting an existing file. Stop cancels the running job. Use **Retry failed** before starting again.
5. Click **Reveal**. In the desk, open **Files → Import** or navigate to the output folder. Load the WebM into a slot and save the show. A .stageworks file stores the show and media references. It is not a video container.

| Format | When to use it |
| --- | --- |
| Stageworks VP9 WebM | Playback in the desk. VP9 uses lossless mode after conversion to 8-bit 4:2:0. Opus audio is compressed. Colors or precision can change with other input pixel formats. |
| FFV1 MKV | Lossless video archive with float PCM. Use the source size, rate and duration. Unsupported pixel formats can fail. |
| Stream copy MKV | Preserve encoded video and audio packets without re-encoding where Matroska accepts the input codecs. Uses the first video and first optional audio stream. No scaling, rate changes or trims. |
| DXV MOV | Normal DXT1 RGB for compatible external players. Edges are padded to multiples of 16 pixels. High-quality and alpha DXV encoding require a different encoder. No native GPU DXV playback in the desk. |
| ProRes MOV | 422, 422 HQ or 4444 with alpha. |
| Motion JPEG MOV | Normal or high quality. Each frame is independently compressed. |
| H.264 MP4 | Delivery with AAC. Use even dimensions. |

FFmpeg support depends on the installed build and container. Protected files, network playlists, unsupported demuxers and missing decoders can fail. **Footage packs** accepts direct HTTPS ZIP URLs from resolume.com, one per line. Choose a folder first. Sign-in, purchased library synchronization, redirected links and extraction stay with the vendor or operating system.
