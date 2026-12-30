// quick: ^markup and styles$
// quick: ^instrument: (state|shell|admin)$
// quick: ^trainer: mode and shell$
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0040_instrument_selection_and_wrap');

  await T.t('dark-mode instrument accent tokens, 1280px admin table nowrap, and trainer placeholder widths', async () => {
    const {p, errs, close} = await open({width: 1280, height: 712});
    p.setDefaultTimeout(6000);
    try {
      await p.emulateMedia({colorScheme: 'dark', media: 'screen'});
      await p.click('#homeSettings');
      await p.waitForSelector('#homeSettingsModal[open]');
      await p.click('label[for="ht-dark"]');
      await p.click('#homeSettingsClose');
      await p.waitForSelector('#homeSettingsModal:not([open])', {state: 'attached'});

      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      const tokens = await p.evaluate(() => {
        const lum = c => {
          const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
        };
        const rgba = s => {
          const m = (s || '').match(/[\d.]+/g);
          return m ? [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1] : [0, 0, 0, 0];
        };
        const contrast = (a, b) => {
          const L1 = lum(a), L2 = lum(b);
          return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100;
        };
        const main = document.querySelector('#instrument main');
        const probe = document.createElement('span');
        probe.textContent = 'Selection probe';
        probe.style.cssText = 'background:var(--accent-soft);color:var(--ink);outline:2px solid var(--accent)';
        main.appendChild(probe);
        try {
          const cs = getComputedStyle(probe);
          const mainCs = getComputedStyle(main);
          const h1 = document.querySelector('#instrument #titlebar h1');
          const selCs = h1 ? getComputedStyle(h1, '::selection') : null;
          const selBg = selCs ? rgba(selCs.backgroundColor) : [0, 0, 0, 0];
          const ink = rgba(cs.color);
          const accentSoft = rgba(cs.backgroundColor);
          const accent = rgba(cs.outlineColor);
          const pane = rgba(mainCs.backgroundColor);
          const selRatio = selBg[3] > 0 ? contrast(ink, selBg) : null;
          return {
            ink: cs.color,
            accentSoft: cs.backgroundColor,
            accent: cs.outlineColor,
            pane: mainCs.backgroundColor,
            selectionContrast: contrast(ink, accentSoft),
            pseudoSelectionContrast: selRatio,
            accentOnPaneContrast: contrast(accent, pane),
          };
        } finally {
          probe.remove();
        }
      });

      T.check('Dark Mode #instrument --ink on --accent-soft (::selection) WCAG contrast >= 4.5',
        tokens.selectionContrast >= 4.5 && (tokens.pseudoSelectionContrast === null || tokens.pseudoSelectionContrast >= 4.5),
        JSON.stringify(tokens));

      T.check('Dark Mode #instrument --accent on --pane (:focus-visible) WCAG contrast >= 3.0',
        tokens.accentOnPaneContrast >= 3.0,
        JSON.stringify(tokens));

      await p.click('#btnSwitchUser');
      await p.waitForSelector('#instrument dialog[open] #suU');
      await p.selectOption('#suU', 'admin');
      await p.selectOption('#suModule', 'admin');
      await p.click('#instrument dialog[open] .i-primary');
      await p.waitForSelector('#m-admin.i-on #admTabs');

      const inspectAdminTable = (tab, gridSel, numCols) => p.evaluate(async ({tab, gridSel, numCols}) => {
        const lineCount = node => {
          const r = document.createRange();
          r.selectNodeContents(node);
          const rects = [...r.getClientRects()].filter(b => b.width > 0.5 && b.height > 0.5);
          if (rects.length <= 1) return rects.length;
          const rows = [];
          for (const b of rects) {
            if (!rows.some(y => Math.abs(y - b.top) < 4)) rows.push(b.top);
          }
          return rows.length;
        };
        const grid = document.querySelector(gridSel);
        if (!grid) return {missing: true, tab};
        const wrappedNums = [];
        for (const tr of grid.querySelectorAll('tbody tr')) {
          for (const colIdx of numCols) {
            const td = tr.children[colIdx - 1];
            if (!td) continue;
            const lines = lineCount(td);
            if (lines > 1) wrappedNums.push({col: colIdx, text: td.textContent.trim(), lines});
          }
        }
        const dupBtns = [...grid.querySelectorAll('tbody button')].filter(b => b.textContent.includes('Duplicate'));
        const wrappedBtns = dupBtns
          .map(b => ({text: b.textContent.trim(), lines: lineCount(b)}))
          .filter(x => x.lines > 1);
        const stackedActionCells = [];
        for (const td of grid.querySelectorAll('tbody td:last-child')) {
          const btns = [...td.querySelectorAll('button')];
          if (btns.length > 1) {
            const tops = btns.map(b => b.getBoundingClientRect().top);
            if (Math.max(...tops) - Math.min(...tops) > 4) {
              stackedActionCells.push(tops.map(v => Math.round(v)));
            }
          }
        }
        return {
          rows: grid.querySelectorAll('tbody tr').length,
          dupCount: dupBtns.length,
          wrappedNums,
          wrappedBtns,
          stackedActionCells,
          docScrollW: document.documentElement.scrollWidth,
          winW: window.innerWidth,
        };
      }, {tab, gridSel, numCols});

      await p.click('#admTabs [data-tab="prot"]');
      await p.waitForSelector('#ap-prot.i-on #protGrid');
      const prot = await inspectAdminTable('prot', '#protGrid', [3, 4, 5]);
      T.check('1280px #protGrid numeric cells and Duplicate… buttons stay single-line without page overflow',
        !prot.missing &&
        prot.rows > 0 &&
        prot.dupCount > 0 &&
        prot.wrappedNums.length === 0 &&
        prot.wrappedBtns.length === 0 &&
        prot.stackedActionCells.length === 0 &&
        prot.docScrollW <= prot.winW,
        JSON.stringify(prot));

      await p.click('#admTabs [data-tab="buf"]');
      await p.waitForSelector('#ap-buf.i-on #bufGrid');
      const buf = await inspectAdminTable('buf', '#bufGrid', [2, 3, 5, 6, 7, 8, 9]);
      T.check('1280px #bufGrid numeric cells and Duplicate… buttons stay single-line without page overflow',
        !buf.missing &&
        buf.rows > 0 &&
        buf.dupCount > 0 &&
        buf.wrappedNums.length === 0 &&
        buf.wrappedBtns.length === 0 &&
        buf.stackedActionCells.length === 0 &&
        buf.docScrollW <= buf.winW,
        JSON.stringify(buf));

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      await p.click('#practice');
      await p.waitForSelector('#trainer:not([hidden])');

      const placeholders = await p.evaluate(() => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const measure = sel => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const cs = getComputedStyle(el);
          ctx.font = cs.font || `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          const textWidth = Math.round(ctx.measureText(el.placeholder || '').width * 100) / 100;
          const innerWidth = Math.round((el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 100) / 100;
          return {
            placeholder: el.placeholder,
            font: ctx.font,
            textWidth,
            innerWidth,
            fits: textWidth <= innerWidth,
          };
        };
        return {
          seed: measure('#practiceSeed'),
          assign: measure('#practiceAssignmentId'),
          docScrollW: document.documentElement.scrollWidth,
          winW: window.innerWidth,
        };
      });

      T.check('1280px #practiceSeed and #practiceAssignmentId fit full placeholder width without clipping',
        !!placeholders.seed &&
        !!placeholders.assign &&
        placeholders.seed.fits &&
        placeholders.assign.fits &&
        placeholders.docScrollW <= placeholders.winW,
        JSON.stringify(placeholders));

      T.check('no page errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
