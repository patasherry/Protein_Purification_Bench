// quick: ^tutorial
// #2555: every mini-lab's result is announced through the one live region tutLive() owns, as well as shown in its
// .tut-lab-out box, and the SVG labs that hold keyboard controls are exposed as groups rather than as a single image.
// Also the two geometry defects found with it: staggered fraction labels that overlapped by 1 px, and the "0" x tick
// running into the selected 0 h dot on the growth curve.
const {open, suite} = require('../lib/harness');

const live = p => p.evaluate(() => [...document.querySelectorAll('#tutorial [aria-live]:not([aria-live="off"])')]
  .filter(el => !el.closest('#tutStage')).map(el => el.textContent.replace(/\s+/g, ' ').trim()).join(' '));
const shown = (p, sel) => p.locator(sel).innerText({timeout: 3000}).then(s => s.replace(/\s+/g, ' ').trim());
const mod = async (p, i) => { await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000});
  await p.locator('#tutLabHost .tut-lab-out, #tutLabHost .tut-lab-head').first().waitFor({timeout: 5000}); };
/* box of an SVG element in the figure's own viewBox units, so the numbers mean what the source means */
const svgBox = (p, sel, pick) => p.evaluate(([s, q]) => {
  const svg = document.querySelector(s); if (!svg) return null;
  const inv = svg.getScreenCTM().inverse();
  const map = el => { const b = el.getBBox(), m = inv.multiply(el.getScreenCTM());
    const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
      .map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
    return {x0: Math.min(...pts.map(v => v.x)), x1: Math.max(...pts.map(v => v.x)), y0: Math.min(...pts.map(v => v.y)), y1: Math.max(...pts.map(v => v.y))}; };
  return [...svg.querySelectorAll(q)].map(el => Object.assign({t: (el.textContent || '').trim() || el.tagName}, map(el)));
}, [sel, pick]);
const overlap = (a, b) => Math.min(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

(async () => {
  const T = suite('2555_tutorial_lab_live'), {p, errs, close} = await open({width: 1366, height: 900});
  await p.locator('#homeTutorial').click({timeout: 5000});
  await p.locator('#tutorial').waitFor({state: 'visible', timeout: 5000});

  /* press one lab control, then compare what the box shows with what the live region holds */
  const announces = async (label, click, outSel) => {
    await click();
    const vis = await shown(p, outSel), said = await live(p);
    T.check(`${label}: the live region holds the result the box shows`, vis.length > 10 && said.includes(vis), `box="${vis.slice(0, 90)}" live="${said.slice(0, 90)}"`);
  };

  await T.t('stage-keeps-no-aria-live', async () => {
    await mod(p, 0);
    const a = await p.locator('#tutStage').getAttribute('aria-live');
    T.check('#tutStage still carries no aria-live (#2469)', a === null, String(a));
    T.check('nothing is announced just for opening a module', (await live(p)) === '', await live(p));
  });

  await T.t('every-lab-announces-its-result', async () => {
    await announces('module 1 pipeline stage', async () => { await p.locator('#tut0Bar button[data-i="3"]').click({timeout: 3000}); }, '#tut0Out');
    await mod(p, 1);
    await announces('module 2 plasmid part', async () => { await p.locator('#tut1Construct g[data-p="1"]').click({timeout: 3000}); }, '#tut1PartOut');
    await announces('module 2 growth timepoint', async () => { await p.locator('#tut1Growth circle[data-t="4"]').click({timeout: 3000}); }, '#tut1TimeOut');
    await mod(p, 2);
    await announces('module 3 lysis mode', async () => { await p.locator('#tut2Bar button[data-m]').nth(1).click({timeout: 3000}); }, '#tut2Out');
    await mod(p, 3);
    await announces('module 4 column phase', async () => { await p.locator('#tut3Ph button[data-ph]').nth(1).click({timeout: 3000}); }, '#tut3PhOut');
    await announces('module 4 fraction picked', async () => { await p.locator('#tut3FracBar button[data-fr="A8"]').click({timeout: 3000}); }, '#tut3PoolOut');
    await announces('module 4 pool checked', async () => { await p.locator('#tut3Check').click({timeout: 3000}); }, '#tut3PoolOut');
    await mod(p, 4);
    await announces('module 5 before/after cleavage', async () => { await p.locator('#tut4Bar button[data-a="0"]').click({timeout: 3000}); }, '#tut4Out');
    await mod(p, 5);
    await announces('module 6 SEC zone', async () => { await p.locator('#tut5Bar button[data-f="v0"]').click({timeout: 3000}); }, '#tut5Out');
    await announces('module 6 aggregated prep', async () => { await p.locator('#tut5Bar button[data-agg="1"]').click({timeout: 3000}); }, '#tut5Out');
    await mod(p, 6);
    await announces('module 7 gel lane', async () => { await p.locator('#tut6Svg g[data-l="6"]').click({timeout: 3000}); }, '#tut6Out');
    await mod(p, 7);
    await announces('module 8 spectrum state', async () => { await p.locator('#tut7Bar button[data-s="dna"]').click({timeout: 3000}); }, '#tut7Out');
  });

  await T.t('fold-exercise-and-keyboard-announce', async () => {
    await mod(p, 7);
    await p.locator('#tutFoldTable input[data-fold="0"]').fill('1.00', {timeout: 3000});
    await p.locator('#tutFoldCheck').click({timeout: 3000});
    const fb = await shown(p, '#tutFoldFb0'), said = await live(p);
    T.check('the fold exercise announces the verdict it shows', fb.length > 10 && said.includes(fb), `box="${fb.slice(0, 90)}" live="${said.slice(0, 90)}"`);
    await mod(p, 1);
    await p.locator('#tut1Construct g[data-p="2"]').focus({timeout: 3000});
    await p.keyboard.press('Enter');
    const kVis = await shown(p, '#tut1PartOut'), kSaid = await live(p);
    T.check('Enter on a plasmid part announces it too', /Handle \+ Helper/.test(kVis) && kSaid.includes(kVis), `box="${kVis.slice(0, 90)}" live="${kSaid.slice(0, 90)}"`);
    await p.locator('#tut1Growth circle[data-t="0"]').focus({timeout: 3000});
    await p.keyboard.press(' ');
    const sVis = await shown(p, '#tut1TimeOut'), sSaid = await live(p);
    T.check('Space on a growth point announces it too', /Inoculation/.test(sVis) && sSaid.includes(sVis), `box="${sVis.slice(0, 90)}" live="${sSaid.slice(0, 90)}"`);
  });

  /* role="img" tells assistive technology the whole figure is one picture. Chromium keeps focusable descendants in its
     tree regardless, so Tab still reaches them here, but the container's computed role is what a reader is told the
     subtree is, and these two hold buttons. Read the computed accessibility tree, not the attribute. */
  await T.t('svg-labs-expose-their-controls', async () => {
    await mod(p, 1);
    const c = await p.locator('#tut1Construct').ariaSnapshot();
    T.check('the construct figure is a group, not a single image', /^- (group|'group)/m.test(c.trim()) && !/^- (img|'img)/m.test(c.trim()), c.split('\n')[0]);
    T.check('its four plasmid parts are buttons inside that group', (c.match(/button/g) || []).length === 4, c.replace(/\n/g, ' / ').slice(0, 200));
    T.check('the selected part reports aria-pressed', /\[pressed\]/.test(c), c.replace(/\n/g, ' / ').slice(0, 200));
    const g = await p.locator('#tut1Growth').ariaSnapshot();
    T.check('the growth figure is a group, not a single image', /^- (group|'group)/m.test(g.trim()) && !/^- (img|'img)/m.test(g.trim()), g.split('\n')[0]);
    T.check('its five timepoints are buttons inside that group, one pressed', (g.match(/button/g) || []).length === 5 && (g.match(/\[pressed\]/g) || []).length === 1, g.replace(/\n/g, ' / ').slice(0, 240));
    await mod(p, 6);
    const l = await p.locator('#tut6Svg').ariaSnapshot();
    T.check('the gel figure is a group, not a single image', /^- (group|'group)/m.test(l.trim()) && !/^- (img|'img)/m.test(l.trim()), l.split('\n')[0]);
    T.check('its twelve lanes are buttons inside that group', (l.match(/button/g) || []).length === 12, l.replace(/\n/g, ' / ').slice(0, 200));
  });

  await T.t('lab-figure-geometry', async () => {
    await mod(p, 3);
    const fr = (await svgBox(p, '#tut3Svg svg', 'text')).filter(t => /^A\d+$/.test(t.t));
    T.check('the IMAC trace labels all six fractions', fr.length === 6, JSON.stringify(fr.map(f => f.t)));
    const clashes = [];
    for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) if (overlap(fr[i], fr[j]) > 0) clashes.push(`${fr[i].t}/${fr[j].t} by ${overlap(fr[i], fr[j]).toFixed(1)}`);
    T.check('no two fraction labels overlap', !clashes.length, clashes.join(', '));
    await mod(p, 1);
    await p.locator('#tut1TimeBar button[data-t="0"]').click({timeout: 3000});
    const ticks = await svgBox(p, '#tut1Growth svg', 'text'), dots = await svgBox(p, '#tut1Growth svg', 'circle[data-t="0"]');
    const zero = ticks.filter(t => t.t === '0').sort((a, b) => b.y0 - a.y0)[0];
    T.check('the growth curve has a "0" tick below its x axis', !!zero && zero.y0 > 148, JSON.stringify(zero));
    T.check('the selected 0 h dot clears the "0" x tick', !!zero && dots.length === 1 && overlap(zero, dots[0]) <= 0, JSON.stringify({zero, dot: dots[0], overlap: zero && dots[0] ? overlap(zero, dots[0]).toFixed(1) : 'n/a'}));
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
