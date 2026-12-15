// quick: ^export$
// Apply svgForFile in #savePassportSvg and #saveAll, and bundle assays.csv and od600_growth.csv in #saveAll (#2462).
const {open, H, suite, RES, fs, path} = require('../lib/harness');

function parseCsvBlocks(str) {
  return str
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n{2,}/)
    .map(b => b.split('\n').filter(l => l.trim().length > 0))
    .filter(lines => lines.length > 0)
    .map(lines =>
      lines.map(line => {
        const cells = [];
        let cur = '', inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const c = line[i];
          if (c === '"') {
            if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
            else inQuotes = !inQuotes;
          } else if (c === ',' && !inQuotes) {
            cells.push(cur); cur = '';
          } else cur += c;
        }
        cells.push(cur);
        return cells;
      })
    );
}

function parseZip(buffer) {
  const files = [];
  let offset = 0;
  while (offset < buffer.length - 4) {
    const sig = buffer.readUInt32LE(offset);
    if (sig === 0x04034b50) {
      const compMethod = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const uncompressedSize = buffer.readUInt32LE(offset + 22);
      const nameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen);
      const dataOffset = offset + 30 + nameLen + extraLen;
      const data = buffer.subarray(dataOffset, dataOffset + compressedSize);
      files.push({name, compMethod, compressedSize, uncompressedSize, data});
      offset = dataOffset + compressedSize;
    } else if (sig === 0x02014b50 || sig === 0x06054b50) {
      break;
    } else {
      offset++;
    }
  }
  return files;
}

(async () => {
  const T = suite('test_0900_export_svg_zip_csvs');
  const {p, errs, close} = await open(), h = H(p);

  try {
    await T.t('example_passport_and_zip_exports', async () => {
      p.setDefaultTimeout(30000);
      await p.click('#homeExample');
      await p.waitForFunction(
        () => document.querySelectorAll('#tl [data-step^="run:"]').length >= 3 &&
              document.querySelector('#savePassportSvg:not([hidden])') &&
              document.querySelector('#saveAll:not([hidden])'),
        null,
        {timeout: 25000}
      );
      await h.wait(1000);

      const download = async (selector, timeout = 30000) => {
        const loc = p.locator(selector);
        await loc.scrollIntoViewIfNeeded();
        const [dl] = await Promise.all([
          p.waitForEvent('download', {timeout}),
          loc.click()
        ]);
        const name = dl.suggestedFilename();
        const outPath = path.join(RES, 't0900_' + Date.now() + '_' + name);
        await dl.saveAs(outPath);
        const buf = fs.readFileSync(outPath);
        return {name, buf, str: buf.toString('utf8')};
      };

      const inspectSvgs = svgs =>
        p.evaluate(list => list.map(({name, text}) => {
          const d = new DOMParser().parseFromString(text, 'image/svg+xml');
          const r = d.documentElement;
          const first = r && r.firstElementChild;
          return {
            name,
            root: r ? r.localName : '',
            firstTag: first ? first.localName : '',
            title: first && first.localName === 'title' ? (first.textContent || '').trim() : '',
            immediateTitle: /^<\?xml[^>]*\?>\s*<svg\b[^>]*><title>[^<]+<\/title>/.test(text),
            avoidDom: d.querySelectorAll('.zoom-inset-avoid').length,
            avoidAttr: /class="zoom-inset-avoid"/.test(text)
          };
        }), svgs);

      const passport = await download('#savePassportSvg', 20000);
      const [ppInfo] = await inspectSvgs([{name: passport.name, text: passport.str}]);
      T.check(
        'passport_svg_has_immediate_title_and_no_zoom_inset_avoid',
        ppInfo.root === 'svg' &&
          ppInfo.firstTag === 'title' &&
          /QC Passport/.test(ppInfo.title) &&
          ppInfo.immediateTitle &&
          ppInfo.avoidDom === 0 &&
          !ppInfo.avoidAttr,
        JSON.stringify(ppInfo)
      );

      const zipDl = await download('#saveAll', 45000);
      const entries = parseZip(zipDl.buf);
      const svgEntries = entries
        .filter(e => e.name.endsWith('.svg'))
        .map(e => ({name: e.name, text: e.data.toString('utf8')}));
      const svgInfos = await inspectSvgs(svgEntries);
      const badTitle = svgInfos.filter(x => x.root !== 'svg' || x.firstTag !== 'title' || !x.title || !x.immediateTitle);
      const badAvoid = svgInfos.filter(x => x.avoidDom > 0 || x.avoidAttr);

      T.check(
        'zip_svgs_all_have_immediate_title',
        svgInfos.length >= 5 && badTitle.length === 0,
        JSON.stringify({svgCount: svgInfos.length, badTitle})
      );
      T.check(
        'zip_svgs_strip_zoom_inset_avoid',
        svgInfos.length >= 5 && badAvoid.length === 0,
        JSON.stringify({svgCount: svgInfos.length, badAvoid})
      );

      const assaysEntry = entries.find(e => e.name === 'assays.csv');
      const assaysText = assaysEntry ? assaysEntry.data.toString('utf8') : '';
      const assayBlocks = assaysText ? parseCsvBlocks(assaysText) : [];
      const assaysValid =
        !!assaysEntry &&
        assaysText.trim().length > 0 &&
        assayBlocks.length >= 1 &&
        assayBlocks.every(rows =>
          rows.length >= 2 &&
          rows[0].length >= 8 &&
          rows[0][0] === 'Assay' &&
          rows.every(r => r.length === rows[0].length && r.every(c => !/\b(NaN|undefined|null)\b/.test(c)))
        );
      T.check(
        'zip_includes_valid_assays_csv',
        assaysValid,
        assaysEntry ? `len=${assaysText.length} blocks=${assayBlocks.length} rowCounts=${JSON.stringify(assayBlocks.map(b => [b.length, b[0]?.length]))}` : 'missing assays.csv'
      );

      const growthEntry = entries.find(e => e.name === 'od600_growth.csv');
      const growthText = growthEntry ? growthEntry.data.toString('utf8') : '';
      const growthBlocks = growthText ? parseCsvBlocks(growthText) : [];
      const growthRows = growthBlocks[0] || [];
      const expectedGrowthHdr = [
        'Timestamp', 'Elapsed time (h)', 'Culture ID', 'Raw OD600', 'Dilution factor',
        'Corrected OD600', 'Blank', 'Instrument', 'Operator', 'Marker', 'Notes'
      ];
      const growthValid =
        !!growthEntry &&
        /\r\n/.test(growthText) &&
        growthBlocks.length === 1 &&
        growthRows.length === 8 &&
        JSON.stringify(growthRows[0]) === JSON.stringify(expectedGrowthHdr) &&
        growthRows.every(r => r.length === 11 && r.every(c => !/\b(NaN|undefined|null)\b/.test(c)));
      T.check(
        'zip_includes_valid_od600_growth_csv',
        growthValid,
        growthEntry ? `rows=${growthRows.length} hdr=${JSON.stringify(growthRows[0])}` : 'missing od600_growth.csv'
      );
    });

    T.check('no_page_errors', errs.length === 0, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
