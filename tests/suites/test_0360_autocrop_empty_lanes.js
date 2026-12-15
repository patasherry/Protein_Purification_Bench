// quick: ^auto crop: find the stained lanes, their spacing, and the top and bottom of the bands$
// Guards #2422: (1) autoCrop preserves internal empty comma-separated lane slots and #g-n when custom non-default labels exist,
// and (2) autoCrop fills the pre-rotation canvas with #000000 when g.invert is true so rotated dark-background gels get no D=255 corner wedges.
const {open, H, suite} = require('../lib/harness');
const T = suite('test_0360_autocrop_empty_lanes');

async function reveal(p, sel){
  const grpH2 = p.locator(sel).locator('xpath=ancestor::*[contains(@class,"grp") and contains(@class,"collapsed")]/h2');
  if (await grpH2.count() > 0 && await grpH2.first().isVisible().catch(() => false)) {
    await grpH2.first().click();
    await p.waitForTimeout(150);
  }
  await p.locator(sel).first().evaluate(el => {
    let d = el.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  }).catch(() => {});
}

async function setGelControl(p, sel, val){
  await reveal(p, sel);
  await p.evaluate(([s, v]) => {
    const el = document.querySelector(s);
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = String(v);
    el.dispatchEvent(new Event('input', {bubbles: true}));
    el.dispatchEvent(new Event('change', {bubbles: true}));
  }, [sel, val]);
  await p.waitForTimeout(300);
}

(async () => {
  await T.t('preserve-empty-middle-lanes', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(300);

      const url = await p.evaluate(() => {
        const W = 480, Hh = 400, c = document.createElement('canvas'); c.width = W; c.height = Hh;
        const x = c.getContext('2d'), im = x.createImageData(W, Hh);
        const lad = [80, 130, 180, 230, 280, 330];
        for (let y = 0; y < Hh; y++) for (let col = 0; col < W; col++) {
          const ln = Math.floor(col / 80), dx = Math.abs(col % 80 - 40), w = Math.exp(-0.5 * (dx / 20) ** 8);
          const bs = ln === 0 ? lad.map(r => [r, 85, 4])
            : (ln === 2 || ln === 3) ? []
            : ln === 1 ? [[140, 130, 7], [220, 70, 6], [290, 50, 6]]
            : ln === 4 ? [[145, 75, 6], [225, 45, 5]]
            : [[142, 160, 8]];
          const dark = bs.reduce((s, [mu, hh, z]) => s + hh * Math.exp(-0.5 * ((y - mu) / z) ** 2), 0) * w;
          const v = Math.max(0, Math.round(238 - dark)), j = 4 * (W * y + col);
          im.data[j] = im.data[j + 1] = im.data[j + 2] = v; im.data[j + 3] = 255;
        }
        x.putImageData(im, 0, 0);
        return c.toDataURL('image/png');
      });

      await p.setInputFiles('#gelFile', {
        name: 'six_lane_two_empty.png',
        mimeType: 'image/png',
        buffer: Buffer.from(url.split(',')[1], 'base64')
      });
      await h.wait(800);

      await setGelControl(p, '#g-n', '6');
      await setGelControl(p, '#g-labels', 'M, Load, , , Wash, Eluate');
      await reveal(p, '#g-autoCrop');
      await p.click('#g-autoCrop');
      await h.wait(900);

      const nVal = await p.$eval('#g-n', el => el.value);
      const laneLabels = await p.$$eval('#laneTable input[data-lk="label"]', els => els.map(e => e.value));

      T.check('empty-lanes.n-preserved', nVal === '6', `#g-n is "${nVal}"`);
      T.check('empty-lanes.labels-preserved', JSON.stringify(laneLabels) === JSON.stringify(['M', 'Load', '', '', 'Wash', 'Eluate']), JSON.stringify(laneLabels));
      T.check('empty-lanes.no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('dark-gel-rotated-background', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(300);

      const url = await p.evaluate(() => {
        const W = 480, Hh = 400, c = document.createElement('canvas'); c.width = W; c.height = Hh;
        const x = c.getContext('2d'), im = x.createImageData(W, Hh);
        for (let y = 0; y < Hh; y++) for (let col = 0; col < W; col++) {
          let br = 6;
          const ln = Math.floor(col / 60), dx = Math.abs(col % 60 - 30), w = Math.exp(-0.5 * (dx / 15) ** 6);
          const bs = ln === 0 ? [[135, 190, 4], [175, 190, 4], [215, 190, 4]] : [[160, 210, 6], [210, 130, 5]];
          br += bs.reduce((s, [mu, hh, z]) => s + hh * Math.exp(-0.5 * ((y - mu) / z) ** 2), 0) * w;
          const v = Math.min(255, Math.round(br)), j = 4 * (W * y + col);
          im.data[j] = im.data[j + 1] = im.data[j + 2] = v; im.data[j + 3] = 255;
        }
        x.putImageData(im, 0, 0);
        return c.toDataURL('image/png');
      });

      await p.setInputFiles('#gelFile', {
        name: 'dark_tilted_gel.png',
        mimeType: 'image/png',
        buffer: Buffer.from(url.split(',')[1], 'base64')
      });
      await h.wait(800);

      await setGelControl(p, '#g-invert', true);
      await setGelControl(p, '#g-fine', '5');
      await h.wait(350);
      await reveal(p, '#g-autoCrop');
      await p.click('#g-autoCrop');
      await h.wait(600);

      const ct = +(await p.$eval('#g-ct', el => el.value));
      const cb = +(await p.$eval('#g-cb', el => el.value));

      T.check('dark-gel.trims-empty-margins-without-corner-wedges', ct >= 20 && cb >= 25, JSON.stringify({ct, cb}));
      T.check('dark-gel.no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
