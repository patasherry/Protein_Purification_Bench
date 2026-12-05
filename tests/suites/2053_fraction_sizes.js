// 2053 fraction sizes in Methods: ten 0.25 mL fractions, one 0.12 mL fraction cut short where the method changed size, then five 0.75 mL
// fractions: Methods gives "0.25 to 0.75 mL", not "0.12 to 0.75 mL" (#2053). Synthetic UNICORN-style CSV. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2053_fraction_sizes');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    const fr = []; let v = 5; for (let i = 0; i < 10; i++) { fr.push([v, `A${i + 1}`]); v += 0.25; } fr.push([v, 'A11']); v += 0.12; for (let i = 0; i < 5; i++) { fr.push([v, `B${i + 1}`]); v += 0.75; } fr.push([v, 'Waste']);
    const L = ['Chrom.1,,Chrom.1,', 'UV,,Fraction,', 'ml,mAU,ml,Fraction'];
    for (let i = 0; i <= 400; i++) { const x = i*0.05, f = fr[i]; L.push(`${x.toFixed(4)},${(200*Math.exp(-0.5*((x - 7)/0.5)**2)).toFixed(3)},${f ? f[0].toFixed(4) : ''},${f ? f[1] : ''}`); }
    await h.newProject('Fraction sizes'); await h.addRun({name: 'frac_sizes.csv', mimeType: 'text/csv', buffer: Buffer.from(L.join('\r\n'))}); await h.pool('A4-A8');
    await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400);
    const m = await h.methods(), s = (m.match(/collecting (?:fractions of )?[\d., to and]+ mL(?: fractions)?/) || ['(no fraction phrase) ' + m.slice(0, 300)])[0];
    T.check('fraction-sizes.no-stub', !/0\.12/.test(s) && /0\.25 to 0\.75 mL/.test(s), s);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
