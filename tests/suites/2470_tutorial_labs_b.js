// quick: ^tutorial
// Tutorial mini-labs 4-7 (#2470): numeric axis ticks and a UV axis title on the module 4, 5 and 7 charts, every figure
// label inside its viewBox, module 5 zone buttons that still explain their zone in the Aggregated state, a module 7
// purification table whose Target column is total protein x purity (with fold purification), the A340 turbidity
// correction in the concentration line, and keyboard access to the module 6 gel lanes.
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
// Numeric tick labels (text that is a plain number) inside the figure's viewBox.
const numericTicks = (p, sel) => p.evaluate(s => {
  const svg = document.querySelector(s); if (!svg) return [];
  const vb = svg.viewBox.baseVal;
  return [...svg.querySelectorAll('text')].filter(t => /^\d+(\.\d+)?$/.test(t.textContent.trim())).filter(t => { const b = t.getBBox(); return b.x >= vb.x && b.x + b.width <= vb.x + vb.width && b.y >= vb.y && b.y + b.height <= vb.y + vb.height; }).map(t => t.textContent.trim());
}, sel);
const mod = async (p, i) => { await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000}); await p.locator('#tutLabHost svg').first().waitFor({timeout: 3000}); };
const num = s => { const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; };

(async () => {
  const T = suite('2470_tutorial_labs_b'), {p, errs, close} = await open();
  await p.locator('#homeTutorial').click({timeout: 3000});
  await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});

  await T.t('numeric-axes', async () => {
    for (const [i, sel, uv] of [[4, '#tut4Svg svg', true], [5, '#tut5Svg svg', true], [7, '#tut7Svg svg', false]]) {
      await mod(p, i);
      const t = await numericTicks(p, sel);
      T.check(`module ${i} chart has >= 3 numeric tick labels`, t.length >= 3, JSON.stringify(t));
      if (uv) {
        const txt = await p.evaluate(s => [...document.querySelectorAll(s + ' text')].map(x => x.textContent).join(' | '), sel);
        T.check(`module ${i} chart has a UV axis title in mAU`, /mAU/.test(txt), txt.slice(0, 300));
      }
    }
    await mod(p, 6);
    const note = await p.locator('#tutLabHost').innerText({timeout: 3000});
    T.check('module 6 says the gel size axis is logarithmic', /logarithmic/i.test(note), note.slice(0, 300));
  });

  await T.t('labels-inside-viewbox', async () => {
    const states = [[4, '#tut4Bar button[data-a]'], [5, '#tut5Bar button[data-agg]'], [6, null], [7, '#tut7Bar button[data-s]']];
    for (const [i, sel] of states) {
      await mod(p, i);
      const bad = [];
      const n = sel ? await p.locator(sel).count() : 1;
      for (let k = 0; k < n; k++) { if (sel) await p.locator(sel).nth(k).click({timeout: 3000}); bad.push(...await textsOutside(p)); }
      T.check(`module ${i}: every figure label lies inside its viewBox`, n > 0 && !bad.length, [...new Set(bad)].slice(0, 6).join(' | '));
    }
  });

  await T.t('module-4-labels-fit-their-boxes', async () => {
    await mod(p, 4);
    for (const a of ['1', '0']) {
      await p.locator(`#tut4Bar button[data-a="${a}"]`).click({timeout: 3000});
      // White labels sit on a coloured block: each must lie inside one of the figure's filled rects.
      const bad = await p.evaluate(() => {
        const svg = document.querySelector('#tut4Svg svg'), rects = [...svg.querySelectorAll('rect')].map(r => r.getBBox()), out = [];
        svg.querySelectorAll('text').forEach(t => {
          if (getComputedStyle(t).fill !== 'rgb(255, 255, 255)' || !t.textContent.trim()) return;
          const b = t.getBBox();
          if (!rects.some(r => b.x >= r.x - 0.5 && b.x + b.width <= r.x + r.width + 0.5 && b.y >= r.y - 0.5 && b.y + b.height <= r.y + r.height + 0.5)) out.push(`"${t.textContent}" ${b.x.toFixed(1)}-${(b.x + b.width).toFixed(1)}`);
        });
        return out;
      });
      T.check(`module 4 (${a === '1' ? 'after' : 'before'} cleavage): every white label fits inside its block`, !bad.length, bad.join(' | '));
    }
  });

  await T.t('module-5-zone-in-aggregated-mode', async () => {
    await mod(p, 5);
    await p.locator('#tut5Bar button[data-agg="1"]').click({timeout: 3000});
    await p.locator('#tut5Bar button[data-f="v0"]').click({timeout: 3000});
    const out = await p.locator('#tut5Out').innerText({timeout: 3000});
    T.check('aggregated + V0 shows the aggregation warning', /Aggregated Prep Warning/.test(out), out);
    T.check('aggregated + V0 also explains the void volume', /Void volume V₀ \(8\.2 mL\)/.test(out) && /express lane/.test(out), out);
    await p.locator('#tut5Bar button[data-f="tag"]').click({timeout: 3000});
    const out2 = await p.locator('#tut5Out').innerText({timeout: 3000});
    T.check('aggregated + Free Tag explains the free tag zone', /Aggregated Prep Warning/.test(out2) && /Small Fragments \/ Free Tag/.test(out2), out2);
  });

  await T.t('module-7-purification-table', async () => {
    await mod(p, 7);
    const tab = await p.evaluate(() => {
      const t = document.querySelector('#tutLabHost .tut-table'); if (!t) return null;
      return {head: [...t.querySelectorAll('thead th')].map(th => th.textContent.trim()), rows: [...t.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(td => td.textContent.trim()))};
    });
    T.check('table found', !!tab);
    if (!tab) return;
    const col = re => tab.head.findIndex(h => re.test(h));
    const iT = col(/^Target/), iF = col(/Fold/), iP = col(/^Purity/), iM = col(/Total protein/), iS = col(/Specific activity/);
    T.check('header has Target, Fold purification and Specific activity columns', iT >= 0 && iF >= 0 && iS >= 0, JSON.stringify(tab.head));
    T.check('mass column is named Total protein (A₂₈₀)', iM >= 0 && /A₂₈₀/.test(tab.head[iM]), JSON.stringify(tab.head));
    let ok = tab.rows.length >= 3, why = [];
    for (const r of tab.rows) {
      const tot = num(r[iM]), pur = num(r[iP]) / 100, tgt = num(r[iT]);
      const good = Number.isFinite(tot) && Number.isFinite(pur) && Number.isFinite(tgt) && Math.abs(tot * pur - tgt) <= 0.1;
      if (!good) ok = false;
      why.push(`${r[0]}: ${tot} x ${pur} = ${(tot * pur).toFixed(2)} vs ${tgt}`);
    }
    T.check('every Target cell = total protein x purity within 0.1 mg', iT >= 0 && ok, why.join(' | '));
    // Specific activity rises with purity and fold purification is specific activity / that of the first row.
    if (iS >= 0 && iF >= 0) {
      const sa = tab.rows.map(r => num(r[iS])), fold = tab.rows.map(r => num(r[iF]));
      T.check('fold purification = specific activity / first row\'s, within 0.1', sa.every((v, k) => Math.abs(v / sa[0] - fold[k]) <= 0.1), JSON.stringify({sa, fold}));
      T.check('specific activity rises step by step', sa.every((v, k) => !k || v > sa[k - 1]), JSON.stringify(sa));
    }
    const txt = await p.locator('#tutLabHost').innerText({timeout: 3000});
    T.check('footnote no longer equates 10.4 mg tagged with 8.2 mg target', !/10\.4 mg tagged = 8\.2 mg/.test(txt));
    T.check('footnote works yield out in moles on the target', /molar recovery/.test(txt) && /nmol/.test(txt), txt.match(/Step yield[^\n]*/)?.[0]);
    T.check('footnote says yield is never computed on A₂₈₀ total protein across a purity change', /Never compute yield from A₂₈₀ total protein/.test(txt));
    T.check('fold purification is defined', /Fold purification\s*=/.test(txt));
  });

  await T.t('module-7-turbidity-correction', async () => {
    await mod(p, 7);
    await p.locator('#tut7Bar button[data-s="turbid"]').click({timeout: 3000});
    const row = await p.locator('#tutLabHost .tut-slider-row').innerText({timeout: 3000});
    T.check('turbid: slider row names the A₃₄₀ correction', /A₂₈₀ corrected = A₂₈₀ − A₃₄₀/.test(row), row);
    /* #2499: the two expectations below moved from 3.80 mg/mL and 5.70 mg. The drawn turbid spectrum scatters 21% of its
       A₂₈₀ at 280 nm and its A₃₄₀ is 0.164 of its A₂₈₀, but the slider subtracted the drawn 0.18 AU from 6.80, which is
       2.6%: the figure and the slider described different samples. A₃₄₀ is now 0.164 x A₂₈₀ = 1.11 at the default 6.80, so
       (6.80 - 1.11) / 1.741 = 3.27 mg/mL and 3.27 x 1.5 = 4.90 mg. The old values were wrong, not weakened. */
    T.check('turbid: A₃₄₀ is the spectrum\'s own share of A₂₈₀, 0.164 x 6.80 = 1.11', /0\.164 × A₂₈₀ = 1\.11/.test(row) && /6\.80 − 1\.11 = 5\.69 AU/.test(row), row);
    T.check('turbid: (6.80 − 1.11) / 1.741 = 3.27 mg/mL at the default slider value', /3\.27 mg\/mL/.test(row) && !/3\.80 mg\/mL/.test(row) && !/3\.91 mg\/mL/.test(row), row);
    T.check('turbid: total mass uses the corrected value (3.27 x 1.5 = 4.90 mg)', /4\.90 mg/.test(row) && !/5\.70 mg/.test(row), row);
    /* the correction has to scale with the measurement, or it is just another constant that fits one slider value */
    await p.locator('#tut7Slider').fill('3.0', {timeout: 3000});
    const half = await p.locator('#tutLabHost .tut-slider-row').innerText({timeout: 3000});
    T.check('turbid: halving A₂₈₀ halves the A₃₄₀ subtracted (0.164 x 3.00 = 0.49)', /0\.164 × A₂₈₀ = 0\.49/.test(half) && /3\.00 − 0\.49 = 2\.51 AU/.test(half) && /1\.44 mg\/mL/.test(half), half);
    /* #2564: the heading of the spectrum and the row under it are read together, so they have to be the same sample.
       #2563 left the heading at "A₃₄₀ = 0.18 AU", the drawn curve's scattering at 340 nm, which is an A₃₄₀ only for a
       sample whose A₂₈₀ is the drawn 1.11, while the row below it derived 1.11 AU for the 6.80 the slider starts on. The
       heading now gives the ratio, which holds at every slider setting, so the two are checked against each other at two. */
    const headRatio = async () => { const h = await p.locator('#tut7Out').innerText({timeout: 3000});
      const m = h.match(/A₃₄₀\s*\/\s*A₂₈₀\s*=\s*(\d+(?:\.\d+)?)/); return {txt: h, r: m ? +m[1] : NaN}; };
    const rowA340 = async () => { const t = await p.locator('#tutLabHost .tut-slider-row').innerText({timeout: 3000});
      const m = t.match(/A₃₄₀\s*=\s*\d+(?:\.\d+)?\s*×\s*A₂₈₀\s*=\s*(\d+(?:\.\d+)?)/); return m ? +m[1] : NaN; };
    const hd = await headRatio();
    T.check('turbid: the heading no longer calls the drawn 0.18 the sample\'s A₃₄₀', !/A₃₄₀\s*=\s*0\.18\s*AU/.test(hd.txt), hd.txt.slice(0, 160));
    T.check('turbid: the heading states A₃₄₀ as a share of A₂₈₀', Number.isFinite(hd.r) && Math.abs(hd.r - 0.164) <= 0.005, JSON.stringify(hd));
    await p.locator('#tut7Slider').fill('3.0', {timeout: 3000});
    const at3 = await rowA340();
    await p.locator('#tut7Slider').fill('6.8', {timeout: 3000});
    const at68 = await rowA340();
    T.check('turbid: the heading\'s ratio gives the row\'s A₃₄₀ at both 6.80 and 3.00',
      Math.abs(hd.r * 6.8 - at68) <= 0.01 && Math.abs(hd.r * 3.0 - at3) <= 0.01, JSON.stringify({ratio: hd.r, at68, at3}));
    await p.locator('#tut7Bar button[data-s="pure"]').click({timeout: 3000});
    const row2 = await p.locator('#tutLabHost .tut-slider-row').innerText({timeout: 3000});
    T.check('pure: no correction, 3.91 mg/mL', /3\.91 mg\/mL/.test(row2) && !/corrected/.test(row2), row2);
  });

  await T.t('module-7-dna-ratio-text', async () => {
    await mod(p, 7);
    await p.locator('#tut7Bar button[data-s="dna"]').click({timeout: 3000});
    const out = await p.locator('#tut7Out').innerText({timeout: 3000});
    T.check('DNA state no longer says ~5% pushes the ratio above 1.0', !/~?5% nucleic acid/.test(out), out);
    /* #2499: moved from "~8 to 10% DNA/RNA". Solving (0.975(1-f) + 20f) = (1.741(1-f) + 11.1f) for Standin puts the dsDNA
       crossing at 7.9% (7.3% if pure protein is taken at A₂₆₀/A₂₈₀ = 0.60), and the RNA crossing at 5.8% (5.3%), so the
       old range overstated DNA and lumped RNA in with it. The old wording was wrong, not weakened. */
    T.check('DNA state says ~8% dsDNA and ~6% RNA separately, and presence not amount',
      /~8% dsDNA/.test(out) && /~6% RNA/.test(out) && !/8 to 10%/.test(out) && /present, not how much/.test(out), out);
  });

  await T.t('module-6-keyboard', async () => {
    await mod(p, 6);
    await p.locator('#tutLabHost .tut-lab-title').click({timeout: 3000});
    let hit = false;
    for (let k = 0; k < 40 && !hit; k++) { await p.keyboard.press('Tab'); hit = await p.evaluate(() => !!document.activeElement.closest('#tut6Svg g[data-l]')); }
    T.check('Tab reaches a gel lane', hit);
    const role = await p.evaluate(() => { const g = document.activeElement.closest('#tut6Svg g[data-l]'); return g ? [g.getAttribute('role'), g.getAttribute('aria-label')] : null; });
    T.check('lane has role=button and an aria-label', role && role[0] === 'button' && /Lane/.test(role[1] || ''), JSON.stringify(role));
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
    const id = await p.evaluate(() => { const g = document.activeElement.closest('#tut6Svg g[data-l]'); return g ? g.dataset.l : null; });
    T.check('Tab moves along the lanes to the third lane', id === '2', `focused ${id}`);
    await p.keyboard.press('Enter');
    const out = await p.locator('#tut6Out').innerText({timeout: 3000});
    T.check('Enter shows that lane (FT2, IMAC Flow-Through)', /Lane FT2 \(IMAC Flow-Through\)/.test(out), out);
    const still = await p.evaluate(() => { const g = document.activeElement.closest('#tut6Svg g[data-l]'); return g ? g.dataset.l : null; });
    T.check('focus stays on the chosen lane after redraw', still === '2', `focused ${still}`);
    await p.keyboard.press('Tab');
    await p.keyboard.press(' ');
    const out2 = await p.locator('#tut6Out').innerText({timeout: 3000});
    T.check('Space on the next lane shows it (A8)', /Lane A8 \(IMAC Elution A8\)/.test(out2), out2);
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
