// 2020 GenBank colour note: a CDS whose only qualifier is a SnapGene /note="color: #993366" is not named "#993366"; the protein keeps the
// generic name and its mass is unchanged (#2020). Synthetic fixture tests/data/gb/gb_cds_color_note.gb (30-residue ORF). UI, DOM and SVG only.
const {open, H, suite, path, DATA} = require('../lib/harness');
(async () => {
  const T = suite('2020_genbank_color_note');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Colour note'); await h.gb(path.join(DATA, 'gb/gb_cds_color_note.gb')); await h.wait(500);
    const st = await p.$eval('#gbStatus', e => e.textContent.trim());
    await h.step('construct'); await h.wait(400);
    const texts = (await h.svgBoxes(await h.exportSvg())).texts.map(t => t.t);
    T.check('color-note.no-hex-name', !/#[0-9a-f]{6}/i.test(st) && !texts.some(t => /#[0-9a-f]{6}/i.test(t)), JSON.stringify({st, texts: texts.slice(0, 30)}));
    T.check('color-note.mass-unchanged', /\b30 residues\b/.test(st) && /3\.6 kDa/.test(st), st);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
