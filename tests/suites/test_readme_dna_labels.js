// quick: ^markup and styles$
// baseline: fresh
// Verify README GenBank file extension claims against #gbFile loading, "Add run" button label, and Add now (optional) list (#2463).
const {spawnSync} = require('child_process');
const {open, H, suite, APP, ROOT, RES, path, fs, src} = require('../lib/harness');

(async () => {
  const T = suite('test_readme_dna_labels');
  const repo = path.join(ROOT, '..');
  const appDir = path.dirname(path.resolve(APP));
  const isBase = path.resolve(APP) === path.join(RES, 'base.html');
  const baseRef = process.env.BASE && !fs.existsSync(process.env.BASE) ? process.env.BASE : 'origin/main';

  const readDoc = rel => {
    if (isBase) {
      const r = spawnSync('git', ['-C', repo, 'show', `${baseRef}:${rel}`], {encoding: 'utf8', maxBuffer: 1 << 24});
      return r.status === 0 ? r.stdout : null;
    }
    const f = path.join(fs.existsSync(path.join(appDir, 'README.md')) ? appDir : repo, rel);
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  };

  const {p, errs, close} = await open(), h = H(p);
  try {
    const readme = readDoc('README.md') || '';

    await T.t('readme_add_now_and_add_run_labels', async () => {
      if (!(await p.locator('#npAdd-assay').isVisible())) {
        const sm = p.locator('#npSteps > summary');
        if (await sm.count()) await sm.click();
        await h.wait(150);
      }
      const assayLabel = await p.$eval('#npAdd-assay', el => (el.closest('label') ? el.closest('label').textContent.trim() : ''));
      const addNowPara = (readme.split('\n').find(l => l.includes('**Add now (optional)**')) || '');

      T.check(
        'readme_add_now_includes_enzyme_activity',
        assayLabel.toLowerCase() === 'enzyme activity' &&
          addNowPara.toLowerCase().includes(assayLabel.toLowerCase()),
        JSON.stringify({assayLabel, addNowPara})
      );

      await h.newProject('README GenBank Exts');
      const addBtnTxt = (await p.locator('#tl [data-addmenu]').innerText()).trim();
      T.check(
        'readme_names_add_run_not_add_a_step',
        addBtnTxt === 'Add run' &&
          readme.includes('**"Add run"**') &&
          !readme.includes('**Add a step**'),
        JSON.stringify({addBtnTxt, hasAddRun: readme.includes('**"Add run"**'), hasAddAStep: readme.includes('**Add a step**')})
      );
    });

    await T.t('readme_genbank_extensions_load_directly', async () => {
      const dropMatch = readme.match(/Dropping a GenBank file \(([^)]+)\)/);
      const listMatch = readme.match(/GenBank and plasmid files \(([^)]+)\)/);
      const dropExts = dropMatch ? [...dropMatch[1].matchAll(/`(\.[a-z0-9]+)`/gi)].map(m => m[1].toLowerCase()) : [];
      const listExts = listMatch ? [...listMatch[1].matchAll(/`(\.[a-z0-9]+)`/gi)].map(m => m[1].toLowerCase()) : [];
      const claimedExts = [...new Set([...dropExts, ...listExts])];

      await h.step('construct');
      const gbBuf = fs.readFileSync(src('gb'));
      const refused = [];
      for (const ext of claimedExts) {
        await p.evaluate(() => { document.querySelectorAll('#toast .pill').forEach(e => e.remove()); });
        const tmpFile = path.join(RES, 'readme_claim_plasmid' + ext);
        fs.writeFileSync(tmpFile, gbBuf);
        await p.setInputFiles('#gbFile', tmpFile);
        await h.wait(450);
        const toasts = await h.toasts();
        if (toasts.some(t => /SnapGene file|Could not read/i.test(t)) || !toasts.some(t => /^Loaded /i.test(t))) {
          refused.push({ext, toasts});
        }
      }

      T.check(
        'every_claimed_genbank_extension_loads_without_refusal',
        dropExts.length >= 3 && listExts.length >= 3 && refused.length === 0,
        JSON.stringify({dropExts, listExts, refused})
      );

      T.check(
        'readme_notes_snapgene_dna_not_read_directly',
        /SnapGene[^\n]*`\.dna`[^\n]*not read directly[^\n]*export[^\n]*GenBank\s*\(`\.gb`\)/i.test(readme),
        'README states SnapGene binary .dna files are not read directly and should be exported as GenBank (.gb) first'
      );
    });

    T.check('no_page_errors', errs.length === 0, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
