// quick: ^figure: HPLC overlay
// quick: ^figure: ÄKTA
// #2495 (F03.6): a flat trace (e.g. constant 0.5 mAU blank injection) gets a sensible padded y-axis span (>= 1 unit)
// with the trace line sitting inside the plot (>= 10% of plot height from both top and bottom), while user-set ymin/ymax stay untouched.
// Synthetic data only, measured on exported SVGs via harness. UI and DOM only.
const {open, H, suite} = require('../lib/harness');

async function reveal(p, sel) {
  const loc = p.locator(sel).first();
  if (await loc.isVisible().catch(() => false)) return;
  const optTab = p.locator('#panelTabs [data-ptab="opt"], [data-tab="opt"]').first();
  if (await optTab.isVisible().catch(() => false)) { await optTab.click(); await p.waitForTimeout(100); }
  if (await loc.isVisible().catch(() => false)) return;
  const h2 = loc.locator('xpath=ancestor::section[contains(@class,"grp")]/h2').first();
  if (await h2.count() > 0 && await h2.isVisible().catch(() => false)) { await h2.click(); await p.waitForTimeout(120); }
  if (await loc.isVisible().catch(() => false)) return;
  await loc.evaluate(el => {
    const g = el.closest('section.grp');
    if (g) g.classList.remove('closed', 'collapsed');
    let d = el.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  });
  await p.waitForTimeout(80);
}

async function measureFlatSvg(h, svg) {
  const bPath = await h.svgBoxes(svg, 'g[clip-path] > path:last-of-type');
  const bAxis = await h.svgBoxes(svg, 'g[stroke="#000000"] > line:nth-of-type(2)');
  if (!bPath.box || !bAxis.box || !(bAxis.box.h > 0)) {
    return {ok: false, detail: JSON.stringify({path: bPath.box, axis: bAxis.box})};
  }
  const traceY = (bPath.box.y + bPath.box.bottom) / 2;
  const plotTop = bAxis.box.y, plotBot = bAxis.box.bottom, plotH = bAxis.box.h, axisX = bAxis.box.x;
  const topFrac = (traceY - plotTop) / plotH;
  const botFrac = (plotBot - traceY) / plotH;
  const yTicks = bPath.texts
    .filter(t => t.right <= axisX + 1 && /^[\u2212-]?\d+(?:\.\d+)?$/.test(t.t.trim()))
    .map(t => +t.t.trim().replace(/\u2212/g, '-'));
  const tickSpan = yTicks.length >= 2 ? Math.max(...yTicks) - Math.min(...yTicks) : 0;
  return {
    ok: true,
    traceY,
    plotTop,
    plotBot,
    plotH,
    topFrac,
    botFrac,
    yTicks,
    tickSpan,
    clipped: bPath.clipped
  };
}

(async () => {
  const T = suite('2495_flat_trace');

  const mkOverlayFlatCsv = () => {
    const lines = ['Volume (mL),UV 280 (mAU)'];
    for (let i = 0; i <= 20; i++) lines.push(`${(i * 0.5).toFixed(1)},0.5`);
    return Buffer.from(lines.join('\n') + '\n');
  };

  const mkAktaFlatCsv = () => {
    const lines = ['Chrom.1,', 'UV 1_280,', 'ml,mAU'];
    for (let i = 0; i <= 40; i++) lines.push(`${(i * 0.25).toFixed(2)},0.500000`);
    return Buffer.from(lines.join('\r\n') + '\r\n');
  };

  await T.t('overlay_flat_trace', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(400);

      await p.setInputFiles('#file', {
        name: 'flat_blank_2495.csv',
        mimeType: 'text/csv',
        buffer: mkOverlayFlatCsv()
      });
      await h.wait(500);

      // (1) Default overlay settings on constant 0.5 mAU trace
      const m1 = await measureFlatSvg(h, await h.exportSvg());
      T.check(
        'overlay/flat_default_centered_and_span_ge_1',
        m1.ok && m1.topFrac >= 0.10 && m1.botFrac >= 0.10 && m1.tickSpan >= 1 && m1.clipped.length === 0,
        JSON.stringify(m1)
      );

      // (2) With legend off (no legend headroom padding), trace still sits well inside plot (>=10% from top & bottom)
      await reveal(p, '#o-legend');
      await p.selectOption('#o-legend', 'none');
      await h.wait(250);
      const m2 = await measureFlatSvg(h, await h.exportSvg());
      T.check(
        'overlay/flat_no_legend_not_pinned_to_top',
        m2.ok && m2.topFrac >= 0.10 && m2.botFrac >= 0.10 && m2.tickSpan >= 1 && m2.clipped.length === 0,
        JSON.stringify(m2)
      );

      // (3) Explicit user-set ymin / ymax overrides work as typed (0.2 to 0.8)
      await reveal(p, '#o-ymin');
      await p.fill('#o-ymin', '0.2'); await p.dispatchEvent('#o-ymin', 'change');
      await p.fill('#o-ymax', '0.8'); await p.dispatchEvent('#o-ymax', 'change');
      await h.wait(250);
      const m3 = await measureFlatSvg(h, await h.exportSvg());
      const minTk = m3.yTicks.length ? Math.min(...m3.yTicks) : NaN;
      const maxTk = m3.yTicks.length ? Math.max(...m3.yTicks) : NaN;
      T.check(
        'overlay/user_ymin_ymax_respected',
        m3.ok && m3.yTicks.length >= 2 && minTk >= 0.2 - 1e-6 && maxTk <= 0.8 + 1e-6 && m3.tickSpan <= 0.6 + 1e-6 && Math.abs(m3.topFrac - 0.5) < 0.08,
        JSON.stringify(m3)
      );

      T.check('overlay/no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('akta_flat_run', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(400);
      await p.setInputFiles('#file', {
        name: 'flat_akta_2495.csv',
        mimeType: 'text/csv',
        buffer: mkAktaFlatCsv()
      });
      await h.wait(500);

      const m = await measureFlatSvg(h, await h.exportSvg());
      T.check(
        'akta/flat_uv_centered_and_span_ge_1',
        m.ok && m.topFrac >= 0.10 && m.botFrac >= 0.10 && m.tickSpan >= 1 && m.clipped.length === 0,
        JSON.stringify(m)
      );

      T.check('akta/no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
