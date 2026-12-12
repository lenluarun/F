"use strict";
// The shader index is kept stable across saved shows. Uploaded video never leaves the renderer.
const looks = [
  "Off",
  "CRT",
  "Edge Detection",
  "Polka Dot",
  "Polar Kaleido",
  "Mirror Quad",
  "Posterize",
  "Prism shift",
  "Invert",
  "Monochrome",
  "Sepia",
  "Solarize",
  "Threshold",
  "Vignette",
  "Mosaic",
  "Ripple",
  "Twist",
  "Pinch",
  "Fisheye",
  "Tunnel",
  "Scan displacement",
  "Chromatic zoom",
  "Cross blur",
  "Bloom",
  "Emboss",
  "Split screen",
  "Halftone",
  "Night vision",
  "Thermal",
  "Wave",
  "Lens tiles",
];
const vertex = `#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform int mode;
uniform float t,amount;
in vec2 uv;
out vec4 color;
float gray(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 tap(vec2 p){return texture(tex,p).rgb;}
void main(){
 vec2 p=uv,d=p-.5,px=1./vec2(textureSize(tex,0));
 float r=length(d),a=atan(d.y,d.x);
 if(mode==4){a=abs(mod(a+t*.1,1.0472)-.5236);p=.5+r*vec2(cos(a),sin(a));}
 if(mode==5)p=abs(d)*2.;
 if(mode==14)p=floor(p*64.)/64.;
 if(mode==15)p+=d*.09*sin(60.*r-4.*t);
 if(mode==16){a+=4.*max(0.,.6-r);p=.5+r*vec2(cos(a),sin(a));}
 if(mode==17)p=.5+d*(.45+r);
 if(mode==18)p=.5+d*(1.5-r);
 if(mode==19)p=vec2(a/6.2832+.5,fract(.12/max(.01,r)+t*.25));
 if(mode==20)p.x+=.04*sin(floor(p.y*23.)*154.+floor(t*8.));
 if(mode==25)p=fract(2.*p);
 if(mode==29)p.y+=.035*sin(p.x*22.+t*4.);
 if(mode==30){vec2 q=fract(p*6.)-.5;p+=q*length(q)*.12;}
 vec4 src=texture(tex,p);
 vec3 c=src.rgb;
 float l=gray(c);
 if(mode==1)c*= (.8+.2*sin(p.y/px.y*2.2))*(1.2-r*r);
 if(mode==2)c=abs(tap(p+px)-tap(p-px))*4.+abs(tap(p+vec2(px.x,-px.y))-tap(p-vec2(px.x,-px.y)))*4.;
 if(mode==3)c*=1.-smoothstep(.32,.4,length(fract(p*vec2(100.,56.))-.5));
 if(mode==6)c=floor(c*5.+.5)/5.;
 if(mode==7)c=vec3(tap(p+vec2(.012,0)).r,c.g,tap(p-vec2(.012,0)).b);
 if(mode==8)c=1.-c;
 if(mode==9)c=vec3(l);
 if(mode==10)c=l*vec3(1.27,1.04,.76);
 if(mode==11)c=1.-abs(c*2.-1.);
 if(mode==12)c=vec3(step(.43,l));
 if(mode==13)c*=1.-smoothstep(.2,.68,r);
 if(mode==21)c=vec3(tap(p+d*.09).r,c.g,tap(p-d*.09).b);
 if(mode==22||mode==23){
 vec3 sum=vec3(0.);
 for(int i=-5;i<=5;i++){vec2 q=px*float(i)*3.;sum+=tap(p+vec2(q.x,0))+tap(p+vec2(0,q.y));}
 c=mode==22?sum/22.:c+max(sum/22.-.18,vec3(0.))*2.;
 }
 if(mode==24)c=vec3(.5+gray(tap(p+px)-tap(p-px))*3.);
 if(mode==26)c=vec3(step(length(fract(p*vec2(120.,68.))-.5),sqrt(l)*.65));
 if(mode==27)c=vec3(.1,1.,.26)*sqrt(l);
 if(mode==28)c=clamp(1.5-abs(vec3(3.,2.,1.)-4.*l),0.,1.);
 color=mix(texture(tex,uv),vec4(c,src.a),amount);
}`;
function shaderPass() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    premultipliedAlpha: false,
    antialias: false,
  });
  if (!gl) throw Error("WebGL 2 unavailable");
  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const [mode, t, amount] = ["mode", "t", "amount"].map((name) =>
    gl.getUniformLocation(program, name),
  );
  return (ctx, fx, time) => {
    if (gl.isContextLost()) throw Error("Graphics context lost");
    const { width, height } = ctx.canvas;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      ctx.canvas,
    );
    gl.uniform1i(mode, looks.indexOf(fx.look));
    gl.uniform1f(t, time / 1000);
    gl.uniform1f(amount, fx.amount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.save();
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(canvas, 0, 0);
    ctx.restore();
  };
}
let shader;
function applyLook(ctx, scope, time) {
  if (!scope?.look || scope.look === "Off" || scope.amount === 0) return;
  try {
    shader ??= shaderPass();
    shader(ctx, scope, time);
  } catch (e) {
    scope.look = "Off";
    shader = null;
    say("Effect disabled · " + e.message, true);
  }
}
function readLook(data) {
  return {
    look: looks.includes(data?.look) ? data.look : "Off",
    amount: bounded(data?.amount, 0, 1, 1),
  };
}
const waves = [
  "Off",
  "Sine",
  "Triangle",
  "Square",
  "Ramp",
  "Reverse",
  "Random",
  "Bass",
  "Mid",
  "High",
];
function modulate(l, clock, show, mixer) {
  const { wave, target, beats, depth } = l.mod;
  if (wave === "Off") return l;
  const beat = ((clock - epoch) * show.bpm) / 60000 / beats;
  const phase = beat - Math.floor(beat);
  let level;
  if (["Bass", "Mid", "High"].includes(wave)) {
    level = 0;
    if (mixer.analyser) {
      const analyser = mixer.external || mixer.analyser;
      mixer.spectrum ??= new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(mixer.spectrum);
      const [low, high] = {
        Bass: [20, 250],
        Mid: [250, 4000],
        High: [4000, 16000],
      }[wave];
      const hz = mixer.ac.sampleRate / analyser.fftSize;
      for (
        let i = Math.ceil(low / hz);
        i < Math.min(high / hz, mixer.spectrum.length);
        i++
      )
        level = Math.max(level, mixer.spectrum[i] / 255);
    }
  } else
    level = {
      Sine: 0.5 - 0.5 * Math.cos(phase * Math.PI * 2),
      Triangle: 1 - Math.abs(phase * 2 - 1),
      Square: phase < 0.5 ? 0 : 1,
      Ramp: phase,
      Reverse: 1 - phase,
      Random: Math.abs(Math.sin(Math.floor(beat) * 915.17) * 9821) % 1,
    }[wave];
  const [lo, hi] = FX[target];
  return {
    ...l,
    [target]: l[target] * (1 - depth) + (lo + (hi - lo) * level) * depth,
  };
}
function validKeys(keys) {
  return (
    typeof keys === "string" &&
    /^[0-9ac-z]{10}$/.test(keys) &&
    new Set(keys).size === 10
  );
}
function alignment(ctx, map, clock, w, h) {
  if (map.overlay === "Off" && map.mask === "Off" && !map.left && !map.right)
    return;
  ctx.save();
  if (map.overlay !== "Off") {
    if (map.overlay === "Test card") {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = [
          "white",
          "yellow",
          "cyan",
          "lime",
          "magenta",
          "red",
          "blue",
          "black",
        ][i];
        ctx.fillRect((w * i) / 8, 0, w / 8, h);
      }
      const offset = ((clock / 3000) % 1) * (w + h) - h;
      ctx.strokeStyle = "black";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + h, h);
      ctx.stroke();
      ctx.strokeStyle = "white";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#00d4ff";
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      ctx.moveTo((w * i) / 8, 0);
      ctx.lineTo((w * i) / 8, h);
      ctx.moveTo(0, (h * i) / 8);
      ctx.lineTo(w, (h * i) / 8);
    }
    ctx.stroke();
  }
  if (map.mask !== "Off") {
    ctx.translate(w / 2, h / 2);
    ctx.scale(h / 2, h / 2);
    ctx.beginPath();
    ctx.rect(-w / h, -1, (2 * w) / h, 2);
    ctx.moveTo(1, 0);
    if (map.mask === "Circle") ctx.arc(0, 0, 1, 0, Math.PI * 2);
    if (map.mask === "Square") ctx.rect(-1, -1, 2, 2);
    if (map.mask === "Triangle") {
      ctx.moveTo(0, -1);
      ctx.lineTo(1, 1);
      ctx.lineTo(-1, 1);
      ctx.closePath();
    }
    if (map.mask === "Heart") {
      ctx.moveTo(0, 1);
      ctx.bezierCurveTo(-2, -0.6, -0.5, -1.4, 0, -0.6);
      ctx.bezierCurveTo(0.5, -1.4, 2, -0.6, 0, 1);
    }
    ctx.fillStyle = "black";
    ctx.fill("evenodd");
    ctx.resetTransform();
  }
  for (const [x, delta] of [
    [0, map.left * w],
    [w, -map.right * w],
  ])
    if (delta) {
      const fade = ctx.createLinearGradient(x, 0, x + delta, 0);
      fade.addColorStop(0, "black");
      fade.addColorStop(1, "transparent");
      ctx.fillStyle = fade;
      ctx.fillRect(x, 0, delta, h);
    }
  ctx.restore();
}
