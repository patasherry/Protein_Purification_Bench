// quick: ^upstream steps: GenBank and the construct model$
// Multi-note SnapGene qualifier retention, colour/direction note filtering, and quoted multi-line continuation tracking in parseGenBank (#2434).

const { open, H, suite } = require('../lib/harness');

const CODON_FOR = {
  A: 'GCT', C: 'TGC', D: 'GAT', E: 'GAA', F: 'TTT',
  G: 'GGT', H: 'CAC', I: 'ATT', K: 'AAA', L: 'CTG',
  M: 'ATG', N: 'AAC', P: 'CCG', Q: 'CAG', R: 'CGT',
  S: 'TCT', T: 'ACC', V: 'GTT', W: 'TGG', Y: 'TAT'
};

const encodeAa = aaSeq => aaSeq.split('').map(a => CODON_FOR[a] || 'GCT').join('') + 'TAA';

const repeatTo = (seed, len) => {
  let out = '';
  while (out.length < len) out += seed;
  return out.slice(0, len);
};

const formatOrigin = dna => {
  const lines = ['ORIGIN'];
  for (let i = 0; i < dna.length; i += 60) {
    const chunk = dna.slice(i, i + 60).toLowerCase();
    const groups = [];
    for (let j = 0; j < chunk.length; j += 10) groups.push(chunk.slice(j, j + 10));
    lines.push(String(i + 1).padStart(9, ' ') + ' ' + groups.join(' '));
  }
  lines.push('//');
  return lines.join('\n');
};

const buildPlasmid = ({ targetQualifiers, kanQualifiers }) => {
  // 130-aa target ORF (no protease cleavage motifs, so untagged #protSeq receives full 130 residues)
  const targetAa = 'MHHHHHH' + repeatTo('GSAEKVLDTYRNPQF', 123);
  // 271-aa synthetic KanR marker ORF
  const kanAa = 'M' + repeatTo('AKLVDETYQRSGNPFHWIV', 270);

  const targetNt = encodeAa(targetAa); // 131 * 3 = 393 bp -> 101..493
  const kanNt = encodeAa(kanAa);       // 272 * 3 = 816 bp -> 801..1616

  const buf = 'A'.repeat(2000).split('');
  const writeAt = (pos1, seq) => {
    for (let i = 0; i < seq.length; i++) buf[pos1 - 1 + i] = seq[i];
  };
  writeAt(51, 'TAATACGACTCACTATAGG'); // 19-bp T7 promoter 51..69
  writeAt(101, targetNt);
  writeAt(801, kanNt);
  const fullDna = buf.join('');

  return [
    'LOCUS       pSYN2434                2000 bp    DNA     circular SYN 15-DEC-2026',
    'DEFINITION  Synthetic multi-note SnapGene expression plasmid.',
    'FEATURES             Location/Qualifiers',
    '     promoter        51..69',
    '                     /note="T7 promoter"',
    '                     /note="color: #ffffff; direction: RIGHT"',
    '     CDS             101..493',
    '                     /codon_start=1',
    ...targetQualifiers,
    `                     /translation="${targetAa}"`,
    '     CDS             801..1616',
    '                     /codon_start=1',
    ...kanQualifiers,
    `                     /translation="${kanAa}"`,
    formatOrigin(fullDna),
    ''
  ].join('\n');
};

(async () => {
  const T = suite('test_0445_genbank_multi_note');

  await T.t('snapgene_multi_note_and_wrapped_slash_product', async () => {
    const { p, errs, close } = await open();
    const h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await h.newProject('GenBank multi note');
      await h.step('construct');

      const gb1 = buildPlasmid({
        targetQualifiers: [
          '                     /note="His6-TargetDomain"',
          '                     /note="color: #993366; direction: RIGHT"',
          '                     /product="His6-TargetDomain for BL21(DE3)',
          '                     /pLysS-compatible"'
        ],
        kanQualifiers: [
          '                     /note="aph(3\')-Ia (KanR)"',
          '                     /note="color: #ccff66; direction: RIGHT"'
        ]
      });

      await p.setInputFiles('#gbFile', {
        name: 'pSYN2434_multi_note.gb',
        mimeType: 'text/plain',
        buffer: Buffer.from(gb1)
      });
      await h.wait(600);

      const protLen = await p.$eval('#protSeq', e => e.value.replace(/[^A-Za-z]/g, '').length);
      T.check(
        'protseq_selects_130aa_target_not_271aa_kanr',
        protLen === 130,
        `expected 130 residues in #protSeq, got ${protLen}`
      );

      const gbStatus = await p.$eval('#gbStatus', e => e.textContent.replace(/\s+/g, ' ').trim());
      T.check(
        'gbstatus_includes_t7_and_130_residues',
        gbStatus.includes('T7') && /\b130 residues\b/.test(gbStatus),
        `gbStatus=${JSON.stringify(gbStatus)}`
      );

      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const allTexts = boxes.texts.map(t => t.t.trim());
      const joined = allTexts.join(' | ');

      T.check(
        'exported_svg_contains_kanamycin_resistance_and_t7',
        allTexts.some(t => /kanamycin resistance/i.test(t)) &&
        allTexts.includes('T7') &&
        boxes.clipped.length === 0,
        `texts=${JSON.stringify(allTexts)}, clipped=${JSON.stringify(boxes.clipped)}`
      );

      T.check('no_page_errors_multi_note', errs.length === 0, errs.join(' | ') || joined.slice(0, 0));
    } finally {
      await close();
    }
  });

  await T.t('multiline_open_quote_slash_token_and_qtxt_all_notes', async () => {
    const { p, errs, close } = await open();
    const h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await h.newProject('GenBank wrapped quote');
      await h.step('construct');

      const gb2 = buildPlasmid({
        targetQualifiers: [
          '                     /product="Recombinant host (BL21',
          '                     /pLysS-compatible',
          '                     host) KinaseB"',
          '                     /note="direction: RIGHT; color: #993366"'
        ],
        kanQualifiers: [
          '                     /note="selection marker"',
          '                     /note="aph(3\')-Ia (KanR)"',
          '                     /note="direction: LEFT; color: #ccff66"'
        ]
      });

      await p.setInputFiles('#gbFile', {
        name: 'pSYN2434_wrapped_quote.gb',
        mimeType: 'text/plain',
        buffer: Buffer.from(gb2)
      });
      await h.wait(600);

      const protLen2 = await p.$eval('#protSeq', e => e.value.replace(/[^A-Za-z]/g, '').length);
      const boxes2 = await h.svgBoxes(await h.exportSvg());
      const texts2 = boxes2.texts.map(t => t.t.trim());

      T.check(
        'open_quote_slash_line_continues_product_and_qtxt_detects_second_note_kanr',
        protLen2 === 130 &&
        texts2.some(t => /KinaseB/.test(t)) &&
        texts2.some(t => /kanamycin resistance/i.test(t)) &&
        boxes2.clipped.length === 0,
        `protLen=${protLen2}, texts=${JSON.stringify(texts2)}, clipped=${JSON.stringify(boxes2.clipped)}`
      );

      T.check('no_page_errors_wrapped_quote', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
