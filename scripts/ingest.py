"""Transcode a local video with a separately installed FFmpeg."""
import argparse
import subprocess
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--format", choices=["hap", "hap_alpha", "hap_q", "webm"], default="webm")
    args = parser.parse_args()
    web = args.format == "webm"
    if not args.source.is_file():
        parser.error("Select a local source file")
    if args.destination.suffix.lower() != (".webm" if web else ".mov"):
        parser.error("Choose .webm for the studio or .mov for HAP")
    video = (["-c:v", "libvpx-vp9", "-crf", "24", "-b:v", "0", "-c:a", "libopus"] if web else
             ["-vf", "pad=ceil(iw/4)*4:ceil(ih/4)*4:color=black@0", "-c:v", "hap", "-format", args.format, "-c:a", "pcm_s16le"])
    subprocess.run(["ffmpeg", "-nostdin", "-n", "-i", str(args.source.resolve()), "-map", "0:v:0",
                    "-map", "0:a:0?", *video, str(args.destination.resolve())], check=True)

if __name__ == "__main__":
    main()
