// 2021 GenBank sentence notes: a promoter and an origin named only by long /note sentences get short labels ("tac", "pBR322"), so the
// status does not read "... promoter promoter" and no construct-figure text is a sentence (#2021). Synthetic fixture gb_sentence_notes.gb.
const {open, H, suite, path, DATA} = require('../lib/harness');
(async () => {
  const T = suite('2021_genbank_sentence_notes');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Sentence notes'); await h.gb(path.join(DATA, 'gb/gb_sentence_notes.gb')); await h.wait(500);
    const st = await p.$eval('#gbStatus', e => e.textContent.replace(/\s+/g, ' ').trim());
    await h.step('construct'); await h.wait(400);
    const texts = (await h.svgBoxes(await h.exportSvg())).texts.map(t => t.t), long = texts.filter(t => t.length > 40);
    T.check('sentence-notes.status', !/promoter promoter/i.test(st) && !/inducible expression/i.test(st), st);
    T.check('sentence-notes.figure-labels-short', !long.length && !texts.some(t => /newly synthesized|inducible expression/i.test(t)), JSON.stringify({long, texts: texts.slice(0, 40)}));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
