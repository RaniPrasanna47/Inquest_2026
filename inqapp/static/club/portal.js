// Inquest · orbital light field. Drawn in the calling page's animation loop.
// Each strand and each mote travels on its own orbit through a twisted torus.
const TAU = Math.PI * 2;
const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(x, high));

function seedField() {
  let seed = 241096;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const normal = () => random() + random() + random() - 1.5;
  const arcs = [],
    motes = [];
  // Angle, cross-section, orbit, twist, exposure, length, gauge, angular speed.
  for (let i = 0; i < 760; i++) {
    const main = i % 6 === 0,
      halo = i % 7 === 0,
      spark = i % 3 === 1;
    const tube = (main ? 0.036 : halo ? 0.34 : 0.155) * (0.15 + 0.85 * random());
    const speed = 0.045 + random() * 0.14;
    const length = spark ? 0.01 + 0.23 * random() : 0.26 + random() ** 2 * 2.4;
    arcs.push(
      random() * TAU,
      random() * TAU,
      tube,
      (2 + Math.floor(random() * 4)) * (random() < 0.13 ? -1 : 1),
      (main ? 0.5 : halo ? 0.088 : 0.21) * (0.2 + random() ** 3 * 1.3),
      length,
      (main ? 0.68 : 0.37) + random() * 0.88,
      speed * (spark ? 3.7 : 1),
    );
  }
  for (let i = 0; i < 47000; i++) {
    const dust = i % 5 === 0,
      star = random() < 0.009;
    const tube = dust ? 0.16 + random() ** 2 * 1.45 : 0.032 + random() ** 1.9 * 0.3;
    motes.push(
      random() * TAU,
      random() * TAU,
      tube,
      2 + Math.floor(random() * 4),
      (star ? 1.65 : 0.075 + random() ** 3 * 1.1) * (dust ? 0.63 : 1),
      normal() * (dust ? 0.29 : 0.075),
      star ? 2 + random() * 1.7 : 0.44 + random() ** 3 * 1.5,
      (0.065 + 0.24 * random()) * (dust ? 0.21 : 1),
    );
  }
  // Sparse bright filaments travel faster than the dust and leave a soft tail.
  for (let i = 0; i < 48; i++) {
    const axis = i * 2.4,
      phase = random() * TAU;
    const tube = 0.04 + random() ** 2 * 0.13;
    const length = 0.14 + random() ** 2 * 1.36,
      rate = 0.14 + random() * 0.33;
    for (const [power, gauge] of [
      [0.98, 1.1],
      [0.11, 6.2],
      [0.024, 16],
    ]) {
      arcs.push(axis, phase, tube, 2 + (i % 3), power, length, gauge, rate);
    }
  }
  return { arcs: new Float32Array(arcs), motes: new Float32Array(motes) };
}

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 orbit;
layout(location=1) in vec4 light;
uniform vec4 frame; // width, height, radius, pixel ratio
uniform vec4 eye;   // clock, roll, inclination, pressure
uniform vec3 drift; // pointer displacement, audio
uniform vec4 wake;  // point on the orbit, wave travel, amplitude
uniform float divisions;
out vec3 tint;
out vec2 brush;
void main() {
  float t=eye.x;
  float a=orbit.x-t*light.w;
  float tube=orbit.z;
  float power=light.x;
  float side=0.;
  float off=0.;
  float u=0.;
#ifdef THREAD
  side=float(gl_VertexID%2)*2.-1.;
  u=float(gl_VertexID/2)/divisions;
  a+=light.y*u;
  off=(u-.32)*min(1.,light.y)*(.052+tube*.85);
  float tip=sin(3.14159*pow(u,.67));
  power*=abs(tip)*(.82+.18*cos(orbit.y*50.+a*9.));
#else
  off=light.y;
  power*=.75+.33*sin(t*(1.+orbit.w*.62)+orbit.y*74.);
#endif
  float wander=sin(a*3.+.28*t)+sin(a*7.-.14*t+1.)*.4;
  float twist=orbit.y+orbit.w*a+.12*t+.26*wander;
  float tubeWidth=(.75+.29*cos(a*3.+t*.21)+.14*cos(a*5.-t*.16));
  float rad=1.+tube*cos(twist)*tubeWidth+off+.017*wander;
  float z=tube*sin(twist)*tubeWidth+.035*sin(a*3.+t*.17);
  float sa=sin(a),ca=cos(a);
  if(wake.w>0.){
    float d=(length(vec2(ca,sa)-wake.xy)-wake.z)*6.5;
    float wave=wake.w*exp(-d*d);
    rad+=wave*.025;
    z+=d*wave*.025;
    power*=1.+wave*.78;
  }
  vec3 p=vec3(ca*rad,sa*rad,z);
  float ci=eye.z,si=sqrt(1.-ci*ci);
  float depth=p.y*si+p.z*ci;
  float perspective=1./(1.-depth*.135);
  vec2 xy=vec2(p.x,p.y*ci-p.z*si)*perspective;
  xy.y-=.125*ci;
  float roll=eye.y;
  mat2 tilt=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
  vec2 pixel=tilt*xy*frame.z+drift.xy*(1.+.48*depth);
  float flare=pow(max(0.,.5+.5*cos(2.*a+.47+.18*sin(t*.38))),3.);
  float pulse=.68+.32*sin(a*4.+t*1.26+orbit.y*.21);
  float radius=length(vec2(xy.x,xy.y/ci));
  power*=smoothstep(.51,.86,radius)*(1.-smoothstep(1.3,2.65,radius)*.89);
  power*=(.53+flare*.89+.25*pulse)*(1.+.24*depth)*(1.+drift.z*.45+eye.w*.24);
  float width=light.z*frame.w*perspective;
#ifdef THREAD
  vec2 normal=normalize(tilt*vec2(ca*ci,sa));
  pixel+=normal*side*(.66+width*.52);
  power*=min(1.,width);
#else
  // Depth changes the apparent size of loose dust more than the tight core.
  width*=1.+clamp(depth,-1.,1.)*mix(.08,.25,smoothstep(.18,.7,tube));
  if(light.x>1. && light.z>3.){
    u=pow(max(0.,sin(orbit.y*37.+t*1.36+a)),18.);
    power*=1.+.76*u;
  }
  gl_PointSize=max(1.25,width*1.64)*(1.+1.8*u);
  power*=min(1.,.25+width*.83);
#endif
  float yellow=.17+.23*(.5+.5*sin(orbit.y+2.*a))+.19*flare;
  tint=power*vec3(yellow,1.,.036+.082*(1.-flare));
  brush=vec2(side,u);
  gl_Position=vec4(pixel*vec2(2.,-2.)/frame.xy,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 tint;
in vec2 brush;
out vec4 color;
void main(){
#ifdef THREAD
  float w=1.-abs(brush.x);
  color=vec4(tint*w*w,1.);
#else
  vec2 p=(gl_PointCoord-.5)*2.;
  float scale=1.+1.8*brush.y;
  float w=max(0.,1.-dot(p,p)*scale*scale);
  float glow=w*w;
  if(brush.y>0.01){
    vec2 q=abs(mat2(.87,.49,-.49,.87)*p);
    float ray=max(0.,1.-max(q.x,q.y)-8.*min(q.x,q.y));
    glow+=brush.y*(ray*ray+.14*exp(-4.*dot(p,p)));
  }
  color=vec4(tint*glow,1.);
#endif
}`;
const fullscreen = `#version 300 es
out vec2 uv;
void main() {
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const composite = `#version 300 es
precision highp float;
uniform sampler2D image;
in vec2 uv;
out vec4 color;
void main() {
  vec3 crisp=textureLod(image,uv,0.).rgb;
  vec3 near=textureLod(image,uv,2.).rgb;
  vec3 iris=textureLod(image,uv,4.25).rgb;
  vec3 mist=textureLod(image,uv,6.3).rgb;
  vec3 haze=textureLod(image,uv,8.).rgb;
  vec3 bloom=near*.78+iris*.92+mist*.99+haze*.76;
  vec3 c=crisp*1.47+bloom*vec3(.68,.93,.44);
  c=1.-exp(-c);
  c.b+=.42*smoothstep(.59,.98,c.r)*smoothstep(.70,.94,c.g);
  color=vec4(c,1.);
}`;

function link(gl, vs, fs, strand = false) {
  const program = gl.createProgram();
  for (let [type, code] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type);
    if (strand) code = code.replace("#version 300 es", "#version 300 es\n#define THREAD");
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const uniform = (name) => gl.getUniformLocation(program, name);
  return {
    program,
    frame: uniform("frame"),
    eye: uniform("eye"),
    drift: uniform("drift"),
    wake: uniform("wake"),
    divisions: uniform("divisions"),
  };
}

function buffer(gl, data, instanced) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribDivisor(i, instanced ? 1 : 0);
  }
  return vao;
}

export class Portal {
  constructor(canvas) {
    this.canvas = canvas;
    this.field = seedField();
    this.state = { x: 0, y: 0, level: 0, pressure: 0 };
    this.wake = { x: 0, y: 0, age: 2, amplitude: 0, near: false };
    this.clock = 0;
    this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
    if (this.gl) {
      this.setup();
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.fallback();
      });
      canvas.addEventListener("webglcontextrestored", () => this.setup());
    } else this.fallback();
  }

  setup() {
    const gl = this.gl;
    try {
      this.strands = link(gl, vertex, fragment, true);
      this.sparks = link(gl, vertex, fragment);
      this.finish = link(gl, fullscreen, composite);
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      this.soft =
        !!ext && /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
      this.divisions = this.soft ? 36 : 80;
      const arcs = this.soft ? this.field.arcs.subarray(8 * 295) : this.field.arcs;
      this.threads = arcs.length / 8;
      this.streaks = buffer(gl, arcs, true);
      this.particles = buffer(gl, this.field.motes, false);
      gl.bindVertexArray(null);
      this.target = gl.createFramebuffer();
      this.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.clearColor(0, 0, 0, 1);
      this.alt?.remove();
      this.canvas.style.visibility = "";
      this.ctx = null;
      this.width = 0;
    } catch {
      this.fallback();
    }
  }

  fallback() {
    if (this.gl) {
      this.alt = this.canvas.cloneNode(false);
      this.canvas.after(this.alt);
      this.canvas.style.visibility = "hidden";
    }
    this.ctx = (this.alt || this.canvas).getContext("2d", { alpha: false });
    this.width = 0;
  }

  draw({ time = 0, x = 0, y = 0, pressure = 0, level = 0, motion = true } = {}) {
    const el = this.ctx?.canvas || this.canvas;
    const w = el.clientWidth || innerWidth,
      h = el.clientHeight || innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.8, Math.sqrt((this.soft ? 720000 : 2800000) / (w * h)));
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    const changed = this.width !== width || this.height !== height;
    if (!changed && !motion && this.still) return;
    const dt = clamp(time - (this.last ?? time), 0, 0.1);
    if (!changed && this.last < time && motion && (this.soft || this.ctx) && dt < 0.031) return;
    this.still = !motion;
    this.last = time;
    const state = this.state;
    for (const [key, value] of Object.entries({ x, y, pressure, level })) {
      state[key] +=
        ((motion ? value : 0) - state[key]) * (motion ? 1 - Math.exp(-dt * (key === "level" ? 8 : 4)) : 1);
    }
    if (motion) this.clock += dt * (1 + state.pressure * 2.9 + state.level * 0.6);
    const t = this.clock;
    const portrait = clamp((1.35 - w / h) / 0.74);
    const roll = -0.385 - 0.14 * portrait + 0.032 * Math.sin(t * 0.21) + state.x * 0.045;
    const inclination =
      clamp(0.58 - (w / h - 1.45) * 0.35, 0.375, 0.79) + 0.025 * Math.sin(t * 0.32) + state.y * 0.055;
    const radius =
      Math.min(width * (0.343 + portrait * 0.266), height * 0.72) *
      (1 + state.level * 0.016 - state.pressure * 0.094);
    const dx = radius * state.x * 0.035,
      dy = radius * state.y * 0.033;
    // Undo the tilt and perspective to locate a close pass in the ring's plane.
    // Send one pulse in both directions, even if the pointer has moved away.
    const wake = this.wake;
    const px = (0.5 * x * width - dx) / radius,
      py = (-0.5 * y * height - dy) / radius;
    const u = Math.cos(roll) * px + Math.sin(roll) * py,
      v = (Math.cos(roll) * py - Math.sin(roll) * px) / inclination + 0.125;
    const r = Math.hypot(u, v);
    const near = motion && Math.abs(r / (1 + 0.135 * v * Math.sqrt(1 - inclination ** 2)) - 1) < 0.21;
    wake.age = motion ? wake.age + dt : 2;
    if (near && wake.age > 0.65 && (!wake.near || (wake.x * u + wake.y * v) / r < 0.95)) {
      wake.x = u / r;
      wake.y = v / r;
      wake.age = 0;
    }
    wake.near = near;
    wake.amplitude = clamp(wake.age * 10) * clamp(1 - wake.age / 1.25) ** 2;
    if (changed) {
      this.width = el.width = width;
      this.height = el.height = height;
    }
    if (this.ctx) {
      this.paint(t, radius, roll, inclination, dx, dy, ratio);
      return;
    }
    const gl = this.gl;
    if (changed) {
      gl.viewport(0, 0, width, height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    const use = (pass, vao) => {
      gl.useProgram(pass.program);
      gl.bindVertexArray(vao);
      gl.uniform4f(pass.frame, width, height, radius, this.soft ? Math.max(0.94, ratio) : ratio);
      gl.uniform4f(pass.eye, t, roll, inclination, state.pressure);
      gl.uniform3f(pass.drift, dx, dy, state.level);
      gl.uniform4f(pass.wake, wake.x, wake.y, wake.age, wake.amplitude);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    use(this.strands, this.streaks);
    gl.uniform1f(this.strands.divisions, this.divisions);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (this.divisions + 1), this.threads);
    use(this.sparks, this.particles);
    gl.drawArrays(gl.POINTS, 0, this.soft ? 24500 : this.field.motes.length / 8);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(this.finish.program);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // The fallback projects the same orbits in software using fewer samples.
  paint(t, radius, roll, ci, dx, dy, ratio) {
    const c = this.ctx,
      { width, height, wake } = this;
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = "black";
    c.fillRect(0, 0, width, height);
    c.save();
    c.translate(width / 2 + dx, height / 2 + dy);
    c.rotate(roll);
    c.globalCompositeOperation = "lighter";
    const si = Math.sqrt(1 - ci * ci);
    const { arcs, motes } = this.field;
    for (const layer of [0, 1, 2]) {
      const dust = layer === 2,
        data = dust ? motes : arcs;
      const n = dust ? 1 : layer ? 36 : 24;
      c.strokeStyle = layer ? "#86ff1d" : "#47ef08";
      c.fillStyle = "#adff3c";
      for (let i = 0; i < data.length; i += dust ? 24 : layer ? 8 : 16) {
        const tube = data[i + 2];
        let a = data[i] - t * data[i + 7];
        c.globalAlpha = clamp(
          data[i + 4] *
            (dust ? 0.94 : layer ? 0.59 : 0.022) *
            (0.85 + Math.cos(a * 2) * 0.38) *
            (1 + this.state.level * 0.45),
        );
        if (!dust) {
          c.beginPath();
          c.lineWidth = (layer ? 0.65 : 10) * ratio * data[i + 6];
        }
        for (let j = 0; j < n; j++) {
          const angle = data[i + 1] + data[i + 3] * a + 0.12 * t;
          const ca = Math.cos(a), sa = Math.sin(a);
          let r = 1 + tube * Math.cos(angle) + (dust ? data[i + 5] : 0);
          let z = tube * Math.sin(angle);
          if (wake.amplitude > 0) {
            const d = (Math.sqrt((ca - wake.x) ** 2 + (sa - wake.y) ** 2) - wake.age) * 6.5;
            const wave = 0.025 * wake.amplitude * Math.exp(-d * d);
            r += wave;
            z += wave * d;
          }
          const u = sa * r, depth = u * si + z * ci;
          const f = radius / (1 - 0.135 * depth);
          const px = ca * r * f,
            py = (u * ci - z * si) * f - 0.125 * ci * radius;
          if (dust) {
            if (px * px + (py * py) / (ci * ci) > radius * radius * 0.45) {
              const size = data[i + 6] * ratio * (1 + 0.14 * clamp(depth, -1, 1));
              c.fillRect(px - size / 2, py - size / 2, size, size);
              if (data[i + 4] > 1 && data[i + 6] > 3) {
                const ray = size * 1.6 * Math.max(0, Math.sin(data[i + 1] * 37 + t * 1.36 + a)) ** 18;
                if (ray > size / 2) {
                  c.fillRect(px - ray, py - ratio / 2, 2 * ray, ratio);
                  c.fillRect(px - ratio / 2, py - ray, ratio, 2 * ray);
                }
              }
            }
          } else {
            c.lineTo(px, py);
            a += data[i + 5] / (n - 1);
          }
        }
        if (!dust) c.stroke();
      }
    }
    c.restore();
  }
}
