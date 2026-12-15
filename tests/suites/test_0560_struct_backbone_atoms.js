// quick: ^protein: sequence properties and PDB structures$
// Restrict PDB and mmCIF backbone atom selection on phosphorylated/modified residues and HETATM ligands, and map DNA_RES/RNA_RES in coordinates-only mmCIF (#2437). Synthetic data, UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('test_0560_struct_backbone_atoms');
  const f8 = v => v.toFixed(3).padStart(8);

  await T.t('pdb-ptr-sidechain-p-excluded-from-trace-and-sequence', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const res = ['MET', 'LYS', 'THR', 'PTR', 'ALA', 'TYR', 'GLY'];
      const lines = [];
      let serial = 1;
      res.forEach((rn, i) => {
        const rec = rn === 'PTR' ? 'HETATM' : 'ATOM  ';
        lines.push(`${rec}${String(serial++).padStart(5)}  CA  ${rn} A${String(i + 1).padStart(4)}    ${f8(3.8 * i)}${f8(0)}${f8(0)}  1.00 20.00           C`);
        if (rn === 'PTR') {
          lines.push(`HETATM${String(serial++).padStart(5)}  P   PTR A${String(i + 1).padStart(4)}    ${f8(11.4)}${f8(5.2)}${f8(0)}  1.00 20.00           P`);
        }
      });
      lines.push('TER', 'END', '');

      await h.newProject('Phospho PDB 2437');
      await h.step('construct');
      await p.setInputFiles('#pdbFile', {
        name: 'ptr_coords_only.pdb',
        mimeType: 'chemical/x-pdb',
        buffer: Buffer.from(lines.join('\n'))
      });
      await h.wait(700);

      const nLines = await p.evaluate(() => {
        const s = document.querySelector('#projTitleCard svg.struct-thumb-svg');
        return s ? s.querySelectorAll('line').length : -1;
      });
      const seq = await p.$eval('#protSeq', e => e.value.trim());

      T.check('pdb.thumb-renders-6-ca-segments', nLines === 6, `expected 6 <line> segments, got ${nLines}`);
      T.check('pdb.protseq-not-duplicated-by-ptr-p', seq === 'MKTYAYG', `expected "MKTYAYG", got "${seq}"`);
      T.check('pdb.no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('cif-coords-only-ptr-hetatm-ligands-and-dna', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const res = ['MET', 'LYS', 'THR', 'PTR', 'ALA', 'TYR', 'GLY'];
      const atoms = [];
      let id = 1;
      res.forEach((rn, i) => {
        const grp = rn === 'PTR' ? 'HETATM' : 'ATOM';
        atoms.push(`${grp} ${id++} CA . ${rn} A 1 ${(3.8 * i).toFixed(3)} 0.000 0.000 A 1`);
        if (rn === 'PTR') atoms.push(`HETATM ${id++} P . PTR A 1 11.400 5.200 0.000 A 1`);
      });
      /* non-polymer HETATM CA ion and PO4 phosphate on chain A must not enter backbone or sequence */
      atoms.push(`HETATM ${id++} CA . CA A 2 30.000 10.000 0.000 A 1`);
      atoms.push(`HETATM ${id++} P . PO4 A 3 34.000 10.000 0.000 A 1`);
      /* coordinates-only DNA strand B mapped via DNA_RES on P atoms only */
      ['DA', 'DC', 'DG', 'DT'].forEach((nt, i) => {
        atoms.push(`ATOM ${id++} P . ${nt} B 4 0.000 12.000 ${(6.0 * i).toFixed(3)} B 1`);
      });
      const cif = [
        'data_9PTR',
        'loop_',
        '_atom_site.group_PDB',
        '_atom_site.id',
        '_atom_site.label_atom_id',
        '_atom_site.label_alt_id',
        '_atom_site.label_comp_id',
        '_atom_site.label_asym_id',
        '_atom_site.label_entity_id',
        '_atom_site.Cartn_x',
        '_atom_site.Cartn_y',
        '_atom_site.Cartn_z',
        '_atom_site.auth_asym_id',
        '_atom_site.pdbx_PDB_model_num',
        ...atoms,
        '#'
      ].join('\n') + '\n';

      await h.newProject('Phospho CIF 2437');
      await h.step('construct');
      await p.setInputFiles('#pdbFile', {
        name: 'ptr_dna_coords_only.cif',
        mimeType: 'chemical/x-cif',
        buffer: Buffer.from(cif)
      });
      await h.wait(700);

      const seq = await p.$eval('#protSeq', e => e.value.trim());
      const au = await p.$eval('#auInfo', e => e.textContent.trim());
      const m = au.match(/(\d+(?:\.\d+)?)\s*kDa/i);
      const kda = m ? +m[1] : 0;

      T.check('cif.protseq-excludes-ptr-p-and-hetatm-ions', seq === 'MKTYAYG', `expected "MKTYAYG", got "${seq}"`);
      T.check('cif.coords-only-dna-mapped-with-mass', /\b2 chains\b/.test(au) && kda >= 2.0, `auInfo="${au}"`);
      T.check('cif.no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
