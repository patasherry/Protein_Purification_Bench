// quick: ^band tags and purity$
// Bind laneFracYield to (g, laneI) on multi-fraction range lanes and size bold arrow labels in buildGelSVG (#2428). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0400_range_lane_yield_arrows');

  const ensureVisible = loc => loc.evaluate(e => {
    let cur = e;
    while (cur && cur !== document.body) {
      if (cur.tagName === 'DETAILS') cur.open = true;
      if (cur.classList && cur.classList.contains('collapsed')) cur.classList.remove('collapsed');
      cur = cur.parentElement;
    }
  });

  await T.t('saturated-range-lane-does-not-borrow-single-fraction-lanes', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('Range Lane Yield 2428');
      await h.step('construct');
      const epsIn = p.locator('#o-eps');
      await ensureVisible(epsIn);
      await epsIn.fill('1.0');
      await epsIn.dispatchEvent('input');
      await epsIn.dispatchEvent('change');

      await h.addRun(src('his'));
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      const runId = runStep.k.slice(4);
      await h.step(runStep.k);
      await h.pool('T2-T3');

      const b64 = await p.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 400;
        c.height = 360;
        const ctx = c.getContext('2d');
        const im = ctx.createImageData(400, 360);
        for (let y = 0; y < 360; y++) {
          for (let x = 0; x < 400; x++) {
            const lane = Math.floor(x / 100);
            const dx = Math.abs((x % 100) - 50);
            let v = 240;
            if (lane === 3) {
              if (y >= 30 && y < 330 && dx <= 38) v = 0;
            } else {
              const w = Math.exp(-0.5 * Math.pow(dx / 22, 6));
              const bands = lane === 0
                ? [[60, 75, 4], [130, 75, 4], [210, 75, 4], [290, 80, 4]]
                : lane === 1
                  ? [[140, 150, 7], [240, 35, 7]]
                  : [[140, 155, 7], [240, 30, 7]];
              const dark = bands.reduce((s, [mu, ht, sd]) => s + ht * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
              v = Math.round(Math.max(20, 240 - dark));
            }
            const j = 4 * (400 * y + x);
            im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
            im.data[j + 3] = 255;
          }
        }
        ctx.putImageData(im, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      });
      await p.setInputFiles('#gelFile', {name: 'range_lane_2428.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64')});
      await h.wait(1000);

      const gelStep = (await h.timeline()).find(x => /^gel:/.test(x.k));
      if (gelStep) await h.step(gelStep.k);
      else {
        const chip = p.locator('#ssGels [data-gelopen]');
        if (await chip.count() && await chip.first().isVisible()) await chip.first().click();
      }
      await h.wait(300);

      await p.click('#moreBtn').catch(() => {});
      await h.wait(150);
      const autoCropCb = p.locator('#o-gelAutoCrop');
      if (await autoCropCb.count()) {
        await ensureVisible(autoCropCb);
        if (await autoCropCb.isChecked()) await autoCropCb.uncheck();
      }
      for (const [sel, val] of [['#g-cl', '0'], ['#g-cr', '0'], ['#g-ct', '0'], ['#g-cb', '0'], ['#g-n', '4'], ['#g-labels', 'M, T2, T3, T2-T3']]) {
        const el = p.locator(sel);
        await ensureVisible(el);
        await el.fill(val);
        await el.dispatchEvent('input');
        await el.dispatchEvent('change');
      }
      await h.wait(400);

      for (const [sel, val] of [['#la0', 'marker'], ['#la1', runId], ['#la2', runId], ['#la3', runId]]) {
        const el = p.locator(sel);
        if (await el.count()) {
          await ensureVisible(el);
          await el.selectOption(val);
        }
      }
      await h.wait(350);

      for (const lbl of ['T2', 'T3']) {
        const chip = p.locator('#bandTable tr').filter({has: p.locator('td:nth-child(2)', {hasText: new RegExp(`^${lbl}$`)})}).locator('.bchip').first();
        await ensureVisible(chip);
        await chip.click();
        await h.wait(250);
      }

      const tbl = await p.evaluate(() => {
        const ths = [...document.querySelectorAll('#bandTable th')].map(t => t.textContent.trim());
        const findRow = lbl => {
          const tr = [...document.querySelectorAll('#bandTable tr')].find(r => r.cells[1] && r.cells[1].textContent.trim() === lbl);
          return tr ? [...tr.cells].map(c => c.textContent.trim()) : null;
        };
        return {ths, t2: findRow('T2'), t3: findRow('T3'), range: findRow('T2-T3')};
      });
      const mgCol = tbl.ths.findIndex(h => /^Fraction \(mg\)/i.test(h));
      const yldCol = tbl.ths.findIndex(h => /^Fraction yield/i.test(h));

      T.check('single-fracs.have-yield',
        mgCol >= 0 && yldCol >= 0 && !!tbl.t2 && !!tbl.t3 && tbl.t2[mgCol] !== '' && tbl.t2[yldCol] !== '' && tbl.t3[mgCol] !== '' && tbl.t3[yldCol] !== '',
        JSON.stringify(tbl));
      T.check('saturated-range-lane.empty-mg-and-yield',
        mgCol >= 0 && yldCol >= 0 && !!tbl.range && tbl.range[mgCol] === '' && tbl.range[yldCol] === '',
        JSON.stringify({mg: tbl.range && tbl.range[mgCol], yld: tbl.range && tbl.range[yldCol], row: tbl.range}));
      T.check('range-lane.no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('standalone-gel-bold-arrow-label-unclipped', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick');
      await h.wait(350);

      const b64 = await p.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 200;
        c.height = 360;
        const ctx = c.getContext('2d');
        const im = ctx.createImageData(200, 360);
        const lSizes = [250, 150, 100, 75, 50, 37, 25, 20, 15, 10];
        const yFor = kda => 35 + (Math.log10(250) - Math.log10(kda)) / (Math.log10(250) - Math.log10(10)) * 290;
        const ladBands = lSizes.map(k => [yFor(k), 95, 3.2]);
        const sampBands = [[yFor(42.5), 145, 5], [348, 130, 5]];
        for (let y = 0; y < 360; y++) {
          for (let x = 0; x < 200; x++) {
            const lane = Math.floor(x / 100);
            const dx = Math.abs((x % 100) - 50);
            const w = Math.exp(-0.5 * Math.pow(dx / 22, 6));
            const bands = lane === 0 ? ladBands : sampBands;
            const dark = bands.reduce((s, [mu, ht, sd]) => s + ht * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
            const v = Math.round(Math.max(20, 240 - dark));
            const j = 4 * (200 * y + x);
            im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
            im.data[j + 3] = 255;
          }
        }
        ctx.putImageData(im, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      });
      await p.setInputFiles('#gelFile', {name: 'arrow_gel_2428.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64')});
      await h.wait(900);

      const gelTab = p.locator('#figtabs .figtab', {hasText: /Gel:/i}).first();
      if (await gelTab.count() && (await gelTab.getAttribute('aria-selected')) !== 'true') {
        await gelTab.click();
        await h.wait(250);
      }

      await p.click('#moreBtn').catch(() => {});
      await h.wait(150);
      const autoCropCb = p.locator('#o-gelAutoCrop');
      if (await autoCropCb.count()) {
        await ensureVisible(autoCropCb);
        if (await autoCropCb.isChecked()) await autoCropCb.uncheck();
      }
      for (const [sel, val] of [['#o-fs', '4'], ['#g-cl', '0'], ['#g-cr', '0'], ['#g-ct', '0'], ['#g-cb', '0'], ['#g-n', '2'], ['#g-labels', 'M, E1']]) {
        const el = p.locator(sel);
        await ensureVisible(el);
        await el.fill(val);
        await el.dispatchEvent('input');
        await el.dispatchEvent('change');
      }
      await h.wait(350);

      const la0 = p.locator('#la0');
      if (await la0.count()) {
        await ensureVisible(la0);
        await la0.selectOption('marker');
      }
      const autoLad = p.locator('#g-autoLadder');
      if (await autoLad.count()) {
        await ensureVisible(autoLad);
        await autoLad.click();
        await h.wait(300);
      }

      for (const [sel, val] of [['#o-taggedName', 'His-SUMO'], ['#o-targetName', 'Target']]) {
        const el = p.locator(sel);
        await ensureVisible(el);
        await el.fill(val);
        await el.dispatchEvent('input');
        await el.dispatchEvent('change');
      }
      const taCb = p.locator('#o-targetArrow');
      await ensureVisible(taCb);
      if (!(await taCb.isChecked())) await taCb.check();
      await h.wait(250);

      const e1Row = () => p.locator('#bandTable tr').filter({has: p.locator('td:nth-child(2)', {hasText: /^E1$/})});
      const chip0 = e1Row().locator('.bchip').nth(0);
      await ensureVisible(chip0);
      await chip0.click();
      await h.wait(150);
      await e1Row().locator('.bchip').nth(0).click();
      await h.wait(200);
      const chip1 = e1Row().locator('.bchip').nth(1);
      await ensureVisible(chip1);
      await chip1.click();
      await h.wait(300);

      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const arrowShown = boxes.texts.some(t => /His-SUMO/.test(t.t));
      T.check('arrow.his-sumo-present', arrowShown, JSON.stringify(boxes.texts.map(t => t.t)));
      T.check('arrow.no-clipped-text', boxes.clipped.length === 0, JSON.stringify({clipped: boxes.clipped, root: boxes.root, texts: boxes.texts}));
      T.check('arrow.no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
