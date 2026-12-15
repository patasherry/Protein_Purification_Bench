// quick: ^tutorial
// Tutorial mini-labs 0-3 (#2467): numeric axis ticks on the growth curve and the IMAC trace (with fractions
// A7-A12 marked), a growth curve whose first points match the stated ~25 min doubling time, every figure
// label inside its viewBox, fair feedback for the A7-A10 pool, and keyboard access to the module 1 lab.
const {open, suite} = require('../lib/harness');

// Every <text> of the lab's SVGs, its box mapped through its own transform into viewBox units.
const textsOutside = p => p.evaluate(() => {
  const bad = [];
  document.querySelectorAll('.tut-lab svg').forEach(svg => {
    const vb = svg.viewBox.baseVal, inv = svg.getScreenCTM().inverse();
    svg.querySelectorAll('text').forEach(t => {
      if (!t.textContent.trim()) return;
      const b = t.getBBox(), m = inv.multiply(t.getScreenCTM());
      const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
      const x0 = Math.min(...pts.map(q => q.x)), x1 = Math.max(...pts.map(q => q.x)), y0 = Math.min(...pts.map(q => q.y)), y1 = Math.max(...pts.map(q => q.y));
      if (x0 < vb.x - 0.5 || y0 < vb.y - 0.5 || x1 > vb.x + vb.width + 0.5 || y1 > vb.y + vb.height + 0.5) bad.push(`"${t.textContent.trim()}" [${x0.toFixed(1)},${y0.toFixed(1)} to ${x1.toFixed(1)},${y1.toFixed(1)}] vb ${vb.width}x${vb.height}`);
    });
  });
  return bad;
});
// Numeric tick labels (text starting with a digit) inside the figure's viewBox.
const numericTicks = (p, sel) => p.evaluate(s => {
  const svg = document.querySelector(s); if (!svg) return [];
  const vb = svg.viewBox.baseVal;
  return [...svg.querySelectorAll('text')].filter(t => /^\d/.test(t.textContent.trim())).filter(t => { const b = t.getBBox(); return b.x >= vb.x && b.x + b.width <= vb.x + vb.width && b.y >= vb.y && b.y + b.height <= vb.y + vb.height; }).map(t => t.textContent.trim());
}, sel);
const mod = async (p, i) => { await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000}); await p.locator('#tutLabHost svg').first().waitFor({timeout: 3000}); };

(async () => {
  const T = suite('2467_tutorial_labs_a'), {p, errs, close} = await open();
  await p.locator('#homeTutorial').click({timeout: 3000});
  await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});

  await T.t('numeric-axes', async () => {
    await mod(p, 1);
    const g = await numericTicks(p, '#tut1Growth svg');
    T.check('module 1 growth curve has >= 3 numeric tick labels', g.length >= 3, JSON.stringify(g));
    await mod(p, 3);
    const m = await numericTicks(p, '#tut3Svg svg');
    T.check('module 3 IMAC trace has >= 3 numeric tick labels', m.length >= 3, JSON.stringify(m));
    const fr = await p.evaluate(() => [...document.querySelectorAll('#tut3Svg svg text')].map(t => t.textContent.trim()).filter(s => /^A\d+$/.test(s)));
    T.check('module 3 trace marks fraction A8 on its own label', fr.includes('A8'), JSON.stringify(fr));
    T.check('module 3 trace marks all six fractions A7-A12', ['A7', 'A8', 'A9', 'A10', 'A11', 'A12'].every(id => fr.includes(id)), JSON.stringify(fr));
  });

  await T.t('growth-curve-matches-doubling-time', async () => {
    await mod(p, 1);
    const read = async i => {
      await p.locator(`#tut1TimeBar button[data-t="${i}"]`).click({timeout: 3000});
      const s = await p.locator('#tut1TimeOut').innerText({timeout: 3000});
      const t = s.match(/^\s*([\d.]+)\s*h\b/), od = s.match(/OD₆₀₀\s*=\s*([\d.]+)/);
      return {s, t: t ? +t[1] : NaN, od: od ? +od[1] : NaN};
    };
    const a = await read(0), b = await read(1);
    const want = Math.pow(2, (b.t - a.t) * 60 / 25), got = b.od / a.od;
    T.check('OD ratio of first two points matches 2^(dt/25 min) within 15%', Number.isFinite(got) && Math.abs(got / want - 1) <= 0.15, `t ${a.t}->${b.t} h, OD ${a.od}->${b.od}, ratio ${got.toFixed(2)} vs ${want.toFixed(2)}`);
    const s1 = (await read(1)).s;
    T.check('second point still says ~25 min doubling', /25 min/.test(s1), s1);
  });

  await T.t('labels-inside-viewbox', async () => {
    const states = [[0, '#tut0Bar button[data-i]'], [1, '#tut1TimeBar button[data-t]'], [2, '#tut2Bar button[data-m]'], [3, '#tut3Ph button[data-ph]']];
    for (const [i, sel] of states) {
      await mod(p, i);
      const n = await p.locator(sel).count(), bad = [];
      for (let k = 0; k < n; k++) { await p.locator(sel).nth(k).click({timeout: 3000}); bad.push(...await textsOutside(p)); }
      T.check(`module ${i}: every figure label lies inside its viewBox`, n > 0 && !bad.length, [...new Set(bad)].slice(0, 6).join(' | '));
    }
  });

  await T.t('module-0-design-dna-has-no-protein', async () => {
    await mod(p, 0);
    await p.locator('#tut0Bar button[data-i="0"]').click({timeout: 3000});
    const svgTxt = await p.locator('#tut0Svg svg').textContent({timeout: 3000});
    const fills = await p.evaluate(() => [...document.querySelectorAll('#tut0Svg svg circle')].filter(c => c.getAttribute('cx') < 300).map(c => getComputedStyle(c).fill).filter(f => f !== 'none'));
    T.check('Design DNA stage shows no protein dots', fills.length === 0, JSON.stringify(fills.slice(0, 4)));
    T.check('Design DNA purity is n/a (DNA only)', /n\/a \(DNA only\)/.test(svgTxt), svgTxt.slice(0, 200));
    const out = await p.locator('#tut0Out').innerText({timeout: 3000});
    T.check('Design DNA note says the tube holds plasmid DNA', /plasmid DNA/i.test(out) && /plasmid DNA/i.test(svgTxt), out);
  });

  await T.t('a7-a10-pool-is-fair', async () => {
    await mod(p, 3);
    const pressed = async id => (await p.locator(`#tut3FracBar button[data-fr="${id}"]`).getAttribute('aria-pressed')) === 'true';
    for (const id of ['A7', 'A8', 'A9', 'A10', 'A11', 'A12']) {
      const want = ['A7', 'A8', 'A9', 'A10'].includes(id);
      if (await pressed(id) !== want) await p.locator(`#tut3FracBar button[data-fr="${id}"]`).click({timeout: 3000});
    }
    await p.locator('#tut3Check').click({timeout: 3000});
    const out = p.locator('#tut3PoolOut'), cls = await out.getAttribute('class'), txt = await out.innerText({timeout: 3000});
    T.check('A7-A10 pool scored ok', /\bok\b/.test(cls), `${cls}: ${txt}`);
    T.check('A7-A10 pool feedback reports 95% recovery', /95%/.test(txt), txt);
    const marks = await p.evaluate(() => [...document.querySelectorAll('#tut3Svg svg rect')].filter(r => +r.getAttribute('height') < 10).map(r => getComputedStyle(r).fill));
    T.check('picked fractions are highlighted on the trace', marks.filter(f => /213, 94, 0/.test(f)).length === 4, JSON.stringify(marks));
    await p.locator('#tut3FracBar button[data-fr="A11"]').click({timeout: 3000});
    await p.locator('#tut3Check').click({timeout: 3000});
    const c2 = await out.getAttribute('class'), t2 = await out.innerText({timeout: 3000});
    T.check('adding A11 is not ok and names the contaminant shoulder', !/\bok\b/.test(c2) && /contaminant/i.test(t2), `${c2}: ${t2}`);
  });

  await T.t('module-1-keyboard', async () => {
    await mod(p, 1);
    await p.locator('#tutLabHost .tut-lab-title').click({timeout: 3000});
    let hit = false;
    for (let k = 0; k < 40 && !hit; k++) { await p.keyboard.press('Tab'); hit = await p.evaluate(() => !!document.activeElement.closest('#tut1Construct g[data-p]')); }
    T.check('Tab reaches a plasmid part', hit);
    await p.keyboard.press('Tab');
    const id = await p.evaluate(() => { const g = document.activeElement.closest('#tut1Construct g[data-p]'); return g ? g.dataset.p : null; });
    T.check('next Tab moves to the second plasmid part', id === '1', `focused ${id}`);
    await p.keyboard.press('Enter');
    const out = await p.locator('#tut1PartOut').innerText({timeout: 3000});
    T.check('Enter shows that part\'s description', /Antibiotic Pass/.test(out) && /kanamycin/i.test(out), out);
    const still = await p.evaluate(() => { const g = document.activeElement.closest('#tut1Construct g[data-p]'); return g ? g.dataset.p : null; });
    T.check('focus stays on the chosen part after redraw', still === '1', `focused ${still}`);
    await p.locator('#tut1Growth circle[data-t="4"]').focus({timeout: 3000});
    await p.keyboard.press(' ');
    const tout = await p.locator('#tut1TimeOut').innerText({timeout: 3000});
    T.check('Space on a growth point shows its timepoint', /Harvest/.test(tout), tout);
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
