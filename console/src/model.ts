import { create } from "zustand";
export type Params = {
  speed?: number;
  loop?: boolean;
  blend?: string;
  panX?: number;
  panY?: number;
  zoom?: number;
  rotate?: number;
};
type Label = { label?: string; color?: string };
export type Clip = Label & {
  kind: "generator" | "image" | "video" | "audio" | "camera";
  name: string;
  id?: string;
  file?: string;
  params?: Params;
  cues?: number[];
  inPoint?: number;
  outPoint?: number;
};
export type Layer = Label & {
  name: string;
  active: number;
  clips: (Clip | null)[];
  side: string;
  blend: string;
  fit: string;
  solo: boolean;
  videoMute: boolean;
  bypass: boolean;
  muted: boolean;
  loop: boolean;
  controls?: Record<string, number>;
} & Record<
    | "opacity"
    | "volume"
    | "speed"
    | "panX"
    | "panY"
    | "zoom"
    | "rotate"
    | "hue"
    | "saturation"
    | "brightness"
    | "contrast"
    | "blur"
    | "react",
    number
  >;
export type Show = {
  columnRules: Label[];
  layers: Layer[];
  banks: string[];
  bank: number;
  master: number;
  width: number;
  bpm: number;
  quant: number;
  cross: number;
  volume: number;
  pan: number;
  speed: number;
  fade: number;
  frameRate: number;
};
export type Snap = {
  show: Show;
  li: number;
  si: number;
  title: string;
  dirty: boolean;
  black: boolean;
  rec: boolean;
  output: boolean;
  cueVolume: number;
  learn?: string;
  thumbs: Record<string, string>;
  assets: Clip[];
  presets: Clip[];
  selected: Clip | null;
  status: string;
};
type Track = {
  paused: boolean;
  now: { el?: HTMLVideoElement | HTMLAudioElement; phase: number };
};
type Runtime = {
  gpu: unknown;
  gpuError?: string;
  monitor?: { fps: number; quality: number; fit: string; monitor: string };
  configureGPU?: (mode: string, codec: boolean) => Promise<void>;
  openFrames?: (url: string) => unknown;
  frames?: number;
  backend?: string;
  ac?: AudioContext;
  stereo?: { rms: number[]; peak: number[]; block: number };
  tracks: Map<Layer, Track>;
};
type Host = {
  can: (id: string) => boolean;
  snapshot: () => Snap;
  mediaURL: (c: Clip) => string;
  drawPreset: (
    c: CanvasRenderingContext2D,
    n: string,
    w: number,
    h: number,
    t: number,
  ) => void;
  program: HTMLCanvasElement;
  runtime: Runtime;
  choose: (l: number, c: number, fire?: boolean) => void;
  changeLayer: (i: number, k: string, v: unknown) => void;
  changeShow: (k: string, v: number) => void;
  changeClip: (k: string, v: unknown) => void;
  command: (id: string) => void;

  column: (i: number) => void;
  eject: (i: number) => void;
  setCueMix: (v: number) => void;
  learn: (k: string) => void;
  selectBank: (i: number) => void;
  assign: (c: Clip, l?: number, col?: number) => void;
  importLibrary: () => Promise<Clip[]>;
  transport: (s: string) => void;
  cuePoint: (n: number, t: number, store: boolean) => number | undefined;
  notice: (msg: string, warn?: boolean) => void;
  telemetry: () => Promise<{
    cpu: number | null;
    ram: number;
    total: number;
    gpu: number | null;
    vram: number[] | null;
    displayHz: number;
  }>;
};
declare global {
  interface Window {
    studio: Host;
  }
}
export const host = window.studio;
export const useDesk = create<{
  snap: Snap;
  left: string;
  right: string;
  browser: string;
  mode: string;
}>()(() => ({
  snap: host.snapshot(),
  left: "Composition",
  right: "Clip",
  browser: "Files",
  mode: "Composition",
}));
let queued = false;
window.addEventListener("studio-update", () => {
  if (!queued) {
    queued = true;
    queueMicrotask(() => {
      queued = false;
      useDesk.setState({ snap: host.snapshot() });
    });
  }
});
export const tab = (
  key: "left" | "right" | "browser" | "mode",
  value: string,
) => useDesk.setState({ [key]: value });
export const colors = [
  "#22c55e",
  "#f59e0b",
  "#a855f7",
  "#3b82f6",
  "#fb7185",
  "#34d399",
  "#fdba74",
  "#818cf8",
];
export const blends = {
  "source-over": "Alpha",
  lighter: "Add",
  multiply: "Multiply",
  screen: "Screen",
  overlay: "Overlay",
  difference: "Difference",
  "color-dodge": "Color dodge",
  "color-burn": "Color burn",
};
export const keyOf = (c: Clip) => c.id || c.kind + "/" + c.name;
export const tc = (sec: number) => {
  const frames = Math.max(0, Math.floor((Number.isFinite(sec) ? sec : 0) * 30));
  return [
    Math.floor(frames / 108000),
    Math.floor(frames / 1800) % 60,
    Math.floor(frames / 30) % 60,
    frames % 30,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};
