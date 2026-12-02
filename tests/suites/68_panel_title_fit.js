// 68 panel title fit: workflow panels fit underscored and multi-word names without cutting off, and flag genuinely overlong titles for the user to fix.
// UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('68_panel_title_fit'), {p, errs, close} = await open(), h = H(p);

  const clickPanel = async letter => {
    const pt = await p.evaluate(L => {
      const t = [...document.querySelectorAll('#paper svg text')].find(e => new RegExp('^' + L + '\\s+\\S').test((e.textContent || '').trim()));
      if (!t) return null;
      t.scrollIntoView({block: 'center', inline: 'center'});
      const r = t.getBoundingClientRect();
      return {x: r.left + 20, y: r.bottom + 36};
    }, letter);
    if (!pt) return false;
    await p.mouse.click(pt.x, pt.y);
    await h.wait(250);
    return p.isVisible('#wfTool');
  };

  await T.t('fit_underscored_and_multiword_titles', async () => {
    await h.newProject('Panel Title Fit');
    await h.addRun(src('his'));
    await h.addRun(src('q'));
    await h.addRun(src('s200'));
    await h.step('figure');
    await p.click('label[for="wf-row"]');
    await h.wait(500);

    const openA = await clickPanel('A');
    T.check('fit/open_panel_A', openA, 'clicked panel A to open #wfTool');
    if (openA) {
      await p.fill('#wfT', '20261115_Human_NADK_HisTrap_FF_Crude_001');
      await p.keyboard.press('Escape');
      await h.wait(250);
    }

    const openB = await clickPanel('B');
    T.check('fit/open_panel_B', openB, 'clicked panel B to open #wfTool');
    if (openB) {
      await p.fill('#wfT', 'Anion exchange chromatography (HiTrap Q HP 5 mL)');
      await p.keyboard.press('Escape');
      await h.wait(300);
    }

    const svg = await h.exportSvg();
    const boxes = await h.svgBoxes(svg);
    const joined = boxes.texts.map(x => x.t.trim()).join(' ');
    const compact = joined.replace(/\s+/g, '');

    T.check('fit/underscored_not_cutoff', compact.includes('20261115_Human_NADK_HisTrap_FF_Crude_001') && !joined.includes('…'), `texts: ${joined}`);
    T.check('fit/multiword_not_cutoff', /Anion\s+exchange\s+chromatography\s+\(HiTrap\s+Q\s+HP\s+5\s+mL\)/.test(joined) && !joined.includes('…'), `texts: ${joined}`);
    T.check('fit/inside_svg_bounds', boxes.clipped.length === 0, `clipped: ${boxes.clipped.join(' | ')}`);
    const ov = await h.overlaps();
    T.check('fit/no_text_overlap', ov.length === 0, `overlaps: ${ov.join(' | ')}`);

    const smallFonts = [...svg.matchAll(/font-size="([^"]+)"/g)]
      .map(m => m[1].endsWith('%') ? 8 * (parseFloat(m[1]) / 100) : parseFloat(m[1]))
      .filter(v => v < 5.99);
    T.check('fit/min_font_6pt', smallFonts.length === 0, `small fonts: ${smallFonts.join(', ')}`);

    const spec2Warn = await p.$eval('#spec2', e => e.classList.contains('warn'));
    T.check('fit/no_false_spec2_warn', !spec2Warn, await p.$eval('#spec2', e => e.textContent));
    const figStep = (await h.timeline()).find(x => x.k === 'figure');
    T.check('fit/no_false_timeline_warn', !!figStep && !figStep.warn, JSON.stringify(figStep));
  });

  await T.t('flag_overlong_title_and_fix_flow', async () => {
    const openA = await clickPanel('A');
    T.check('flag/open_panel_A', openA, 'clicked panel A');
    const hugeTitle = 'Step 1 Immobilized Metal Affinity Chromatography on 5 mL HisTrap FF Crude Column with Linear Imidazole Elution Gradient Run 001';
    await p.fill('#wfT', hugeTitle);
    await p.keyboard.press('Escape');
    await h.wait(350);

    const svg = await h.exportSvg();
    const boxes = await h.svgBoxes(svg);
    T.check('flag/overlong_stays_inside_svg', boxes.clipped.length === 0, `clipped: ${boxes.clipped.join(' | ')}`);
    T.check('flag/export_clean_no_screen_mark', !svg.includes('wf-trunc-mark'), 'exported SVG has no screen-only underline');
    const previewMarks = await p.locator('#paper svg .wf-trunc-mark').count();
    T.check('flag/preview_shows_trunc_mark', previewMarks > 0, `preview marks: ${previewMarks}`);

    const spec2 = await p.$eval('#spec2', e => ({t: e.textContent, warn: e.classList.contains('warn')}));
    T.check('flag/spec2_warns_user', spec2.warn && /panel title.*cut off/i.test(spec2.t), JSON.stringify(spec2));

    const figStep = (await h.timeline()).find(x => x.k === 'figure');
    T.check('flag/timeline_warns_user', !!figStep && figStep.warn && /cut off/i.test(figStep.s), JSON.stringify(figStep));

    const nextInfo = await p.evaluate(() => {
      const bar = document.querySelector('#nextBar'), txt = document.querySelector('#nextText'), go = document.querySelector('#nextGo');
      return {vis: !!(bar && !bar.hidden && bar.getClientRects().length), text: txt ? txt.textContent : '', go: go && !go.hidden ? go.textContent : ''};
    });
    const hasEditBtn = nextInfo.vis && /cut off/i.test(nextInfo.text) && /Edit title/i.test(nextInfo.go);
    T.check('flag/nextbar_flags_cutoff', hasEditBtn, JSON.stringify(nextInfo));

    if (hasEditBtn) {
      await p.click('#nextGo');
      await h.wait(250);
    }
    const toolState = await p.evaluate(() => {
      const tool = document.querySelector('#wfTool'), inp = document.querySelector('#wfT'), wrn = document.querySelector('#wfTWarn');
      return {
        open: !!(tool && !tool.hidden),
        focused: document.activeElement === inp,
        borderWarn: !!(inp && inp.classList.contains('condmissing')),
        warnVis: !!(wrn && !wrn.hidden),
        warnTxt: wrn ? wrn.textContent : ''
      };
    });
    T.check('flag/edit_btn_opens_and_focuses_title', toolState.open && toolState.focused, JSON.stringify(toolState));
    T.check('flag/toolbar_shows_live_warning', toolState.borderWarn && toolState.warnVis && /cut off/i.test(toolState.warnTxt), JSON.stringify(toolState));

    if (!toolState.open) await clickPanel('A');
    await p.fill('#wfT', 'IMAC (HisTrap FF)');
    await h.wait(300);

    const cleared = await p.evaluate(() => {
      const inp = document.querySelector('#wfT'), wrn = document.querySelector('#wfTWarn'), sp2 = document.querySelector('#spec2'), nb = document.querySelector('#nextText'), bar = document.querySelector('#nextBar');
      return {
        borderWarn: !!(inp && inp.classList.contains('condmissing')),
        warnVis: !!(wrn && !wrn.hidden),
        spec2Warn: sp2.classList.contains('warn'),
        nextCutOff: !!(bar && !bar.hidden && /cut off/i.test(nb.textContent)),
        marks: document.querySelectorAll('#paper svg .wf-trunc-mark').length
      };
    });
    T.check('flag/clears_live_when_shortened', !cleared.borderWarn && !cleared.warnVis && !cleared.spec2Warn && !cleared.nextCutOff && cleared.marks === 0, JSON.stringify(cleared));
    const figStepAfter = (await h.timeline()).find(x => x.k === 'figure');
    T.check('flag/timeline_clears_when_fixed', !!figStepAfter && !figStepAfter.warn, JSON.stringify(figStepAfter));

    await p.keyboard.press('Escape');
    await h.wait(150);
    const fixedSvg = await h.exportSvg();
    T.check('flag/fixed_title_in_export', fixedSvg.includes('IMAC (HisTrap FF)') && !fixedSvg.includes('…'), 'shortened title exported cleanly');
  });

  await T.t('cleave_panel_custom_title_roundtrip', async () => {
    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep="cleave"]');
    await h.wait(300);
    await h.step('figure');
    await h.wait(400);

    const clvLetter = await p.evaluate(() => {
      const t = [...document.querySelectorAll('#paper svg text')].find(e => /^[A-Z]\s+.*cleavage/i.test((e.textContent || '').trim()));
      return t ? t.textContent.trim()[0] : '';
    });
    T.check('cleave/panel_found', !!clvLetter, `letter: ${clvLetter}`);
    if (clvLetter) {
      const opened = await clickPanel(clvLetter);
      T.check('cleave/toolbar_opened', opened, 'opened #wfTool on cleavage panel');
      await p.fill('#wfT', 'TEV overnight dialysis');
      await p.keyboard.press('Escape');
      await h.wait(300);
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const joined = boxes.texts.map(x => x.t.trim()).join(' ');
      T.check('cleave/custom_title_applied', /TEV\s+overnight\s+dialysis/.test(joined), `texts: ${joined}`);
    }
  });

  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
