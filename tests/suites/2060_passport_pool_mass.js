// 2060 QC Passport SEC pool mass: when a Concentrated step holds a post-column NanoDrop reading,
// the QC Passport chromatogram card must report the column pool's own UV mass (matching sumRows),
// not the post-concentration NanoDrop mass (#2060). UI, downloads, and svgBoxes only.
const {open, H, suite, src, RES, path, fs} = require('../lib/harness');

const num = s => { const m = String(s == null ? '' : s).replace(/[≈~≥,]/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; };

(async () => {
  const T = suite('2060_passport_pool_mass');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(15000);
  p.on('dialog', d => d.accept());

  try {
    await h.newProject('Passport Pool Mass');
    await h.gb(src('gb'));
    await h.addRun(src('his'));
    await h.suggest();
    await h.addRun(src('s200'));
    await p.evaluate(() => {
      const f = document.querySelector('.trace.run.sel [data-k="mFlow"]');
      if (f) {
        let d = f.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
        f.value = '0.5';
        f.dispatchEvent(new Event('input', {bubbles: true}));
        f.dispatchEvent(new Event('change', {bubbles: true}));
      }
    });
    await h.wait(250);
    await h.suggest();

    const concNd = {
      name: 'sec_conc_nd.tsv',
      mimeType: 'text/tab-separated-values',
      buffer: Buffer.from('Sample Name\tA280\tA260/A280\nSEC concentrated\t3.00\t0.57\n')
    };
    await h.addConc(concNd, 0.5);
    await h.step('figure');
    await h.wait(400);

    const sum = await h.sumTable();
    const head = sum[0] || [], mgCol = head.findIndex(c => /^Protein \(mg\)/.test(c));
    const rows = sum.slice(1);
    const secRow = rows.find(r => /sec|superdex|s200/i.test(r[0] || '')) || rows[1] || [];
    const concRow = rows.find(r => /concentrat/i.test(r[0] || '')) || [];
    const sumSecMg = mgCol >= 0 ? num(secRow[mgCol]) : NaN;
    const sumConcMg = mgCol >= 0 ? num(concRow[mgCol]) : NaN;

    const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#savePassportSvg')]);
    const f = path.join(RES, 'passport-2060-' + Date.now() + '.svg');
    await dl.saveAs(f);
    const svg = fs.readFileSync(f, 'utf8');
    const boxes = await h.svgBoxes(svg);
    const texts = boxes.texts.map(t => t.t.replace(/\u00a0/g, ' ').trim());
    const secSub = texts.find(t => /\bmin\b.*·\s*[\d.]+\s*mg$/.test(t)) || '';
    const passSecMg = (() => { const m = secSub.match(/·\s*([\d.]+)\s*mg$/); return m ? +m[1] : NaN; })();

    T.check('passport.sec_uv_distinct_from_conc', Number.isFinite(sumSecMg) && Number.isFinite(sumConcMg) && Math.abs(sumSecMg - sumConcMg) > 0.2, `sumSecMg=${sumSecMg}, sumConcMg=${sumConcMg}`);
    T.check('passport.sec_card_matches_summary_uv_mg', Number.isFinite(passSecMg) && Math.abs(passSecMg - sumSecMg) <= 0.02, `passport "${secSub}" (${passSecMg}) vs summary ${sumSecMg} vs conc ${sumConcMg}`);
    T.check('passport.no_clipped_text', boxes.clipped.length === 0, JSON.stringify(boxes.clipped));
    T.check('passport.no_page_errors', !errs.length, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
  process.exit(0);
})();
