// #2031: a pasted protein sequence. A multi-record FASTA paste uses only the first record (and says so), Pearson ';'
// comment lines are not read as residues, and residues after an internal stop '*' are not counted (and the note says so).
// A trailing '*' and a single FASTA record are unchanged. Sequences are synthetic and typed into #protSeq.
const {open, H, suite} = require('../lib/harness');

const M = {A: 71.0788, R: 156.1875, N: 114.1038, D: 115.0886, C: 103.1388, E: 129.1155, Q: 128.1307, G: 57.0519, H: 137.1411, I: 113.1594, L: 113.1594, K: 128.1741, M: 131.1926, F: 147.1766, P: 97.1167, S: 87.0782, T: 101.1051, W: 186.2132, Y: 163.1760, V: 99.1326};
const kda = s => [...s].reduce((t, c) => t + M[c], 18.01524)/1000; // ExPASy average residue masses plus water

(async () => {
  const T = suite('2031_pasted_fasta');
  const {p, errs, close} = await open(), h = H(p);
  try {
    p.setDefaultTimeout(15000);
    await h.newProject('Pasted FASTA');
    const paste = async s => { await p.fill('#protSeq', s); await p.dispatchEvent('#protSeq', 'input'); await p.dispatchEvent('#protSeq', 'change'); await h.wait(350);
      const row = await p.$$eval('#protTable tr', r => r.length > 1 ? {form: r[1].cells[0].innerText.trim(), aa: +r[1].cells[1].textContent, kda: r[1].cells[2].textContent.trim()} : null);
      const note = await p.locator('#protNote').isVisible() ? (await p.locator('#protNote').innerText()).trim() : '';
      return {row, note}; };

    await T.t('multi_record', async () => {
      const r = await paste('>a first\nMAEWYK\n>b second\nGGGGGG\n');
      T.check('multi_record.first_record_only', !!r.row && r.row.aa === 6 && Math.abs(parseFloat(r.row.kda) - kda('MAEWYK')) < 0.051, `main counts both records (12 aa): ${JSON.stringify(r)}`);
      T.check('multi_record.says_first_used', /2 FASTA records/.test(r.note) && /first/.test(r.note), r.note);
    });
    await T.t('internal_stop', async () => {
      const r = await paste('MAEWYKLSTD*EGRKW');
      T.check('internal_stop.cut_at_stop', !!r.row && r.row.aa === 10 && Math.abs(parseFloat(r.row.kda) - kda('MAEWYKLSTD')) < 0.051, `main counts the 5 residues after the stop (15 aa): ${JSON.stringify(r)}`);
      T.check('internal_stop.note', /Stop \(\*\)/.test(r.note) && /5 residues/.test(r.note), r.note);
    });
    await T.t('pearson_comment', async () => {
      const r = await paste(';Pearson comment line\nMAEWYK\n');
      T.check('pearson_comment.not_residues', !!r.row && r.row.aa === 6 && !/unknown/.test(r.row.form), `main reads the comment as residues: ${JSON.stringify(r)}`);
    });
    await T.t('controls', async () => {
      let r = await paste('MAEWYK*');
      T.check('controls.trailing_stop_unchanged', !!r.row && r.row.aa === 6 && !/Stop \(\*\)/.test(r.note), JSON.stringify(r));
      r = await paste('>only record\nMAEWYK\nLSTD\n');
      T.check('controls.single_record_unchanged', !!r.row && r.row.aa === 10 && !/FASTA records/.test(r.note), JSON.stringify(r));
    });
  } finally {
    T.check('no page errors', !errs.length, errs.join(' | '));
    await close();
    T.done();
  }
})();
