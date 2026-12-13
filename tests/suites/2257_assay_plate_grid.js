// quick: ^activity assays
// 2257 assay import: 96-well (8x12, A-H) and 384-well (16x24, A-P) plate grids, with optional layout/role mapping to blank, standard
// and sample roles (#2257). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2257_assay_plate_grid');
  const pasteGrid = async (text, withRun = true) => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      if (withRun) { await p.setInputFiles('#file', src('his')); await h.wait(1000); }
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', text); await p.click('#assayPasteGo'); await h.wait(500);
      const card = p.locator('#assayPanel .assay-card').first();
      const mode = await card.getAttribute('data-assay-mode');
      const rows = await card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(r => [...r.querySelectorAll('input,select')].map(i => i.value)));
      const blanks = await card.locator('.assay-blank-row').evaluateAll(bs => bs.map(b => [...b.querySelectorAll('input')].map(i => i.value)));
      const warns = (await card.locator('.assay-warns-wrap').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const toasts = (await h.toasts()).join(' | ');
      return {p, h, card, mode, rows, blanks, warns, toasts, errs: errs.slice(), close};
    } catch (e) { await close(); throw e; }
  };

  const makeGrid = (nRows, nCols, fn) => {
    const hdr = [''].concat(Array.from({length: nCols}, (_, c) => String(c + 1))).join(',');
    const body = Array.from({length: nRows}, (_, r) => {
      const ch = String.fromCharCode(65 + r);
      return [ch].concat(Array.from({length: nCols}, (_, c) => fn(r, c, ch + (c + 1)))).join(',');
    });
    return [hdr, ...body].join('\n');
  };

  await T.t('96-well-grid', async () => {
    const csv = makeGrid(8, 12, (r, c) => (0.1 + r * 0.01 + c * 0.001).toFixed(3));
    const r = await pasteGrid(csv);
    try {
      T.check('plate96.imports-96-rows', r.rows.length === 96, `got ${r.rows.length} rows`);
      T.check('plate96.first-last-wells', r.rows[0]?.[0] === 'A1' && r.rows[0]?.[1] === '0.1' && r.rows[95]?.[0] === 'H12' && r.rows[95]?.[1] === '0.181', JSON.stringify([r.rows[0], r.rows[95]]));
      T.check('plate96.toast-count', /Imported 96 rows/.test(r.toasts), r.toasts);
      T.check('plate96.untouched-path-warns', /96-well.*1 cm|path\s*length/i.test(r.warns), `warns="${r.warns}"`);
      const pathSel = r.card.locator('[data-path-preset="1"]');
      if ((await pathSel.count()) > 0) {
        await r.card.locator('details.assay-proto > summary').click(); await r.h.wait(100);
        await pathSel.selectOption('96well'); await r.h.wait(200);
        const warnsAfter = (await r.card.locator('.assay-warns-wrap').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
        T.check('plate96.path-preset-clears-warn', !/1 cm|path\s*length/i.test(warnsAfter), `warnsAfter="${warnsAfter}"`);
      } else {
        T.check('plate96.path-preset-clears-warn', false, 'path preset selector missing');
      }
      T.check('plate96.no-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });

  await T.t('384-well-grid', async () => {
    const csv = makeGrid(16, 24, (r, c) => (0.05 + r * 0.01 + c * 0.001).toFixed(3));
    const r = await pasteGrid(csv);
    try {
      T.check('plate384.imports-384-rows', r.rows.length === 384, `got ${r.rows.length} rows`);
      T.check('plate384.first-last-wells', r.rows[0]?.[0] === 'A1' && r.rows[383]?.[0] === 'P24', JSON.stringify([r.rows[0], r.rows[383]]));
      T.check('plate384.toast-count', /Imported 384 rows/.test(r.toasts), r.toasts);
      T.check('plate384.no-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });

  await T.t('role-mapping', async () => {
    const layout = makeGrid(8, 12, (r, c) => {
      if (r === 0 && c < 2) return 'Blank';
      if (r === 1 && c < 2) return 'Std 0.5 mM';
      if (r === 2 && c < 2) return 'Lysate';
      if (r === 3 && c < 2) return 'IMAC';
      return '-';
    });
    const data = makeGrid(8, 12, (r, c) => (0.01 + r * 0.1 + c * 0.01).toFixed(2));
    const r = await pasteGrid(`Layout\n${layout}\nData\n${data}`);
    try {
      T.check('roles.blanks-mapped', r.blanks.length === 2 && r.blanks[0][0] === '0.01' && r.blanks[1][0] === '0.02', JSON.stringify(r.blanks));
      T.check('roles.entries-grouped', r.rows.length === 3 && r.rows[0][0] === 'Std 0.5 mM' && r.rows[1][0] === 'Lysate' && r.rows[2][0] === 'IMAC', JSON.stringify(r.rows));
      T.check('roles.replicate-values', r.rows[1][1] === '0.21, 0.22' && r.rows[2][1] === '0.31, 0.32', JSON.stringify(r.rows));
      T.check('roles.no-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });

  T.done();
})();
