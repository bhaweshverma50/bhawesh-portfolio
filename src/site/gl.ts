/* The page's one WebGL context. It never touches the DOM itself: every scene
   (the flight into the name, the flight out at the close, each picture plate)
   is drawn here on demand and copied into that scene's own 2D canvas, so the
   plates scroll with the page and nothing renders while nothing changes. */

import { ATLAS_COLS, ATLAS_ROWS, type Field } from './type';

const VERT = `#version 300 es
in vec2 a;
void main(){ gl_Position = vec4(a, 0., 1.); }`;

/* Flight: a camera that zooms into nested lettering. Level 0 is a lockup
   (a distance field), levels 1 and 2 are repeating tiles of smaller words
   that live inside the strokes of the level above. */
const FLIGHT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uName, uT1, uT2, uAtlas, uD0, uD1, uD2;
uniform vec4 uRect, uM0, uM1, uM2;
uniform vec3 uUse;
uniform vec2 uT, uS, uRot;
uniform float uZ;
uniform vec4 uL1, uL2;
uniform float uV1, uV2, uFlood, uIntro, uCell, uPtrR, uSeed;
uniform vec3 uC0, uC1, uC2, uC3, uCF, uPtr;
uniform float uIds[9];
out vec4 o;
float edge(float v){ float w = clamp(fwidth(v) * 0.75, 0.0008, 0.25); return smoothstep(0.5 - w, 0.5 + w, v); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
vec2 cam(vec2 p){ vec2 d = p - uS; return vec2(d.x * uRot.x - d.y * uRot.y, d.x * uRot.y + d.y * uRot.x); }
float nameAt(vec2 d){ vec2 q = uT + d / uZ; return texture(uName, (q - uRect.xy) / uRect.zw).r; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 d = cam(p);
  // each level reads its distance field while small, and a freshly set
  // close-up (uD*) once the camera is near enough to see a texel
  float m0 = max(edge(mix(nameAt(d), texture(uD0, d * uM0.xy + uM0.zw).r, step(0.5, uUse.x))), step(1.5, uUse.x));
  if (uIntro < 1.0) {
    vec2 id = floor(p / uCell);
    vec2 loc = fract(p / uCell);
    float on = step(0.5, nameAt(cam((id + 0.5) * uCell)));
    float g = uIds[int(hash(id) * 8.999)];
    vec2 gc = vec2(mod(g, ${ATLAS_COLS}.), floor(g / ${ATLAS_COLS}.));
    float ga = texture(uAtlas, (gc + clamp(loc, 0.04, 0.96)) / vec2(${ATLAS_COLS}., ${ATLAS_ROWS}.)).a;
    float wake = smoothstep(0.0, 0.25, uIntro);
    float block = on * ga * wake;
    m0 = mix(max(block, m0 * 0.34 * wake), m0, smoothstep(0.55, 1.0, uIntro));
  }
  float pf = uPtr.z * (1.0 - smoothstep(0.0, uPtrR, distance(p, uPtr.xy)));
  float v1 = clamp(uV1 + pf, 0.0, 1.0);
  float m1 = max(edge(mix(texture(uT1, d * uL1.xy + uL1.zw).r, texture(uD1, d * uM1.xy + uM1.zw).r, step(0.5, uUse.y))), step(1.5, uUse.y));
  float m2 = max(edge(mix(texture(uT2, d * uL2.xy + uL2.zw).r, texture(uD2, d * uM2.xy + uM2.zw).r, step(0.5, uUse.z))), step(1.5, uUse.z));
  vec3 col = mix(uC0, uC1, m0);
  col = mix(col, uC2, m0 * m1 * v1 * step(0.999, uIntro));
  col = mix(col, uC3, m0 * m1 * m2 * uV2);
  col = mix(col, uCF, uFlood);
  o = vec4(col, 1.0);
}`;

/* Plate: a picture printed in the letters of its own name. uP runs the
   resolve: big cells of type shrink, take the picture's colours, then drop
   out one by one to leave the real media underneath showing through. */
const PLATE = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uSrc, uAtlas;
uniform vec4 uImg;
uniform float uCell, uP, uHas, uRampN, uSeed, uTexel;
uniform float uRamp[8];
uniform vec3 uInk, uDeep, uPaper;
uniform vec4 uRip[3];
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 g = (p - uRes * 0.5) / uCell;
  vec2 id = floor(g);
  vec2 loc = fract(g);
  vec2 cc = (id + 0.5) * uCell + uRes * 0.5;
  vec2 uv = (cc - uImg.xy) / uImg.zw;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float h = hash(id);
  vec3 s = textureLod(uSrc, clamp(uv, 0.0, 1.0), log2(max(uCell * uTexel, 1.0))).rgb;
  float lum = dot(s, vec3(0.299, 0.587, 0.114));
  float sat = max(s.r, max(s.g, s.b)) - min(s.r, min(s.g, s.b));
  float dark = clamp(1.0 - lum + sat * 0.35, 0.0, 1.0);
  dark = mix(0.25 + h * 0.6, dark, uHas);
  float k = clamp(dark * 1.08 - 0.06, 0.0, 0.999);
  float gi = uRamp[int(k * uRampN)];
  vec2 gc = vec2(mod(gi, ${ATLAS_COLS}.), floor(gi / ${ATLAS_COLS}.));
  float a = texture(uAtlas, (gc + clamp(loc, 0.04, 0.96)) / vec2(${ATLAS_COLS}., ${ATLAS_ROWS}.)).a;
  a *= step(0.05, dark);
  vec3 ink = mix(uInk, uDeep, smoothstep(0.62, 0.95, dark));
  float real = smoothstep(0.3, 0.8, uP) * uHas;
  vec3 col = mix(mix(uPaper, s, real), mix(ink, s * 0.55, real * 0.85), a);
  float fade = smoothstep(0.42, 1.0, uP);
  float order = h * 0.62 + (1.0 - abs(uv.y - 0.5) * 2.0) * 0.12 + uv.x * 0.26;
  float alpha = 1.0 - smoothstep(order - 0.04, order + 0.04, fade * 1.08);
  alpha *= step(uP, 0.9995);
  // a touch sends a ring of type across the resolved picture
  float rip = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 r = uRip[i];
    if (r.w <= 0.0) continue;
    float dist = distance(cc, r.xy);
    float band = 1.0 - smoothstep(0.0, r.z * 0.34 + uCell * 2.0, abs(dist - r.z));
    rip = max(rip, band * r.w);
  }
  float ripOn = step(h * 0.75 + 0.12, rip);
  vec3 ripCol = mix(uPaper, ink, a);
  col = mix(col, ripCol, ripOn * (1.0 - alpha));
  alpha = max(alpha, ripOn);
  alpha *= inside;
  o = vec4(col * alpha, alpha);
}`;

export type RGB = readonly [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

export interface FlightFrame {
  name: WebGLTexture;
  t1: WebGLTexture;
  t2: WebGLTexture;
  rect: [number, number, number, number];
  T: [number, number];
  S: [number, number];
  rot: number;
  z: number;
  l1: [number, number, number, number];
  l2: [number, number, number, number];
  v1: number;
  v2: number;
  flood: number;
  intro: number;
  cell: number;
  ptr: [number, number, number];
  ptrR: number;
  ids: number[];
  /** per level: 0 distance field, 1 close-up texture, 2 solid; and the map from camera space to that texture */
  use: [number, number, number];
  m: [number[], number[], number[]];
  c0: RGB; c1: RGB; c2: RGB; c3: RGB; cf: RGB;
}

export interface PlateFrame {
  src: WebGLTexture;
  img: [number, number, number, number];
  cell: number;
  p: number;
  has: number;
  ramp: number[];
  seed: number;
  texel: number;
  ink: RGB; deep: RGB; paper: RGB;
  rip: number[];
}

type Uni = Record<string, WebGLUniformLocation | null>;

export class Engine {
  gl: WebGL2RenderingContext;
  cv: HTMLCanvasElement;
  atlas!: WebGLTexture;
  blank: WebGLTexture;
  detail: WebGLTexture[] = [];
  lost = false;
  private flight: WebGLProgram;
  private plate: WebGLProgram;
  private uf: Uni = {};
  private up: Uni = {};
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  private onLost = (e: Event) => { e.preventDefault(); this.lost = true; };

  constructor() {
    this.cv = document.createElement('canvas');
    this.cv.width = 2;
    this.cv.height = 2;
    const gl = this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('webgl2 unavailable');
    this.gl = gl;
    this.cv.addEventListener('webglcontextlost', this.onLost);
    this.flight = this.program(FLIGHT);
    this.plate = this.program(PLATE);
    for (const n of ['uRes', 'uName', 'uT1', 'uT2', 'uAtlas', 'uRect', 'uT', 'uS', 'uRot', 'uZ', 'uL1', 'uL2', 'uV1', 'uV2', 'uFlood', 'uIntro', 'uCell', 'uPtrR', 'uSeed', 'uC0', 'uC1', 'uC2', 'uC3', 'uCF', 'uPtr', 'uIds', 'uD0', 'uD1', 'uD2', 'uM0', 'uM1', 'uM2', 'uUse']) this.uf[n] = gl.getUniformLocation(this.flight, n);
    for (const n of ['uRes', 'uSrc', 'uAtlas', 'uImg', 'uCell', 'uP', 'uHas', 'uRampN', 'uSeed', 'uTexel', 'uRamp', 'uInk', 'uDeep', 'uPaper', 'uRip']) this.up[n] = gl.getUniformLocation(this.plate, n);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const prog of [this.flight, this.plate]) {
      const loc = gl.getAttribLocation(prog, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.blank = this.fieldTexture({ data: new Uint8Array([0]), w: 1, h: 1, deep: { x: 0, y: 0, r: 0 } }, false);
    for (let i = 0; i < 3; i++) {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      this.detail.push(t);
    }
  }

  private program(frag: string) {
    const gl = this.gl;
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const p = gl.createProgram()!;
    const vs = mk(gl.VERTEX_SHADER, VERT);
    const fs = mk(gl.FRAGMENT_SHADER, frag);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return p;
  }

  fieldTexture(f: Field, repeat: boolean): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, f.w, f.h, 0, gl.RED, gl.UNSIGNED_BYTE, f.data);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (repeat) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    return t;
  }

  imageTexture(src: TexImageSource, into?: WebGLTexture): WebGLTexture {
    const gl = this.gl;
    const t = into ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }

  /** a close-up of one level, set in white on black at the size it is seen */
  setDetail(i: number, src: HTMLCanvasElement) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.detail[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  }

  free(t: WebGLTexture | null | undefined) {
    if (t && t !== this.blank) this.gl.deleteTexture(t);
  }

  private begin(w: number, h: number) {
    const gl = this.gl;
    // the drawing buffer only ever grows, so alternating scenes never reallocate it
    if (this.cv.width < w || this.cv.height < h) {
      this.cv.width = Math.max(this.cv.width, w);
      this.cv.height = Math.max(this.cv.height, h);
    }
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(this.vao);
  }

  private blit(ctx: CanvasRenderingContext2D, w: number, h: number, clear: boolean) {
    if (clear) ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.cv, 0, this.cv.height - h, w, h, 0, 0, w, h);
  }

  private bind(unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  drawFlight(ctx: CanvasRenderingContext2D, w: number, h: number, f: FlightFrame) {
    if (this.lost) return;
    const gl = this.gl;
    const u = this.uf;
    this.begin(w, h);
    gl.useProgram(this.flight);
    gl.uniform2f(u.uRes, w, h);
    this.bind(0, f.name, u.uName);
    this.bind(1, f.t1, u.uT1);
    this.bind(2, f.t2, u.uT2);
    this.bind(3, this.atlas, u.uAtlas);
    this.bind(4, this.detail[0], u.uD0);
    this.bind(5, this.detail[1], u.uD1);
    this.bind(6, this.detail[2], u.uD2);
    gl.uniform4fv(u.uM0, f.m[0]);
    gl.uniform4fv(u.uM1, f.m[1]);
    gl.uniform4fv(u.uM2, f.m[2]);
    gl.uniform3f(u.uUse, ...f.use);
    gl.uniform4f(u.uRect, ...f.rect);
    gl.uniform2f(u.uT, ...f.T);
    gl.uniform2f(u.uS, ...f.S);
    gl.uniform2f(u.uRot, Math.cos(f.rot), Math.sin(f.rot));
    gl.uniform1f(u.uZ, f.z);
    gl.uniform4f(u.uL1, ...f.l1);
    gl.uniform4f(u.uL2, ...f.l2);
    gl.uniform1f(u.uV1, f.v1);
    gl.uniform1f(u.uV2, f.v2);
    gl.uniform1f(u.uFlood, f.flood);
    gl.uniform1f(u.uIntro, f.intro);
    gl.uniform1f(u.uCell, f.cell);
    gl.uniform3f(u.uPtr, ...f.ptr);
    gl.uniform1f(u.uPtrR, f.ptrR);
    gl.uniform1f(u.uSeed, 3.7);
    gl.uniform1fv(u.uIds, f.ids);
    gl.uniform3f(u.uC0, ...f.c0);
    gl.uniform3f(u.uC1, ...f.c1);
    gl.uniform3f(u.uC2, ...f.c2);
    gl.uniform3f(u.uC3, ...f.c3);
    gl.uniform3f(u.uCF, ...f.cf);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.blit(ctx, w, h, false);
  }

  drawPlate(ctx: CanvasRenderingContext2D, w: number, h: number, f: PlateFrame) {
    if (this.lost) return;
    const gl = this.gl;
    const u = this.up;
    this.begin(w, h);
    gl.useProgram(this.plate);
    gl.uniform2f(u.uRes, w, h);
    this.bind(0, f.src, u.uSrc);
    this.bind(1, this.atlas, u.uAtlas);
    gl.uniform4f(u.uImg, ...f.img);
    gl.uniform1f(u.uCell, f.cell);
    gl.uniform1f(u.uP, f.p);
    gl.uniform1f(u.uHas, f.has);
    gl.uniform1f(u.uRampN, f.ramp.length);
    gl.uniform1f(u.uSeed, f.seed);
    gl.uniform1f(u.uTexel, f.texel);
    const ramp = new Float32Array(8);
    f.ramp.forEach((v, i) => (ramp[i] = v));
    gl.uniform1fv(u.uRamp, ramp);
    gl.uniform3f(u.uInk, ...f.ink);
    gl.uniform3f(u.uDeep, ...f.deep);
    gl.uniform3f(u.uPaper, ...f.paper);
    gl.uniform4fv(u.uRip, f.rip);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.blit(ctx, w, h, true);
  }

  dispose() {
    const gl = this.gl;
    this.cv.removeEventListener('webglcontextlost', this.onLost);
    gl.deleteProgram(this.flight);
    gl.deleteProgram(this.plate);
    gl.deleteBuffer(this.buf);
    gl.deleteVertexArray(this.vao);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.lost = true;
  }
}
