/* Line-etch plates: an image (or a rendered word) drawn as horizontal scanlines
   whose thickness and brightness follow luminance, bone ink on charcoal. The
   shared lens (set by the main loop) lets the real image show through. */

export const lens = { x: -9999, y: -9999, r: 160, amp: 0 };

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;
const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;     // css px
uniform float uDpr;
uniform float uPitch;   // css px between lines
uniform vec3 uLens;     // x, y (plate-local css px), radius
uniform float uAmp;
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uSize.y*uDpr - gl_FragCoord.y)/uDpr;
  float row = floor(px.y/uPitch);
  float cy = (row + .5)*uPitch;
  float dy = (px.y - cy)/uPitch;               // -.5 .. .5
  /* average luminance across the line's band */
  float L = 0.;
  for (int i = 0; i < 5; i++) {
    for (int j = 0; j < 3; j++) {
      vec2 o = vec2((float(i) - 2.)*uPitch*.45, (float(j) - 1.)*uPitch*.3);
      L += lum(texture2D(uTex, vec2(px.x + o.x, cy + o.y)/uSize).rgb);
    }
  }
  L /= 15.;
  float l = clamp((L - .05)/.88, 0., 1.);
  l = pow(l, .85);
  float ht = .05 + l*.43;                      // half thickness in pitch units
  float aa = .75/(uPitch*uDpr);
  float cov = 1. - smoothstep(ht - aa, ht + aa, abs(dy));
  vec3 ink = vec3(.925,.91,.87);
  vec3 bg = vec3(.088,.092,.098);
  vec3 col = mix(bg, ink, cov*(.5 + .5*l));
  vec4 real = texture2D(uTex, px/uSize);
  float m = (1. - smoothstep(uLens.z*.6, uLens.z, length(px - uLens.xy)))*uAmp;
  col = mix(col, real.rgb, m);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453) - .5)/255.;
  gl_FragColor = vec4(col, 1.);
}
`;

export interface Etch {
  /** redraw when needed; force = draw regardless */
  tick(force?: boolean): void;
  destroy(): void;
}
const registry = new Set<Etch>();
export const tickEtch = (force = false) => registry.forEach((e) => e.tick(force));

export function createEtch(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement | HTMLCanvasElement,
  animated: boolean,
): Etch | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (t: number, src: string) => {
    const s = gl.createShader(t)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const upload = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  upload();
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = { size: U('uSize'), dpr: U('uDpr'), pitch: U('uPitch'), lens: U('uLens'), amp: U('uAmp') };

  let wasOver = true;
  let lastW = 0;
  const e: Etch = {
    tick(force = false) {
      const r = canvas.getBoundingClientRect();
      if (r.width < 2) return;
      const vh = innerHeight;
      if (!force && (r.bottom < -40 || r.top > vh + 40)) return;
      const dpr = Math.min(innerWidth < 700 ? 1 : 1.5, devicePixelRatio || 1);
      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      let resized = false;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        resized = true;
      }
      const reach = lens.r * 1.1;
      const over =
        lens.amp > 0.02 &&
        lens.x > r.left - reach && lens.x < r.right + reach && lens.y > r.top - reach && lens.y < r.bottom + reach;
      if (!force && !resized && !over && !wasOver && r.width === lastW) return;
      wasOver = over;
      lastW = r.width;
      if (animated && over) upload();
      gl.uniform2f(u.size, r.width, r.height);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.pitch, Math.min(5, Math.max(3, r.width / 140)));
      gl.uniform3f(u.lens, lens.x - r.left, lens.y - r.top, lens.r);
      gl.uniform1f(u.amp, lens.amp);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      registry.delete(e);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  registry.add(e);
  e.tick(true);
  return e;
}
