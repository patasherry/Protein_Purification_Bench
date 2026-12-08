// 2200 protease amount: the cleavage step takes the volume of protease stock and its concentration, a total amount, or a ratio, and Methods and the
// figure say what was added. A project saved with only a ratio opens unchanged. UI and DOM only, synthetic runs.
const fs = require('fs'), {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2200_protease_amount');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(8000); p.on('dialog', d => d.accept());
  const put = async (sel, v) => { const l = p.locator(sel); await l.fill(String(v)); await l.dispatchEvent('change'); await h.wait(350); };
  const pick = async (sel, v) => { await p.locator(sel).selectOption(v); await h.wait(250); };
  const methods = async () => { await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400); return ((await h.methods()).match(/Tag removal.*/) || [''])[0]; };
  const cl = async () => { await h.step('cleave'); await h.wait(250); };
  const flat = s => s.replace(/ /g, ' ').replace(/\s+/g, ' ');
  const has = (id, txt, want) => T.check(id, flat(txt).includes(want), txt.slice(0, 260));
  try {
    await h.newProject('Protease amount'); await h.addRun(src('his')); await h.suggest(); await h.addRun(src('ortho')); await h.wait(500);
    await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=cleave]'); await h.wait(450);
    await put('#pr-protease', 'Ulp1');
    await T.t('volume', async () => {
      T.check('opens-on-volume', await p.locator('#pr-protVol').isVisible() && !await p.locator('#pr-ratio').isVisible());
      await put('#pr-protVol', '50'); has('volume-alone', await methods(), 'with 50 µL of Ulp1.');
      await cl(); await put('#pr-protConc', '2'); has('total-shown', await p.locator('#prProtTot').textContent(), '100 µg');
      await h.wait(300); has('methods', await methods(), 'with 50 µL of 2 mg/mL Ulp1 (100 µg)');
      const svg = await h.exportSvg(), {texts} = await h.svgBoxes(svg); has('figure', texts.map(t => t.t || t.text || t).join(' '), 'Ulp1, 50 µL at 2 mg/mL (100 µg)'); });
    await T.t('units', async () => { await cl();
      for (const [vu, cu, want] of [['mL', '', '100 mg'], ['', 'µM', '0.1 nmol'], ['mL', 'µM', '100 nmol'], ['', 'U/µL', '100 U'], ['', 'U/mL', '0.1 U'], ['mL', 'U/mL', '100 U']]) {
        await pick('#pr-protVolU', vu); await pick('#pr-protConcU', cu); has(`total ${vu || 'µL'} × ${cu || 'mg/mL'}`, await p.locator('#prProtTot').textContent(), want + ' of'); }
      await put('#pr-protVol', ''); has('stock-alone', await methods(), 'with Ulp1 from a 2 U/mL stock'); });
    await T.t('amount', async () => { await cl(); await pick('#pr-protBy', 'amt'); await put('#pr-protAmt', '10'); await pick('#pr-protAmtU', 'U');
      has('units-of', await methods(), 'with 10 U of Ulp1'); });
    await T.t('quick-fill', async () => { await cl(); await p.click('#ssQuick [data-q="0"]'); await h.wait(300);
      T.check('preset-shows-its-ratio', await p.locator('#pr-ratio').isVisible() && await p.locator('#pr-ratio').inputValue() === '1:100 (w/w)');
      await p.click('#ssQuick [data-qundo]'); await h.wait(300); T.check('undo-brings-the-amount-back', await p.locator('#pr-protAmt').isVisible()); });
    await T.t('saved', async () => {
      const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#projSave').evaluate(e => e.click())]), d = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      /* a project from before the amount fields: a ratio and none of the new keys */
      const old = o => { if (!o || typeof o !== 'object') return; if ('dialBuffer' in o && 'protease' in o) { Object.keys(o).filter(k => /^prot(By|Vol|Conc|Amt)/.test(k)).forEach(k => delete o[k]); o.ratio = '1:75'; } Object.values(o).forEach(old); };
      const load = async (n, x) => { await p.setInputFiles('#projFile', {name: n, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(x))}); await h.wait(1500); };
      await load('new.json', d); has('reopens-with-its-amount', await methods(), 'with 10 U of Ulp1');
      old(d); await load('old.json', d); has('old-project-keeps-its-ratio', await methods(), 'with Ulp1 at 1:75 (w/w)');
      await cl(); await put('#pr-ratio', ''); T.check('cleared-ratio-stays', await p.locator('#pr-ratio').isVisible()); });
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
