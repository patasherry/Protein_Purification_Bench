// quick: ^loading$
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('test_0540_fasta_and_svg_guard');

  await T.t('svg-gel-guard-and-pearson-fasta-comments', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('FASTA and SVG Guard Project');
      await h.addRun(src('his'));

      // Configure Buffer A on the run card near theoretical pI (~9.5) so syncAllChargeWarnings() refreshes the charge badge when FASTA loads
      const runCondDet = p.locator('#list .trace.run details.runcond').first();
      if (!(await runCondDet.locator('input[data-k="mBufA"]').isVisible())) {
        await runCondDet.locator('summary').click();
      }
      await runCondDet.locator('input[data-k="mBufA"]').fill('50 mM Tris pH 9.5, 300 mM NaCl');
      await runCondDet.locator('input[data-k="mBufA"]').dispatchEvent('input');
      await runCondDet.locator('input[data-k="mBufA"]').dispatchEvent('change');

      const svgXml = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#ffffff"/><path d="M10 80 L100 20 L190 80" stroke="#111111" stroke-width="3" fill="none"/></svg>';
      await p.setInputFiles('#file', {
        name: 'exported_plot.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from(svgXml, 'utf8')
      });
      await h.wait(450);

      const gelCountAfterFile = await p.locator('#list .trace.gelc').count();
      const toastsAfterFile = await h.toasts();
      T.check(
        'svg-via-file-rejected-not-added-as-gel',
        gelCountAfterFile === 0 && toastsAfterFile.some(t => /PNG, JPEG or TIFF/.test(t)),
        `gels=${gelCountAfterFile} toasts=${toastsAfterFile.join(' | ')}`
      );

      await p.evaluate(() => { document.querySelectorAll('#toast .pill').forEach(e => e.remove()); });
      await p.setInputFiles('#gelFile', {
        name: 'exported_plot.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from(svgXml, 'utf8')
      });
      await h.wait(450);

      const gelCountAfterGelPicker = await p.locator('#list .trace.gelc').count();
      const toastsAfterGelPicker = await h.toasts();
      T.check(
        'svg-via-gelfile-rejected-with-guidance',
        gelCountAfterGelPicker === 0 && toastsAfterGelPicker.some(t => /PNG, JPEG or TIFF/.test(t)),
        `gels=${gelCountAfterGelPicker} toasts=${toastsAfterGelPicker.join(' | ')}`
      );

      await p.evaluate(() => { document.querySelectorAll('#toast .pill').forEach(e => e.remove()); });
      const fastaLead = '>sp|P00001|TEST\n; Pearson comment\nMKKVLIVYGGGSKLEQAAKLWYWY\n';
      await p.setInputFiles('#file', {
        name: 'target.fasta',
        mimeType: 'text/plain',
        buffer: Buffer.from(fastaLead, 'utf8')
      });
      await h.wait(500);

      const protSeqVal = await p.$eval('#protSeq', el => el.value);
      const hintAfter = await p.$$eval('#list .trace.run .uvhint', els => els.map(e => e.textContent).join(' | '));
      const badgeText = await p.$eval('#list .trace.run [data-charge-badge="mBufA"]', el => el.hidden ? '' : el.textContent.trim());
      T.check(
        'pearson-comment-fasta-loads-sequence-and-refreshes-runcard',
        protSeqVal === 'MKKVLIVYGGGSKLEQAAKLWYWY' &&
          !/enter the protein sequence/i.test(hintAfter) &&
          /Near-pI precipitation warning/.test(badgeText),
        `protSeq="${protSeqVal}" uvhint="${hintAfter}" badge="${badgeText}"`
      );

      await p.evaluate(() => { document.querySelectorAll('#toast .pill').forEach(e => e.remove()); });
      const fastaMid = '>sp|P00002|MID\nMKKVLIVYGGGS\n; mid-record Pearson comment\nKLEQAAKLWYWY\n';
      await p.setInputFiles('#file', {
        name: 'target_mid.fasta',
        mimeType: 'text/plain',
        buffer: Buffer.from(fastaMid, 'utf8')
      });
      await h.wait(500);

      const protSeqMid = await p.$eval('#protSeq', el => el.value);
      const toastsMid = await h.toasts();
      T.check(
        'mid-record-pearson-comment-not-merged-into-residues',
        protSeqMid === 'MKKVLIVYGGGSKLEQAAKLWYWY' && toastsMid.some(t => /24 aa/.test(t)),
        `protSeq="${protSeqMid}" toasts=${toastsMid.join(' | ')}`
      );

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
