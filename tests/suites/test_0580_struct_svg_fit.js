// quick: ^construct and expression panel$
// Wrap/ellipsize long structure titles and uppercase/unspaced entity legends, and step down compact scale bars in buildStructSVG (#2439).
const {open, H, suite, fits} = require('../lib/harness');

function makePdb(headerLines, pts) {
  const res = ['MET', 'LYS', 'VAL', 'LEU', 'ILE', 'TYR', 'ALA', 'GLY', 'SER', 'GLU', 'GLN', 'ASN'];
  const f8 = v => v.toFixed(3).padStart(8);
  const lines = headerLines.slice();
  pts.forEach((pt, i) => {
    const rn = res[i % res.length];
    lines.push(`ATOM  ${String(i + 1).padStart(5)}  CA  ${rn} A${String(i + 1).padStart(4)}    ${f8(pt[0])}${f8(pt[1])}${f8(pt[2])}  1.00 90.00           C`);
  });
  lines.push('TER', 'END', '');
  return lines.join('\n');
}

(async () => { const T = suite('test_0580_struct_svg_fit'), {p, errs, close} = await open(), h = H(p);

  await T.t('compact_model_long_title_and_uppercase_legend', async () => {
    await p.click('#homeQuick');
    await h.wait(400);
    const compactPts = [
      [0.0, 0.0, 0.0],
      [1.4, 0.9, 0.2],
      [2.6, 0.1, 0.8],
      [3.8, 1.1, 0.4],
      [4.3, 2.4, -0.2],
      [2.9, 2.9, -0.5],
      [1.5, 2.3, 0.1]
    ];
    const pdb = makePdb([
      'COMPND    MOL_ID: 1;',
      'COMPND   2 MOLECULE: HUMAN ATP-DEPENDENT TGT KINASE TETRAMERIC DOMAIN;',
      'COMPND   3 CHAIN: A;'
    ], compactPts);
    await p.setInputFiles('#pdbFile', {
      name: 'human_tgta_tetramer_alphafold_model.pdb',
      mimeType: 'chemical/x-pdb',
      buffer: Buffer.from(pdb)
    });
    await h.wait(600);

    const svg = await h.exportSvg();
    const boxes = await h.svgBoxes(svg, 'svg > line');
    const txts = boxes.texts.map(x => x.t.trim());
    T.check('compact_long_title_uppercase_legend_no_clipped_text', boxes.clipped.length === 0, JSON.stringify({clipped: boxes.clipped, txts}));
    T.check('compact_scale_bar_stepped_down_and_inside_svg', !!(boxes.box && fits(boxes.box, boxes.root, 2) && txts.some(t => /^(5|2|1) Å$/.test(t)) && !txts.includes('10 Å')), JSON.stringify({box: boxes.box, root: boxes.root, txts}));
  });

  await T.t('overlong_unspaced_tokens_and_standard_4char_pdb', async () => {
    const unspacedPdb = makePdb([
      'COMPND    MOL_ID: 1;',
      'COMPND   2 MOLECULE: HUMAN_ATP_DEPENDENT_TGT_KINASE_TETRAMERIC_DOMAIN_SUBUNIT_ALPHA_CONSTRUCT_V2;',
      'COMPND   3 CHAIN: A;'
    ], [
      [0, 0, 0], [3.6, 1.0, 0.4], [7.2, -0.5, 0.9], [10.8, 1.2, -0.3], [14.4, 0.2, 0.5], [18.0, -0.8, -0.4]
    ]);
    await p.setInputFiles('#pdbFile', {
      name: 'HUMAN_TGTA_TETRAMERIC_ALPHAFOLD3_FULL_LENGTH_PREDICTED_STRUCTURE_MODEL_RANK001.pdb',
      mimeType: 'chemical/x-pdb',
      buffer: Buffer.from(unspacedPdb)
    });
    await h.wait(500);
    const svgUnspaced = await h.exportSvg();
    const boxesUnspaced = await h.svgBoxes(svgUnspaced);
    T.check('overlong_unspaced_tokens_no_clipped_text', boxesUnspaced.clipped.length === 0, JSON.stringify(boxesUnspaced.clipped));

    const helixPts = [];
    for (let i = 0; i < 22; i++) {
      const ang = i * 1.745;
      helixPts.push([i * 1.5, 2.3 * Math.cos(ang), 2.3 * Math.sin(ang)]);
    }
    const stdPdb = makePdb([
      'HEADER    TRANSFERASE                             01-JAN-26   9XYZ              ',
      'COMPND    MOL_ID: 1;',
      'COMPND   2 MOLECULE: Tgt kinase;',
      'COMPND   3 CHAIN: A;'
    ], helixPts);
    await p.setInputFiles('#pdbFile', {
      name: '9XYZ.pdb',
      mimeType: 'chemical/x-pdb',
      buffer: Buffer.from(stdPdb)
    });
    await h.wait(500);
    const svgStd = await h.exportSvg();
    const boxesStd = await h.svgBoxes(svgStd, 'svg > line');
    const stdTxts = boxesStd.texts.map(x => x.t.trim());
    T.check('std_4char_pdb_keeps_single_header_and_10A_bar', boxesStd.clipped.length === 0 && !!boxesStd.box && fits(boxesStd.box, boxesStd.root, 2) && stdTxts.includes('10 Å') && stdTxts.some(t => /^9XYZ asymmetric unit, 1 chain,/.test(t)), JSON.stringify({clipped: boxesStd.clipped, stdTxts}));
  });

  T.check('no page errors', !errs.length, errs.join(' | ')); await close(); T.done(); })();
