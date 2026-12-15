// quick: ^UNICORN 7 result archive \(\.zip\)$
// Float32 NaN dropout sanitization, NRBF length bounds check, corrupt secondary curve isolation, and Zip64 data-descriptor cs=0xffffffff handling (#2430).

const { open, H, suite } = require('../lib/harness');

const storedZip = entries => Buffer.concat(entries.flatMap(({ name, data }) => {
  const nm = Buffer.from(name), body = Buffer.from(data), h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0);
  h.writeUInt16LE(20, 4);
  h.writeUInt32LE(body.length, 18);
  h.writeUInt32LE(body.length, 22);
  h.writeUInt16LE(nm.length, 26);
  return [h, nm, body];
}));

const zip64DescriptorZip = entries => {
  const localParts = [], cdParts = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nm = Buffer.from(name), body = Buffer.from(data);
    const lh = Buffer.alloc(30), ex = Buffer.alloc(4), dd = Buffer.alloc(24);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(45, 4);
    lh.writeUInt16LE(8, 6);
    lh.writeUInt16LE(0, 8);
    lh.writeUInt32LE(0xffffffff, 18);
    lh.writeUInt32LE(0xffffffff, 22);
    lh.writeUInt16LE(nm.length, 26);
    lh.writeUInt16LE(ex.length, 28);
    ex.writeUInt16LE(1, 0);
    ex.writeUInt16LE(0, 2);
    dd.writeUInt32LE(0x08074b50, 0);
    dd.writeBigUInt64LE(BigInt(body.length), 8);
    dd.writeBigUInt64LE(BigInt(body.length), 16);

    const cd = Buffer.alloc(46), cdEx = Buffer.alloc(20);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(45, 4);
    cd.writeUInt16LE(45, 6);
    cd.writeUInt16LE(8, 8);
    cd.writeUInt16LE(0, 10);
    cd.writeUInt32LE(0xffffffff, 20);
    cd.writeUInt32LE(0xffffffff, 24);
    cd.writeUInt16LE(nm.length, 28);
    cd.writeUInt16LE(cdEx.length, 30);
    cd.writeUInt32LE(offset, 42);
    cdEx.writeUInt16LE(1, 0);
    cdEx.writeUInt16LE(16, 2);
    cdEx.writeBigUInt64LE(BigInt(body.length), 4);
    cdEx.writeBigUInt64LE(BigInt(body.length), 12);

    localParts.push(lh, nm, ex, body, dd);
    cdParts.push(cd, nm, cdEx);
    offset += lh.length + nm.length + ex.length + body.length + dd.length;
  }
  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
};

const singles = vals => {
  const b = Buffer.alloc(vals.length * 4);
  vals.forEach((v, i) => b.writeFloatLE(v, 4 * i));
  return b;
};

const truncatedNrbfSingles = (claimedCount, totalBytes = 40) => {
  const b = Buffer.alloc(totalBytes);
  b[0] = 0x00;
  b.writeInt32LE(1, 1);
  b.writeInt32LE(-1, 5);
  b.writeInt32LE(1, 9);
  b.writeInt32LE(0, 13);
  b[17] = 0x0f;
  b.writeInt32LE(1, 18);
  b.writeInt32LE(claimedCount, 22);
  b[26] = 0x0b;
  return b;
};

const firstPeakArea = table => {
  if (!table || table.length < 2) return NaN;
  const ia = table[0].findIndex(c => /^Area\b/i.test(c));
  if (ia < 0) return NaN;
  const row = table.slice(1).find(r => r.length > ia && !/^Pool\b/i.test(r[0]));
  if (!row) return NaN;
  const m = String(row[ia] || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return m ? +m[0] : NaN;
};

(async () => {
  const T = suite('test_0160_unicorn_zip_nan');

  await T.t('uv_nan_and_truncated_nrbf_conductivity', async () => {
    const { p, errs, close } = await open();
    const h = H(p);
    try {
      await h.newProject('Unicorn zip NaN');

      const xs = Array.from({ length: 241 }, (_, i) => i * 0.1);
      const ys = xs.map(x => 100 * Math.exp(-0.5 * ((x - 12) / 0.8) ** 2));
      ys[121] = NaN; // Float32 NaN dropout inside the 100 mAU peak

      const uvInner = storedZip([
        { name: 'CoordinateData.VolumesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Volumes', data: singles(xs) },
        { name: 'CoordinateData.AmplitudesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Amplitudes', data: singles(ys) }
      ]);

      const condInner = storedZip([
        { name: 'CoordinateData.VolumesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Volumes', data: truncatedNrbfSingles(500, 40) },
        { name: 'CoordinateData.AmplitudesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Amplitudes', data: truncatedNrbfSingles(500, 40) }
      ]);

      const xml =
        '<Chromatogram><Curves>' +
        '<Curve><Name>UV 1_280</Name><CurveNumber>1</CurveNumber><VolumeUnit>ml</VolumeUnit><AmplitudeUnit>mAU</AmplitudeUnit>' +
        '<CurvePoints><CurvePoint><IsFullResolution>true</IsFullResolution><BinaryCurvePointsFileName>Chrom.1_1_True</BinaryCurvePointsFileName></CurvePoint></CurvePoints></Curve>' +
        '<Curve><Name>Conductivity</Name><CurveNumber>2</CurveNumber><VolumeUnit>ml</VolumeUnit><AmplitudeUnit>mS/cm</AmplitudeUnit>' +
        '<CurvePoints><CurvePoint><IsFullResolution>true</IsFullResolution><BinaryCurvePointsFileName>Chrom.1_2_True</BinaryCurvePointsFileName></CurvePoint></CurvePoints></Curve>' +
        '</Curves><EventCurves /></Chromatogram>';

      await h.addRun({
        name: 'unicorn_dropout_cond.zip',
        mimeType: 'application/zip',
        buffer: storedZip([
          { name: 'Chrom.1.Xml', data: xml },
          { name: 'Chrom.1_1_True', data: uvInner },
          { name: 'Chrom.1_2_True', data: condInner }
        ])
      });

      const tl = await h.timeline();
      const loaded = tl.some(x => /^run:/.test(x.k) && /unicorn dropout cond/i.test(x.t));
      T.check('run_loads_into_timeline', loaded, JSON.stringify(tl));

      if (await p.locator('#intAuto').isVisible()) {
        await p.click('#intAuto');
        await h.wait(500);
      }

      const diag = await p.$eval('.trace.run.sel .source-diag', e => e.textContent).catch(() => '');
      T.check(
        'source_diag_reports_conductivity_omitted',
        /Conductivity/.test(diag) && /omitted/i.test(diag),
        `diag=${JSON.stringify(diag)}`
      );

      const svg = loaded ? await h.exportSvg() : '';
      const svgWithoutTitle = svg.replace(/<title>[^<]*<\/title>/g, '');
      T.check(
        'exported_svg_has_no_nan',
        loaded && svg.includes('<svg') && !/NaN/.test(svgWithoutTitle),
        loaded ? `hasNaN=${/NaN/.test(svgWithoutTitle)}` : 'run did not load'
      );

      const tbl = await h.peakTable();
      const area = firstPeakArea(tbl);
      T.check(
        'peak_table_reports_finite_positive_area',
        Number.isFinite(area) && area > 150,
        `area=${area}, table=${JSON.stringify(tbl)}`
      );

      T.check('no_page_errors_nrbf', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('uv_nan_only_and_zip64_descriptor_corrupt_inner', async () => {
    const { p, errs, close } = await open();
    const h = H(p);
    try {
      await h.newProject('Unicorn UV dropout');

      const xs = Array.from({ length: 241 }, (_, i) => i * 0.1);
      const ys = xs.map(x => 100 * Math.exp(-0.5 * ((x - 12) / 0.8) ** 2));
      ys[120] = NaN; // Float32 NaN directly at peak apex

      const uvInner = zip64DescriptorZip([
        { name: 'CoordinateData.VolumesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Volumes', data: singles(xs) },
        { name: 'CoordinateData.AmplitudesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Amplitudes', data: singles(ys) }
      ]);

      // Corrupt inner archive header for secondary curve (isolated by per-curve try/catch)
      const corruptGradInner = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(18, 0xff)]);

      const xmlOnlyUv =
        '<Chromatogram><Curves>' +
        '<Curve><Name>UV 1_280</Name><CurveNumber>1</CurveNumber><VolumeUnit>ml</VolumeUnit><AmplitudeUnit>mAU</AmplitudeUnit>' +
        '<CurvePoints><CurvePoint><IsFullResolution>true</IsFullResolution><BinaryCurvePointsFileName>Chrom.1_1_True</BinaryCurvePointsFileName></CurvePoint></CurvePoints></Curve>' +
        '</Curves><EventCurves /></Chromatogram>';

      // First load stored outer + stored inner UV-only with NaN so main loads it and exposes NaN in SVG/area
      const storedUvInner = storedZip([
        { name: 'CoordinateData.VolumesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Volumes', data: singles(xs) },
        { name: 'CoordinateData.AmplitudesDataType', data: 'System.Single[]\r\n' },
        { name: 'CoordinateData.Amplitudes', data: singles(ys) }
      ]);
      await h.addRun({
        name: 'uv_apex_dropout.zip',
        mimeType: 'application/zip',
        buffer: storedZip([
          { name: 'Chrom.1.Xml', data: xmlOnlyUv },
          { name: 'Chrom.1_1_True', data: storedUvInner }
        ])
      });

      if (await p.locator('#intAuto').isVisible()) {
        await p.click('#intAuto');
        await h.wait(500);
      }
      const hasSvg1 = (await p.locator('#paper svg').count()) > 0;
      const svg1 = hasSvg1 ? await h.exportSvg() : '';
      const area1 = firstPeakArea(await h.peakTable());
      T.check(
        'uv_apex_nan_svg_and_area_clean',
        svg1.includes('<svg') && !/NaN/.test(svg1) && Number.isFinite(area1) && area1 > 150,
        `hasNaN=${/NaN/.test(svg1)}, area=${area1}`
      );

      // Second load Zip64 data-descriptor (cs=0xffffffff) archive with corrupt secondary inner zip
      const xmlZip64 =
        '<Chromatogram><Curves>' +
        '<Curve><Name>UV 1_280</Name><CurveNumber>1</CurveNumber><VolumeUnit>ml</VolumeUnit><AmplitudeUnit>mAU</AmplitudeUnit>' +
        '<CurvePoints><CurvePoint><IsFullResolution>true</IsFullResolution><BinaryCurvePointsFileName>Chrom.1_1_True</BinaryCurvePointsFileName></CurvePoint></CurvePoints></Curve>' +
        '<Curve><Name>Conc B</Name><CurveNumber>2</CurveNumber><VolumeUnit>ml</VolumeUnit><AmplitudeUnit>%B</AmplitudeUnit>' +
        '<CurvePoints><CurvePoint><IsFullResolution>true</IsFullResolution><BinaryCurvePointsFileName>Chrom.1_2_True</BinaryCurvePointsFileName></CurvePoint></CurvePoints></Curve>' +
        '</Curves><EventCurves /></Chromatogram>';

      await h.addRun({
        name: 'zip64_dd_corrupt_grad.zip',
        mimeType: 'application/zip',
        buffer: zip64DescriptorZip([
          { name: 'Chrom.1.Xml', data: xmlZip64 },
          { name: 'Chrom.1_1_True', data: uvInner },
          { name: 'Chrom.1_2_True', data: corruptGradInner }
        ])
      });

      const tl2 = await h.timeline();
      const diag2 = await p.$eval('.trace.run.sel .source-diag', e => e.textContent).catch(() => '');
      T.check(
        'zip64_descriptor_loads_and_isolates_corrupt_inner_curve',
        tl2.some(x => /zip64 dd corrupt grad/i.test(x.t)) && /Conc B/.test(diag2) && /omitted/i.test(diag2),
        `tl=${JSON.stringify(tl2)}, diag=${JSON.stringify(diag2)}`
      );

      T.check('no_page_errors_zip64', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
