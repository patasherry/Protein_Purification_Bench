// Documented input formats that had no test (#1834). Every fixture is generated here, so nothing real is stored:
// .dat and .xy chromatograms, a .faa protein FASTA, .gbk and .ape plasmids, .cif/.mmcif/.ent structures and a PDB code fetched from RCSB (mocked).
const {open, H, suite} = require('../lib/harness');
const T = suite('61_formats');
const num = s => { const m = String(s == null ? '' : s).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; };
const buf = (name, text) => ({name, mimeType: 'text/plain', buffer: Buffer.from(text)});

/* one Gaussian peak: apex 5.00 mL, height 100 mAU, sigma 0.2 mL, 201 points from 0 to 10 mL */
const PTS = Array.from({length: 201}, (_, i) => { const x = i * 0.05; return [x, 100 * Math.exp(-0.5 * ((x - 5) / 0.2) ** 2)]; });
const DAT = 'Volume (ml)\tUV (mAU)\n' + PTS.map(([x, y]) => `${x.toFixed(2)}\t${y.toFixed(4)}`).join('\n') + '\n';
const XY = PTS.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(4)}`).join('\n') + '\n';

/* two plain columns load as an overlay trace on the HPLC step (as the app treats generic data), not as a run */
async function chrom(file, id) {
  const {p, errs, close} = await open(), h = H(p);
  try {
    await h.newProject('Formats ' + id);
    await h.addRun(buf(file, file.endsWith('.dat') ? DAT : XY)); await h.wait(600);
    const toasts = (await h.toasts()).join(' | ');
    T.check(`${id}/loads-as-trace`, /Loaded 1 trace/.test(toasts), toasts);
    if (id === 'dat') T.check(`${id}/units-from-header`, /mAU over 10 ml/.test(toasts), toasts);
    await h.step('hplc'); await h.wait(400);
    await p.locator('#intAuto').evaluate(el => el.click()); await h.wait(600);
    const t = await h.peakTable(), head = t[0] || [], col = re => head.findIndex(c => re.test(c));
    const rows = t.slice(1).filter(r => r.length > 3), r = rows[0] || [];
    T.check(`${id}/one-peak`, rows.length === 1, JSON.stringify(t));
    T.check(`${id}/apex-5.00`, Math.abs(num(r[col(/^(RT|Ve|Apex|Center)\b/)]) - 5) < 0.06, JSON.stringify(t));
    T.check(`${id}/height-100`, Math.abs(num(r[col(/^Height/)]) - 100) < 1, JSON.stringify(t));
    T.check(`${id}/area-50.1`, Math.abs(num(r[col(/^Area/)]) - 50.13) < 1.5, JSON.stringify(t)); // 100 * sqrt(2 pi) * 0.2
    const dl = p.waitForEvent('download'); await p.locator('#projSave').evaluate(e => e.click());
    const saved = JSON.parse(require('fs').readFileSync(await (await dl).path(), 'utf8')), tr = (saved.traces || []).find(x => !x.ex) || {};
    const n = (tr.rows || []).filter(row => Array.isArray(row) && row.length >= 2 && row.every(v => Number.isFinite(+v) && String(v).trim() !== '')).length;
    T.check(`${id}/all-201-points-kept`, n === 201, `numeric rows ${n} of ${(tr.rows || []).length}`);
    T.check(`${id}/no-errors`, !errs.length, errs.join(' | '));
  } finally { await close(); }
}

/* GenBank text: a 120 aa ORF (ATG + 119 codons, then TAA) after a T7 promoter */
const ORF = 'ATG' + 'GCTGAAAAA'.repeat(39) + 'GGT' + 'CAT'.repeat(1) + 'TAA';
const fill = n => 'TTAGC'.repeat(Math.ceil(n / 5)).slice(0, n);
const PLASMID = fill(40) + 'TAATACGACTCACTATAGG' + fill(40) + 'AAGGAGATATACAT' + ORF + fill(300);
const gbText = name => {
  const s = PLASMID.toLowerCase(), o = PLASMID.indexOf('ATG' + 'GCTGAA') + 1;
  const lines = []; for (let i = 0; i < s.length; i += 60) lines.push(String(i + 1).padStart(9) + ' ' + s.slice(i, i + 60).match(/.{1,10}/g).join(' '));
  return [`LOCUS       ${name.padEnd(16)} ${s.length} bp    DNA     circular SYN 01-JAN-2000`, 'DEFINITION  Synthetic test plasmid.', 'FEATURES             Location/Qualifiers',
    '     promoter        41..59', '                     /label="T7 promoter"', `     CDS             ${o}..${o + ORF.length - 1}`, '                     /label="testORF"', 'ORIGIN', ...lines, '//'].join('\n') + '\n';
};

/* mmCIF: one protein entity (12,000 Da, 2 copies) and water, which the asymmetric-unit mass leaves out: 24.0 kDa */
const SEQ = 'MAGWYLKE';
const atoms = ['A', 'B'].flatMap((c, ci) => [...SEQ].map((aa, i) => {
  const n3 = {M: 'MET', A: 'ALA', G: 'GLY', W: 'TRP', Y: 'TYR', L: 'LEU', K: 'LYS', E: 'GLU'}[aa];
  return `ATOM ${ci * 8 + i + 1} CA . ${n3} ${c} 1 ${(i * 3.8).toFixed(3)} ${(ci * 10).toFixed(3)} 0.000 ${c} 1`;
}));
const CIF = ['data_9XYZ', '_entry.id 9XYZ', "_struct.title 'Synthetic test structure'",
  'loop_', '_entity.id', '_entity.type', '_entity.pdbx_description', '_entity.formula_weight', '_entity.pdbx_number_of_molecules',
  "1 polymer 'Test protein' 12000.000 2", "2 water water 18.015 50",
  'loop_', '_entity_poly.entity_id', '_entity_poly.type', '_entity_poly.pdbx_seq_one_letter_code_can', '_entity_poly.pdbx_strand_id', `1 'polypeptide(L)' ${SEQ} A,B`,
  'loop_', ...['group_PDB', 'id', 'label_atom_id', 'label_alt_id', 'label_comp_id', 'label_asym_id', 'label_entity_id', 'Cartn_x', 'Cartn_y', 'Cartn_z', 'auth_asym_id', 'pdbx_PDB_model_num'].map(k => '_atom_site.' + k),
  ...atoms, '#'].join('\n') + '\n';
const atomCa = (n, res, seq, x) => 'ATOM  ' + String(n).padStart(5) + '  CA  ' + res.padStart(3) + ' A' + String(seq).padStart(4) + '    ' + x.toFixed(3).padStart(8) + '   0.000   0.000  1.00 20.00           C';
const ENT = ['HEADER'.padEnd(62, ' ') + '2DEF', 'SEQRES   1 A    4  MET TRP TYR LYS', atomCa(1, 'MET', 1, 0), atomCa(2, 'TRP', 2, 3.8), atomCa(3, 'TYR', 3, 7.6), atomCa(4, 'LYS', 4, 11.4), 'END'].join('\n') + '\n';

(async () => {
  await T.t('chrom-dat', () => chrom('synthetic_peak.dat', 'dat'));
  await T.t('chrom-xy', () => chrom('synthetic_peak.xy', 'xy'));

  await T.t('protein-faa', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Formats faa');
      await p.setInputFiles('#file', buf('test_protein.faa', '>sp|TEST1| synthetic protein\nMSKGEELFTG\nVVPILVELDG\n>second record\nMWWWWWWWWW\n')); await h.wait(800);
      const seq = await p.$eval('#protSeq', e => e.value.replace(/\s/g, ''));
      T.check('faa/first-record-sequence', seq === 'MSKGEELFTGVVPILVELDG', seq);
      const toasts = (await h.toasts()).join(' | ');
      T.check('faa/toast-length-and-records', /20 aa/.test(toasts) && /first of 2/i.test(toasts), toasts);
      T.check('faa/no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  for (const name of ['test_plasmid.gbk', 'test_plasmid.ape']) await T.t('plasmid-' + name.split('.').pop(), async () => {
    const id = name.split('.').pop(), {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Formats ' + id);
      await p.click('#tl [data-step=construct]'); await h.wait(300);
      await p.setInputFiles('#gbFile', buf(name, gbText('pTEST'))); await h.wait(1000);
      const st = await p.$eval('#gbStatus', e => e.textContent.replace(/ /g, ' ').trim()).catch(() => '');
      T.check(`${id}/orf-120-residues`, /ORF 120 residues/.test(st), st);
      T.check(`${id}/length-read`, st.includes(PLASMID.length.toLocaleString('en-US') + ' bp'), st);
      T.check(`${id}/no-errors`, !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  for (const [name, text, mass, seq] of [['9xyz.cif', CIF, '24.0', SEQ], ['9xyz.mmcif', CIF, '24.0', SEQ], ['pdb2def.ent', ENT, null, 'MWYK']]) await T.t('structure-' + name.split('.').pop(), async () => {
    const id = name.split('.').pop(), {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Formats ' + id);
      await p.setInputFiles('#pdbFile', buf(name, text)); await h.wait(800);
      const toasts = (await h.toasts()).join(' | ');
      T.check(`${id}/loaded-toast`, /Loaded (9XYZ|2DEF)/.test(toasts) && (!mass || toasts.includes(`asymmetric unit ${mass} kDa`)), toasts);
      if (mass) T.check(`${id}/two-chains`, /2 chains/.test(toasts), toasts);
      T.check(`${id}/sequence-from-structure`, (await p.$eval('#protSeq', e => e.value.replace(/\s/g, ''))) === seq, await p.$eval('#protSeq', e => e.value));
      T.check(`${id}/no-errors`, !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('rcsb-fetch', async () => {
    const {p, errs, close} = await open(), h = H(p); let asked = '';
    try {
      await p.context().route('https://files.rcsb.org/**', r => { asked = r.request().url(); r.fulfill({status: 200, contentType: 'text/plain', headers: {'access-control-allow-origin': '*'}, body: CIF}); });
      await h.newProject('Formats rcsb');
      await p.$eval('#pdbCode', e => { e.value = '9xyz'; }); await p.$eval('#pdbGet', e => e.click()); await h.wait(1000);
      T.check('rcsb/requests-cif-by-code', asked === 'https://files.rcsb.org/download/9XYZ.cif', asked);
      const toasts = (await h.toasts()).join(' | ');
      T.check('rcsb/loaded-with-mass', /Loaded 9XYZ: 2 chains, asymmetric unit 24\.0 kDa/.test(toasts), toasts);
      T.check('rcsb/sequence-from-structure', (await p.$eval('#protSeq', e => e.value.replace(/\s/g, ''))) === SEQ, await p.$eval('#protSeq', e => e.value));
      T.check('rcsb/no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done(); process.exit(0);
})();
