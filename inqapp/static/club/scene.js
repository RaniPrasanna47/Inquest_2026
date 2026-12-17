import * as shaders from "./shaders.js?v=5";

export const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
export const mix = (a, b, t) => a + (b - a) * t;

// Repeatable particle coordinates keep the field stable through resizes.
// Each prefix of this array samples the whole surface, even on a small phone.
function seeds() {
  let seed = 128;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const data = new Float32Array(96000 * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rand();
    data[i + 1] = rand();
    data[i + 2] = rand() * 2 - 1;
    data[i + 3] = rand();
  }
  return data;
}
const views = { home: 0, club: 2.65, about: -1.04, studio: -1.04, contact: 1.35,
  newsletter: -2, privacy: 2, hunt: -0.45, rankings: 0.93, contacts: 2.83, account: -2.74, login: -2.74, signup: -2.26 };

function link(gl, vs, fs) {
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  const locations = new Map();
  return {
    use: () => gl.useProgram(program),
    set(name, ...args) {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      gl["uniform" + args.length + "f"](locations.get(name), ...args);
    },
  };
}
function texture(gl, mipmap = false) {
  const id = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, id);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return id;
}

export class Scene {
  constructor(canvas, ambient = false) {
    this.canvas = canvas;
    this.ambient = ambient;
    this.idle = 0;
    this.points = seeds();
    const gl = (this.gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: false,
      powerPreference: ambient ? "low-power" : "high-performance",
    }));
    if (!gl) {
      this.fallback();
      return;
    }
    try {
      this.setup();
    } catch (err) {
      console.warn("Using the flat renderer", err);
      this.fallback();
    }
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.fallback();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.gl = gl;
      this.setup();
    });
  }
  fallback() {
    this.gl = null;
    document.body.classList.add("flat");
    if (!this.alt) {
      this.alt = document.createElement("canvas");
      this.alt.className = this.ambient ? "ambient alt" : "alt";
      this.alt.setAttribute("aria-hidden", "true");
      this.canvas.after(this.alt);
    }
    this.resize();
  }
  setup() {
    const gl = this.gl;
    document.body.classList.remove("flat");
    this.cloud = link(gl, shaders.vertex, shaders.dust);
    if (!this.ambient) {
      this.type = link(gl, shaders.label, shaders.letters);
      this.post = link(gl, shaders.triangle, shaders.lens);
      this.target = gl.createFramebuffer();
      this.buffer = texture(gl, true);
      this.textures = [];
      this.brush = document.createElement("canvas").getContext("2d");
    }
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, this.points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.resize();
  }
  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    const area = this.w * this.h;
    this.count = Math.round(Math.min(96000, Math.max(24500, area * 0.073)) * (this.ambient ? 0.63 : 1));
    this.pointScale = clamp(Math.sqrt(area / 1160000), 0.82, 1.35);
    const gl = this.gl;
    if (!gl) {
      this.alt.width = this.w;
      this.alt.height = this.h;
      return;
    }
    const ratio = (this.ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt((this.ambient ? 1720000 : 2400000) / area)));
    const width = (this.canvas.width = Math.round(this.w * ratio)),
      height = (this.canvas.height = Math.round(this.h * ratio));
    gl.viewport(0, 0, width, height);
    if (this.ambient) return;
    gl.bindTexture(gl.TEXTURE_2D, this.buffer);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.buffer, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // Only re-rasterise lines when the characters or font size change.
  letter(line) {
    const gl = this.gl,
      ctx = this.brush;
    const slot = line.slot;
    const key = line.text + "|" + line.size + "|" + this.ratio;
    let info = this.textures[slot];
    if (!info) info = this.textures[slot] = { texture: texture(gl) };
    gl.bindTexture(gl.TEXTURE_2D, info.texture);
    if (info.key !== key) {
      const scale = Math.max(this.ratio, 1.35);
      const font = "600 " + line.size + "px Nohemi, sans-serif";
      ctx.font = font;
      ctx.letterSpacing = -0.02 * line.size + "px";
      const m = ctx.measureText(line.text);
      info.width = m.width + 6;
      info.height = line.size * 1.22;
      ctx.canvas.width = Math.ceil(info.width * scale);
      ctx.canvas.height = Math.ceil(info.height * scale);
      ctx.scale(scale, scale);
      ctx.font = font;
      ctx.letterSpacing = -0.02 * line.size + "px";
      ctx.fillStyle = "#fff";
      ctx.fillText(line.text, 3, info.height * 0.5 + line.size * 0.352);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);
      info.key = key;
    }
    const height = info.height,
      width = Math.min(info.width, line.limit || this.w);
    const x = line.center ? line.x - width / 2 : line.x - 3;
    const y = line.y - height / 2 + line.rise * line.size;
    this.type.set("box", x, y, width, height);
    this.type.set("skew", line.skew);
    this.type.set("style", line.alpha, 1 - line.rise, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  draw(s) {
    const {
      route,
      dt,
      time,
      x,
      y,
      move,
      levels,
      pressure,
      amplitude,
      radius,
      scroll,
      idle,
      lines,
      focus,
      motion,
    } = s;
    const gl = this.gl,
      w = this.w,
      h = this.h,
      aspect = w / h;
    const level = route === "about" || route === "studio" ? 1 - 0.76 * clamp(scroll * 2.4) : 1;
    const target = idle ? 1 : 0;
    const ease = motion ? 1 - Math.exp(-dt * 2.6) : 1;
    this.idle = mix(this.idle, target, ease);
    const angle = views[route] ?? 0;
    this.angle = mix(this.angle ?? angle, angle, ease);
    const phase = this.angle + this.idle * Math.sin(time * 0.22) * 2.6;
    const subdued = this.ambient || s.interior;
    const light = level * (subdued ? 0.73 : 1.04);
    if (!gl) {
      this.flatDraw(s, light, phase);
      return;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ambient ? null : this.target);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const p = this.cloud;
    p.use();
    gl.bindVertexArray(this.vao);
    p.set("field", time, aspect, this.ratio * this.pointScale, light);
    p.set("cursor", x, y, move, pressure);
    p.set("scene", phase, scroll, subdued ? 1 : 0, this.idle);
    p.set("sound", levels.bass, levels.mid, levels.treble, levels.hit);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
    if (this.ambient) {
      gl.disable(gl.BLEND);
      return;
    }
    if (lines.length) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.type.use();
      this.type.set("viewport", w, h);
      for (const line of lines) if (line.alpha > 0.001) this.letter(line);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, this.buffer);
    gl.generateMipmap(gl.TEXTURE_2D);
    const pass = this.post;
    pass.use();
    pass.set("scale", Math.log2(this.ratio));
    pass.set("mouse", x * aspect * 0.5, y * 0.5);
    pass.set("motion", s.phase, move, pressure * 0.17, aspect);
    pass.set("pulse", radius, amplitude, time, s.brightness);
    pass.set("focus", ...focus, motion ? (w <= 768 && !idle ? 0.56 : 1) : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Canvas fallback follows the same folding paths with fewer samples.
  flatDraw(s, light, phase) {
    const ctx = this.alt.getContext("2d"), w = this.w, h = this.h, t = s.time;
    const a = this.points;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    const count = Math.min(this.count, this.ambient ? 6000 : 14500);
    for (let i = 0; i < count * 4; i += 4) {
      const grain = a[i + 3], dust = grain < 0.145, back = grain > 0.785;
      const rail = grain >= 0.145 && grain < 0.416;
      const lane = rail ? (Math.floor(a[i + 1] * 9) - 4) * 0.2 : 2 * a[i + 1] - 1;
      const spread = a[i + 2];
      const x = (((a[i] + 4 + t * (back ? -0.016 : 0.021) + s.scroll * 0.125) % 1) - 0.5) * 2.5;
      const bend = 3.65 * x + lane * 2.65 + 0.37 * t + phase;
      const z = Math.cos(bend) * 0.66 + lane * 0.27;
      const wave = Math.sin(x * 2.45 + phase + 0.34 * Math.sin(0.31 * t) + s.scroll * 2.5);
      const y = dust ? spread + 0.08 * Math.cos(t * 0.31 + lane * 35)
        : (back ? -0.38 : 0.41) * wave + 0.15 * Math.sin(bend) + lane * 0.14 +
          0.045 * Math.sin(9 * x - t * 0.61 + lane * 6.1) + spread * (rail ? 0.004 : 0.025 + 0.23 * grain ** 3);
      const px = w * (0.5 + 0.5 * x + z * 0.025 * s.x);
      const py = h * (0.5 - 0.5 * y - z * 0.035 * s.y);
      const size = (i % 196 ? (rail ? 1.5 : 1.3) : 2.3) * this.pointScale;
      ctx.fillStyle = i % 12 ? "#a7ff30" : "#3bfca3";
      const edge = Math.min(1, Math.abs(x) + (this.ambient ? 0.04 : 0.23));
      ctx.globalAlpha = clamp(light * edge * (0.31 + 0.16 * Math.sin(i + t) + 0.19 * grain));
      ctx.fillRect(px, py, size, size);
    }
  }
}
