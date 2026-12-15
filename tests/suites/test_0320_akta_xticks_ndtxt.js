// quick: ^figure: ÄKTA run chart$
// Guards #2420: (1) non-compact run chart X-tick labels clamp inside [hw + 1, W - hw - 1] without right-edge clipping,
// (2) NanoDrop pool callout ndTxt sits above SEC standard kDa markers, and (3) crowded buildCalSVG labels stay above the bottom axis.
const {open, H, suite, src} = require('../lib/harness');
const T = suite('test_0320_akta_xticks_ndtxt');

async function reveal(p, sel){
  const more = p.locator('#moreBtn');
  if (await more.isVisible().catch(() => false)) {
    const txt = await more.textContent().catch(() => '');
    if (/More options/i.test(txt)) { await more.click(); await p.waitForTimeout(200); }
  }
  const grpH2 = p.locator(`${sel}`).locator('xpath=ancestor::*[contains(@class,"grp") and contains(@class,"collapsed")]/h2');
  if (await grpH2.count() > 0 && await grpH2.first().isVisible().catch(() => false)) {
    await grpH2.first().click();
    await p.waitForTimeout(150);
  }
  await p.locator(sel).first().evaluate(el => {
    let d = el.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  }).catch(() => {});
}

(async () => {
  await T.t('non-compact-xtick-right-clamp', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(300);
      await h.dropFiles(src('his'));
      await h.wait(400);

      const secSel = p.locator('.trace.run.sel select[data-k="secAxis"]');
      await reveal(p, '.trace.run.sel select[data-k="secAxis"]');
      await secSel.selectOption('none');
      await h.wait(200);

      await reveal(p, '#o-xmin');
      await p.fill('#o-xmin', '10');
      await p.dispatchEvent('#o-xmin', 'change');
      await p.fill('#o-xmax', '10.25');
      await p.dispatchEvent('#o-xmax', 'change');
      await h.wait(350);

      const svg = await h.exportSvg();
      const b = await h.svgBoxes(svg);
      T.check('xtick.no-clipped-text', b.clipped.length === 0, `clipped: ${JSON.stringify(b.clipped)}`);
      T.check('xtick.no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('ndtxt-above-sec-standard-markers', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
    try {
      const xs = [], ys = [];
      for (let i = 0; i <= 80; i++) {
        const x = 6 + i * 0.25;
        const y = 2 + 140 * Math.exp(-0.5 * ((x - 12.8) / 0.65) ** 2);
        xs.push(+x.toFixed(3));
        ys.push(+y.toFixed(3));
      }
      const proj = {
        app: 'HPLC Figure Bench',
        version: 1,
        runs: [{
          id: 'r1',
          name: 'Superdex 200 Increase SEC',
          inWf: true,
          secMode: 'on',
          secCal: 'sc1',
          xmin: 8,
          xmax: 20,
          shade: 'F2-F3',
          fracs: [{x: 11.0, label: 'F1'}, {x: 12.0, label: 'F2'}, {x: 12.8, label: 'F3'}, {x: 13.6, label: 'F4'}],
          uvs: [{name: 'UV 280', xs, ys}],
          integ: [{a: 11.6, b: 14.0}],
          run: {vol: 24, cv: 1}
        }],
        nanodrop: [{
          id: 'nd1',
          name: 'SEC pool',
          runId: 'r1',
          stage: 'pool',
          conc: 2.45,
          a280: 2.45,
          r280: 0.54,
          kind: 'protein'
        }],
        prep: {name: 'SEC Target'},
        opt: {
          secStds: true,
          secMarks: 'stds',
          ndFig: 'conc',
          secCals: [{
            id: 'sc1',
            name: 'Superdex 200 Increase 10/300',
            col: 's200i',
            unit: 'mL',
            v0: 8.0,
            vt: 24.0,
            stds: [
              {name: 'Thyroglobulin', kda: 670, ve: 9.4},
              {name: 'Aldolase', kda: 158, ve: 12.8},
              {name: 'Ovalbumin', kda: 44, ve: 15.4},
              {name: 'Myoglobin', kda: 17, ve: 17.6}
            ]
          }]
        }
      };

      await p.setInputFiles('#projFile', {
        name: 'sec_nd_stds.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(1500);
      await h.step('run:r1');
      await h.wait(400);

      const svg = await h.exportSvg();
      const b = await h.svgBoxes(svg);
      const ndBox = b.texts.find(t => /mg\/mL/.test(t.t));
      const stdTexts = new Set(['670', '158', '44', '17']);
      const stdBoxes = b.texts.filter(t => stdTexts.has(t.t.trim()));
      const overlaps = stdBoxes.filter(st => {
        if (!ndBox) return true;
        const ox = Math.min(ndBox.right, st.right) - Math.max(ndBox.x, st.x);
        const oy = Math.min(ndBox.bottom, st.bottom) - Math.max(ndBox.y, st.y);
        return ox > 0 && oy > 0;
      });
      const aboveAll = !!ndBox && stdBoxes.length >= 4 && stdBoxes.every(st => ndBox.bottom <= st.y + 0.5);

      T.check('ndtxt.above-std-markers', aboveAll && overlaps.length === 0, JSON.stringify({ndBox, stdBoxes, overlaps}));
      T.check('ndtxt.no-clipped-text', b.clipped.length === 0, `clipped: ${JSON.stringify(b.clipped)}`);
      T.check('ndtxt.no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('cal-svg-crowded-labels-clamped', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
    try {
      const xs = [], ys = [];
      const peaks = [10.5, 12.0, 13.5, 15.0, 16.5, 18.0];
      for (let i = 0; i <= 120; i++) {
        const x = 7 + i * 0.15;
        let y = 1;
        peaks.forEach(mu => { y += 80 * Math.exp(-0.5 * ((x - mu) / 0.25) ** 2); });
        xs.push(+x.toFixed(3));
        ys.push(+y.toFixed(3));
      }
      const proj = {
        app: 'HPLC Figure Bench',
        version: 1,
        runs: [{
          id: 'r1',
          name: 'Crowded SEC sample',
          inWf: true,
          secMode: 'on',
          secCal: 'sc_crowd',
          fracs: [],
          uvs: [{name: 'UV 280', xs, ys}],
          integ: peaks.map(mu => ({a: +(mu - 0.5).toFixed(2), b: +(mu + 0.5).toFixed(2)})),
          run: {vol: 24, cv: 1}
        }],
        prep: {name: 'Crowded Cal'},
        opt: {
          fs: 11,
          secStds: true,
          secCals: [{
            id: 'sc_crowd',
            name: 'Crowded Column',
            col: 's200i',
            unit: 'mL',
            v0: 8.0,
            vt: 24.0,
            stds: [
              {name: 'StdA', kda: 670, ve: 9.2},
              {name: 'StdB', kda: 440, ve: 10.4},
              {name: 'StdC', kda: 232, ve: 11.8},
              {name: 'StdD', kda: 158, ve: 12.9},
              {name: 'StdE', kda: 75, ve: 14.5},
              {name: 'StdF', kda: 44, ve: 15.9},
              {name: 'StdG', kda: 29, ve: 17.0},
              {name: 'StdH', kda: 17, ve: 18.2},
              {name: 'StdI', kda: 13.7, ve: 18.9},
              {name: 'StdJ', kda: 6.5, ve: 20.4}
            ]
          }]
        }
      };

      await p.setInputFiles('#projFile', {
        name: 'crowded_cal.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(1500);
      await h.step('cal:sc_crowd');
      await h.wait(400);

      const svg = await h.exportSvg();
      const b = await h.svgBoxes(svg, 'g[stroke="#000000"] line');
      const axisY = b.box ? b.box.y : 0;
      const pointLabels = b.texts.filter(t => /^Std[A-J]\s*\(/.test(t.t) || /kDa$/.test(t.t) && !/^Apparent mass/.test(t.t));
      const spilled = pointLabels.filter(t => t.bottom > axisY + 2);

      T.check('cal.labels-above-bottom-axis', pointLabels.length >= 12 && spilled.length === 0, JSON.stringify({axisY, spilled}));
      T.check('cal.no-clipped-text', b.clipped.length === 0, `clipped: ${JSON.stringify(b.clipped)}`);
      T.check('cal.no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
