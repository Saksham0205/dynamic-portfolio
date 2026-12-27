// Lines, routing and fares.
export const lines = {
  yellow: { name: 'Yellow Line', hi: 'येलो लाइन', color: '#ffc20e', ink: '#1b1f24', mood: 'day', sp: 560, stops: ['home', 'omni', 'spyne', 'ajnabee'] },
  blue: { name: 'Blue Line', hi: 'ब्लू लाइन', color: '#1b75d0', ink: '#ffffff', mood: 'dusk', sp: 560, stops: ['ajnabee', 'partner', 'reswipe', 'toolbox'] },
  magenta: { name: 'Magenta Line', hi: 'मजेंटा लाइन', color: '#b0146b', ink: '#ffffff', mood: 'under', sp: 560, stops: ['toolbox', 'awards', 'mentor', 'certs', 'contact'] },
  orange: { name: 'Airport Express', hi: 'एयरपोर्ट एक्सप्रेस', color: '#e8661b', ink: '#ffffff', mood: 'night', sp: 1100, stops: ['home', 'contact'] },
};
export const tour = ['home', 'omni', 'spyne', 'ajnabee', 'partner', 'reswipe', 'toolbox', 'awards', 'mentor', 'certs', 'contact'];
export const linesAt = (st) => Object.keys(lines).filter((l) => lines[l].stops.includes(st));

// Dijkstra over (line, stop) nodes. Returns legs: [{ line, from, to }] with stop indexes.
export function route(line, from, to) {
  const open = [{ line, i: from, cost: 0, path: [] }];
  const done = new Set();
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const n = open.shift();
    const key = n.line + n.i;
    if (done.has(key)) continue;
    done.add(key);
    const st = lines[n.line].stops[n.i];
    if (st === to) return merge(n.path);
    for (const d of [-1, 1]) {
      const j = n.i + d;
      if (lines[n.line].stops[j]) open.push({ line: n.line, i: j, cost: n.cost + 1, path: [...n.path, { line: n.line, from: n.i, to: j }] });
    }
    for (const l of linesAt(st)) if (l !== n.line) open.push({ line: l, i: lines[l].stops.indexOf(st), cost: n.cost + 0.9, path: n.path });
  }
  return [];
}
function merge(path) {
  const legs = [];
  for (const p of path) {
    const last = legs[legs.length - 1];
    if (last && last.line === p.line) last.to = p.to;
    else legs.push({ ...p });
  }
  return legs;
}
export function fare(legs) {
  if (!legs.length) return 0;
  const hops = legs.reduce((n, l) => n + Math.abs(l.to - l.from), 0);
  const express = legs.some((l) => l.line === 'orange') ? 20 : 0;
  return Math.min(60, 10 + Math.ceil((hops - 1) / 2) * 10) + express;
}
