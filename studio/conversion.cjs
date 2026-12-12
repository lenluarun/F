"use strict";
const path = require("node:path");
const fs = require("node:fs/promises");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const formats = {
  stage: ["webm", "libvpx-vp9", "libopus"],
  lossless: ["mkv", "ffv1", "pcm_f32le"],
  copy: ["mkv", "copy", "copy"],
  dxv: ["mov", "dxv", "pcm_s24le"],
  prores: ["mov", "prores_ks", "pcm_s24le"],
  jpeg: ["mov", "mjpeg", "pcm_s24le"],
  mp4: ["mp4", "libx264", "aac"],
};
function binary(name) {
  return process.resourcesPath && process.platform === "win32"
    ? path.join(process.resourcesPath, "tools", name + ".exe")
    : name;
}
function run(name, args, signal, onProgress) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary(name), args, {
      windowsHide: true,
      signal,
      stdio: ["ignore", "pipe", "pipe"],
    });
    // Leave CPU headroom for the live desk when exporting or building proxies.
    if (child.pid > 0 && name === "ffmpeg") {
      try {
        os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
      } catch {
        // Some hosts restrict scheduling or the process may have already exited.
      }
    }
    let out = "",
      err = "",
      failure;
    child.on("error", (e) => (failure = e));
    child.stdout.on("data", (chunk) => {
      out += chunk;
      if (onProgress) {
        const lines = out.split("\n");
        out = lines.pop();
        for (const line of lines)
          if (line.startsWith("out_time_us="))
            onProgress(Number(line.slice(12)) / 1e6 || 0);
      }
      if (out.length > 1048576) child.kill();
    });
    child.stderr.on("data", (b) => (err = (err + b).slice(-1500)));
    child.on("close", (code) => {
      if (signal?.aborted) return reject(Error("Cancelled"));
      if (failure || code !== 0)
        return reject(failure || Error(err.trim() || "Encoder failed"));
      resolve(out);
    });
  });
}
// Only local media. Disable remote protocols and playlist-style demuxers.
const localInput = [
  "-protocol_whitelist",
  "file",
  "-format_whitelist",
  "mov,matroska,webm,avi,mpeg,mpegts,mpegtsraw,flv,asf,ogg,mxf,dv,wav,mp3,flac,aac,ac3,opus,apng,gif,image2,png_pipe,jpeg_pipe,webp_pipe,bmp_pipe,tiff_pipe,hevc,h264,rawvideo,yuv4mpegpipe,rm,nut,ivf,obu,wmv,mp4,m4a,3gp,3g2,mj2,av1,vc1,dirac,m4v,mpegvideo,roq,smk,bink,amv,asf_o,aiff,au,w64,webp,iff,gxf,mjpeg,filmstrip,flac,flv,live_flv,swf,amr,wv,wtv,ogv,oma,mpc,mpc8,matroska,dts,dsf,tta,vob,ac4,alaw,loas,vc1test,avs2,avs3,vvc,jpegxl_pipe,exr_pipe,dpx_pipe,tga_pipe,ppm_pipe,pgm_pipe,jpegls_pipe,j2k_pipe,qoi_pipe",
];
async function probe(file, signal) {
  const data = JSON.parse(
    await run(
      "ffprobe",
      [
        "-v",
        "error",
        ...localInput,
        "-show_entries",
        "stream=codec_type,codec_name,width,height,pix_fmt:format=duration",
        "-of",
        "json",
        file,
      ],
      signal,
    ),
  );
  const video = data.streams.find((s) => s.codec_type === "video");
  return {
    video: video?.codec_name,
    width: video?.width,
    height: video?.height,
    pixel: video?.pix_fmt,
    audio: data.streams.find((s) => s.codec_type === "audio")?.codec_name,
    duration: Number(data.format.duration) || 0,
  };
}
function options(o) {
  if (!Object.hasOwn(formats, o.format))
    throw Error("Choose an output format.");
  for (const [v, max] of [
    [o.width, 8192],
    [o.height, 8192],
    [o.fps, 240],
    [o.start, 864000],
    [o.end, 864000],
    [o.still, 86400],
  ])
    if (!Number.isFinite(v) || v < 0 || v > max)
      throw Error("Invalid size or time.");
  if (
    !Number.isInteger(o.width) ||
    !Number.isInteger(o.height) ||
    !!o.width !== !!o.height
  )
    throw Error("Set both dimensions or leave both at zero.");
  if (o.end && o.end <= o.start)
    throw Error("Out point must follow the in point.");
  if (o.format === "copy" && (o.start || o.end || o.width || o.fps))
    throw Error("Copy needs original dimensions, rate and duration.");
  if (o.alpha && !["prores", "stage", "lossless", "copy"].includes(o.format))
    throw Error("Choose ProRes 4444, VP9 or FFV1 to keep transparency.");
  return formats[o.format];
}
const imageFile = (f) => /\.(png|jpe?g|bmp|webp|tiff?)$/i.test(f);
async function convert(
  files,
  folder,
  o,
  signal,
  progress = () => {},
  preview = false,
) {
  const [ext, codec, audio] = options(o);
  if (!files.length) throw Error("Add source files.");
  const first = files[0],
    seq = files.length > 1,
    still = !seq && imageFile(first);
  const meta = await probe(first, signal);
  if (!meta.video) throw Error("No video stream found.");
  if (o.format === "copy" && (still || seq))
    throw Error("Choose an encoder for still images.");
  const duration = seq
    ? files.length / (o.fps || 30)
    : still
      ? o.still
      : meta.duration;
  if ((still && !duration) || (duration && duration <= o.start))
    throw Error("Check the start time and duration.");
  const dest = folder || path.dirname(first),
    token = randomUUID();
  const temp = path.join(dest, ".stage-" + token + "." + ext);
  let dir;
  try {
    const args = [
      "-nostdin",
      "-hide_banner",
      "-v",
      "error",
      "-n",
      "-filter_threads",
      "2",
      "-progress",
      "pipe:1",
      "-threads",
      "2",
      ...localInput,
    ];
    if (seq) {
      const suffix = path.extname(first).toLowerCase();
      if (
        !imageFile(first) ||
        !files.every((f) => path.extname(f).toLowerCase() === suffix)
      )
        throw Error("Use one image type per sequence.");
      dir = await fs.mkdtemp(path.join(dest, ".frames-"));
      for (const [i, file] of files.entries()) {
        signal?.throwIfAborted();
        const frame = path.join(dir, i + suffix);
        await fs.link(file, frame).catch(() => fs.copyFile(file, frame));
      }
      args.push(
        "-framerate",
        String(o.fps || 30),
        "-i",
        path.join(dir, "%d" + suffix),
      );
    } else {
      if (still) args.push("-loop", "1", "-framerate", String(o.fps || 30));
      args.push("-i", first);
    }
    if (o.start) args.push("-ss", String(o.start));
    if (o.end || still) args.push("-t", String((o.end || duration) - o.start));
    const threads = Math.max(
      1,
      Math.min(preview ? 2 : 4, os.availableParallelism() - 1),
    );
    args.push("-map", "0:v:0", "-c:v", codec, "-threads", String(threads));
    if (o.mute) args.push("-an");
    else args.push("-map", "0:a:0?", "-c:a", audio);
    const filters = [];
    if (o.width)
      filters.push(
        "scale=" +
          o.width +
          ":" +
          o.height +
          (preview ? ":flags=fast_bilinear" : ":flags=lanczos"),
        "setsar=1",
      );
    if (o.fps && !seq) filters.push("fps=" + o.fps);
    if (o.format === "stage")
      args.push(
        ...(preview
          ? [
              "-deadline",
              "realtime",
              "-cpu-used",
              "8",
              "-crf",
              "32",
              "-b:v",
              "0",
              "-lag-in-frames",
              "0",
            ]
          : ["-lossless", "1", "-cpu-used", "4"]),
        "-row-mt",
        "1",
        "-pix_fmt",
        o.alpha ? "yuva420p" : "yuv420p",
        "-b:a",
        "256k",
      );
    if (o.format === "lossless") {
      args.push("-level", "3", "-slicecrc", "1");
      // Fail if FFV1 cannot represent the decoded pixel format without conversion.
      const rgb = {
        rgb24: "bgr0",
        rgba: "bgra",
        bgr24: "bgr0",
        rgb48be: "gbrp16le",
        rgba64be: "gbrap16le",
      };
      if (rgb[meta.pixel]) filters.push("format=" + rgb[meta.pixel]);
      else args.push("-pix_fmt", "+" + meta.pixel);
    }
    if (o.format === "prores")
      args.push(
        "-profile:v",
        o.alpha ? "4" : o.high ? "3" : "2",
        "-pix_fmt",
        o.alpha ? "yuva444p10le" : "yuv422p10le",
      );
    if (o.format === "jpeg")
      args.push("-q:v", o.high ? "2" : "5", "-pix_fmt", "yuvj444p");
    if (o.format === "mp4")
      args.push(
        "-crf",
        o.high ? "15" : "21",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
      );
    if (o.format === "dxv") {
      if (o.high) throw Error("This DXV encoder supports Normal RGB only.");
      filters.push("pad=ceil(iw/16)*16:ceil(ih/16)*16");
      args.push("-pix_fmt", "rgba");
    }
    if (filters.length) args.push("-vf", filters.join(","));
    const total = (o.end || duration) - o.start;
    await run("ffmpeg", [...args, temp], signal, (t) =>
      progress(total > 0 ? Math.min(99, Math.floor((100 * t) / total)) : 0),
    );
    const check = await probe(temp, signal);
    if (!check.video || !(await fs.stat(temp)).size)
      throw Error("Empty output.");
    const stem = path.parse(first).name + "-" + o.format;
    for (let n = 0; ; n++) {
      const target = path.join(dest, stem + (n ? "-" + n : "") + "." + ext);
      try {
        await fs.link(temp, target).catch((e) => {
          if (e.code === "EEXIST") throw e;
          return fs.copyFile(temp, target, fs.constants.COPYFILE_EXCL);
        });
        progress(100);
        return target;
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
      }
    }
  } finally {
    await fs.rm(temp, { force: true });
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
}
module.exports = { convert, probe, options, run };
