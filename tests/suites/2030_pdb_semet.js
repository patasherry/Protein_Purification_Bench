// 2030 selenomethionine: a HETATM MSE between ATOM residues stays in the PDB Cα trace, so the structure thumbnail draws one continuous
// trace (6 Cα-Cα bonds for 7 residues, 3.8 Å apart) instead of breaking at the SeMet (#2030). Synthetic PDB. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2030_pdb_semet');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  try {
    const res = ['MET', 'LYS', 'THR', 'MSE', 'ALA', 'TYR', 'GLY'], f8 = v => v.toFixed(3).padStart(8);
    const lines = ['SEQRES   1 A    7  MET LYS THR MSE ALA TYR GLY'].concat(res.map((r, i) => `${r === 'MSE' ? 'HETATM' : 'ATOM  '}${String(i + 1).padStart(5)}  CA  ${r} A${String(i + 1).padStart(4)}    ${f8(3.8*i)}${f8(0)}${f8(0)}  1.00 20.00           C`), ['TER', 'END', '']);
    await h.newProject('SeMet trace'); await h.step('construct');
    await p.setInputFiles('#pdbFile', {name: 'semet.pdb', mimeType: 'chemical/x-pdb', buffer: Buffer.from(lines.join('\n'))}); await h.wait(800);
    const n = await p.evaluate(() => { const s = document.querySelector('#projTitleCard svg.struct-thumb-svg'); return s ? s.querySelectorAll('line').length : -1; });
    T.check('semet.continuous-trace', n === 6, `Cα bonds drawn: ${n}, expected 6`);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
