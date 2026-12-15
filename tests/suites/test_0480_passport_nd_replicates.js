// quick: ^figures$
// Display active replicate mean NanoDrop metrics and guard malformed spec.ab in buildQcPassportSVG (#2451).
const {open, H, suite, src, fs, path} = require('../lib/harness');
const os = require('os');

(async () => {
  const T = suite('test_0480_passport_nd_replicates');

  const downloadPassportSvg = async (p, tag) => {
    const [dl] = await Promise.all([
      p.waitForEvent('download', {timeout: 5000}).catch(() => null),
      p.click('#savePassportSvg')
    ]);
    if (!dl) return '';
    const out = path.join(os.tmpdir(), `passport-${tag}-${process.pid}-${Date.now()}.svg`);
    try {
      await dl.saveAs(out);
      return fs.readFileSync(out, 'utf8');
    } finally {
      try { fs.unlinkSync(out); } catch (_) {}
    }
  };

  let savedProj = null;

  await T.t('passport_nd_replicate_means_match_sumtable', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('Passport ND Replicates');
      await h.addRun(src('his'));
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      T.check('replicates.run_loaded', !!runStep, 'HisTrap run loaded into timeline');
      if (runStep) await h.step(runStep.k);
      await h.pool('T1-T6');

      const ndTsv = [
        'Sample Name\tConc.\tUnits\tA280\t260/280',
        'HisTrap Pool\t1.00\tmg/ml\t1.00\t0.50',
        'HisTrap Pool\t1.50\tmg/ml\t1.50\t0.56',
        'HisTrap Pool\t2.00\tmg/ml\t2.00\t0.62'
      ].join('\n');
      await p.setInputFiles('#ndFile', {
        name: 'histrap_pool_replicates.tsv',
        mimeType: 'text/tab-separated-values',
        buffer: Buffer.from(ndTsv)
      });
      await h.wait(500);

      await h.step('figure');
      await h.wait(300);
      const sumRows = await h.sumTable();
      const ndCol = (sumRows[0] || []).findIndex(c => /NanoDrop mg\/mL/i.test(c));
      const sumNdCell = ndCol >= 0 && sumRows[1] ? sumRows[1][ndCol] : '';
      T.check(
        'replicates.sumtable_shows_mean',
        /^1\.50\b/.test(sumNdCell),
        JSON.stringify({ndCol, sumNdCell, sumRows})
      );

      const svg = await downloadPassportSvg(p, 'rep');
      const boxes = svg ? await h.svgBoxes(svg) : {texts: [], clipped: ['no-svg']};
      const texts = boxes.texts.map(x => x.t.trim());
      const joined = texts.join(' | ');

      T.check(
        'replicates.nd_card_displays_mean_a280_ratio_and_conc',
        texts.includes('A280: 1.50') &&
          texts.includes('A260/A280: 0.56') &&
          texts.includes('1.50 mg/mL') &&
          !texts.includes('A280: 1.00') &&
          !texts.includes('A260/A280: 0.50') &&
          !texts.includes('1.00 mg/mL'),
        joined
      );

      T.check(
        'replicates.caption_displays_mean_a280_a260',
        /A280\/A260 1\.79\b/.test(joined) && !/A280\/A260 2\.00\b/.test(joined),
        joined
      );

      T.check('replicates.no_clipped_text', boxes.clipped.length === 0, JSON.stringify(boxes.clipped));

      await p.setInputFiles('#gelFile', [src('gel')]);
      await h.wait(1200);
      const gelOpenBtn = p.locator('#ssGels [data-gelopen]').first();
      if (await gelOpenBtn.count()) {
        await gelOpenBtn.click();
        await h.wait(300);
      }
      await p.evaluate(() => { document.querySelectorAll('#panel details').forEach(d => { d.open = true; }); });
      await p.fill('#g-n', '2');
      await p.dispatchEvent('#g-n', 'input');
      await p.dispatchEvent('#g-n', 'change');
      await h.wait(200);
      await p.fill('#g-labels', 'M, T4');
      await p.dispatchEvent('#g-labels', 'input');
      await p.dispatchEvent('#g-labels', 'change');
      await h.wait(350);

      const [projDl] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#projSave')]);
      const projOut = path.join(os.tmpdir(), `passport-proj-${process.pid}-${Date.now()}.json`);
      try {
        await projDl.saveAs(projOut);
        savedProj = JSON.parse(fs.readFileSync(projOut, 'utf8'));
      } finally {
        try { fs.unlinkSync(projOut); } catch (_) {}
      }

      T.check('replicates.no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('passport_crude_excluded_and_malformed_spec_and_gel_id', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.on('dialog', d => d.accept());
    try {
      const proj = JSON.parse(JSON.stringify(savedProj || {}));
      const ndArr = Array.isArray(proj.nanodrop) ? proj.nanodrop : (Array.isArray(proj.ndSamples) ? proj.ndSamples : []);
      const runId = proj.runs && proj.runs[0] ? proj.runs[0].id : '';
      if (ndArr.length && runId) {
        ndArr[0].spec = {wl: [260, 280]};
        if (ndArr[1]) ndArr[1].spec = {wl: [260, 280], ab: [null, 1.5]};
        ndArr.unshift({
          id: 'nd-crude-first',
          name: 'HisTrap Lysate',
          kind: 'protein',
          a280: 9.80,
          r280: 1.90,
          conc: 9.80,
          unit: 'mg/mL',
          runId,
          stage: 'pool'
        });
      }
      if (Array.isArray(proj.gels) && proj.gels[0]) {
        proj.gels[0].id = 'gel 1';
      }

      await p.setInputFiles('#projFile', {
        name: 'passport_malformed_spec_and_gel_id.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await p.waitForFunction(() => {
        const b = document.getElementById('savePassportSvg');
        return !!(b && !b.hidden);
      }, null, {timeout: 10000});
      await h.wait(400);

      const svg = await downloadPassportSvg(p, 'malformed');
      const boxes = svg ? await h.svgBoxes(svg, '.passport-gel-crop') : {texts: [], clipped: ['no-svg'], box: null};
      const texts = boxes.texts.map(x => x.t.trim());
      const hashRef = 'href="' + String.fromCharCode(35) + 'pp-gi-0"';

      T.check(
        'malformed_spec_and_crude_first.exports_active_replicate_mean_without_error',
        !!svg &&
          !errs.length &&
          texts.includes('A280: 1.50') &&
          texts.includes('A260/A280: 0.56') &&
          texts.includes('1.50 mg/mL') &&
          !texts.some(t => /Lysate|9\.80/.test(t)),
        JSON.stringify({hasSvg: !!svg, errs, texts})
      );

      T.check(
        'gel_strip.uses_safe_index_def_id',
        !!svg &&
          svg.includes('id="pp-gi-0"') &&
          svg.includes(hashRef) &&
          !svg.includes('pp-gi-gel 1') &&
          !!boxes.box &&
          boxes.box.w > 5 &&
          boxes.box.h > 10,
        JSON.stringify({hasSafeId: !!svg && svg.includes('id="pp-gi-0"'), box: boxes.box})
      );
    } finally {
      await close();
    }
  });

  T.done();
})();
