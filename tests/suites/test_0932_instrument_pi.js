// quick: ^instrument: (admin|structure|chemistry)$
// quick: ^protein: sequence properties
const {open, H, suite} = require('../lib/harness');

function syntheticCif(res3List) {
  const lines = [
    'data_syn_pi',
    'loop_',
    '_atom_site.group_PDB',
    '_atom_site.type_symbol',
    '_atom_site.label_atom_id',
    '_atom_site.label_comp_id',
    '_atom_site.label_asym_id',
    '_atom_site.label_seq_id',
    '_atom_site.Cartn_x',
    '_atom_site.Cartn_y',
    '_atom_site.Cartn_z',
    '_atom_site.B_iso_or_equiv',
  ];
  res3List.forEach((comp, i) => {
    lines.push(`ATOM C CA ${comp} A ${i + 1} ${(i * 3.8).toFixed(2)} 0.00 0.00 20.00`);
  });
  return lines.join('\n') + '\n';
}

(async () => {
  const T = suite('test_0932_instrument_pi');

  await T.t('instrument sequence and structure pI match Bench residue-specific terminal pKa rule', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    const h = H(p);
    try {
      // (a) Bench: record theoretical pI in #protTable .prot-pi-cell
      await h.newProject('pI');
      const benchCases = [
        ['MHERA', '6.50'],
        ['MHHHHHHE', '6.56'],
        ['MKTAYIAKQRQISFVKSHFSRQ', '11.17'],
        ['MHHHHHHHHE', '6.69'],
      ];
      const benchPi = {};
      const protInput = p.locator('#protSeq');
      for (const [seq, exp] of benchCases) {
        await protInput.fill(seq);
        await protInput.dispatchEvent('input');
        await protInput.dispatchEvent('change');
        await p.waitForFunction(
          s => document.querySelector('#protTable .prot-pi-cell')?.getAttribute('data-seq') === s,
          seq, {timeout: 5000}
        );
        const txt = ((await p.locator('#protTable .prot-pi-cell').first().textContent()) || '').trim();
        benchPi[seq] = txt;
        T.check(`bench-pi-${seq}`, txt === exp, `Expected Bench pI "${exp}" for ${seq}, got "${txt}"`);
      }

      // (b) Return home, open simulated instrument, switch to Lab administrator in Administration -> Protein Library
      await p.click('#homeBtn');
      await p.waitForSelector('#homeInstrument:visible');
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      await p.locator('#modules [data-mod="admin"]').click();
      await p.waitForSelector('#m-admin.i-on');
      await p.locator('#admTabs [data-tab="prot"]').click();
      await p.waitForSelector('#ap-prot.i-on');

      await p.click('#btnSwitchUser');
      await p.waitForSelector('dialog[open] #suU');
      await p.selectOption('#suU', 'admin');
      await p.locator('dialog[open] button', {hasText: /^Log in$/}).click();

      const newProtBtn = p.locator('#ap-prot button', {hasText: 'New protein, properties typed in…'});
      const newProtEnabled = await newProtBtn.isEnabled();
      T.check('admin-new-protein-btn-enabled', newProtEnabled, `enabled=${newProtEnabled}`);
      await newProtBtn.click();
      await p.waitForSelector('dialog#proteinProperties[open]');

      // (c) Sequence reader in #proteinProperties
      const seqCases = [
        ['MHERA', '6.5', '6.50'],
        ['MHHHHHHE', '6.56', '6.56'],
        ['MKTAYIAKQRQISFVKSHFSRQ', '11.17', '11.17'],
      ];
      const instPi = {};
      const readBtn = p.locator('dialog#proteinProperties button', {hasText: /^Read the sequence$/});
      for (const [seq, expInput, expFmt] of seqCases) {
        await p.fill('#instProtSeq', seq);
        await readBtn.click();
        const piVal = await p.locator('dialog#proteinProperties #protPi').inputValue();
        const mutedInfo = await readBtn.evaluate(b => {
          const tb = b.parentElement;
          const next = tb ? tb.nextElementSibling : null;
          return {
            inToolbar: !!(tb && tb.classList.contains('toolbar')),
            isMuted: !!(next && next.classList.contains('muted')),
            text: next ? (next.textContent || '').trim() : '',
          };
        });
        instPi[seq] = Number(piVal).toFixed(2);
        T.check(`instrument-protPi-${seq}`, piVal === expInput,
          `Expected #protPi value "${expInput}" for ${seq}, got "${piVal}"`);
        T.check(`instrument-seqReader-muted-${seq}`,
          mutedInfo.inToolbar && mutedInfo.isMuted && mutedInfo.text.includes(`pI ${expFmt}`),
          JSON.stringify(mutedInfo));
      }

      // (d) Instrument and Bench pI values agree to two decimals
      for (const seq of ['MHERA', 'MHHHHHHE', 'MKTAYIAKQRQISFVKSHFSRQ']) {
        T.check(`pi-parity-2dp-${seq}`,
          instPi[seq] === benchPi[seq],
          `instrument=${instPi[seq]} vs bench=${benchPi[seq]}`);
      }

      // Also verify structureReader (analyseStructure -> pbSeqCharge with PK_NT / PK_CT) on synthetic 10-aa MHHHHHHHHE
      const cifText = syntheticCif(['MET', 'HIS', 'HIS', 'HIS', 'HIS', 'HIS', 'HIS', 'HIS', 'HIS', 'GLU']);
      await p.setInputFiles('dialog#proteinProperties #protStructFile', {
        name: 'synthetic_mhhhhhhhhe.cif',
        mimeType: 'chemical/x-mmcif',
        buffer: Buffer.from(cifText, 'utf8'),
      });
      await p.waitForFunction(
        () => (document.querySelector('#protStructReport')?.textContent || '').includes('From the sequence:'),
        null, {timeout: 5000}
      );
      const structReport = (await p.locator('#protStructReport').textContent()) || '';
      T.check('instrument-structReader-report-MHHHHHHHHE',
        structReport.includes('pI 6.69'),
        `Expected "pI 6.69" in #protStructReport, got: ${structReport}`);

      const useStructBtn = p.locator('dialog#proteinProperties button', {hasText: /^Use these properties$/});
      await useStructBtn.click();
      const structPiVal = await p.locator('dialog#proteinProperties #protPi').inputValue();
      T.check('instrument-structReader-parity-MHHHHHHHHE',
        structPiVal === '6.69' && Number(structPiVal).toFixed(2) === benchPi['MHHHHHHHHE'],
        `struct #protPi="${structPiVal}" vs bench="${benchPi['MHHHHHHHHE']}"`);

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  process.exit(T.done() ? 0 : 1);
})();
