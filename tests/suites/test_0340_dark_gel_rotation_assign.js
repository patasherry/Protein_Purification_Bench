// quick: ^gels$
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0340_dark_gel_rotation_assign');

  await T.t('dark-gel-fine-rotation-and-colon-lane-assign', async () => {
    const {p, errs, close} = await open();
    try {
      await p.click('#homeQuick');
      await p.waitForSelector('#projFile', {state: 'attached', timeout: 5000});

      const darkImg = await p.evaluate(() => {
        const W = 600, H = 240;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d');
        const im = ctx.createImageData(W, H);
        const laneW = W / 2;
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const lane = Math.floor(x / laneW);
            const cx = lane * laneW + laneW / 2;
            const dx = Math.abs(x - cx);
            const profX = Math.exp(-0.5 * Math.pow(dx / 85, 8));
            const bands = lane === 0
              ? [[48, 170, 4], [96, 170, 4], [144, 170, 4], [192, 170, 4]]
              : [[120, 135, 7]];
            let sig = 0;
            for (const [mu, amp, sigY] of bands) {
              sig += amp * Math.exp(-0.5 * Math.pow((y - mu) / sigY, 2));
            }
            const v = Math.max(0, Math.min(255, Math.round(8 + sig * profX)));
            const j = 4 * (W * y + x);
            im.data[j] = v;
            im.data[j + 1] = v;
            im.data[j + 2] = v;
            im.data[j + 3] = 255;
          }
        }
        ctx.putImageData(im, 0, 0);
        return c.toDataURL('image/png');
      });

      const darkProj = {
        app: 'HPLC Figure Bench',
        version: 1,
        quick: true,
        cur: 'g1',
        runs: [],
        traces: [],
        gels: [{
          id: 'g1',
          name: 'Dark Gel',
          image: darkImg,
          nLanes: 2,
          labels: 'M, PureSample',
          invert: true,
          autoLv: false,
          black: 0,
          white: 255,
          cl: 0, cr: 0, ct: 0, cb: 0,
          rot: 0, fine: 0,
          marksManual: true,
          marks: [{kda: 100, y: 48 / 240}, {kda: 10, y: 192 / 240}],
          tags: [{kind: 'target', lane: 1, y: 120 / 240}],
          assign: []
        }],
        opt: {
          gelAutoCrop: false,
          bandSens: 5,
          purBase: 'lane',
          purRow: true,
          knownOn: false,
          tagTol: 6,
          tagPreset: 'custom',
          tagSeq: '',
          tidy13: true,
          tidy14: true
        }
      };

      await p.setInputFiles('#projFile', {
        name: 'dark_gel_rot.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(darkProj))
      });
      await p.waitForSelector('#bandTable tr', {timeout: 5000});

      if (!(await p.locator('#g-fine').isVisible())) {
        await p.click('details[data-sub="gcrop"] > summary');
      }
      await p.evaluate(() => {
        const el = document.querySelector('#g-fine');
        el.value = '5';
        el.dispatchEvent(new Event('input', {bubbles: true}));
        el.dispatchEvent(new Event('change', {bubbles: true}));
      });
      await p.waitForTimeout(350);

      const pureRow = await p.evaluate(() => {
        const trs = Array.from(document.querySelectorAll('#bandTable tr'));
        const tr = trs.find(r => r.cells && r.cells[1] && r.cells[1].textContent.trim() === 'PureSample');
        if (!tr) return null;
        const chips = Array.from(tr.querySelectorAll('.bchip')).map(c => c.textContent.replace(/×$/, '').trim());
        const purityText = tr.cells[4] ? tr.cells[4].textContent.trim() : '';
        const pctMatch = chips[0] && chips[0].match(/\(([\d.]+)%/);
        const purMatch = purityText.match(/([\d.]+)%/);
        return {
          chipCount: chips.length,
          chips,
          bandPct: pctMatch ? parseFloat(pctMatch[1]) : NaN,
          purityText,
          purityVal: purMatch ? parseFloat(purMatch[1]) : NaN
        };
      });

      T.check(
        'dark-gel-rotated-keeps-single-band-and-purity',
        !!pureRow &&
          pureRow.chipCount === 1 &&
          pureRow.bandPct >= 98 &&
          pureRow.purityVal >= 98.0 &&
          !pureRow.chips.some(c => /saturated/i.test(c)),
        JSON.stringify(pureRow)
      );

      const colonProj = {
        app: 'HPLC Figure Bench',
        version: 1,
        quick: true,
        cur: 'g1',
        runs: [{
          id: 'r1',
          name: 'HisTrap IMAC',
          inWf: false,
          uvs: [{name: 'UV 280', wl: 280, unit: 'mAU', xs: [0, 1, 2, 3, 4], ys: [0, 10, 85, 15, 0]}],
          fracs: [{x: 1, label: 'T1'}, {x: 2, label: 'T2'}, {x: 3, label: 'T3'}]
        }],
        traces: [],
        gels: [{
          id: 'g1',
          name: 'Colon Assign Gel',
          image: darkImg,
          nLanes: 2,
          labels: 'M, Eluate',
          invert: true,
          autoLv: false,
          black: 0,
          white: 255,
          cl: 0, cr: 0, ct: 0, cb: 0,
          rot: 0, fine: 0,
          ladder: '100, Infinity, 1e400, -5, 0, NaN, 10',
          marksManual: true,
          marks: [{kda: 100, y: 48 / 240}, {kda: 10, y: 192 / 240}],
          tags: [{kind: 'target', lane: 1, y: 120 / 240}],
          assign: ['marker', 'r1:T2']
        }],
        opt: darkProj.opt
      };

      await p.setInputFiles('#projFile', {
        name: 'colon_assign_gel.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(colonProj))
      });
      await p.waitForTimeout(350);

      const assignInfo = await p.evaluate(() => {
        const metaEl = document.querySelector('.gelc .meta');
        const trs = Array.from(document.querySelectorAll('#bandTable tr'));
        const tr = trs.find(r => r.cells && r.cells[1] && r.cells[1].textContent.trim() === 'Eluate');
        const stLadder = document.querySelector('#st-ladder');
        const vf = document.querySelector('#glp-vfrac-1');
        return {
          meta: metaEl ? metaEl.textContent.trim() : '',
          goesWith: tr && tr.cells[2] ? tr.cells[2].textContent.trim() : '',
          goesWithTitle: tr && tr.cells[2] && tr.cells[2].querySelector('[title]') ? tr.cells[2].querySelector('[title]').getAttribute('title') : '',
          stLadder: stLadder ? stLadder.textContent.trim() : '',
          vfracPlaceholder: vf ? vf.placeholder : ''
        };
      });

      T.check(
        'colon-lane-assign-resolves-to-run-in-bandtable-and-meta',
        assignInfo.goesWithTitle === 'HisTrap IMAC' &&
          assignInfo.goesWith.length > 0 &&
          /IMAC|HisTrap/i.test(assignInfo.meta) &&
          !/No lanes assigned/i.test(assignInfo.meta) &&
          /auto/i.test(assignInfo.vfracPlaceholder),
        JSON.stringify(assignInfo)
      );

      T.check(
        'ladder-vals-rejects-nonfinite-entries',
        assignInfo.stLadder === '2 of 2 marked by hand',
        `#st-ladder="${assignInfo.stLadder}"`
      );

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
