/* One shared WebGL context renders every ASCII plate on the page.
   Each plate owns a 2D source canvas (name, waveform, screenshot); the shader
   maps luminance per cell to glyphs from an atlas built at runtime from the
   page font, shrinks the cell around the pointer and shows the real source
   inside the lens. The result is copied into the plate's own 2D canvas. */

export const FONT = '"Red Hat Mono", ui-monospace, monospace';
export const PAPER = [0.957, 0.965, 0.976] as const; // #f4f6f9
export const INK = [0.067, 0.082, 0.11] as const; // #11151c
export const INK2 = [0.106, 0.247, 0.847] as const; // ribbon blue #1b3fd8

const CAND = " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const AW = 28;
const AH = 52;
const ASPECT = AH / AW;

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `
precision highp float;
uniform sampler2D uSrc;
uniform sampler2D uAtlas;
uniform sampler2D uAtlas2;
uniform float uN2;
uniform vec2 uRes;
uniform vec2 uPtr;
uniform float uLo, uHi, uGamma;
uniform float uTerr, uTime, uEn;
uniform vec2 uPar;
uniform float uCell, uAspect, uN, uR, uAct, uGain, uInvert, uBlue, uPrint, uReveal;
uniform vec3 uPaper, uInk, uInk2;
float cellW(vec2 p){
  float d = distance(p, uPtr);
  float k = smoothstep(uR * 0.2, uR, d);
  float s = mix(max(uCell * 0.42, 3.0), uCell, k);
  return mix(uCell, s, uAct);
}
vec3 tex(vec2 uv){ return texture2D(uSrc, clamp(uv, 0.0, 1.0)).rgb; }
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float vn(float x){ float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
/* a quiet spectrogram terrain: far layers small and pale, near layers large and darker */
vec3 terrain(vec2 p, vec3 col){
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float cw = max(uCell * (0.55 + fl * 0.6), 3.0);
    vec2 cs = vec2(cw, cw * uAspect);
    vec2 q = p + uPar * (1.0 + fl);
    vec2 id = floor(q / cs);
    vec2 c = (id + 0.5) * cs;
    vec2 loc = fract(q / cs);
    float xn = c.x / uRes.x;
    float yn = 1.0 - (c.y - uPar.y * (1.0 + fl)) / uRes.y;
    float base = 0.66 - fl * 0.15;
    float amp = (0.16 + fl * 0.04) * (1.0 + uEn * 0.8);
    float ridge = base + amp * (0.5 * sin(xn * (5.0 + fl * 3.0) + uTime * (0.12 + fl * 0.05) + fl * 2.0) + vn(xn * (9.0 + fl * 5.0) + uTime * (0.3 + fl * 0.1) + fl * 7.0) - 0.5);
    if (yn < ridge) {
      float d = ridge - yn;
      float dark = clamp((0.3 + d * 2.4) * (0.6 + 0.4 * vn(id.x * 0.7 + fl * 3.0)), 0.0, 1.0);
      float idx = floor(dark * (uN2 - 0.001));
      float a = texture2D(uAtlas2, vec2((idx + clamp(loc.x, 0.03, 0.97)) / uN2, clamp(loc.y, 0.02, 0.98))).r;
      col = mix(col, mix(uInk2, uInk, fl * 0.3), a * (0.15 + fl * 0.12));
    }
  }
  return col;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float cw = cellW(p);
  vec2 cs = vec2(cw, cw * uAspect);
  vec2 c = (floor(p / cs) + 0.5) * cs;
  cw = cellW(c);
  cs = vec2(cw, cw * uAspect);
  vec2 id = floor(p / cs);
  c = (id + 0.5) * cs;
  vec2 loc = fract(p / cs);
  vec3 s = vec3(0.0);
  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      s += tex((c + vec2(float(i), float(j)) * cs * 0.33) / uRes);
    }
  }
  s /= 9.0;
  float lum = dot(s, vec3(0.299, 0.587, 0.114));
  float dark = mix(1.0 - lum, lum, uInvert);
  dark = pow(clamp((dark - uLo) / (uHi - uLo), 0.0, 1.0), uGamma);
  float bl = uBlue * clamp((s.b - s.r) * 3.0, 0.0, 1.0);
  float idx = floor(dark * (uN - 0.001));
  float idx2 = floor(dark * (uN2 - 0.001));
  float lx = clamp(loc.x, 0.03, 0.97);
  float ly = clamp(loc.y, 0.02, 0.98);
  float a1 = texture2D(uAtlas, vec2((idx + lx) / uN, ly)).r;
  float a2 = texture2D(uAtlas2, vec2((idx2 + lx) / uN2, ly)).r;
  float a = mix(a1, a2, step(0.5, bl));
  vec3 bg = uPaper;
  if (uTerr > 0.5) bg = terrain(p, uPaper);
  vec3 col = mix(bg, mix(uInk, uInk2, bl), a);
  float d = distance(p, uPtr);
  float m = (1.0 - smoothstep(uR * 0.40, uR * 0.52, d)) * uAct * uReveal;
  col = mix(col, tex(p / uRes), m);
  float ring = (1.0 - smoothstep(0.0, 1.6, abs(d - uR * 0.52))) * uAct * uReveal;
  col = mix(col, uInk2, ring * 0.9);
  float edge = uPrint * uRes.y;
  if (p.y > edge) col = uPaper;
  float head = (1.0 - smoothstep(0.0, 2.5, abs(p.y - edge))) * step(0.001, uPrint) * (1.0 - step(0.999, uPrint));
  col = mix(col, uInk2, head);
  gl_FragColor = vec4(col, 1.0);
}`;

export type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, plate: Plate) => void;

export interface PlateOpts {
  canvas: HTMLCanvasElement;
  draw: DrawFn;
  /** base cell width in css px, from the plate width in css px */
  cell: (cssW: number) => number;
  /** lens radius in css px */
  radius: (cssW: number) => number;
  animated?: boolean;
  fps?: number;
  blue?: boolean;
  invert?: () => boolean;
  /** [low, high, gamma] levels for the dark channel */
  /** semantic ramp: the glyphs this plate is built from (dark ink) */
  /** parallax px x/y and energy for the glyph terrain behind the plate */
  terrain?: () => [number, number, number];
  ramp?: string;
  /** semantic ramp for the second ink */
  ramp2?: string;
  levels?: () => [number, number, number];
  /** show the real source inside the lens */
  reveal?: boolean;
  reduced: boolean;
  printMs?: number;
  onLens?: (on: boolean) => void;
  onMove?: (speedCss: number, xNorm: number) => void;
}

export class Plate {
  el: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  src: HTMLCanvasElement;
  sctx: CanvasRenderingContext2D;
  w = 0;
  h = 0;
  dpr = 1;
  cellPx = 8;
  visible = false;
  dirty = true;
  px = 0;
  py = 0;
  tx = 0;
  ty = 0;
  act = 0;
  target = 0;
  print = 0;
  printStart = -1;
  last = 0;
  dt = 0.016;
  private ro: ResizeObserver;
  private lastMove = 0;
  private offLens = 0;
  private lastX = 0;
  private lastY = 0;
  private cleanups: Array<() => void> = [];

  constructor(private engine: Engine, public o: PlateOpts) {
    this.el = o.canvas;
    this.ctx = this.el.getContext('2d')!;
    this.src = document.createElement('canvas');
    this.sctx = this.src.getContext('2d', { willReadFrequently: false })!;
    this.print = o.reduced || !o.printMs ? 1 : 0;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
    this.resize();
    if (!o.reduced) {
      const el = this.el;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        const sx = this.w / r.width;
        this.tx = x * sx;
        this.ty = y * sx;
        if (this.target === 0) {
          this.px = this.tx;
          this.py = this.ty;
        }
        this.setTarget(1);
        const now = performance.now();
        const dt = Math.max(8, now - this.lastMove);
        this.lastMove = now;
        const sp = (Math.hypot(x - this.lastX, y - this.lastY) / dt) * 16;
        this.lastX = x;
        this.lastY = y;
        o.onMove?.(sp, x / r.width);
        this.dirty = true;
        this.engine.kick();
      };
      const leave = () => {
        window.clearTimeout(this.offLens);
        this.setTarget(0);
      };
      const up = (e: PointerEvent) => {
        if (e.pointerType === 'touch') {
          window.clearTimeout(this.offLens);
          this.offLens = window.setTimeout(() => this.setTarget(0), 900);
        }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerdown', move);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('pointercancel', leave);
      el.addEventListener('pointerup', up);
      this.cleanups.push(() => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerdown', move);
        el.removeEventListener('pointerleave', leave);
        el.removeEventListener('pointercancel', leave);
        el.removeEventListener('pointerup', up);
        window.clearTimeout(this.offLens);
      });
    }
  }

  private setTarget(v: number) {
    if (this.target !== v) {
      this.target = v;
      this.o.onLens?.(v === 1);
      this.engine.kick();
    }
  }

  resize() {
    const r = this.el.getBoundingClientRect();
    const dpr = this.engine.dpr;
    const w = Math.max(2, Math.round(r.width * dpr));
    const h = Math.max(2, Math.round(r.height * dpr));
    this.dpr = dpr;
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      this.el.width = w;
      this.el.height = h;
      this.src.width = w;
      this.src.height = h;
    }
    this.cellPx = Math.max(3, this.o.cell(r.width)) * dpr;
    this.dirty = true;
  }

  markDirty() {
    this.dirty = true;
    this.engine.kick();
  }

  dispose() {
    this.ro.disconnect();
    this.cleanups.forEach((f) => f());
  }
}

export class Engine {
  ok = false;
  dpr = 1;
  lines: string[] = [];
  ready = false;
  failed = false;
  plates = new Set<Plate>();
  private glc: HTMLCanvasElement;
  private gl!: WebGLRenderingContext;
  private prog!: WebGLProgram;
  private U: Record<string, WebGLUniformLocation | null> = {};
  private srcTex!: WebGLTexture;
  private atlasTex!: WebGLTexture;
  private defAtlas!: { tex: WebGLTexture; N: number };
  private atlases = new Map<string, { tex: WebGLTexture; N: number }>();
  private buf!: WebGLBuffer;
  private raf = 0;
  private io: IntersectionObserver;
  private subs = new Set<() => void>();
  private disposed = false;
  private onVis: () => void;
  private byEl = new Map<Element, Plate>();

  constructor() {
    const phone = matchMedia('(max-width: 700px)').matches;
    this.dpr = Math.min(window.devicePixelRatio || 1, phone ? 1 : 1.5);
    this.glc = document.createElement('canvas');
    this.glc.width = 2;
    this.glc.height = 2;
    this.io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          const p = this.byEl.get(e.target);
          if (!p) continue;
          p.visible = e.isIntersecting;
          if (e.isIntersecting) {
            p.dirty = true;
            if (p.printStart < 0) p.printStart = performance.now();
          }
        }
        this.kick();
      },
      { rootMargin: '120px 0px' },
    );
    this.onVis = () => (document.hidden ? this.stop() : this.kick());
    document.addEventListener('visibilitychange', this.onVis);
    this.init();
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => {
      this.subs.delete(fn);
    };
  }
  private log(s: string) {
    this.lines = [...this.lines, s];
    this.subs.forEach((f) => f());
  }

  private async init() {
    const gl = this.glc.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) as WebGLRenderingContext | null;
    if (!gl) {
      this.failed = true;
      this.log('gl        no WebGL, set in plain type');
      return;
    }
    this.gl = gl;
    try {
      await Promise.all([document.fonts.load(`500 46px ${FONT}`), document.fonts.load(`700 80px ${FONT}`)]);
    } catch {
      /* font load failure falls back to monospace */
    }
    if (this.disposed) return;
    this.log('font      Red Hat Mono ........ ok');
    const glyphs = this.buildAtlas();
    this.log(`atlas     ${glyphs} glyphs, built live .. ok`);
    this.buildProgram();
    this.log('gl        one shared context .. ok');
    this.ok = true;
    this.ready = true;
    this.plates.forEach((p) => (p.dirty = true));
    this.subs.forEach((f) => f());
    this.kick();
  }

  private measure(chars: string[]) {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    c.width = AW * chars.length;
    c.height = AH;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#fff';
    ctx.font = `500 46px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    chars.forEach((ch, i) => ctx.fillText(ch, i * AW + AW / 2, 41));
    return chars.map((ch, i) => {
      const d = ctx.getImageData(i * AW, 0, AW, AH).data;
      let s = 0;
      for (let k = 0; k < d.length; k += 4) s += d[k];
      return { ch, s };
    });
  }

  private upload(chars: string[], unit: number) {
    const gl = this.gl;
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d')!;
    c.width = AW * chars.length;
    c.height = AH;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#fff';
    ctx.font = `500 46px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    chars.forEach((ch, i) => ctx.fillText(ch, i * AW + AW / 2, 41));
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    this.texParams();
    return { tex, N: chars.length };
  }

  private atlasFor(ramp: string | undefined): { tex: WebGLTexture; N: number } {
    if (!ramp) return this.defAtlas;
    const hit = this.atlases.get(ramp);
    if (hit) return hit;
    const chars = [...new Set([' ', '.', ...ramp])];
    const sorted = this.measure(chars).sort((a, b) => a.s - b.s).map((x) => x.ch);
    const at = this.upload(sorted, 3);
    this.atlases.set(ramp, at);
    return at;
  }

  private buildAtlas(): number {
    const cover = this.measure([...CAND]).sort((a, b) => a.s - b.s);
    const N = 26;
    const pick: string[] = [];
    for (let k = 0; k < N; k++) pick.push(cover[Math.round((k * (cover.length - 1)) / (N - 1))].ch);
    this.defAtlas = this.upload(pick, 1);
    this.atlasTex = this.defAtlas.tex;
    return N;
  }

  private texParams() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private buildProgram() {
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      this.failed = true;
      this.log('gl        shader failed to link');
      return;
    }
    this.prog = p;
    gl.useProgram(p);
    for (const n of ['uSrc', 'uAtlas', 'uTerr', 'uTime', 'uEn', 'uPar', 'uAtlas2', 'uN2', 'uRes', 'uPtr', 'uCell', 'uAspect', 'uN', 'uR', 'uAct', 'uGain', 'uLo', 'uHi', 'uGamma', 'uInvert', 'uBlue', 'uPrint', 'uReveal', 'uPaper', 'uInk', 'uInk2'])
      this.U[n] = gl.getUniformLocation(p, n);
    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.srcTex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    this.texParams();
    gl.uniform1i(this.U.uSrc, 0);
    gl.uniform1i(this.U.uAtlas, 1);
    gl.uniform1i(this.U.uAtlas2, 2);
    gl.uniform3f(this.U.uPaper, ...PAPER);
    gl.uniform3f(this.U.uInk, ...INK);
    gl.uniform3f(this.U.uInk2, ...INK2);
    gl.uniform1f(this.U.uAspect, ASPECT);
  }

  add(o: PlateOpts): Plate {
    const p = new Plate(this, o);
    this.plates.add(p);
    this.byEl.set(p.el, p);
    this.io.observe(p.el);
    return p;
  }
  remove(p: Plate) {
    this.plates.delete(p);
    this.byEl.delete(p.el);
    this.io.unobserve(p.el);
    p.dispose();
  }

  kick() {
    if (!this.raf && !this.disposed && !document.hidden) this.raf = requestAnimationFrame(this.loop);
  }
  private stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (this.disposed) return;
    let anyVisible = false;
    let keep = false;
    for (const p of this.plates) {
      if (!p.visible) continue;
      anyVisible = true;
      if (p.printStart >= 0 && p.print < 1 && p.o.printMs) {
        const k = Math.min(1, (now - p.printStart) / p.o.printMs);
        p.print = 1 - Math.pow(1 - k, 3);
        p.dirty = true;
      }
      const lens = p.target === 1 || Math.abs(p.act - p.target) > 0.003;
      if (lens) {
        p.act += (p.target - p.act) * 0.2;
        if (Math.abs(p.act - p.target) < 0.003) p.act = p.target;
        p.px += (p.tx - p.px) * 0.35;
        p.py += (p.ty - p.py) * 0.35;
      }
      const animated = p.o.animated && !p.o.reduced;
      const minDt = 1000 / (p.o.fps || 24);
      const due = animated && now - p.last >= minDt;
      if (this.ready && this.ok && (p.dirty || lens || due)) {
        p.dt = Math.min(0.1, (now - (p.last || now - 16)) / 1000);
        p.last = now;
        this.render(p, now / 1000);
        p.dirty = false;
      }
      if (animated || lens || p.print < 1 || p.dirty) keep = true;
    }
    if (anyVisible && (keep || !this.ready)) this.raf = requestAnimationFrame(this.loop);
  };

  private render(p: Plate, t: number) {
    const gl = this.gl;
    const { w, h } = p;
    p.o.draw(p.sctx, w, h, t, p);
    if (this.glc.width < w || this.glc.height < h) {
      this.glc.width = Math.max(this.glc.width, w);
      this.glc.height = Math.max(this.glc.height, h);
    }
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.src);
    const A1 = this.atlasFor(p.o.ramp);
    const A2 = p.o.ramp2 || p.o.ramp ? this.atlasFor(p.o.ramp2 ?? p.o.ramp) : this.defAtlas;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, A1.tex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, A2.tex);
    const U = this.U;
    gl.uniform1f(U.uN, A1.N);
    gl.uniform1f(U.uN2, A2.N);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform2f(U.uPtr, p.px, p.py);
    gl.uniform1f(U.uCell, p.cellPx);
    gl.uniform1f(U.uR, p.o.radius(w / p.dpr) * p.dpr);
    gl.uniform1f(U.uAct, p.act);
    const inv = p.o.invert?.() ?? false;
    gl.uniform1f(U.uInvert, inv ? 1 : 0);
    const lv = p.o.levels?.() ?? [0.04, 0.87, 1];
    gl.uniform1f(U.uLo, lv[0]);
    gl.uniform1f(U.uHi, lv[1]);
    gl.uniform1f(U.uGamma, lv[2]);
    const tr = p.o.terrain?.();
    gl.uniform1f(U.uTerr, tr ? 1 : 0);
    if (tr) {
      gl.uniform2f(U.uPar, tr[0] * p.dpr, tr[1] * p.dpr);
      gl.uniform1f(U.uEn, tr[2]);
      gl.uniform1f(U.uTime, p.o.reduced ? 1.3 : t % 600);
    }
    gl.uniform1f(U.uBlue, p.o.blue ? 1 : 0);
    gl.uniform1f(U.uPrint, p.print);
    gl.uniform1f(U.uReveal, p.o.reveal === false ? 0 : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    p.ctx.drawImage(this.glc, 0, this.glc.height - h, w, h, 0, 0, w, h);
  }

  dispose() {
    this.disposed = true;
    this.stop();
    document.removeEventListener('visibilitychange', this.onVis);
    this.io.disconnect();
    this.plates.forEach((p) => p.dispose());
    this.plates.clear();
    const gl = this.gl;
    if (gl) {
      if (this.srcTex) gl.deleteTexture(this.srcTex);
      if (this.atlasTex) gl.deleteTexture(this.atlasTex);
      this.atlases.forEach((a) => gl.deleteTexture(a.tex));
      if (this.buf) gl.deleteBuffer(this.buf);
      if (this.prog) gl.deleteProgram(this.prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    this.subs.clear();
  }
}

let inst: Engine | null = null;
let refs = 0;
let killTimer = 0;
export function acquire(): Engine {
  window.clearTimeout(killTimer);
  refs++;
  if (!inst) inst = new Engine();
  return inst;
}
export function release() {
  refs--;
  if (refs <= 0) {
    killTimer = window.setTimeout(() => {
      if (refs <= 0 && inst) {
        inst.dispose();
        inst = null;
      }
    }, 60);
  }
}
