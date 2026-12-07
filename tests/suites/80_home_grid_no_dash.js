// 80 home grid no dash: in the Grid view on Home a card has no column headings, so an empty Protein cell showed a
// lone "—" line on every folder card and on each project without a protein. The grid card now leaves that line out.
// The List view keeps the "—" (it sits under the Protein heading), and a protein that is set still shows in the grid.
// UI and DOM only: the text on screen.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('80_home_grid_no_dash');
  const {p, errs, close} = await open({width: 1440, height: 900}), h = H(p);
  await T.t('grid', async () => {
    await p.fill('#npProt', 'Kinase-A'); await h.newProject('With protein');
    await p.click('#homeBtn'); await p.waitForSelector('#npName', {state: 'visible'}); await p.fill('#npProt', ''); await h.newProject('No protein');
    await p.click('#homeBtn'); await h.wait(400);
    await p.click('#homeNewFolder'); await h.wait(250); await p.click('#homePromptConfirm'); await h.wait(400);
    /* visible leaf text in the cards of the project list */
    const dashes = () => p.$$eval('#projList .fcard *, #projList .pcard *', es => es.filter(e => !e.children.length && e.getClientRects().length && e.textContent.trim() === '—').length);
    const listDash = await dashes();
    await p.click('#homeViewGrid'); await h.wait(300);
    const gridDash = await dashes();
    T.check('grid_no_lone_dash', gridDash === 0, `${gridDash} lone dashes in the grid`);
    T.check('list_keeps_dash', listDash > 0, `${listDash} dashes in the list`);
    const prot = await p.$$eval('#projList .pcard', cs => cs.filter(c => c.textContent.includes('Kinase-A') && c.getClientRects().length).length);
    T.check('grid_shows_set_protein', prot >= 1, `${prot} cards show Kinase-A`);
    await p.click('#homeViewList'); await h.wait(200);
  });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
