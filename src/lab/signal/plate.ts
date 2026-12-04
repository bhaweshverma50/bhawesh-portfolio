/* Spectrogram plate: one fixed WebGL canvas. Grey banded continuum (drifting
   fbm energy, fine column/row grain), a pointer lens inside which the noise
   drops out and seven emission lines (405 to 656 nm, sodium doubled) show
   through. A scroll uniform lowers the global noise floor. */

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform vec2 uMouse;
uniform float uLens;
uniform float uNoise;
uniform float uAmp;
uniform float uOct;
uniform float uCast;
uniform vec2 uSpec;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
}
float fbm(vec2 p){
  float a = .5, s = 0.;
  for (int i = 0; i < 5; i++) {
    if (float(i) >= uOct) break;
    s += a*vnoise(p);
    p = p*2.03 + vec2(17.1, 9.3);
    a *= .5;
  }
  return s;
}
/* one emission line at wavelength lam: 1 device px, broken into segments */
float gLw;
float eline(float lam, float seed, float off, vec2 px, float seg) {
  float x = uSpec.x + uSpec.y*(lam - 405.)/251.;
  float xc = floor(x*uDpr) + .5 + off;
  float cov = step(abs(gl_FragCoord.x - xc), .5);
  float n = vnoise(vec2(px.y/120., seed*13.1 + uTime*.035))*.6 + vnoise(vec2(px.y/29., seed*3.7 - uTime*.02))*.4;
  return cov * smoothstep(seg - gLw*.2, seg - gLw*.2 + .28, n);
}

void main(){
  vec2 css = uRes/uDpr;
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y)/uDpr;
  float t = uTime;
  vec2 d = px - uMouse;
  float r = length(d);
  float lens = (1. - smoothstep(uLens*.5, uLens, r))*uAmp;

  /* slow energy field, like a speech spectrogram drifting by */
  vec2 q = px/vec2(560., 320.);
  float e  = fbm(q + vec2(t*.011, -t*.007));
  float e2 = fbm(q*3.3 + vec2(-t*.02, t*.012) + 5.);

  vec2 cell = vec2(floor((px.x + t*4.)/2.), floor(px.y/2.));
  float g  = hash(cell);
  float vb = hash(vec2(floor(px.x/2.), 3.1))*.6 + vnoise(vec2(px.x/9. + t*.05, 1.3))*.4;
  float hb = vnoise(vec2(px.x/340. - t*.01, floor(px.y/2.)*.77));
  float form = smoothstep(.55, .95, sin(px.y*.21 + e*9. + t*.04));

  float A = mix(.16, 1., uNoise) * (1. - .9*lens);
  float lum = .118;
  lum += A*(.05*(vb-.5) + .03*(hb-.5) + .04*(g-.5)*(.4 + e2));
  lum += A*(.07*(e-.5) + .022*form*e2);
  lum += (hash(gl_FragCoord.xy + fract(t)*91.) - .5)*.02*A;

  /* viewing box: faint glow top centre, edges fall away */
  vec2 v = (px/css - vec2(.5, .3))*vec2(1.1, 1.3);
  lum += .034*(1. - smoothstep(.0, 1., length(v)));
  lum += .012*lens;

  vec3 cool = vec3(.965, .985, 1.03);
  vec3 warm = vec3(1.035, 1.0, .955);
  vec3 col = lum*mix(cool, warm, clamp(uCast*.8 + px.y/css.y*.25, 0., 1.));

  /* the lens: reticle ring with fine ticks */
  float ring = step(abs(r - uLens), .5/uDpr);
  float ang = atan(d.y, d.x)/6.28318 + .5;
  float sg = fract(ang*48.);
  float tk = step(min(sg, 1. - sg)*(6.28318*r/48.), .5/uDpr);
  float tkLen = step(uLens - 6., r)*step(r, uLens);
  col += vec3(.55)*uAmp*(ring*.15 + tk*tkLen*.2);

  /* emission lines 405 436 486 546 589(x2) 615 656 nm across the plate */
  float lw = (r < uLens*1.05) ? (1. - smoothstep(uLens*.3, uLens*.98, r))*uAmp : 0.;
  gLw = lw;
  float hint = .16;
  float lv = max(lw, hint);
  float c;
  c = eline(405., 1., 0., px, .2); col = mix(col, vec3(.47,.30,1.), c*lv);
  c = eline(436., 2., 0., px, .2); col = mix(col, vec3(.24,.42,1.), c*lv);
  c = eline(486., 3., 0., px, .2); col = mix(col, vec3(.10,.83,.94), c*lv);
  c = eline(546., 4., 0., px, .2); col = mix(col, vec3(.31,.88,.36), c*lv);
  float na = max(eline(589., 5., 0., px, .05), eline(589., 5., 3., px, .05));
  col = mix(col, vec3(1.,.76,.10), na*max(min(1., lw*1.6), .24));
  c = eline(615., 6., 0., px, .2); col = mix(col, vec3(1.,.48,.10), c*lv);
  c = eline(656., 7., 0., px, .2); col = mix(col, vec3(1.,.23,.19), c*lv);

  col += (hash(gl_FragCoord.xy*1.37) - .5)/255.;
  gl_FragColor = vec4(col, 1.);
}
`;

export interface PlateState {
  mouseX: number;
  mouseY: number;
  lens: number;
  noise: number;
  amp: number;
  cast: number;
  specX: number;
  specW: number;
  time: number;
}

export interface Plate {
  resize(w: number, h: number, dpr: number): void;
  draw(s: PlateState): void;
  destroy(): void;
}

export function createPlate(canvas: HTMLCanvasElement, octaves: number): Plate | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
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
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    res: U('uRes'), dpr: U('uDpr'), time: U('uTime'), mouse: U('uMouse'), lens: U('uLens'),
    noise: U('uNoise'), spec: U('uSpec'), amp: U('uAmp'), oct: U('uOct'), cast: U('uCast'),
  };
  gl.uniform1f(u.oct, octaves);
  let dpr = 1;
  const onLost = (e: Event) => e.preventDefault();
  canvas.addEventListener('webglcontextlost', onLost);
  return {
    resize(w, h, d) {
      dpr = d;
      canvas.width = Math.max(1, Math.round(w * d));
      canvas.height = Math.max(1, Math.round(h * d));
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(s) {
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.time, s.time);
      gl.uniform2f(u.mouse, s.mouseX, s.mouseY);
      gl.uniform1f(u.lens, s.lens);
      gl.uniform1f(u.noise, s.noise);
      gl.uniform1f(u.amp, s.amp);
      gl.uniform1f(u.cast, s.cast);
      gl.uniform2f(u.spec, s.specX, s.specW);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
