import { useId } from 'react';

/* The cassette: layered SVG with real material. Smoke shell, screws, a
   printed label, the tape window with two packs of tape on two hubs. The
   page script (index.tsx) drives [data-r] nodes: pack radii, tape line, hub spin. */

interface Props {
  side: 'a' | 'b';
  name: string;
  sub: string;
  place: string;
}

const HUB_L = 150;
const HUB_R = 250;
const HUB_Y = 95;

function Hub({ role, cx }: { role: string; cx: number }) {
  return (
    <g data-r={role} className="cs-hub" transform={`translate(${cx} ${HUB_Y})`}>
      <g className="cs-hub-spin">
        <circle r="12.5" fill="#ececec" />
        <circle r="8.2" fill="#101114" />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <rect key={a} x="-1.5" y="-8.4" width="3" height="4.6" fill="#ececec" transform={`rotate(${a})`} />
        ))}
      </g>
    </g>
  );
}

function Screw({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="6" fill="#8d8f97" stroke="#2a2b30" strokeWidth="1" />
      <path d="M-3.6 0H3.6M0 -3.6V3.6" stroke="#2a2b30" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

export function Cassette({ side, name, sub, place }: Props) {
  const uid = useId().replace(/:/g, '');
  const win = `w${uid}`;
  const lab = `l${uid}`;
  const shell = `s${uid}`;
  const gloss = `g${uid}`;
  return (
    <svg className="cs" viewBox="0 0 400 254" data-side={side} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={shell} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34353b" />
          <stop offset="1" stopColor="#141518" />
        </linearGradient>
        <linearGradient id={gloss} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.26" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={win}>
          <rect x="96" y="66" width="208" height="58" rx="29" />
        </clipPath>
        <clipPath id={lab}>
          <rect x="26" y="20" width="348" height="148" rx="8" />
        </clipPath>
      </defs>

      {/* smoke shell: translucent, so the ink field tints through it */}
      <rect x="2" y="2" width="396" height="250" rx="16" fill={`url(#${shell})`} fillOpacity="0.84" stroke="#fff" strokeOpacity="0.34" strokeWidth="1.5" />

      {/* label */}
      <rect x="26" y="20" width="348" height="148" rx="8" fill="#fff" />
      <g clipPath={`url(#${lab})`}>
        <rect x="26" y="20" width="348" height="36" className="cs-ink" />
        <rect x="26" y="162" width="348" height="6" className="cs-ink" />
        <rect x="26" y="150" width="348" height="2" className="cs-ink" opacity="0.5" />
      </g>
      <text x="40" y="46" className="cs-name">{name}</text>
      <text x="360" y="46" textAnchor="end" className="cs-name">{side === 'a' ? 'Side A' : 'Side B'}</text>
      <text x="40" y="146" className="cs-small">{sub}</text>
      <text x="360" y="146" textAnchor="end" className="cs-small">{place}</text>

      {/* tape window */}
      <rect x="96" y="66" width="208" height="58" rx="29" fill="#0a0b0d" stroke="#8f9097" strokeWidth="1.5" />
      <g clipPath={`url(#${win})`}>
        <circle data-r="pl" cx={HUB_L} cy={HUB_Y} r="30" className="cs-pack" />
        <circle data-r="pr" cx={HUB_R} cy={HUB_Y} r="16" className="cs-pack" />
        <circle data-r="rl" cx={HUB_L} cy={HUB_Y} r="22" className="cs-ring" />
        <circle data-r="rr" cx={HUB_R} cy={HUB_Y} r="12" className="cs-ring" />
        <line data-r="tape" x1={HUB_L} y1={HUB_Y + 30} x2={HUB_R} y2={HUB_Y + 16} className="cs-tape" />
        <Hub role="hl" cx={HUB_L} />
        <Hub role="hr" cx={HUB_R} />
        <path d="M96 66H190L150 124H96Z" fill="#fff" fillOpacity="0.06" />
      </g>

      {/* lower shell */}
      <rect x="26" y="174" width="348" height="3" fill="#fff" fillOpacity="0.9" />
      <path d="M90 252L112 188H288L310 252Z" fill="#0b0c0e" fillOpacity="0.6" stroke="#fff" strokeOpacity="0.22" />
      <circle cx="140" cy="228" r="7.5" fill="#050506" stroke="#fff" strokeOpacity="0.25" />
      <circle cx="260" cy="228" r="7.5" fill="#050506" stroke="#fff" strokeOpacity="0.25" />
      <rect x="186" y="222" width="28" height="9" rx="2" fill="#050506" stroke="#fff" strokeOpacity="0.25" />
      <rect x="166" y="196" width="10" height="6" rx="1.5" fill="#050506" />
      <rect x="224" y="196" width="10" height="6" rx="1.5" fill="#050506" />
      <Screw x={14} y={14} />
      <Screw x={386} y={14} />
      <Screw x={14} y={240} />
      <Screw x={386} y={240} />
      <Screw x={200} y={11} />
      <rect x="2" y="2" width="396" height="250" rx="16" fill={`url(#${gloss})`} />
    </svg>
  );
}
