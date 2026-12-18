// quick: ^band tags and purity
// quick: ^UI: gel buttons
// #2587: clarify fraction target-share column header and tooltip in #bandTable and #recoveryMatrixTable
// so it is not read as whole-step purification recovery. Driven strictly via UI and DOM. All data synthetic.
const {open, H, suite} = require('../lib/harness');

const num = s => {
  const m = String(s == null ? '' : s).replace(/[≈~,%]/g, '').trim().match(/-?\d+(\.\d+)?/);
  return m ? +m[0] : null;
};

function makeSynthAktaCsv() {
  const lines = [
    'Chrom.1\t\tChrom.1\t',
    'UV 1_280\t\tFraction\t',
    'ml\tmAU\tml\tFraction'
  ];
  const fracs = [[2.0, 'F1'], [6.0, 'F2'], [10.0, 'F3'], [14.0, 'Waste']];
  for (let i = 0; i < 161; i++) {
    const x = +(i * 0.1).toFixed(2);
    const y = +(200 * Math.exp(-0.5 * Math.pow((x - 8.0) / 1.0, 2))).toFixed(3);
    const f = i < fracs.length ? `${fracs[i][0]}\t"${fracs[i][1]}"` : '\t';
    lines.push(`${x}\t${y}\t${f}`);
  }
  return lines.join('\r\n');
}

async function makeSynthGelPng(p) {
  const b64 = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 360;
    const ctx = c.getContext('2d');
    const im = ctx.createImageData(300, 360);
    for (let y = 0; y < 360; y++) {
      for (let x = 0; x < 300; x++) {
        const lane = Math.floor(x / 100);
        const dx = Math.abs((x % 100) - 50);
        const w = Math.exp(-0.5 * Math.pow(dx / 22, 6));
        const bands = lane === 0
          ? [[72, 65, 4], [145, 65, 4], [216, 65, 4], [288, 70, 4]]
          : lane === 1
            ? [[120, 90, 7], [200, 90, 7]]
            : [[120, 150, 7], [230, 50, 7]];
        const dark = bands.reduce((s, [mu, h, sd]) => s + h * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
        const v = Math.round(Math.max(15, 240 - dark));
        const j = 4 * (300 * y + x);
        im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
        im.data[j + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(b64, 'base64');
}

(async () => {
  const T = suite('2587_fraction_recovery_label');
  const {p, errs, close} = await open(), h = H(p);
  p.on('dialog', d => d.accept());
  p.setDefaultTimeout(15000);

  const ensureVisible = loc => loc.evaluate(e => {
    let cur = e;
    while (cur && cur !== document.body) {
      if (cur.tagName === 'DETAILS') cur.open = true;
      if (cur.classList && cur.classList.contains('collapsed')) cur.classList.remove('collapsed');
      cur = cur.parentElement;
    }
  });

  try {
    await T.t('fraction_recovery_headers_and_tooltips', async () => {
      await h.newProject('Fraction Recovery Label Test');

      await h.addRun({name: 'synth_frac_run.csv', mimeType: 'text/csv', buffer: Buffer.from(makeSynthAktaCsv())});
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      T.check('run_loaded', !!runStep, 'synthetic run with fractions loaded');
      await h.step(runStep.k);
      const runId = runStep.k.slice(4);

      await p.click('#moreBtn').catch(() => {});
      await h.wait(200);
      for (const [sel, val] of [['#o-extinction', '1.0'], ['#o-intBase', 'zero']]) {
        const el = p.locator(sel);
        if (await el.count()) {
          await ensureVisible(el);
          if (sel === '#o-intBase') await el.selectOption(val);
          else await el.fill(val);
          await el.dispatchEvent('input');
          await el.dispatchEvent('change');
        }
      }
      const pathInp = p.locator('.trace.run.sel [data-k="path"]');
      await ensureVisible(pathInp);
      await pathInp.fill('10');
      await pathInp.dispatchEvent('input');
      await pathInp.dispatchEvent('change');
      await h.wait(250);
      await p.click('#intAuto');
      await h.wait(400);

      const gelPng = await makeSynthGelPng(p);
      await p.setInputFiles('#gelFile', {name: 'synth_frac_gel.png', mimeType: 'image/png', buffer: gelPng});
      await h.wait(1200);

      const gelStep = (await h.timeline()).find(x => /^gel:/.test(x.k));
      if (gelStep) await h.step(gelStep.k);
      await h.wait(400);

      await p.click('#moreBtn').catch(() => {});
      await h.wait(200);
      const autoCropCb = p.locator('#o-gelAutoCrop');
      if (await autoCropCb.count()) {
        await ensureVisible(autoCropCb);
        if (await autoCropCb.isChecked()) await autoCropCb.uncheck();
      }
      for (const [sel, val] of [['#g-cl', '0'], ['#g-cr', '0'], ['#g-ct', '0'], ['#g-cb', '0'], ['#g-n', '3'], ['#g-labels', 'M, Load, F2']]) {
        const el = p.locator(sel);
        if (await el.count()) {
          await ensureVisible(el);
          await el.fill(val);
          await el.dispatchEvent('input');
          await el.dispatchEvent('change');
        }
      }
      await h.wait(500);

      const la1 = p.locator('#la1'), la2 = p.locator('#la2');
      await ensureVisible(la2);
      if (await la1.count()) await la1.selectOption('');
      await la2.selectOption(runId);
      await h.wait(400);

      const f2Chip = p.locator('#bandTable tr', {hasText: 'F2'}).locator('.bchip').first();
      await ensureVisible(f2Chip);
      await f2Chip.click();
      await h.wait(500);

      const bandInfo = await p.evaluate(() => {
        const ths = [...document.querySelectorAll('#bandTable th')].map(t => ({
          text: t.textContent.trim(),
          title: (t.getAttribute('title') || '').trim()
        }));
        const tr = [...document.querySelectorAll('#bandTable tr')].find(r => r.cells[1] && r.cells[1].textContent.trim() === 'F2');
        const cells = tr ? [...tr.cells].map(c => c.textContent.trim()) : [];
        return {ths, cells};
      });

      const yldIdx = bandInfo.ths.findIndex(h => /^Fraction yield/i.test(h.text));
      const yldHdr = yldIdx >= 0 ? bandInfo.ths[yldIdx] : {text: '', title: ''};
      T.check(
        'lane_table_header_and_tooltip_clarify_denominator',
        yldIdx >= 0 && /of load/i.test(yldHdr.text) && /total loaded\/chromatogram protein/i.test(yldHdr.title),
        `header=${JSON.stringify(yldHdr)}`
      );

      const matrixInfo = await p.evaluate(() => {
        const ths = [...document.querySelectorAll('#recoveryMatrixTable th')].map(t => ({
          text: t.textContent.trim(),
          title: (t.getAttribute('title') || '').trim()
        }));
        const rows = [...document.querySelectorAll('#recoveryMatrixTable tr')].slice(1).map(r => [...r.cells].map(c => c.textContent.trim()));
        return {ths, rows};
      });

      const recIdx = matrixInfo.ths.findIndex(h => h.text === 'Recovered Pure Mass (mg)');
      const recHdr = recIdx >= 0 ? matrixInfo.ths[recIdx] : {text: '', title: ''};
      T.check(
        'recovery_matrix_tooltip_clarifies_denominator',
        recIdx >= 0 && /total loaded\/chromatogram protein/i.test(recHdr.title) && /peak mass/i.test(recHdr.title),
        `header=${JSON.stringify(recHdr)}`
      );

      const mgIdx = bandInfo.ths.findIndex(h => /^Fraction \(mg\)/i.test(h.text));
      const fracMg = mgIdx >= 0 ? num(bandInfo.cells[mgIdx]) : null;
      const fracYld = yldIdx >= 0 ? num(bandInfo.cells[yldIdx]) : null;
      const p1Row = matrixInfo.rows[0] || [];
      const recMass = recIdx >= 0 ? num(p1Row[recIdx]) : null;
      T.check(
        'computed_numbers_unchanged',
        fracMg != null && fracMg > 0.30 && fracMg < 0.42 &&
        fracYld != null && fracYld > 60 && fracYld < 85 &&
        recMass != null && recMass > 0.30 && recMass < 0.45,
        `fracMg=${fracMg} fracYld=${fracYld} recMass=${recMass}`
      );
    });

    T.check('no_page_errors', !errs.length, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
