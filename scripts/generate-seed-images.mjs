// Generates the original EstateLink seed artwork: three locally drawn SVG
// views (exterior, interior, floor plan) per seeded listing. No stock,
// hotlinked, or tutorial images are used anywhere in the demo data.
// Run: node scripts/generate-seed-images.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'server', 'public', 'seed');
fs.mkdirSync(outDir, { recursive: true });

const HOMES = [
  ['house-canal', 'Canal Road, Bahawalnagar', 'house'],
  ['flat-gulberg', 'Gulberg, Lahore', 'flat'],
  ['house-modeltown', 'Model Town, Bahawalpur', 'house'],
  ['portion-college', 'College Road, Bahawalnagar', 'portion'],
  ['duplex-f11', 'F-11, Islamabad', 'duplex'],
  ['home-bosan', 'Bosan Road, Multan', 'house'],
  ['flat-clifton', 'Clifton, Karachi', 'flat'],
  ['house-canal-express', 'Canal Expressway, Faisalabad', 'house'],
  ['haveli-satellite', 'Satellite Town, Bahawalpur', 'haveli'],
  ['house-university', 'University Road, Bahawalpur', 'house'],
  ['house-dha', 'DHA Phase 6, Lahore', 'duplex'],
  ['flat-saddar', 'Saddar, Rawalpindi', 'flat'],
  ['house-haroonabad', 'Haroonabad Road, Bahawalnagar', 'haveli'],
  ['portion-modeltown', 'Model Town Link Road, Lahore', 'portion'],
];

const PALETTES = [
  ['#0f5132', '#f4c95d', '#eaf4ec', '#ffffff'],
  ['#7a3b1e', '#f2b879', '#fdeedd', '#fff8f0'],
  ['#1d4e6b', '#ffd166', '#e3f0f7', '#ffffff'],
  ['#5b2a6e', '#f4c95d', '#f1e8f7', '#fffdf5'],
  ['#8c2f39', '#f7d08a', '#fbeae8', '#ffffff'],
  ['#14532d', '#a7d7a0', '#eef7ea', '#fffff8'],
  ['#0b3c5d', '#f4c95d', '#e6f2f8', '#ffffff'],
];

function rng(seed) {
  let value = seed * 2654435761 % 4294967296;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function esc(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function labelBand(label, view, dark) {
  return `<rect y="712" width="1200" height="88" fill="${dark}"/>
  <text x="48" y="752" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="#ffffff">${esc(label)}</text>
  <text x="48" y="784" font-family="Arial,sans-serif" font-size="22" fill="#ffffff" opacity=".85">${view} · EstateLink demo artwork</text>`;
}

function exterior(index, label, kind) {
  const [dark, accent, sky, wall] = PALETTES[index % PALETTES.length];
  const rand = rng(index + 7);
  const floors = kind === 'flat' ? 4 : kind === 'duplex' || kind === 'haveli' ? 2 : 1 + (index % 2);
  const width = kind === 'flat' ? 520 : 640;
  const x = 600 - width / 2;
  const floorH = 118;
  const top = 640 - floors * floorH;
  let windows = '';
  for (let f = 0; f < floors; f += 1) {
    for (let w = 0; w < 4; w += 1) {
      const wx = x + 56 + w * ((width - 112) / 3) - 34;
      const wy = top + 26 + f * floorH;
      const lit = rand() > 0.45;
      windows += `<rect x="${wx}" y="${wy}" width="68" height="66" rx="8" fill="${lit ? accent : '#bcd6c4'}"/>
      <line x1="${wx + 34}" y1="${wy}" x2="${wx + 34}" y2="${wy + 66}" stroke="${dark}" stroke-width="5"/>`;
    }
  }
  const roof = kind === 'flat'
    ? `<rect x="${x - 24}" y="${top - 34}" width="${width + 48}" height="36" rx="10" fill="${dark}"/>`
    : `<path d="M${x - 70} ${top + 6} L600 ${top - 150} L${x + width + 70} ${top + 6} Z" fill="${dark}"/>
       <rect x="470" y="${top - 66}" width="260" height="44" rx="22" fill="${accent}"/>
       <text x="600" y="${top - 37}" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="${dark}">EstateLink</text>`;
  const trees = [140, 1010].map((tx) => `
    <rect x="${tx - 9}" y="540" width="18" height="100" fill="#6b4a2a"/>
    <circle cx="${tx}" cy="490" r="72" fill="${dark}" opacity=".88"/>
    <circle cx="${tx - 48}" cy="528" r="46" fill="${dark}" opacity=".7"/>
    <circle cx="${tx + 48}" cy="528" r="46" fill="${dark}" opacity=".7"/>`).join('');
  const arch = kind === 'haveli'
    ? `<path d="M540 640 L540 540 Q600 470 660 540 L660 640 Z" fill="${dark}"/>`
    : `<rect x="552" y="528" width="96" height="112" rx="10" fill="${dark}"/>
       <circle cx="632" cy="588" r="7" fill="${accent}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="${sky}"/>
  <circle cx="${180 + (index % 5) * 200}" cy="128" r="62" fill="${accent}"/>
  <ellipse cx="300" cy="150" rx="130" ry="34" fill="#ffffff" opacity=".8"/>
  <ellipse cx="900" cy="105" rx="160" ry="38" fill="#ffffff" opacity=".7"/>
  <rect y="620" width="1200" height="180" fill="${dark}" opacity=".18"/>
  ${trees}
  <rect x="${x}" y="${top}" width="${width}" height="${floors * floorH + 20}" rx="16" fill="${wall}"/>
  ${roof}${windows}${arch}
  <path d="M552 712 L648 712 L700 640 L500 640 Z" fill="#d8c9a3"/>
  ${labelBand(label, 'Exterior view', dark)}
</svg>`;
}

function interior(index, label) {
  const [dark, accent, sky] = PALETTES[(index + 3) % PALETTES.length];
  const rand = rng(index + 31);
  const frames = [0, 1, 2].map((i) => `
    <rect x="${760 + i * 118}" y="150" width="92" height="118" rx="8" fill="#ffffff" stroke="${dark}" stroke-width="7"/>
    <circle cx="${806 + i * 118}" cy="${196 + (i % 2) * 18}" r="24" fill="${accent}"/>
    <path d="M${772 + i * 118} 256 L${806 + i * 118} ${216 + i * 8} L${840 + i * 118} 256 Z" fill="${dark}" opacity=".75"/>`).join('');
  const cushions = [0, 1, 2].map((i) => `
    <rect x="${300 + i * 150}" y="470" width="132" height="96" rx="20" fill="${i === 1 ? accent : dark}" opacity="${i === 1 ? 1 : 0.88}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="${sky}"/>
  <rect y="590" width="1200" height="210" fill="#c9a876"/>
  ${[0, 1, 2, 3, 4].map((i) => `<line x1="0" y1="${626 + i * 40}" x2="1200" y2="${626 + i * 40}" stroke="#a9854f" stroke-width="4"/>`).join('')}
  <rect x="110" y="110" width="330" height="360" rx="14" fill="#ffffff" stroke="${dark}" stroke-width="10"/>
  <rect x="132" y="132" width="286" height="316" fill="${accent}" opacity=".55"/>
  <circle cx="${210 + rand() * 160}" cy="220" r="44" fill="${accent}"/>
  <path d="M132 448 L270 300 L360 390 L418 330 L418 448 Z" fill="${dark}" opacity=".65"/>
  <line x1="275" y1="110" x2="275" y2="470" stroke="${dark}" stroke-width="8"/>
  ${frames}
  <ellipse cx="600" cy="672" rx="330" ry="52" fill="${dark}" opacity=".28"/>
  <rect x="262" y="520" width="520" height="104" rx="26" fill="${dark}"/>
  ${cushions}
  <rect x="286" y="616" width="26" height="54" fill="#4a3520"/><rect x="732" y="616" width="26" height="54" fill="#4a3520"/>
  <rect x="880" y="420" width="16" height="210" fill="#4a3520"/>
  <path d="M828 420 L948 420 L918 330 L858 330 Z" fill="${accent}"/>
  <rect x="470" y="612" width="220" height="22" rx="10" fill="#6b4a2a"/>
  <rect x="500" y="634" width="18" height="44" fill="#6b4a2a"/><rect x="642" y="634" width="18" height="44" fill="#6b4a2a"/>
  ${labelBand(label, 'Living room', dark)}
</svg>`;
}

function plan(index, label, kind) {
  const [dark, accent, sky] = PALETTES[(index + 5) % PALETTES.length];
  const rooms = [
    ['Living', 150, 130, 420, 250, accent],
    ['Kitchen', 570, 130, 260, 180, '#ffffff'],
    ['Bath', 830, 130, 220, 180, sky],
    ['Bedroom 1', 150, 380, 340, 240, '#ffffff'],
    ['Bedroom 2', 490, 380, 300, 240, sky],
    ['Courtyard', 790, 310, 260, 310, accent],
  ];
  const body = rooms.map(([name, x, y, w, h, fill]) => `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${dark}" stroke-width="7"/>
    <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="${dark}">${name}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="#fbfaf6"/>
  <text x="150" y="92" font-family="Arial,sans-serif" font-size="34" font-weight="800" fill="${dark}">Floor plan — ${kind}</text>
  ${body}
  <path d="M360 380 A70 70 0 0 1 430 450" fill="none" stroke="${dark}" stroke-width="5"/>
  <circle cx="600" cy="660" r="10" fill="${dark}"/>
  ${labelBand(label, 'Floor plan', dark)}
</svg>`;
}

let written = 0;
HOMES.forEach(([slug, label, kind], index) => {
  const views = [exterior(index, label, kind), interior(index, label), plan(index, label, kind)];
  views.forEach((svg, viewIndex) => {
    fs.writeFileSync(path.join(outDir, `${slug}-${viewIndex + 1}.svg`), svg);
    written += 1;
  });
});
console.log(`Wrote ${written} seed SVG images to ${outDir}`);
