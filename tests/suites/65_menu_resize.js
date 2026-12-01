// #1928: the side menu (#panel) can be collapsed to a thin rail or dragged between 260 and 520 px wide,
// operable by pointer and keyboard, remembered across reloads, with phone layout unchanged.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('65_menu_resize');

  await T.t('collapse-drag-persist-and-keyboard', async () => {
    const {p, errs, close} = await open({width: 1440, height: 900}), h = H(p);
    try {
      await h.newProject('Menu resize');
      await h.addRun(src('his'));
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      if (runStep) await h.step(runStep.k);
      await h.wait(250);

      const geom = () => p.evaluate(() => {
        const pn = document.querySelector('#panel');
        const st = document.querySelector('main.stage');
        const tog = document.querySelector('#panelToggle');
        const rz = document.querySelector('#panelResize');
        const vis = e => !!(e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none');
        return {
          panelW: pn ? Math.round(pn.getBoundingClientRect().width * 10) / 10 : 0,
          stageW: st ? Math.round(st.getBoundingClientRect().width * 10) / 10 : 0,
          hasToggle: vis(tog),
          hasResize: vis(rz),
          rzBox: rz ? (() => { const r = rz.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + Math.min(80, r.height / 2)}; })() : null
        };
      });

      const g0 = await geom();
      T.check('menu-resize/controls-present', g0.hasToggle && g0.hasResize, JSON.stringify(g0));
      if (!g0.hasToggle || !g0.hasResize) {
        T.check('menu-resize/collapse-narrows-panel', false, 'no #panelToggle on main');
        T.check('menu-resize/collapse-persists-reload', false, 'no #panelToggle on main');
        T.check('menu-resize/drag-widens-120px', false, 'no #panelResize on main');
        T.check('menu-resize/drag-persists-reload', false, 'no #panelResize on main');
        T.check('menu-resize/keyboard-bounds-and-toggle', false, 'no controls on main');
        return;
      }

      await p.click('#panelToggle');
      await h.wait(200);
      const gCol = await geom();
      T.check('menu-resize/collapse-narrows-panel',
        gCol.panelW > 0 && gCol.panelW < 60 && gCol.stageW - g0.stageW >= 300,
        `before=${JSON.stringify(g0)} collapsed=${JSON.stringify(gCol)}`);

      await p.reload();
      await h.wait(900);
      await p.locator('#projList .pcard').first().click();
      await h.wait(600);
      const gColReload = await geom();
      T.check('menu-resize/collapse-persists-reload',
        gColReload.panelW > 0 && gColReload.panelW < 60 && gColReload.stageW - g0.stageW >= 300,
        JSON.stringify(gColReload));

      await p.click('#panelToggle');
      await h.wait(200);
      const gBack = await geom();
      const bx = gBack.rzBox;
      await p.mouse.move(bx.x, bx.y);
      await p.mouse.down();
      await p.mouse.move(bx.x + 120, bx.y, {steps: 8});
      await p.mouse.up();
      await h.wait(200);
      const gDrag = await geom();
      T.check('menu-resize/drag-widens-120px',
        Math.abs((gDrag.panelW - gBack.panelW) - 120) <= 4,
        `back=${gBack.panelW} dragged=${gDrag.panelW}`);

      await p.reload();
      await h.wait(900);
      await p.locator('#projList .pcard').first().click();
      await h.wait(600);
      const gDragReload = await geom();
      T.check('menu-resize/drag-persists-reload',
        Math.abs((gDragReload.panelW - gBack.panelW) - 120) <= 4,
        `back=${gBack.panelW} afterReload=${gDragReload.panelW}`);

      await p.focus('#panelResize');
      await p.keyboard.press('ArrowLeft');
      await h.wait(100);
      const gLeft = await geom();
      await p.keyboard.press('Home');
      await h.wait(100);
      const gMin = await geom();
      await p.keyboard.press('End');
      await h.wait(100);
      const gMax = await geom();
      await p.focus('#panelToggle');
      await p.keyboard.press('Enter');
      await h.wait(150);
      const gKeyCol = await geom();
      await p.keyboard.press('Enter');
      await h.wait(150);
      const gKeyOpen = await geom();
      T.check('menu-resize/keyboard-bounds-and-toggle',
        gLeft.panelW < gDragReload.panelW && Math.abs(gMin.panelW - 260) <= 2 && Math.abs(gMax.panelW - 520) <= 2 && gKeyCol.panelW < 60 && Math.abs(gKeyOpen.panelW - 520) <= 2,
        JSON.stringify({left: gLeft.panelW, min: gMin.panelW, max: gMax.panelW, keyCol: gKeyCol.panelW, keyOpen: gKeyOpen.panelW}));

      T.check('menu-resize/no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('phone-unchanged', async () => {
    const {p, errs, close} = await open({width: 390, height: 844, isMobile: true}), h = H(p);
    try {
      await p.evaluate(() => {
        localStorage.setItem('hplc-fig-opt', JSON.stringify({panelHidden: true, panelW: 500}));
      });
      await p.reload();
      await h.wait(700);
      await h.newProject('Phone check');
      const m = await p.evaluate(() => {
        const pn = document.querySelector('#panel').getBoundingClientRect();
        const tog = document.querySelector('#panelToggle');
        const rz = document.querySelector('#panelResize');
        const vis = e => !!(e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none');
        return {panelW: Math.round(pn.width), vw: innerWidth, hasToggle: vis(tog), hasResize: vis(rz)};
      });
      T.check('menu-resize/phone-layout-unchanged',
        !m.hasToggle && !m.hasResize && m.panelW >= m.vw - 55,
        JSON.stringify(m));
      T.check('menu-resize/phone-no-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
  process.exit(0);
})();
