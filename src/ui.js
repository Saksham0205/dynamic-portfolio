import { links, stations } from './data.js';
import { fare, lines, linesAt, tour } from './net.js';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ext = (u) => (/^http/.test(u) ? ' target="_blank" rel="noreferrer"' : '');
const a = ([label, url]) => `<a href="${esc(url)}"${ext(url)}>${esc(label)}</a>`;

export function boardHTML(b, h) {
  return `<div class="b${b.imgs || b.steps ? ' wide' : ''}"><${h}>${esc(b.title)}</${h}>
    ${b.meta ? `<p class="meta">${esc(b.meta)}</p>` : ''}
    ${b.stats ? `<div class="stats">${b.stats.map(([v, l]) => `<div><b>${esc(v)}</b>${esc(l)}</div>`).join('')}</div>` : ''}
    ${b.body ? `<p>${esc(b.body)}</p>` : ''}
    ${b.steps ? `<ol class="steps">${b.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${b.imgs ? `<div class="shots" tabindex="0" role="group" aria-label="${esc(b.title)} screenshots">${b.imgs.map((s, i) => `<img src="${esc(s)}" alt="Screenshot ${i + 1}" loading="lazy">`).join('')}</div>` : ''}
    ${b.tags ? `<ul class="tags">${b.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${b.contact ? `<div class="links">${[['Email', `mailto:${links.email}`], ['Call', `tel:${links.phone}`], ['LinkedIn', links.linkedin], ['GitHub', links.github], ['Resume', links.resume]].map(a).join('')}</div>` : ''}
    ${b.link ? `<div class="links">${a(b.link)}</div>` : ''}</div>`;
}

export function renderPage(onClose) {
  const el = $('page');
  if (!el.innerHTML) {
    el.innerHTML = `<header><span>Saksham Chauhan</span><button class="alt">Back to the metro</button></header><div class="in">${tour.map((id) => {
      const s = stations[id], [, ...rest] = s.boards, c = lines[linesAt(id).find((l) => l !== 'orange')].color;
      return `<section style="--c:${c};--line:${c}">${briefHTML(id)}${rest.length ? `<details><summary>All the details</summary><div class="grid">${rest.map((b) => boardHTML(b, 'h3')).join('')}</div></details>` : ''}</section>`;
    }).join('')}<p class="credit">Sounds: Work With Sounds / La Fonderie and Philt3r (CC BY 4.0, via Wikimedia Commons). People: Microsoft Rocketbox (MIT). Materials and trees: Poly Haven (CC0). Voice made with Kokoro.</p></div>`;
  }
  el.querySelector('header button').onclick = onClose;
  el.hidden = false; el.scrollTop = 0; el.querySelector('header button').focus();
}

// ---------- route map ----------
const P = { home: [110, 130], omni: [370, 130], spyne: [620, 130], ajnabee: [880, 130], partner: [880, 235], reswipe: [880, 340], toolbox: [880, 455], awards: [690, 455], mentor: [500, 455], certs: [310, 455], contact: [110, 455] };
const order = { yellow: ['home', 'omni', 'spyne', 'ajnabee'], blue: ['ajnabee', 'partner', 'reswipe', 'toolbox'], magenta: ['toolbox', 'awards', 'mentor', 'certs', 'contact'], orange: ['home', 'contact'] };

export function renderMap({ here, sel, legs, visited, locked, balance }, pick, go) {
  const el = $('map'), hops = legs.reduce((n, l) => n + Math.abs(l.to - l.from), 0), cost = fare(legs), keep = document.activeElement?.dataset?.st;
  const label = (id) => {
    const [x, y] = P[id], s = stations[id], side = id === 'partner' || id === 'reswipe', top = y === 130, at = side ? `x="${x - 34}" text-anchor="end"` : `x="${x}" text-anchor="middle"`, y0 = side ? y - 2 : top ? y - 50 : y + 46;
    return `<text class="n" ${at} y="${y0}" font-size="23" font-weight="700">${esc(s.name)}</text><text ${at} y="${y0 + 22}" font-size="17">${esc(s.topic)}</text>`;
  };
  const path = legs.map((l) => { const o = lines[l.line].stops, d = Math.sign(l.to - l.from); let pts = ''; for (let i = l.from; ; i += d) { pts += P[o[i]].join(',') + ' '; if (i === l.to) break; } return `<polyline points="${pts}" fill="none" stroke="#1b1f24" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round"/>`; }).join('');
  el.innerHTML = `<div class="head"><h2>Where to?</h2><button class="x">Close</button></div>
    <svg viewBox="0 0 1000 540" role="group" aria-label="Route map" font-family="Mukta">
      <path d="M250 560C300 440 210 380 330 320S520 300 590 235 760 200 735-10" fill="none" stroke="#d5e6ee" stroke-width="40"/><text font-size="19" fill="#54788a" transform="translate(392 322) rotate(-14)">Yamuna</text>
      ${Object.entries(order).map(([l, s]) => `<polyline points="${s.map((i) => P[i].join(',')).join(' ')}" fill="none" stroke="${lines[l].color}" stroke-width="17" stroke-linejoin="round"/>`).join('')}
      ${path}
      <g font-size="18" font-weight="700"><text x="240" y="168" text-anchor="middle">Yellow Line</text><text x="908" y="292">Blue</text><text x="405" y="428" text-anchor="middle">Magenta Line</text><text transform="translate(146 292) rotate(90)" text-anchor="middle">Airport Express</text></g>
      ${tour.map((id) => `<g class="st" tabindex="0" role="button" data-st="${id}" aria-label="${esc(stations[id].name)}, ${esc(stations[id].topic)}${id === here ? ', you are here' : ''}"><rect x="${P[id][0] - 80}" y="${P[id][1] - 40}" width="130" height="80" fill="transparent"/>
        <circle cx="${P[id][0]}" cy="${P[id][1]}" r="${linesAt(id).length > 1 ? 18 : 13}" fill="${id === here ? '#d3141c' : id === sel ? '#1b1f24' : '#fff'}" stroke="#1b1f24" stroke-width="5"/>${visited.has(id) && id !== here && id !== sel ? `<path d="M${P[id][0] - 6} ${P[id][1]}l5 5 8-10" fill="none" stroke="#1b1f24" stroke-width="4"/>` : ''}${label(id)}</g>`).join('')}
    </svg>
    <div id="mlist">${Object.entries(order).slice(0, 3).map(([l, s]) => `<h3>${lines[l].name}</h3>${s.map((id) => `<button data-st="${id}" style="--c:${lines[l].color}" class="${id === here ? 'cur' : ''} ${id === sel ? 'sel' : ''}"><i></i><span>${esc(stations[id].name)}<br><small>${esc(stations[id].topic)}</small></span><small>${id === here ? 'You are here' : visited.has(id) ? 'Visited' : ''}</small></button>`).join('')}`).join('')}</div>
    <div class="foot"><p>${locked ? '<b>On the move</b>You can pick another station once the train stops.' : sel === here ? `<b>${esc(stations[here].name)}</b>You are here. Pick a station to travel to.`
      : `<b>${esc(stations[sel].name)}</b>${hops} ${hops === 1 ? 'stop' : 'stops'}, ₹${cost}${legs.length > 1 ? `, change at ${legs.slice(1).map((l) => esc(stations[lines[l.line].stops[l.from]].name)).join(' and ')}` : ''}. Card balance ₹${balance}.`}</p>
      ${locked || sel === here ? '' : '<button class="go">Go to this station</button>'}</div>`;
  el.querySelector('.x').onclick = () => el.close();
  const g = el.querySelector('.go'); if (g) g.onclick = () => { el.close(); go(sel); };
  el.querySelectorAll('[data-st]').forEach((n) => { const f = () => !locked && pick(n.dataset.st); n.onclick = f; n.onkeydown = (e) => { if (n.tagName === 'g' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); f(); } }; });
  if (!el.open) el.showModal();
  if (keep) [...el.querySelectorAll(`[data-st="${keep}"]`)].find((n) => n.getClientRects().length)?.focus();
}

export function renderWallet({ balance, visited }, recharge) {
  const el = $('wallet');
  el.innerHTML = `<div class="head"><h2>Metro Card</h2><button class="x">Close</button></div><div class="in"><p class="big">₹${balance}</p><p>The fare is taken when you tap out. It’s play money, so recharge freely.</p><button class="go">Recharge ₹100</button>
    <ul>${tour.map((id) => `<li class="${visited.has(id) ? 'yes' : ''}">${esc(stations[id].name)}</li>`).join('')}</ul></div>`;
  el.querySelector('.x').onclick = () => el.close();
  el.querySelector('.go').onclick = recharge;
  if (!el.open) el.showModal();
}

// Everything about one station, readable in a few seconds.
const contacts = () => `<div class="links">${[['Email me', `mailto:${links.email}`], ['Call', `tel:${links.phone}`], ['LinkedIn', links.linkedin], ['GitHub', links.github], ['Resume', links.resume]].map(a).join('')}</div>`;
export function briefHTML(id, h = 'h2') {
  const b = stations[id].brief, main = stations[id].boards[0];
  return `<div class="brief"><p class="kind"><b>${esc(b.kind)}</b>${b.when ? `<span>${esc(b.when)}</span>` : ''}</p><${h}>${esc(b.org)}</${h}><p class="role">${esc(b.role)}${b.where ? `<span>${esc(b.where)}</span>` : ''}</p><p class="sum">${esc(b.sum)}</p>
    <ul class="did">${b.did.map(([t, d]) => `<li><b>${esc(t)}</b>${esc(d)}</li>`).join('')}</ul>${id === 'contact' || id === 'home' ? contacts() : main.link ? `<div class="links">${a(main.link)}</div>` : ''}</div>`;
}
export function renderBrief(id, { n, of, next, all }, f) {
  const el = $('sheet'), more = stations[id].boards.length - 1, nx = stations[next];
  el.innerHTML = `<div class="head"><span class="where">Stop ${n} of ${of}</span><button class="x">Close</button></div>${briefHTML(id)}
    <div class="pager"><button class="go">${all ? 'Ride again, to' : 'Tap card, go to'} ${esc(nx.name)}<small>${esc(nx.brief.kind)}: ${esc(nx.brief.role)}</small></button>${more ? `<button class="alt" data-more>See the details${stations[id].boards.some((b) => b.imgs) ? ' and screenshots' : ''}</button>` : ''}</div>`;
  el.style.animation = el.hidden ? '' : 'none'; el.hidden = false; el.scrollTop = 0; el.querySelector('.x').onclick = f.close; el.querySelector('.go').onclick = f.go; const m = el.querySelector('[data-more]'); if (m) m.onclick = f.boards; el.querySelector('.go').focus({ preventScroll: true });
}
// The whole journey as a strip map, always on screen.
export function renderRail({ here, dest, visited }, pick) {
  $('rail').innerHTML = tour.map((id) => { const c = lines[linesAt(id).find((l) => l !== 'orange')].color; return `<li style="--c:${c}" class="${id === here ? 'cur' : ''} ${id === dest && id !== here ? 'dest' : ''} ${visited.has(id) ? 'yes' : ''}"><button data-st="${id}"${id === here ? ' aria-current="step"' : ''}><i></i><b>${esc(stations[id].name)}</b><span>${esc(stations[id].brief.kind)}</span></button></li>`; }).join('');
  $('rail').querySelectorAll('button').forEach((b) => (b.onclick = () => pick(b.dataset.st)));
}

export function renderSheet(st, i, nav) {
  const el = $('sheet'), n = st.boards.length;
  el.innerHTML = `<div class="head"><span class="where">${esc(st.name)}, board ${i} of ${n - 1}</span><button class="x">Close</button></div>${boardHTML(st.boards[i], 'h2')}
    <div class="pager"><button class="alt" data-d="-1">${i > 1 ? 'Previous board' : 'Back to summary'}</button><button class="go" data-d="1">${i < n - 1 ? 'Next board' : 'Done reading'}</button></div>`;
  el.style.animation = el.hidden ? '' : 'none'; el.hidden = false; el.scrollTop = 0;
  el.querySelector('.x').onclick = () => nav(null);
  el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => nav(i + +b.dataset.d < n ? i + +b.dataset.d : null)));
  el.querySelector('.go').focus({ preventScroll: true });
}
