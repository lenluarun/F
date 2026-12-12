import wgsl from "./compositor.wgsl?raw";
type Transform = {
  opacity: number;
  blend: string;
  angle: number;
  zoom: number;
  panX: number;
  panY: number;
};
const modes = [
  "source-over",
  "lighter",
  "multiply",
  "screen",
  "overlay",
  "difference",
];
export class GpuMixer {
  readonly canvas = document.createElement("canvas");
  ready = false;
  failure = "";
  private context: GPUCanvasContext;
  private device: GPUDevice;
  private format = navigator.gpu.getPreferredCanvasFormat();
  private sampler: GPUSampler;
  private params: GPUBuffer;
  private pipelines: GPURenderPipeline[] = [];
  private textures: GPUTexture[] = [];
  private front = 0;
  private constructor(device: GPUDevice) {
    this.device = device;
    this.context = this.canvas.getContext("webgpu")!;
    this.sampler = device.createSampler({
      minFilter: "linear",
      magFilter: "linear",
    });
    this.params = device.createBuffer({
      size: 32,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.UNIFORM,
    });
  }
  dispose() {
    this.ready = false;
    this.device.destroy();
  }
  static async open(powerPreference?: GPUPowerPreference) {
    const adapter = await navigator.gpu?.requestAdapter({
      powerPreference,
    });
    if (!adapter) return null;
    if (
      adapter.info?.isFallbackAdapter ||
      /swiftshader|llvmpipe/i.test(adapter.info?.description || "")
    )
      throw Error("Only a software adapter was found");
    const device = await adapter.requestDevice();
    const mixer = new GpuMixer(device);
    for (const external of [false, true]) {
      const code = wgsl
        .replace(
          "TEXTURE_TYPE",
          external ? "texture_external" : "texture_2d<f32>",
        )
        .replace(
          "SAMPLE_SOURCE",
          external
            ? "textureSampleBaseClampToEdge(image,samp,uv)"
            : "textureSampleLevel(image,samp,uv,0.)",
        );
      const module = device.createShaderModule({ code });
      mixer.pipelines.push(
        await device.createRenderPipelineAsync({
          layout: "auto",
          vertex: { module, entryPoint: "vs" },
          fragment: {
            module,
            entryPoint: "fs",
            targets: [{ format: mixer.format }],
          },
        }),
      );
    }
    mixer.ready = true;
    void device.lost.then((info) => {
      mixer.ready = false;
      mixer.failure = info.message;
      console.warn("WebGPU device lost", info.message);
    });
    device.addEventListener("uncapturederror", (event) => {
      mixer.ready = false;
      mixer.failure = event.error.message;
      console.warn("WebGPU compositor error", event.error.message);
    });
    return mixer;
  }
  begin(w: number, h: number) {
    if (
      w !== this.canvas.width ||
      h !== this.canvas.height ||
      !this.textures.length
    ) {
      this.textures.forEach((t) => t.destroy());
      this.canvas.width = w;
      this.canvas.height = h;
      this.context.configure({
        device: this.device,
        format: this.format,
        alphaMode: "opaque",
        usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      });
      const usage =
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.COPY_SRC;
      this.textures = Array.from({ length: 3 }, () =>
        this.device.createTexture({ size: [w, h], format: this.format, usage }),
      );
    }
    this.front = 0;
    const enc = this.device.createCommandEncoder();
    enc
      .beginRenderPass({
        colorAttachments: [
          {
            view: this.textures[0].createView(),
            loadOp: "clear",
            storeOp: "store",
            clearValue: [0, 0, 0, 1],
          },
        ],
      })
      .end();
    this.device.queue.submit([enc.finish()]);
  }
  layer(
    source: HTMLCanvasElement | HTMLVideoElement | VideoFrame,
    p: Transform,
    w: number,
    h: number,
  ) {
    let owned: VideoFrame | undefined;
    const external =
      source instanceof HTMLVideoElement || source instanceof VideoFrame;
    let view: GPUExternalTexture | GPUTextureView;
    try {
      if (external) {
        const frame =
          source instanceof HTMLVideoElement
            ? (owned = new VideoFrame(source))
            : (source as VideoFrame);
        view = this.device.importExternalTexture({ source: frame });
      } else {
        this.device.queue.copyExternalImageToTexture(
          { source: source as HTMLCanvasElement },
          { texture: this.textures[2] },
          [w, h],
        );
        view = this.textures[2].createView();
      }
      const data = new Float32Array([
        p.opacity,
        0,
        (p.angle * Math.PI) / 180,
        p.zoom,
        p.panX,
        p.panY,
        w / h,
        0,
      ]);
      new Uint32Array(data.buffer)[1] = Math.max(0, modes.indexOf(p.blend));
      this.device.queue.writeBuffer(this.params, 0, data);
      const pipeline = this.pipelines[Number(external)],
        bind = this.device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: this.sampler },
            { binding: 1, resource: view },
            { binding: 2, resource: this.textures[this.front].createView() },
            { binding: 3, resource: { buffer: this.params } },
          ],
        });
      this.front = 1 - this.front;
      const enc = this.device.createCommandEncoder(),
        pass = enc.beginRenderPass({
          colorAttachments: [
            {
              view: this.textures[this.front].createView(),
              loadOp: "clear",
              storeOp: "store",
              clearValue: [0, 0, 0, 1],
            },
          ],
        });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bind);
      pass.draw(3);
      pass.end();
      this.device.queue.submit([enc.finish()]);
    } finally {
      owned?.close();
    }
  }
  finish() {
    const enc = this.device.createCommandEncoder();
    enc.copyTextureToTexture(
      { texture: this.textures[this.front] },
      { texture: this.context.getCurrentTexture() },
      [this.canvas.width, this.canvas.height],
    );
    this.device.queue.submit([enc.finish()]);
  }
}
