// 2035 known contaminant masses: SlyD, Fur, Hfq and S15 are UniProt masses rounded to 0.1 kDa, not truncated (#2035).
// UniProt: SlyD P0A9K9 20,853 Da; Fur P0A9A9 16,795; Hfq P0A6X3 11,166; S15 P0ADZ4 10,269. Read from the Known proteins list in the UI.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2035_known_masses');
  const {p, errs, close} = await open(), h = H(p);
  try {
    await h.newProject('Known masses'); await h.wait(300);
    const rows = await p.$$eval('#knownList .krow', rs => rs.map(r => [r.querySelector('[data-kf="name"]').value, r.querySelector('[data-kf="kda"]').value]));
    const kda = Object.fromEntries(rows), want = {SlyD: '20.9', Fur: '16.8', Hfq: '11.2', S15: '10.3'};
    for (const [n, v] of Object.entries(want)) T.check(`known.${n}`, kda[n] === v, `${n}: ${kda[n]} kDa, expected ${v}`);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
