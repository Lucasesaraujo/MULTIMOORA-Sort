// Gera golden.json com o motor do protótipo (prototipo/engine.js) para o teste de paridade do backend.
// Uso: node backend/tests/fixtures/gen_golden.js  (a partir da raiz do repositório)
const fs = require('fs'), path = require('path');
const MM = require(path.join(__dirname, '../../../prototipo/engine.js'));
let seed = 20261206; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = a => a[Math.floor(rnd() * a.length)];
const cases = [];
for (let t = 0; t < 60; t++) {
  const n = 2 + Math.floor(rnd() * 5), m = 2 + Math.floor(rnd() * 14), k = 2 + Math.floor(rnd() * 3);
  const crit = [...Array(n)].map((_, j) => { const lo = Math.round(rnd() * 50), hi = lo + 10 + Math.round(rnd() * 200);
    return { n: 'c' + j, t: rnd() < .3 ? 'min' : 'max', w: Math.round(rnd() * 10) / 2, min: lo, max: hi }; });
  const val = c => +(c.min + rnd() * (c.max - c.min)).toFixed(2);
  const alts = [...Array(m)].map((_, i) => ({ n: 'a' + i, v: crit.map(val) }));
  const at = q => crit.map(c => +(c.t === 'max' ? c.min + (c.max - c.min) * q : c.max - (c.max - c.min) * q).toFixed(3));
  const lim = [...Array(k - 1)].map((_, h) => ({ n: 'p' + (h + 1), v: at(1 - (h + 1) / k) }));
  const cen = [...Array(k)].map((_, h) => ({ n: 'p' + (h + 1), v: at(1 - (h + .5) / k) }));
  if (rnd() < .3) alts.push({ n: 'empata-p1', v: lim[0].v.slice() });  // empate exato com um perfil
  const variant = pick(['B', 'C']), delta = pick(['comum', 'literal']), mode = pick(['artigo', 'par']), shift = pick([0, 0, .05, -.075]);
  const cfg = { crit, alts, prof: variant === 'B' ? lim : cen, variant, delta, mode, shift };
  const r = MM.solve(cfg), rv = MM.reversal(cfg);
  const worst = r.order[r.order.length - 1], cf = MM.counterfactual(cfg, worst);
  cases.push({ cfg, out: { ds: r.G.ds, d: r.G.d, cls: r.cls, clsArtigo: r.clsArtigo, order: r.order,
    y: r.G.L.y, z: r.G.L.z, u: r.G.L.u, reversal: rv.changes, scen: rv.scen, cfIndex: worst, cf: cf && cf.map(o => o.t) } });
}
fs.writeFileSync(path.join(__dirname, 'golden.json'), JSON.stringify(cases));
console.log('casos:', cases.length);
