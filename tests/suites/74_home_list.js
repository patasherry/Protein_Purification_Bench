// 74 home list: the project browser reads as one table. Folder and project rows line up with the column headings,
// each fact shows once (the date only under Modified, the protein only under Protein), the Stage column fits its text,
// and grid cards keep their progress dots inside the card. UI and DOM only: boxes and text of what is on screen.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('74_home_list'), {p, errs, close} = await open({width: 1440, height: 900}), h = H(p);

  await T.t('setup', async () => {
    await h.newProject('Alpha prep'); await p.click('#homeBtn'); await h.wait(400);
    await p.fill('#npProt', 'KPP-HL'); await h.newProject('Beta prep'); await p.click('#homeBtn'); await h.wait(400);
    await p.click('#homeNewFolder'); await h.wait(300); await p.fill('#homePromptInput', 'Gamma folder'); await p.click('#homePromptConfirm'); await h.wait(400);
    if ((await p.getAttribute('#homeViewList', 'aria-pressed')) !== 'true') { await p.click('#homeViewList'); await h.wait(200); }
  });

  await T.t('list', async () => {
    const L = await p.evaluate(() => {
      const left = (row, sel) => { const e = row.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().left) : null; };
      const hdr = document.querySelector('#projList .proj-header');
      const rows = [...document.querySelectorAll('#projList .pcard, #projList .fcard')];
      const cols = [['.ph-stage', '.col-stage'], ['.ph-status', '.col-status'], ['.ph-mod', '.col-mod']];
      return {head: cols.map(([hs]) => left(hdr, hs)), rows: rows.map(r => ({name: (r.querySelector('.pn, .fn') || {}).textContent, at: cols.map(([, cs]) => left(r, cs)),
        stage: (r.querySelector('.col-stage') || {}).textContent || '', mod: (r.querySelector('.col-mod') || {}).textContent || '', prot: (r.querySelector('.col-prot') || {}).textContent || '',
        over: (e => e ? e.scrollWidth > e.clientWidth + 1 : false)(r.querySelector('.col-stage'))}))};
    });
    T.check('rows_found', L.rows.length >= 3, JSON.stringify(L.rows.map(r => r.name)));
    T.check('columns_line_up_with_headings', L.rows.length >= 3 && L.rows.every(r => r.at.every((x, i) => x != null && Math.abs(x - L.head[i]) <= 4)), JSON.stringify(L));
    T.check('date_only_under_modified', L.rows.every(r => r.mod.trim() && !r.stage.includes(r.mod.trim()) && !/\bupdated\b/i.test(r.stage)), JSON.stringify(L.rows.map(r => [r.stage, r.mod])));
    T.check('protein_only_under_protein', L.rows.every(r => !r.prot.trim() || r.prot.trim() === '—' || !r.stage.includes(r.prot.trim())), JSON.stringify(L.rows.map(r => [r.prot, r.stage])));
    T.check('stage_text_fits', L.rows.every(r => !r.over), JSON.stringify(L.rows.map(r => [r.name, r.over])));
  });

  await T.t('grid', async () => {
    await p.click('#homeViewGrid'); await h.wait(300);
    const G = await p.evaluate(() => [...document.querySelectorAll('#projList .pcard')].map(c => { const cb = c.getBoundingClientRect();
      return {dots: [...c.querySelectorAll('.pdot')].filter(d => d.getClientRects().length).map(d => d.getBoundingClientRect()).every(d => d.left >= cb.left - 0.5 && d.right <= cb.right + 0.5), n: c.querySelectorAll('.pdot').length}; }));
    T.check('grid_dots_inside_cards', G.length >= 2 && G.every(x => x.n > 0 && x.dots), JSON.stringify(G));
    await p.click('#homeViewList'); await h.wait(200);
  });

  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
