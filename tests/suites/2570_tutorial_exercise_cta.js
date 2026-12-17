// quick: ^tutorial
// #2570: the fill-in fold exercise added by #2554 was unreachable. On main it starts 1650 px down a 2936 px page at
// 1500 x 1000, inside #tutLabHost behind the NanoDrop spectrum and the ten-column purification table, and nothing above
// it says it exists. These checks are about reaching it, not about it being present (2553 covers that): a task call-out
// in view without scrolling when the module opens, a button that scrolls the exercise into view AND moves keyboard focus
// into the first blank cell, an exercise heading of its own above #tutFoldTable, wording that changes once both cells are
// right, and a marker in the contents list. Geometry is measured from getBoundingClientRect and the look from computed
// style, never from how the markup is spelled.
const {open, suite} = require('../lib/harness');

const CTA = '#tutTaskCta', GO = '#tutTaskGo', INP = '#tutFoldTable input[data-fold]';
const openTut = async p => {
  await p.locator('#homeTutorial').click({timeout: 5000});
  await p.locator('#tutorial').waitFor({state: 'visible', timeout: 5000});
};
const toMod = async (p, i) => {
  await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000});
  await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"][aria-current="step"]`).waitFor({state: 'attached', timeout: 3000});
};
/* the module that owns the exercise, read off the page rather than written here as a number: the contents entry that
   carries the exercise marker. On main no entry carries one, so this returns -1 and the checks below fail there. */
const exMod = p => p.evaluate(() => {
  const b = [...document.querySelectorAll('#tutList .tut-nav-btn')].find(x => (x.querySelector('.tut-nav-task') || {}).textContent);
  return b ? +b.dataset.mod : -1;
});
/* the module that draws #tutFoldTable, found by opening each in turn. The fallback for a build whose contents list marks
   nothing, so every check below reports what is missing there instead of timing out on a module never opened. */
const foldMod = async p => { const n = await p.locator('#tutList .tut-nav-btn').count();
  for (let k = 0; k < n; k++) { await toMod(p, k); if (await p.locator('#tutFoldTable').count()) return k; }
  return -1; };
/* open the tutorial and go to whichever module owns the exercise */
const goEx = async p => { await openTut(p); const i = await exMod(p); if (i >= 0) { await toMod(p, i); return i; } return foldMod(p); };
const box = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
  return {top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), vh: window.innerHeight, vw: window.innerWidth, scrollY: Math.round(window.scrollY)}; }, sel);
const inView = b => !!b && b.h > 20 && b.top >= 0 && b.bottom <= b.vh && b.left >= 0 && b.right <= b.vw;
const solve = async p => {
  await p.locator('#tutFoldTable input[data-fold="0"]').fill('3.39', {timeout: 3000});
  await p.locator('#tutFoldTable input[data-fold="1"]').fill('3.39', {timeout: 3000});
  await p.locator('#tutFoldCheck').click({timeout: 3000});
  await p.locator('#tutFoldDone').waitFor({state: 'visible', timeout: 3000});
};

(async () => {
  const T = suite('2570_tutorial_exercise_cta'); const errs = [];

  /* 1280 x 800 is the desktop the brief names, and the height is a real laptop's, not the harness default 1000 */
  await T.t('call-out-is-in-view-when-the-module-opens', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await openTut(s.p);
      const marked = await exMod(s.p);
      T.check('one contents entry is marked as carrying an exercise', marked >= 0, `data-mod=${marked}`);
      const mi = marked >= 0 ? (await toMod(s.p, marked), marked) : await foldMod(s.p);
      await s.p.locator('#tutFoldTable').waitFor({state: 'attached', timeout: 8000});
      const sy = await s.p.evaluate(() => Math.round(window.scrollY));
      T.check('the module opens unscrolled', sy === 0, `scrollY=${sy}`);
      const c = await box(s.p, CTA);
      T.check('the task call-out is wholly inside the 1280 x 800 viewport with no scrolling', inView(c), JSON.stringify(c));
      const ex = await box(s.p, '#tutFoldTable');
      T.check('the exercise itself is still far below the fold, which is what the call-out is for', !!c && ex.top > c.bottom + 500, JSON.stringify({cta: c && c.bottom, table: ex.top}));
      const order = await s.p.evaluate(() => { const st = document.getElementById('tutStage'), k = [...st.children];
        return {cta: k.findIndex(x => x.id === 'tutTaskCta'), tldr: k.findIndex(x => x.classList.contains('tut-tldr')), body: k.findIndex(x => x.classList.contains('tut-body'))}; });
      /* measured, not asserted from the markup: where the call-out ends up on the page is the whole point */
      T.check('it sits above the module body, under the Main Point box', order.cta > order.tldr && order.cta < order.body && order.cta >= 0, JSON.stringify(order));
      const txt = (await s.p.locator(CTA).innerText({timeout: 3000}).catch(() => '')).replace(/\s+/g, ' ').trim();
      T.check('it says in plain words what the task is', /fold purification/i.test(txt) && /(exercise|fill)/i.test(txt), txt.slice(0, 140));
      const btxt = (await s.p.locator(GO).innerText({timeout: 3000}).catch(() => '')).trim();
      T.check('it carries a button that offers to take the student there', /exercise/i.test(btxt), btxt);
      const gb = await box(s.p, GO);
      T.check('the button clears the 24 x 24 px touch floor and is inside the viewport', !!gb && gb.w >= 24 && gb.h >= 24 && inView(gb), JSON.stringify(gb));
      if (s.errs.length) T.check('no page errors', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  /* the point of the whole issue: the button has to land the student on the exercise, for a keyboard user too */
  await T.t('the-button-lands-on-the-exercise', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await goEx(s.p);
      await s.p.locator('#tutFoldTable').waitFor({state: 'attached', timeout: 8000});
      const before = await box(s.p, INP);
      T.check('the first blank cell starts outside the viewport', !inView(before), JSON.stringify(before));
      await s.p.locator(GO).click({timeout: 3000});
      /* smooth scrolling is animated, so wait for it to settle rather than measuring mid-flight */
      const landed = await s.p.waitForFunction(() => { const i = document.querySelector('#tutFoldTable input[data-fold]'); if (!i) return false;
        const r = i.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }, null, {timeout: 8000, polling: 100}).then(() => true, () => false);
      const after = await box(s.p, INP);
      T.check('activating it puts the first fold input inside the viewport', landed && inView(after), JSON.stringify(after));
      const act = await s.p.evaluate(() => { const a = document.activeElement; return {tag: a ? a.tagName : '', fold: a ? a.getAttribute('data-fold') : null, isFirst: a === document.querySelector('#tutFoldTable input[data-fold]')}; });
      T.check('the first fold input is document.activeElement, so a keyboard user arrives too', act.isFirst && act.fold === '0', JSON.stringify(act));
      await s.p.keyboard.type('3.39');
      T.check('typing straight away goes into that cell, with no further clicking', (await s.p.locator('#tutFoldTable input[data-fold="0"]').inputValue({timeout: 3000})) === '3.39');
      const said = (await s.p.locator('#tutLive').innerText({timeout: 3000}).catch(() => '')).replace(/\s+/g, ' ').trim();
      T.check('the move is announced in the tutorial\'s one live region', /exercise/i.test(said) && /focus/i.test(said), said.slice(0, 140));
      T.check('no second live region was added', await s.p.locator('#tutorial [aria-live]').count() === 1, `count=${await s.p.locator('#tutorial [aria-live]').count()}`);
      if (s.errs.length) T.check('no page errors on the jump', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  await T.t('reduced-motion-jumps-instead-of-animating', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await s.p.emulateMedia({reducedMotion: 'reduce'});
      await goEx(s.p);
      await s.p.locator('#tutFoldTable').waitFor({state: 'attached', timeout: 8000});
      await s.p.locator(GO).click({timeout: 3000});
      /* no waiting: with prefers-reduced-motion the scroll is a jump, so the cell is already in place */
      const i = await box(s.p, INP);
      T.check('with prefers-reduced-motion the cell is in the viewport the moment the button is released', inView(i), JSON.stringify(i));
      T.check('and it has focus', await s.p.evaluate(() => document.activeElement === document.querySelector('#tutFoldTable input[data-fold]')));
    } finally { await s.close(); }
  });

  await T.t('heading-of-its-own-above-the-exercise-table', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await goEx(s.p);
      await s.p.locator('#tutFoldTable').waitFor({state: 'attached', timeout: 8000});
      const r = await s.p.evaluate(() => {
        const t = document.getElementById('tutFoldTable'), wrap = t.closest('.tut-table-wrap'), lab = document.getElementById('tutLabHost');
        const tb = wrap.getBoundingClientRect();
        /* the nearest heading above the table, whatever it is called: the element with a heading tag that ends closest
           above the table's wrapper and shares its column */
        const heads = [...lab.querySelectorAll('h2,h3,h4,h5,h6')].map(h => ({h, b: h.getBoundingClientRect()}))
          .filter(x => x.b.bottom <= tb.top + 1 && x.b.width > 50).sort((a, b) => b.b.bottom - a.b.bottom);
        const n = heads[0];
        if (!n) return {found: false};
        const nb = n.b, blockEl = n.h.closest('.tut-lab-head') || n.h;
        const bb = blockEl.getBoundingClientRect();
        return {found: true, text: n.h.innerText.replace(/\s+/g, ' ').trim(), gap: Math.round(tb.top - bb.bottom),
          insideLab: lab.contains(n.h), sameColumn: Math.abs(nb.left - tb.left) < 30,
          between: [...lab.querySelectorAll('table, svg, .tut-slider-row')].filter(e => { const b = e.getBoundingClientRect(); return b.top >= nb.bottom && b.bottom <= tb.top; }).length};
      });
      T.check('a heading sits immediately above the exercise table, inside the lab', r.found && r.insideLab && r.sameColumn && r.gap >= 0 && r.gap < 40, JSON.stringify(r));
      T.check('nothing else is drawn between that heading and the table', r.found && r.between === 0, JSON.stringify(r));
      T.check('the heading names it as an exercise, so it does not read as a third table of numbers', r.found && /exercise|your turn/i.test(r.text), r.text);
      if (s.errs.length) T.check('no page errors', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  await T.t('only-the-module-that-owns-the-exercise-has-it', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await openTut(s.p);
      const mi = await exMod(s.p), n = await s.p.locator('#tutList .tut-nav-btn').count();
      const seen = [];
      for (let i = 0; i < n; i++) {
        await toMod(s.p, i);
        seen.push(await s.p.locator(CTA).count());
      }
      T.check('exactly one module shows the task call-out', seen.filter(x => x > 0).length === 1, JSON.stringify(seen));
      T.check('it is the module whose lab draws the exercise, the one holding #tutFoldTable', seen[mi] === 1 && (await toMod(s.p, mi), await s.p.locator('#tutFoldTable').count()) === 1, `exMod=${mi} seen=${JSON.stringify(seen)}`);
      /* #2560: before the exercise is solved exactly one button on the module opens the example project. The task
         call-out is a jump inside the page, not a ninth way in, so that count must not have moved. */
      const ways = await s.p.evaluate(() => [...document.querySelectorAll('#tutStage button[data-tut-app]')].filter(b => b.offsetParent !== null).length);
      T.check('the call-out did not add a second way into the app', ways === 1, `ways=${ways}`);
      if (s.errs.length) T.check('no page errors', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  await T.t('wording-and-look-follow-the-cells', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await goEx(s.p);
      await s.p.locator('#tutFoldTable').waitFor({state: 'attached', timeout: 8000});
      const read = () => s.p.evaluate(() => { const c = document.getElementById('tutTaskCta'), b = document.getElementById('tutTaskGo');
        return {txt: c.innerText.replace(/\s+/g, ' ').trim(), btn: b.textContent.trim(), border: getComputedStyle(c).borderTopColor, btnBg: getComputedStyle(b).backgroundColor}; });
      const todo = await read();
      T.check('while the cells are blank it prompts', /(fill|work out|carries the one exercise)/i.test(todo.txt) && !/already/i.test(todo.txt), todo.txt.slice(0, 140));
      await solve(s.p);
      /* .btn animates background-color, so getComputedStyle right after the class changes still reads the old colour */
      await s.p.waitForFunction(bg => getComputedStyle(document.getElementById('tutTaskGo')).backgroundColor !== bg, todo.btnBg, {timeout: 2000, polling: 50}).catch(() => {});
      const done = await read();
      T.check('once both cells are right the wording changes', done.txt !== todo.txt && done.btn !== todo.btn, JSON.stringify({before: todo.txt.slice(0, 80), after: done.txt.slice(0, 80)}));
      T.check('and it reads as done rather than still asking', /already|both are right/i.test(done.txt), done.txt.slice(0, 140));
      T.check('the done state is shown, not only written', done.border !== todo.border, JSON.stringify({todo: todo.border, done: done.border}));
      T.check('the button stops being the primary call to action once there is nothing to do', done.btnBg !== todo.btnBg, JSON.stringify({todo: todo.btnBg, done: done.btnBg}));
      T.check('it still offers the way back to the exercise', /exercise/i.test(done.btn), done.btn);
      /* it must not claim a completion that is not there: a wrong number puts it back to prompting */
      await s.p.locator('#tutFoldTable input[data-fold="0"]').fill('9.9', {timeout: 3000});
      const back = await read();
      T.check('a cell edited to a wrong number puts the call-out back to prompting', !/already|both are right/i.test(back.txt), back.txt.slice(0, 140));
      /* typing the right number is not the same as having checked it: only Check promotes it */
      await s.p.locator('#tutFoldTable input[data-fold="0"]').fill('3.39', {timeout: 3000});
      T.check('typing the right number does not run ahead of the lab\'s own verdict', !/already|both are right/i.test((await read()).txt));
      await s.p.locator('#tutFoldCheck').click({timeout: 3000});
      T.check('pressing Check does promote it', /already|both are right/i.test((await read()).txt));
      /* saved answers, so the call-out is right on the module's first render after a reload too */
      await s.p.reload({waitUntil: 'domcontentloaded'});
      await s.p.locator('#tutorial').waitFor({state: 'visible', timeout: 8000});
      await toMod(s.p, await exMod(s.p));
      T.check('a solved exercise still reads as done after a reload, before anything is clicked', /already|both are right/i.test((await read()).txt), (await read()).txt.slice(0, 120));
      if (s.errs.length) T.check('no page errors', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  /* module 8 carries an app bridge and a warn callout already. A third box in the same accent would be no signal at all. */
  await T.t('it-does-not-read-as-a-third-similar-box', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await goEx(s.p);
      await s.p.locator('#tutFoldTable').waitFor({state: 'attached', timeout: 8000});
      const look = await s.p.evaluate(() => {
        const pick = sel => { const e = document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e);
          return {bg: c.backgroundColor, border: c.borderTopColor, bw: Math.round(parseFloat(c.borderTopWidth)), lw: Math.round(parseFloat(c.borderLeftWidth)), lc: c.borderLeftColor}; };
        return {task: pick('#tutTaskCta'), bridge: pick('#tutStage .tut-bridge'), callout: pick('#tutStage .tut-callout')};
      });
      const key = o => o && [o.bg, o.border, o.lc, o.bw, o.lw].join('|');
      T.check('all three boxes are present on this module', !!(look.task && look.bridge && look.callout), JSON.stringify(look));
      T.check('the task call-out does not share the app bridge\'s fill and frame', !!look.task && key(look.task) !== key(look.bridge), JSON.stringify(look));
      T.check('nor the warning callout\'s', !!look.task && key(look.task) !== key(look.callout), JSON.stringify(look));
      T.check('its frame colour differs from both', !!look.task && look.task.border !== look.bridge.border && look.task.border !== look.callout.lc, JSON.stringify({task: look.task.border, bridge: look.bridge.border, callout: look.callout.lc}));
      if (s.errs.length) T.check('no page errors', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  await T.t('contents-list-marker', async () => {
    const s = await open({width: 1280, height: 800}); errs.push(...s.errs);
    try {
      await openTut(s.p);
      const mi = await exMod(s.p);
      const r = await s.p.evaluate(i => {
        const b = document.querySelector(`#tutList .tut-nav-btn[data-mod="${i}"]`);
        const t = b.querySelector('.tut-nav-task'), k = b.querySelector('.tut-nav-chk');
        const tb = t.getBoundingClientRect(), kb = k.getBoundingClientRect(), bb = b.getBoundingClientRect();
        return {mark: t.textContent.trim(), tick: k.textContent.trim(), sameEl: t === k,
          markCol: getComputedStyle(t).color, tickCol: getComputedStyle(k).color,
          markW: Math.round(tb.width), inside: tb.left >= bb.left && tb.right <= bb.right + 1, markLeftOfTick: tb.right <= kb.left + 1,
          label: t.getAttribute('aria-label') || '', others: [...document.querySelectorAll('#tutList .tut-nav-task')].filter(x => x.textContent.trim()).length};
      }, mi);
      T.check('the entry that owns the exercise carries a marker', !!r.mark && r.markW > 2, JSON.stringify(r));
      T.check('only that one entry carries it', r.others === 1, `entries=${r.others}`);
      T.check('the marker is a separate element from the completion tick, which means something else', !r.sameEl && r.mark !== r.tick && r.markLeftOfTick, JSON.stringify(r));
      T.check('and a different colour from it', r.markCol !== r.tickCol, JSON.stringify({mark: r.markCol, tick: r.tickCol}));
      T.check('it is named for a screen reader', /exercise/i.test(r.label), r.label);
      T.check('it stays inside its contents entry', r.inside, JSON.stringify(r));
      /* the tick still means a finished quiz and nothing else (2553 and 96_tutorial read this cell) */
      T.check('the marker does not put anything in the tick cell', r.tick === '', `tick="${r.tick}"`);
      if (s.errs.length) T.check('no page errors', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  await T.t('phone-390', async () => {
    const s = await open({width: 390, height: 844, isMobile: true}); errs.push(...s.errs);
    try {
      await goEx(s.p);
      await s.p.locator('#tutFoldTable').waitFor({state: 'attached', timeout: 10000});
      const r = await s.p.evaluate(() => {
        const c = document.getElementById('tutTaskCta'), st = document.getElementById('tutStage'), k = [...st.children];
        const cb = c.getBoundingClientRect(), sb = st.getBoundingClientRect(), g = document.getElementById('tutTaskGo').getBoundingClientRect();
        const body = st.querySelector('.tut-body').getBoundingClientRect(), title = st.querySelector('.tut-mod-title').getBoundingClientRect();
        return {h: Math.round(cb.height), vh: window.innerHeight, insideStage: cb.left >= sb.left - 1 && cb.right <= sb.right + 1,
          btnInside: g.left >= sb.left - 1 && g.right <= sb.right + 1, btnW: Math.round(g.width), btnH: Math.round(g.height),
          titleAbove: Math.round(title.bottom) <= Math.round(cb.top), bodyBelow: Math.round(body.top) >= Math.round(cb.bottom),
          gapToBody: Math.round(body.top - cb.bottom), page: document.documentElement.scrollWidth - window.innerWidth,
          stage: document.getElementById('tutStage').scrollWidth - document.getElementById('tutStage').clientWidth,
          cta: k.findIndex(x => x.id === 'tutTaskCta')};
      });
      T.check('at 390 px the call-out stays inside the stage, nothing sideways', r.insideStage && r.page <= 2 && r.stage <= 2, JSON.stringify(r));
      T.check('its button is not clipped and clears the touch floor at 390 px', r.btnInside && r.btnW >= 24 && r.btnH >= 24, JSON.stringify(r));
      T.check('it does not push the module\'s content off screen: it takes under a third of the viewport', r.h > 0 && r.h < r.vh / 3, `h=${r.h} vh=${r.vh}`);
      T.check('the module title is still above it and the body still directly under it', r.titleAbove && r.bodyBelow && r.gapToBody < 60, JSON.stringify(r));
      await s.p.locator('#tutTaskGo').click({timeout: 3000});
      const landed = await s.p.waitForFunction(() => { const i = document.querySelector('#tutFoldTable input[data-fold]'); if (!i) return false;
        const b = i.getBoundingClientRect(); return b.top >= 0 && b.bottom <= window.innerHeight; }, null, {timeout: 8000, polling: 100}).then(() => true, () => false);
      T.check('the jump works at 390 px as well', landed && await s.p.evaluate(() => document.activeElement === document.querySelector('#tutFoldTable input[data-fold]')));
      if (s.errs.length) T.check('no page errors at 390 px', false, s.errs.join(' | '));
    } finally { await s.close(); }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  T.done();
})();
