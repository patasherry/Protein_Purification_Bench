// quick: ^peak integration$
const {open, H, suite} = require('../lib/harness');

function flatTopCsv() {
  const lines = ['Chrom.1\t', 'UV 1_280\t', 'ml\tmAU'];
  for (let i = 0; i <= 800; i++) {
    const x = i * 0.02;
    const y = Math.min(3000, 5000 * Math.exp(-0.5 * ((x - 5) / 0.6) ** 2));
    lines.push(`${x.toFixed(2)}\t${y.toFixed(3)}`);
  }
  return lines.join('\r\n');
}

const showDetails = loc =>
  loc.evaluate(el => {
    for (let cur = el; cur && cur !== document.body; cur = cur.parentElement) {
      if (cur.tagName === 'DETAILS') cur.open = true;
    }
  });

(async () => {
  const T = suite('test_0220_flattop_shape_metrics');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(15000);
  try {
    await T.t('flattop_plateau_centered_apex_as_tf_plates', async () => {
      await h.newProject('Flat top metrics');
      await h.addRun({
        name: 'flattop_sym.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(flatTopCsv())
      });
      const r = (await h.timeline()).find(x => /^run:/.test(x.k));
      await h.step(r.k);

      if ((await p.getAttribute('#moreBtn', 'aria-expanded')) !== 'true') {
        await p.click('#moreBtn');
      }
      const methodSel = p.locator('#o-intMethod');
      await showDetails(methodSel);
      await methodSel.selectOption('trap');
      await methodSel.dispatchEvent('change');

      const baseSel = p.locator('#o-intBase');
      await showDetails(baseSel);
      await baseSel.selectOption('zero');
      await baseSel.dispatchEvent('change');
      await h.wait(200);

      if (await p.$('#ia0')) {
        await p.click('#intClear');
        await h.wait(200);
      }
      const svg = await p.locator('#paper svg').boundingBox();
      await p.mouse.move(svg.x + svg.width * 0.3, svg.y + svg.height * 0.5);
      await p.mouse.down();
      await p.mouse.move(svg.x + svg.width * 0.45, svg.y + svg.height * 0.5, {steps: 8});
      await p.mouse.up();
      await p.waitForSelector('#ia0', {timeout: 10000});

      for (const [sel, val] of [['#ia0', '2.5'], ['#ib0', '7.5']]) {
        await p.evaluate(([s, v]) => {
          const f = document.querySelector(s);
          f.value = v;
          f.dispatchEvent(new Event('change', {bubbles: true}));
        }, [sel, val]);
        await h.wait(250);
      }

      if (!(await p.$eval('#intTable', el => el.classList.contains('all')))) {
        await p.click('#intMore');
        await h.wait(200);
      }

      const tbl = await h.peakTable();
      const head = tbl[0] || [];
      const row = tbl[1] || [];
      const col = re => head.findIndex(c => re.test(c));
      const iApex = col(/^Apex\b/);
      const iAs = col(/^As$/);
      const iTf = col(/^Tf$/);
      const iPlates = col(/^Plates$/);

      const apex = parseFloat(row[iApex]);
      const as = parseFloat(row[iAs]);
      const tf = parseFloat(row[iTf]);
      const plates = parseFloat(row[iPlates]);
      const detail = JSON.stringify({head, row, apex, as, tf, plates});

      T.check('flattop_apex_centered', Math.abs(apex - 5.0) <= 0.02, detail);
      T.check('flattop_as_symmetric', Math.abs(as - 1.0) <= 0.03, detail);
      T.check('flattop_tf_symmetric', Math.abs(tf - 1.0) <= 0.03, detail);
      T.check('flattop_plates_from_centered_tr', plates === 40, detail);
    });
    T.check('no_page_errors', !errs.length, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
