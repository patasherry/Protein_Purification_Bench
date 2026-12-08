// 2029 PDB nucleic-acid chains and nucleotide masses: structFromPdb must match trimmed ' P  ' atoms,
// classify nucleic vs protein chains accurately (without misclassifying an A/C/G/T peptide), and assign
// anhydrous nucleotide formula weights so .pdb and .cif agree (#2029). UI and DOM only.
const {open, H, suite} = require('../lib/harness');

const T = suite('2029_pdb_nucleic');
const num = s => { const m = String(s == null ? '' : s).match(/(\d+(?:\.\d+)?)\s*kDa/i); return m ? +m[1] : NaN; };
const AA3 = {M:'MET', K:'LYS', V:'VAL', L:'LEU', I:'ILE', Y:'TYR', G:'GLY', S:'SER', E:'GLU', Q:'GLN', A:'ALA', C:'CYS', T:'THR'};
const AA_MASS = {A:71.0788, R:156.1875, N:114.1038, D:115.0886, C:103.1388, E:129.1155, Q:128.1307, G:57.0519, H:137.1411, I:113.1594, L:113.1594, K:128.1741, M:131.1926, F:147.1766, P:97.1167, S:87.0782, T:101.1051, W:186.2132, Y:163.1760, V:99.1326};
const protMass = s => 18.01524 + [...s].reduce((t, c) => t + AA_MASS[c], 0);
const DNA_MASS = {A:313.209, C:289.184, G:329.208, T:304.196};
const dnaMassNo5p = s => -61.965 + [...s].reduce((t, c) => t + DNA_MASS[c], 0);
const f8 = v => v.toFixed(3).padStart(8);

function makeComplex(fmt){
  const prot = 'MKKVLIVYGGGSKLEQAAKL', dnaB = 'ACGTACGTAC', dnaC = 'GTACGTACGT';
  const mA = protMass(prot), mB = dnaMassNo5p(dnaB), mC = dnaMassNo5p(dnaC);
  if (fmt === 'pdb') {
    const L = [
      'HEADER    COMPLEX                                 01-JAN-20   9DNA',
      'TITLE     SYNTHETIC PROTEIN-DNA COMPLEX',
      'EXPDTA    X-RAY DIFFRACTION',
      'REMARK   2 RESOLUTION.    2.10 ANGSTROMS.',
      `SEQRES   1 A   ${String(prot.length).padStart(2)}  ` + [...prot].slice(0, 13).map(c => AA3[c]).join(' '),
      `SEQRES   2 A   ${String(prot.length).padStart(2)}  ` + [...prot].slice(13).map(c => AA3[c]).join(' '),
      `SEQRES   1 B   ${String(dnaB.length).padStart(2)}  ` + [...dnaB].map(c => ' D' + c).join(' '),
      `SEQRES   1 C   ${String(dnaC.length).padStart(2)}  ` + [...dnaC].map(c => ' D' + c).join(' ')
    ];
    let n = 1;
    [...prot].forEach((aa, i) => L.push(`ATOM  ${String(n++).padStart(5)}  CA  ${AA3[aa]} A${String(i + 1).padStart(4)}    ${f8(i * 3.8)}${f8(0)}${f8(0)}  1.00 20.00           C`));
    // Real B-DNA lacks the 5'-terminal phosphate on residue 1 (residues 2..10 carry " P  " in cols 13-16)
    [...dnaB].slice(1).forEach((nt, idx) => {
      const i = idx + 1, a = i * 0.628;
      L.push(`ATOM  ${String(n++).padStart(5)}  P   D${nt}  B${String(i + 1).padStart(4)}    ${f8(20 + 9 * Math.cos(a))}${f8(9 * Math.sin(a))}${f8(i * 3.4)}  1.00 25.00           P`);
    });
    [...dnaC].slice(1).forEach((nt, idx) => {
      const i = idx + 1, a = i * 0.628 + Math.PI;
      L.push(`ATOM  ${String(n++).padStart(5)}  P   D${nt}  C${String(i + 1).padStart(4)}    ${f8(20 + 9 * Math.cos(a))}${f8(9 * Math.sin(a))}${f8((dnaC.length - i) * 3.4)}  1.00 25.00           P`);
    });
    L.push('END', '');
    return L.join('\n');
  }
  const atoms = [];
  let n = 1;
  [...prot].forEach((aa, i) => atoms.push(`ATOM ${n++} CA . ${AA3[aa]} A 1 ${(i * 3.8).toFixed(3)} 0.000 0.000 A 1`));
  [...dnaB].slice(1).forEach((nt, idx) => { const i = idx + 1, a = i * 0.628; atoms.push(`ATOM ${n++} P . D${nt} B 2 ${(20 + 9 * Math.cos(a)).toFixed(3)} ${(9 * Math.sin(a)).toFixed(3)} ${(i * 3.4).toFixed(3)} B 1`); });
  [...dnaC].slice(1).forEach((nt, idx) => { const i = idx + 1, a = i * 0.628 + Math.PI; atoms.push(`ATOM ${n++} P . D${nt} C 3 ${(20 + 9 * Math.cos(a)).toFixed(3)} ${(9 * Math.sin(a)).toFixed(3)} ${((dnaC.length - i) * 3.4).toFixed(3)} C 1`); });
  return [
    'data_9DNA',
    '_entry.id 9DNA',
    "_struct.title 'Synthetic protein-DNA complex'",
    "_exptl.method 'X-RAY DIFFRACTION'",
    '_refine.ls_d_res_high 2.10',
    'loop_', '_entity.id', '_entity.type', '_entity.pdbx_description', '_entity.formula_weight', '_entity.pdbx_number_of_molecules',
    `1 polymer 'Test protein' ${mA.toFixed(3)} 1`,
    `2 polymer 'DNA strand 1' ${mB.toFixed(3)} 1`,
    `3 polymer 'DNA strand 2' ${mC.toFixed(3)} 1`,
    'loop_', '_entity_poly.entity_id', '_entity_poly.type', '_entity_poly.pdbx_seq_one_letter_code_can', '_entity_poly.pdbx_strand_id',
    `1 'polypeptide(L)' ${prot} A`,
    `2 'polydeoxyribonucleotide' ${dnaB} B`,
    `3 'polydeoxyribonucleotide' ${dnaC} C`,
    'loop_', ...['group_PDB', 'id', 'label_atom_id', 'label_alt_id', 'label_comp_id', 'label_asym_id', 'label_entity_id', 'Cartn_x', 'Cartn_y', 'Cartn_z', 'auth_asym_id', 'pdbx_PDB_model_num'].map(k => '_atom_site.' + k),
    ...atoms, '#'
  ].join('\n') + '\n';
}

(async () => {
  await T.t('protein_dna_pdb_matches_cif', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Protein-DNA PDB');
      await h.step('construct');
      await p.setInputFiles('#pdbFile', {name: 'complex.pdb', mimeType: 'chemical/x-pdb', buffer: Buffer.from(makeComplex('pdb'))});
      await h.wait(600);
      const auPdb = await p.$eval('#auInfo', e => e.textContent.trim()).catch(() => '');
      const toastsPdb = (await h.toasts()).join(' | ');
      const protSeqVal = await p.$eval('#protSeq', e => e.value.replace(/\s+/g, '')).catch(() => '');
      const figSvg = await h.exportSvg();
      const figTexts = (await h.svgBoxes(figSvg)).texts.map(t => t.t).join(' | ');

      await p.setInputFiles('#pdbFile', {name: 'complex.cif', mimeType: 'chemical/x-cif', buffer: Buffer.from(makeComplex('cif'))});
      await h.wait(600);
      const auCif = await p.$eval('#auInfo', e => e.textContent.trim()).catch(() => '');

      const kdaPdb = num(auPdb), kdaCif = num(auCif);
      T.check('pdb_nucleic.three_chains_detected', /\b3 chains\b/.test(auPdb) && /\b3 chains\b/.test(toastsPdb), `auInfo="${auPdb}" toast="${toastsPdb}"`);
      T.check('pdb_nucleic.au_mass_matches_cif', Number.isFinite(kdaPdb) && Number.isFinite(kdaCif) && kdaPdb > 5.0 && Math.abs(kdaPdb - kdaCif) <= 0.1, `pdb=${auPdb} vs cif=${auCif}`);
      T.check('pdb_nucleic.protein_entity_excludes_dna', protSeqVal === 'MKKVLIVYGGGSKLEQAAKL', `protSeq="${protSeqVal}"`);
      T.check('pdb_nucleic.struct_legend_shows_all_chains', /Chain B:.*DNA/i.test(figTexts) && /Chain C:.*DNA/i.test(figTexts), figTexts);
      T.check('pdb_nucleic.no_page_errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('acgt_peptide_stays_protein', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      const pep = ['ALA', 'CYS', 'GLY', 'THR', 'ALA', 'CYS'];
      const lines = ['HEADER'.padEnd(62, ' ') + '9PEP', 'SEQRES   1 A    6  ' + pep.join(' ')].concat(
        pep.map((r, i) => `ATOM  ${String(i + 1).padStart(5)}  CA  ${r} A${String(i + 1).padStart(4)}    ${f8(i * 3.8)}${f8(0)}${f8(0)}  1.00 20.00           C`),
        ['END', '']
      );
      await h.newProject('ACGT Peptide');
      await h.step('construct');
      await p.setInputFiles('#pdbFile', {name: 'acgt_peptide.pdb', mimeType: 'chemical/x-pdb', buffer: Buffer.from(lines.join('\n'))});
      await h.wait(600);
      const seq = await p.$eval('#protSeq', e => e.value.replace(/\s+/g, '')).catch(() => '');
      T.check('pdb_nucleic.acgt_peptide_stays_protein', seq === 'ACGTAC', `got "${seq}"`);
      T.check('pdb_nucleic.acgt_no_page_errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
  process.exit(0);
})();
