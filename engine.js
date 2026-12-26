// Moteur Tectonic / Suguru : génération, résolution logique, indices.
// Chaque zone de N cases contient 1..N ; deux cases qui se touchent (diagonale comprise) sont différentes.
const Tectonic = (() => {
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const bits = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
  const low = m => 31 - Math.clz32(m & -m) + 1;

  function around(i, C, R, diag) {
    const x = i % C, y = i / C | 0, o = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy || !diag && dx && dy) continue;
      const a = x + dx, b = y + dy;
      if (a >= 0 && b >= 0 && a < C && b < R) o.push(b * C + a);
    }
    return o;
  }

  function partition(C, R, r) {
    const n = C * R, reg = Array(n).fill(-1); let k = 0;
    for (;;) {
      // on part de la case libre la plus coincée pour éviter les zones d'une seule case
      const free = [...reg.keys()].filter(i => reg[i] < 0);
      if (!free.length) break;
      const deg = i => around(i, C, R).filter(j => reg[j] < 0).length;
      shuffle(free, r).sort((a, b) => deg(a) - deg(b));
      const cells = [free[0]], size = r() < .72 ? 5 : r() < .7 ? 4 : 3;
      reg[free[0]] = k;
      while (cells.length < size) {
        const f = [...new Set(cells.flatMap(c => around(c, C, R)))].filter(j => reg[j] < 0);
        if (!f.length) break;
        const c = f[r() * f.length | 0]; reg[c] = k; cells.push(c);
      }
      k++;
    }
    return reg;
  }

  function geometry(C, R, reg) {
    const zones = []; reg.forEach((z, i) => (zones[z] ||= []).push(i));
    const near = reg.map((_, i) => around(i, C, R, true));
    const peers = reg.map((z, i) => [...new Set([...near[i], ...zones[z]])].filter(j => j !== i));
    return { zones, near, peers };
  }

  function fill(g, reg, r) {
    const n = reg.length, cand = reg.map(z => (1 << g.zones[z].length) - 1), val = Array(n).fill(0); let nodes = 0;
    const go = left => {
      if (!left) return true;
      if (++nodes > 4000) return false;
      let b = -1, bc = 9;
      for (let i = 0; i < n; i++) if (!val[i]) { const c = bits(cand[i]); if (c < bc) { bc = c; b = i; if (c < 2) break; } }
      if (!bc) return false;
      const vs = []; for (let v = 1; v <= 5; v++) if (cand[b] >> v - 1 & 1) vs.push(v);
      for (const v of shuffle(vs, r)) {
        const ch = g.peers[b].filter(p => !val[p] && cand[p] >> v - 1 & 1);
        val[b] = v; ch.forEach(p => cand[p] ^= 1 << v - 1);
        if (go(left - 1)) return true;
        val[b] = 0; ch.forEach(p => cand[p] ^= 1 << v - 1);
      }
      return false;
    };
    return go(n) ? val : null;
  }

  // Résolution uniquement par déductions : si elle aboutit, la solution est unique et ne demande aucun pari.
  // niveau 1 : seul chiffre / seule case ; 2 : interaction entre zones ; 3 : paires et triplets.
  function solve(g, reg, start, max, first) {
    const n = reg.length, val = start.slice(), cand = reg.map(z => (1 << g.zones[z].length) - 1);
    let left = n, hard = 0, lvl = 1;
    const put = (i, v) => { val[i] = v; cand[i] = 0; left--; for (const p of g.peers[i]) cand[p] &= ~(1 << v - 1); };
    start.forEach((v, i) => { if (v) put(i, v); });
    outer: while (left) {
      for (const cells of g.zones) for (let v = 1; v <= cells.length; v++) {
        let c = -1, k = 0; for (const i of cells) if (cand[i] >> v - 1 & 1) { c = i; k++; }
        if (k === 1) { if (first) return { cell: c, value: v, kind: 'zone', deep: hard > 0 }; put(c, v); continue outer; }
      }
      for (let i = 0; i < n; i++) if (!val[i]) {
        if (!cand[i]) return null;
        if (!(cand[i] & cand[i] - 1)) { const v = low(cand[i]); if (first) return { cell: i, value: v, kind: 'case', deep: hard > 0 }; put(i, v); continue outer; }
      }
      let moved = false;
      if (max >= 2) for (const cells of g.zones) for (let v = 1; v <= cells.length; v++) {
        const P = cells.filter(i => cand[i] >> v - 1 & 1); if (!P.length) continue;
        for (const q of g.near[P[0]]) if (reg[q] !== reg[P[0]] && cand[q] >> v - 1 & 1 && P.every(p => g.near[p].includes(q))) { cand[q] &= ~(1 << v - 1); moved = true; }
      }
      if (moved) { hard++; lvl = Math.max(lvl, 2); continue; }
      if (max >= 3) for (const cells of g.zones) {
        const E = cells.filter(i => !val[i]);
        for (let s = 1; s < 1 << E.length; s++) {
          const k = bits(s); if (k < 2 || k > 3 || k >= E.length) continue;
          let m = 0; E.forEach((c, j) => { if (s >> j & 1) m |= cand[c]; });
          if (bits(m) !== k) continue;
          E.forEach((c, j) => { if (!(s >> j & 1) && cand[c] & m) { cand[c] &= ~m; moved = true; } });
        }
      }
      if (!moved) return null;
      hard++; lvl = 3;
    }
    return { val, hard, lvl };
  }

  const LEVELS = {
    facile: { C: 5, R: 6, max: 1, keep: .4 },
    moyen: { C: 6, R: 8, max: 1, keep: 0 },
    difficile: { C: 7, R: 9, max: 3, keep: 0, hard: 2 },
    extreme: { C: 8, R: 10, max: 3, keep: 0, hard: 5 }
  };

  function generate(name, seed = Math.random() * 2 ** 32 | 0) {
    const L = LEVELS[name], r = rng(seed); let best = null;
    for (let t = 0, ok = 0; t < 400 && ok < 12; t++) {
      const reg = partition(L.C, L.R, r), g = geometry(L.C, L.R, reg);
      if (g.zones.filter(z => z.length < 3).length > (name === 'facile' ? 1 : 2)) continue;
      const sol = fill(g, reg, r); if (!sol) continue;
      ok++;
      const giv = sol.slice(); let count = giv.length;
      for (const i of shuffle([...giv.keys()], r)) {
        if (count <= L.keep * giv.length) break;
        const v = giv[i]; giv[i] = 0;
        if (solve(g, reg, giv, L.max)) count--; else giv[i] = v;
      }
      const s = solve(g, reg, giv, L.max); if (!s) continue;
      const p = { level: name, C: L.C, R: L.R, reg, sol, giv, clues: count, hard: s.hard };
      if (!L.hard || s.hard >= L.hard) return p;
      if (!best || p.hard > best.hard) best = p;
    }
    return best;
  }

  // Indice expliqué : cherche la preuve la plus courte et la rend étape par étape, sans jamais poser de chiffre en route.
  // touch : le chiffre v d'une plaque ira dans l'une des cases « from », et toutes touchent « out » ; share : k cases d'une plaque se partagent k chiffres.
  function explain(p, val, only = -1) {
    const g = geometry(p.C, p.R, p.reg), reg = p.reg, n = reg.length, has = (m, v) => m >> v - 1 & 1, digits = m => [1, 2, 3, 4, 5].filter(v => has(m, v));
    const cand = reg.map((z, i) => val[i] ? 0 : (1 << g.zones[z].length) - 1), why = new Map(); // why : case et chiffre écartés -> étape
    val.forEach((v, i) => { if (v) for (const q of g.peers[i]) cand[q] &= ~(1 << v - 1); });
    // toutes les étapes dont dépend une liste de chiffres écartés
    const chain = keys => { const S = new Set(), go = k => { const s = why.get(k); if (s && !S.has(s)) { s.need.forEach(go); S.add(s); } }; keys.forEach(go); return S; };
    const cost = S => new Set([...S].map(s => s.group)).size + [...S].reduce((a, s) => a + (s.kind === 'share' ? s.from.length - 1.5 : 0), 0);
    let best = null;
    const goal = (cell, value, kind, keys, look) => { if (only >= 0 && cell !== only) return; const S = chain(keys), c = cost(S) + look / 100; if (!best || c < best.c) best = { c, cell, value, kind, S }; };
    for (let round = 0; round < 60; round++) {
      for (const cells of g.zones) for (let v = 1; v <= cells.length; v++) {
        const at = cells.filter(i => has(cand[i], v)), rest = cells.filter(i => !val[i] && i !== at[0]);
        if (at.length === 1) goal(at[0], v, 'zone', rest.map(i => i * 10 + v), rest.length);
      }
      for (let i = 0; i < n; i++) if (cand[i] && !(cand[i] & cand[i] - 1)) { const out = digits((1 << g.zones[reg[i]].length) - 1).filter(v => !has(cand[i], v)); goal(i, low(cand[i]), 'case', out.map(v => i * 10 + v), out.filter(v => !g.zones[reg[i]].some(j => val[j] === v)).length + .5); }
      if (best && best.c < round + 1) break;
      const found = new Map(), add = (k, s) => { const c = cost(chain(s.need)) + (s.kind === 'share' ? s.from.length - .5 : 1), o = found.get(k); if (!o || c < o.c) found.set(k, { c, s }); };
      g.zones.forEach((cells, z) => {
        for (let v = 1; v <= cells.length; v++) {
          const from = cells.filter(i => has(cand[i], v)); if (!from.length) continue;
          const need = cells.filter(i => !val[i] && !has(cand[i], v)).map(i => i * 10 + v);
          for (const q of g.near[from[0]]) if (reg[q] !== z && has(cand[q], v) && from.every(i => g.near[i].includes(q))) add(q * 10 + v, { kind: 'touch', zone: z, vs: [v], from, out: [q], need, group: `t${z}-${q}` });
        }
        const E = cells.filter(i => cand[i]);
        for (let s = 1; s < 1 << E.length; s++) {
          const from = E.filter((_, j) => s >> j & 1), k = from.length; if (k < 2 || k > 3 || k >= E.length) continue;
          const m = from.reduce((a, i) => a | cand[i], 0); if (bits(m) !== k) continue;
          const all = digits((1 << cells.length) - 1).filter(v => !has(m, v)), need = from.flatMap(i => all.map(v => i * 10 + v));
          for (const q of E) if (!from.includes(q)) for (const v of digits(cand[q] & m)) add(q * 10 + v, { kind: 'share', zone: z, vs: digits(m), from, out: [q], cut: [v], need, group: `s${z}-${from}` });
        }
      });
      if (!found.size) break;
      for (const [k, { s }] of found) { why.set(k, s); cand[k / 10 | 0] &= ~(1 << k % 10 - 1); }
    }
    if (!best) return null;
    // étapes dans l'ordre, regroupées quand la même plaque écarte plusieurs chiffres ou plusieurs cases
    const steps = [], home = new Map(), same = (a, b) => String(a) === String(b), mix = (a, b) => [...new Set([...a, ...b])].sort((x, y) => x - y);
    for (const s of best.S) {
      const after = Math.max(-1, ...s.need.map(k => why.get(k)).filter(Boolean).map(d => home.get(d)));
      let j = steps.findIndex((t, i) => i > after && t.kind === s.kind && t.zone === s.zone && (s.kind === 'share' ? same(t.from, s.from) : same(t.out, s.out) || same(t.vs, s.vs)));
      if (j < 0) { j = steps.length; steps.push({ kind: s.kind, zone: s.zone, vs: s.vs, from: s.from, out: s.out }); }
      else { const t = steps[j]; t.out = mix(t.out, s.out); t.vs = mix(t.vs, s.vs); t.from = mix(t.from, s.from); }
      home.set(s, j);
    }
    // images : may = cases où le chiffre peut aller, out = cases que l'étape élimine, no = cases déjà impossibles, lit = chiffres posés qui le prouvent
    const c = reg.map((z, i) => val[i] ? 0 : (1 << g.zones[z].length) - 1), by = (i, v) => g.near[i].find(j => val[j] === v) ?? g.peers[i].find(j => val[j] === v) ?? -1;
    val.forEach((v, i) => { if (v) for (const q of g.peers[i]) c[q] &= ~(1 << v - 1); });
    const view = (kind, zone, vs, may, out, no, lit) => ({ kind, zone, vs, may, out, no, lit: [...new Set(lit)].filter(j => j >= 0) }), full = g.zones.map(z => digits((1 << z.length) - 1));
    const others = (cells, vs) => { const no = {}, lit = []; for (const i of cells) if (!val[i]) { const x = vs.filter(v => !has(c[i], v)); if (x.length) { no[i] = x; lit.push(...x.map(v => by(i, v))); } } return [no, lit]; };
    const views = steps.map(t => {
      const may = {}, out = {}; for (const i of t.from) may[i] = digits(c[i]).filter(v => t.vs.includes(v)); for (const q of t.out) out[q] = digits(c[q]).filter(v => t.vs.includes(v));
      let no = {}, lit = [];
      if (t.kind === 'touch') { [no, lit] = others(g.zones[t.zone], t.vs); for (const i of t.from) delete no[i]; } else for (const i of t.from) lit.push(...full[t.zone].filter(v => !has(c[i], v)).map(v => by(i, v)));
      for (const q of t.out) for (const v of t.vs) c[q] &= ~(1 << v - 1);
      return view(t.kind, t.zone, t.vs, may, out, no, lit);
    });
    const { cell, value, kind } = best, z = reg[cell], [no, lit] = kind === 'zone' ? others(g.zones[z].filter(i => i !== cell), [value]) : [{}, full[z].filter(v => v !== value).map(v => by(cell, v))];
    views.push(view(kind, z, [value], { [cell]: [value] }, {}, no, lit));
    return { cell, value, kind, steps, views };
  }

  const hint = (p, val) => solve(geometry(p.C, p.R, p.reg), p.reg, val, 3, true);
  return { generate, geometry, solve, hint, explain, around, LEVELS };
})();
if (typeof module !== 'undefined') module.exports = Tectonic;
