// quick: ^gel densitometry: lane profiles, bands, ladder calibration$
// Guards #2423: damaged or partially edited project files whose gel.marks contains null entries or missing/non-finite y or kda
// values open cleanly without TypeError, render #bandTable band rows and calibBad's "no position" warning, and export #bandCsv.
const {open, H, suite, fs} = require('../lib/harness');
const T = suite('test_0380_damaged_gel_marks');

async function synthGelPng(p){
  return p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 360;
    const x = c.getContext('2d'), im = x.createImageData(300, 360);
    for (let y = 0; y < 360; y++) for (let a = 0; a < 300; a++) {
      const lane = Math.floor(a / 100), dx = Math.abs(a % 100 - 50), w = Math.exp(-0.5 * (dx / 24) ** 8);
      const bands = lane === 0 ? [[72, 65, 4], [160, 65, 4], [252, 70, 4]] : [[120, 115, 7], [230, 60, 8]];
      const dark = bands.reduce((s, [mu, h, z]) => s + h * Math.exp(-0.5 * ((y - mu) / z) ** 2), 0) * w;
      const v = Math.round(Math.max(0, 235 - dark)), j = 4 * (300 * y + a);
      im.data[j] = im.data[j + 1] = im.data[j + 2] = v; im.data[j + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  });
}

(async () => {
  await T.t('unpositioned-and-null-marks', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(8000);
    try {
      const image = await synthGelPng(p);
      const proj = {
        app: 'HPLC Figure Bench',
        version: 1,
        runs: [],
        traces: [{id: 't1', name: 'Trace 1', rows: [[0, 1], [1, 5], [2, 1]]}],
        gels: [{
          id: 'g1',
          name: 'Damaged Marks Gel',
          image,
          nLanes: 3,
          labels: 'M, Lysate, Eluate',
          assign: ['marker', 'lysis', 'lysis'],
          marksManual: true,
          marks: [{kda: 100, y: 0.2}, null, {kda: 50, y: null}, {kda: 25, y: 0.7}],
          black: 0,
          white: 255,
          autoLv: false,
          cl: 0, cr: 0, ct: 0, cb: 0, rot: 0, fine: 0
        }],
        opt: {gelAutoCrop: false, bandSens: 5}
      };

      await p.setInputFiles('#projFile', {
        name: 'damaged_gel_marks.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(1500);

      const tl = await h.timeline();
      if (tl.some(x => x.k === 'lysis')) {
        await h.step('lysis');
        await h.wait(300);
      }
      const chip = p.locator('#ssGels [data-gelopen]');
      if (await chip.isVisible()) {
        await chip.first().click();
        await h.wait(400);
      }

      const bandRows = await p.$$eval('#bandTable tr', rs => rs.filter(r => r.querySelector('.bchip')).length);
      const bandChips = await p.locator('#bandTable .bchip').count();
      const tableText = await p.locator('#bandTable').textContent();

      let csvRows = 0;
      if (await p.locator('#bandCsv').isVisible()) {
        const [dl] = await Promise.all([
          p.waitForEvent('download', {timeout: 6000}),
          p.click('#bandCsv')
        ]);
        const csv = fs.readFileSync(await dl.path(), 'utf8').trim().split(/\r?\n/);
        csvRows = csv.length - 1;
      }

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
      T.check('band-table-renders-rows', bandRows >= 2 && bandChips >= 4, `rows=${bandRows}, chips=${bandChips}`);
      T.check('ladder-no-position-warning', tableText.includes('50 (no position)') && !tableText.includes('50 and 100'), tableText.slice(0, 300));
      T.check('band-csv-exports', csvRows >= 4, `csvRows=${csvRows}`);
    } finally {
      await close();
    }
  });

  await T.t('calibrated-fit-ignores-null-and-missing-kda', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(8000);
    try {
      const image = await synthGelPng(p);
      const proj = {
        app: 'HPLC Figure Bench',
        version: 1,
        runs: [],
        traces: [],
        gels: [{
          id: 'g1',
          name: 'Six Mark Gel',
          image,
          nLanes: 3,
          labels: 'M, Lysate, Eluate',
          assign: ['marker', 'lysis', 'lysis'],
          marksManual: true,
          marks: [
            {kda: 150, y: 0.12},
            null,
            {kda: 100, y: 0.22},
            {kda: 75, y: 0.31},
            {kda: null, y: 0.4},
            {kda: 50, y: 0.44},
            {kda: 37, y: 0.54},
            {kda: 25, y: 0.68}
          ],
          black: 0,
          white: 255,
          autoLv: false,
          cl: 0, cr: 0, ct: 0, cb: 0, rot: 0, fine: 0
        }],
        opt: {gelAutoCrop: false, bandSens: 5, knownOn: true}
      };

      await p.setInputFiles('#projFile', {
        name: 'six_mark_damaged.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(1500);

      const tl = await h.timeline();
      if (tl.some(x => x.k === 'lysis')) {
        await h.step('lysis');
        await h.wait(300);
      }
      const chip = p.locator('#ssGels [data-gelopen]');
      if (await chip.isVisible()) {
        await chip.first().click();
        await h.wait(400);
      }

      const tableText = await p.locator('#bandTable').textContent();
      let csvSizes = [];
      if (await p.locator('#bandCsv').isVisible()) {
        const [dl] = await Promise.all([
          p.waitForEvent('download', {timeout: 6000}),
          p.click('#bandCsv')
        ]);
        const lines = fs.readFileSync(await dl.path(), 'utf8').trim().split(/\r?\n/).slice(1);
        csvSizes = lines.map(l => l.split(',')[5]).filter(s => +s > 0);
      }

      T.check('six-mark.no-page-errors', errs.length === 0, errs.join(' | '));
      T.check('six-mark.r-squared-shown', /R[\u00b22]:\s*0\.99\d/.test(tableText), tableText.slice(0, 300));
      T.check('six-mark.mw-exported', csvSizes.length >= 4, JSON.stringify(csvSizes));
    } finally {
      await close();
    }
  });

  T.done();
})();
