"use strict";
// Each entry is a GLSL body operating on the current layer (b) over the program (a).
const mathMix = {
  Add: "min(a+b,1.)",
  Burn: "1.-(1.-a)/max(b,vec3(.001))",
  Difference: "abs(a-b)",
  Distance: "vec3(distance(a,b))",
  Dodge: "a/max(1.-b,vec3(.001))",
  Lighten: "max(a,b)",
  Mask: "a*luma(b)",
  Multiply: "a*b",
  Overlay: "mix(2.*a*b,1.-2.*(1.-a)*(1.-b),step(.5,a))",
  Subtract: "max(a-b,0.)",
};
const recipes = {
  ...Object.fromEntries(
    Object.entries(mathMix).map(([n, code]) => [
      "50 " + n,
      "b=mix(" + code + ",b,max(t*2.-1.,0.)); t=min(t*2.,1.);",
    ]),
  ),
  "B&W": "b=vec3(luma(b));",
  Darken: "b=min(a,b);",
  Depth: "b=luma(b)>luma(a)?b:a;",
  "Difference I": "b=1.-abs(a-b);",
  Exclusion: "b=a+b-2.*a*b;",
  "Hard Light": "b=mix(2.*a*b,1.-2.*(1.-a)*(1.-b),step(.5,b));",
  Lighten: "b=max(a,b);",
  "Soft Light": "b=(1.-2.*b)*a*a+2.*b*a;",
  Subtract: "b=max(a-b,0.);",
  "Luma Is Alpha": "t*=luma(b);",
  "Luma Key": "t*=smoothstep(.4,.55,luma(b));",
  "Luma Key I": "t*=1.-smoothstep(.4,.55,luma(b));",
  Cube: "float side=step(1.-t,p.x);vec2 q=vec2(side>.5?(p.x-1.+t)/max(.001,t):p.x/max(.001,1.-t),.5+d.y*(1.+sin(t*3.14159)*abs(d.x)));b=side>.5?top(q):base(q);t=1.;",
  Cut: "t=step(.5,t);",
  Displace: "b=top(p+(a.rg-.5)*k*.4);",
  Dissolve: "t=step(noise(p),t);",
  JitterBug:
    "b=top(p+(vec2(noise(vec2(time)),noise(vec2(time+1.)))-.5)*k*.16);",
  LoRez: "float n=6.+(1.-k)*600.;b=top(floor(p*n)/n);",
  "Meta Mix": "b=mix(b,abs(a-b),k);",
  "Multi Task":
    "b=top(fract(p*vec2(3.,2.)));t=step(noise(floor(p*vec2(3.,2.))),t);",
  Noisy: "t=smoothstep(.0,1.,t+(noise(p+time)-.5)*k);",
  Parts: "t=step(noise(floor(p*12.)),t);",
  PiP: "vec2 q=(p-.61)/.35;t*=float(all(greaterThanEqual(q,vec2(0.)))&&all(lessThan(q,vec2(1.))));b=top(q);",
  RGB: "b=vec3(b.r,a.g,b.b);",
  "Rotate X":
    "float s=cos(t*3.14159);vec2 q=vec2(p.x,d.y/max(.001,abs(s))+.5);b=(t>.5?top(q):base(q))*step(abs(q.y-.5),.5);t=1.;",
  "Rotate Y":
    "float s=cos(t*3.14159);vec2 q=vec2(d.x/max(.001,abs(s))+.5,p.y);b=(t>.5?top(q):base(q))*step(abs(q.x-.5),.5);t=1.;",
  "Shift RGB": "b=vec3(top(p+vec2(.03*k,0)).r,b.g,top(p-vec2(.03*k,0)).b);",
  "Side by Side": "vec2 q=vec2(fract(p.x*2.),p.y);b=p.x<.5?base(q):top(q);",
  Static: "b=mix(b,vec3(noise(p+time)),k);",
  Tile: "b=top(fract(p*4.));",
  TimeSwitcher: "t=step(fract(time*3.),t);",
  "to Black": "b=mix(t<.5?a:b,vec3(0.),1.-abs(2.*t-1.));t=1.;",
  "to Color": "b=mix(t<.5?a:b,vec3(.31,.85,.64),1.-abs(2.*t-1.));t=1.;",
  "to White": "b=mix(t<.5?a:b,vec3(1.),1.-abs(2.*t-1.));t=1.;",
  Twitch:
    "b=top(p+vec2((noise(vec2(floor(p.y*24.),floor(time*12.)))-.5)*.4*k,0.));",
  "Video Bumper":
    "b=mix(t<.5?a:b,vec3(1.),step(abs(p.x-t),.09*k));t=step(p.x-.09*k,t);",
  "Wipe Ellipse": "t=1.-smoothstep(t*.74,t*.74+.006,length(d));",
  "Zoom In": "b=top(.5+d*(2.-t));",
  "Zoom Out": "b=top(.5+d*t);",
};
for (const [n, dir] of Object.entries({
  Left: "1.,0.",
  Right: "-1.,0.",
  Up: "0.,1.",
  Down: "0.,-1.",
})) {
  recipes["Push " + n] =
    "vec2 q=p+vec2(" +
    dir +
    ")*t;b=any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))?top(fract(q)):base(q);t=1.;";
}
const stockModes = {
  "source-over": "Alpha",
  lighter: "Add",
  "color-burn": "Burn",
  difference: "Difference",
  "color-dodge": "Dodge",
  multiply: "Multiply",
  overlay: "Overlay",
  screen: "Screen",
};
const customMix = JSON.parse(localStorage.getItem("customMix") || "{}");
function makeMixer() {
  const canvas = el("canvas"),
    gl = canvas.getContext("webgl2", {
      antialias: false,
      premultipliedAlpha: false,
    });
  if (!gl) throw Error("WebGL 2 is required for this mixer.");
  const uniforms = {},
    programs = new Map();
  function compile(name) {
    const program = gl.createProgram();
    const body = recipes[name] || "b=" + customMix[name] + ";";
    const fragmentSource = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D backgroundImage,layerImage;
uniform float amount,time;
out vec4 color;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 top(vec2 p){return texture(layerImage,p).rgb;}
vec3 base(vec2 p){return texture(backgroundImage,p).rgb;}
void main(){
 vec2 p=uv,d=p-.5;float t=amount,k=sin(3.141593*t);
 vec3 a=base(p),b=top(p);
 ${body}
 color=vec4(mix(a,clamp(b,0.,1.),t*texture(layerImage,p).a),1.);
}`;
    for (const [type, code] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragmentSource],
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
    programs.set(name, program);
    uniforms[name] = Object.fromEntries(
      ["backgroundImage", "layerImage", "amount", "time"].map((key) => [
        key,
        gl.getUniformLocation(program, key),
      ]),
    );
  }
  for (const i of [0, 1]) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  }
  function draw(ctx, image, name, t, clock) {
    if (!programs.has(name)) compile(name);
    if (gl.isContextLost()) throw Error("Mixer graphics context lost");
    gl.useProgram(programs.get(name));
    const u = uniforms[name];
    if (canvas.width !== image.width || canvas.height !== image.height) {
      canvas.width = image.width;
      canvas.height = image.height;
      gl.viewport(0, 0, image.width, image.height);
    }
    for (const i of [0, 1]) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        i ? image : ctx.canvas,
      );
    }
    gl.uniform1i(u.backgroundImage, 0);
    gl.uniform1i(u.layerImage, 1);
    gl.uniform1f(u.amount, t);
    gl.uniform1f(u.time, clock / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(canvas, 0, 0);
  }
  return { draw, compile };
}
let mixPass;
function customLayer(ctx, image, mode, amount, time) {
  try {
    (mixPass ??= makeMixer()).draw(ctx, image, mode, amount, time);
  } catch (e) {
    say(e.message, true);
    ctx.save();
    ctx.globalAlpha = amount;
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
}
function blendPicker() {
  const l = layer(),
    box = el("dialog", "prefs blends"),
    grid = el("div", "blendGrid");
  document.body.append(box);
  box.onclose = () => box.remove();
  const title = el("h2", "", "BLEND MODES · " + l.name);
  box.append(
    title,
    button("Close", () => box.close()),
    grid,
  );
  const add = (id, label) => {
    const b = button(
      label,
      () => {
        l.blend = id;
        mark();
        box.close();
      },
      id === l.blend ? "on" : "",
    );
    grid.append(b);
  };
  for (const [key, name] of Object.entries(stockModes)) add(key, name);
  for (const mode of [...Object.keys(recipes), ...Object.keys(customMix)])
    add(mode, mode);
  const editor = el("div"),
    name = el("input"),
    formula = el("input"),
    status = el("p");
  name.placeholder = "Mixer name";
  name.maxLength = 28;
  formula.value = "mix(a,b,0.5)+a*b";
  formula.maxLength = 220;
  formula.style.width = "100%";
  editor.append(
    el(
      "p",
      "",
      "GLSL vec3 expression · a is the backdrop, b the layer, t the fader, p the UV and time is seconds.",
    ),
    name,
    formula,
    status,
    button("Compile & save", () => {
      const key = "Custom · " + name.value.trim();
      if (
        !name.value.trim() ||
        BLENDS.includes(key) ||
        !/^[a-zA-Z0-9.,()+*/ _-]+$/.test(formula.value)
      )
        return (status.textContent = "Use a new name and one GLSL expression.");
      customMix[key] = formula.value;
      try {
        (mixPass ??= makeMixer()).compile(key);
        localStorage.setItem("customMix", JSON.stringify(customMix));
        BLENDS.push(key);
        add(key, key);
        editor.hidden = true;
      } catch (e) {
        delete customMix[key];
        status.textContent = e.message;
      }
    }),
  );
  editor.hidden = true;
  box.append(
    button("+ Create Mixer", () => (editor.hidden = false)),
    editor,
  );
  box.showModal();
}
