import s from './Hero.module.css';

// Светлая пастель: заливки почти белые, контуры — цветные и мягкие.
// Вино (#8a2531) остаётся только на розе и декоре вазы — точка фокуса.
const WINE = '#a83a48';
const BLUSH = '#f5c9c4';
const LILAC = '#b9a3d6';
const PETAL = '#f3d3e2';
const APRI = '#f7b88a';
const STEM = '#c9a89a';

const ring = (n, step = 360 / n, offset = 0) => Array.from({ length: n }, (_, k) => k * step + offset);

function Shape({ as: Tag = 'path', ...p }) {
  return <Tag pathLength="1" className={s.draw} {...p} />;
}

function Leaf({ x, y, rot, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`} stroke={STEM}>
      <Shape fill="#fff" d="M0 0C-15-14-15-42 0-60 15-42 15-14 0 0Z" />
      <Shape d="M0 0V-50M0-18l-8-9M0-18l8-9M0-32l-7-8M0-32l7-8" />
    </g>
  );
}

function Daisy({ x, y, r = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r})`} stroke="#e8b7a8">
      {ring(10).map((a) => <Shape as="ellipse" key={a} cx="0" cy="-25" rx="8" ry="19" transform={`rotate(${a})`} fill="#fff" />)}
      <Shape as="circle" r="10" fill={APRI} stroke="none" />
    </g>
  );
}

function Peony({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={LILAC}>
      {ring(7).map((a) => <Shape as="ellipse" key={a} cx="0" cy="-30" rx="17" ry="25" transform={`rotate(${a})`} fill={PETAL} />)}
      {ring(6, 60, 30).map((a) => <Shape as="ellipse" key={a} cx="0" cy="-20" rx="13" ry="18" transform={`rotate(${a})`} fill="#fff" />)}
      {ring(5).map((a) => <Shape as="ellipse" key={a} cx="0" cy="-11" rx="8" ry="12" transform={`rotate(${a})`} fill={PETAL} />)}
      <Shape as="circle" r="5" fill={APRI} stroke="none" />
    </g>
  );
}

function Rose({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={WINE}>
      {ring(5).map((a) => <Shape as="ellipse" key={a} cx="0" cy="-25" rx="23" ry="24" transform={`rotate(${a})`} fill={BLUSH} />)}
      {ring(5, 72, 36).map((a) => <Shape as="ellipse" key={a} cx="0" cy="-16" rx="17" ry="18" transform={`rotate(${a})`} fill="#fbdcd4" />)}
      {ring(3, 120, 20).map((a) => <Shape as="ellipse" key={a} cx="0" cy="-8" rx="11" ry="12" transform={`rotate(${a})`} fill="#fff" />)}
      <Shape d="M0-3C5-3 8-8 4-11 0-14-6-11-5-6-4-1 3 2 9-1" />
    </g>
  );
}

function Tulip({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#eda07a">
      <Shape fill="#fff" d="M-26-30C-30 4-16 26 0 28 16 26 30 4 26-30 16-20 8-34 0-46-8-34-16-20-26-30Z" />
      <Shape fill={APRI} d="M0-46C-16-20-14 14 0 28 14 14 16-20 0-46Z" />
      <Shape d="M-14-12C-10-2-6 10 0 18M14-12C10-2 6 10 0 18" />
    </g>
  );
}

const CLUSTER = [[0, 0], [-9, 11], [9, 12], [-3, 24], [8, -11]];

function Spray({ d, tips }) {
  return (
    <g strokeWidth="1.7">
      <Shape d={d} />
      {tips.map(([cx, cy]) => CLUSTER.map(([dx, dy]) => (
        <Shape as="circle" key={`${cx}-${cy}-${dx}-${dy}`} cx={cx + dx} cy={cy + dy} r="4" fill="#fff" />
      )))}
    </g>
  );
}

// Букет в вазе: роза, пион, тюльпан, ромашки и гипсофила. Порядок слоёв и есть порядок прорисовки
export function Bouquet() {
  return (
    <svg viewBox="0 0 400 480" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Букет в вазе, линейный рисунок">
      <g style={{ '--d': '0.1s' }} stroke={STEM}>
        <Shape d="M200 340C200 270 200 200 200 156" />
        <Shape d="M196 340C170 290 130 250 112 218" />
        <Shape d="M204 340C232 290 276 250 292 200" />
        <Shape d="M192 340C150 316 98 296 66 266" />
        <Shape d="M208 340C250 318 304 302 336 266" />
      </g>
      <g style={{ '--d': '0.35s' }} stroke={STEM}>
        <Spray d="M198 300C176 220 150 140 122 84M156 166C140 142 112 130 92 112" tips={[[116, 60], [78, 94]]} />
        <Spray d="M202 300C224 220 250 140 280 80M250 150C268 128 296 120 314 104" tips={[[274, 56], [308, 88]]} />
      </g>
      <g style={{ '--d': '0.55s' }}>
        <Leaf x={200} y={296} rot={-48} />
        <Leaf x={202} y={276} rot={50} scale={0.95} />
        <Leaf x={166} y={290} rot={-72} scale={0.85} />
        <Leaf x={236} y={286} rot={72} scale={0.85} />
      </g>
      <g style={{ '--d': '0.75s' }}>
        <Peony x={108} y={178} />
        <Tulip x={294} y={170} />
        <Rose x={200} y={112} />
        <Daisy x={62} y={238} r={0.5} />
        <Daisy x={340} y={238} r={0.55} />
      </g>
      <g style={{ '--d': '1.05s' }} stroke="#d9a08f">
        <Shape fill="#fff" d="M150 332h100l-6 14c26 10 40 40 30 70-6 20-18 32-34 38h-80c-16-6-28-18-34-38-10-30 4-60 30-70Z" />
        <Shape d="M142 380c36 14 80 14 116 0M150 410c32 10 68 10 100 0" />
        <Shape fill={WINE} stroke="none" d="M176 344c-14-10-28-2-24 9 6 8 18 2 24-9ZM224 344c14-10 28-2 24 9-6 8-18 2-24-9Z" />
        <Shape as="circle" cx="200" cy="346" r="6" fill={WINE} stroke="none" />
      </g>
    </svg>
  );
}
