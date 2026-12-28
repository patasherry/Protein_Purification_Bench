// quick: ^upstream steps: construct, expression and lysis, drawn before the first column$
// quick: ^upstream steps: panels for Concentrated, growth curves and the construct schematic$
// quick: ^editing the workflow figure in place:
// quick: ^quick fill:
// #2584: Manual dialysis-kind step with a desalting device matching DESALT_DEV uses 'Buffer exchange' for its
// default step heading, placeholders, quick-fill save label, workflow panel title, and glyph caption, while
// reverting to 'Dialysis' and 'Dialysis / Exch.' for blank or membrane devices. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

const clickWfPanel = async (p, h, id) => {
  const box = await p.locator(`#paper svg [data-wfp="${id}"]`).boundingBox();
  if (!box) return '';
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await h.wait(150);
  return (await p.locator('#wfT').isVisible()) ? (await p.getAttribute('#wfT', 'placeholder') || '') : '';
};

(async () => {
  const T = suite('test_2584_desalt_step_labels');

  await T.t('desalt-vs-membrane-manual-dialysis-labels', async () => {
    const {p, errs, close} = await open({width: 1440, height: 960}), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Desalt Step Labels');
      await h.addRun(src('his'));
      await h.suggest();

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:dialysis"]');
      await h.wait(300);

      const tl0 = await h.timeline();
      const manRow0 = tl0.find(x => x.k.startsWith('man:'));
      const manKey = manRow0.k, manId = manKey.slice(4);

      /* Desalting column matching DESALT_DEV -> 'Buffer exchange' everywhere */
      await p.fill('#man-resin', 'Sephadex G-25');
      await p.dispatchEvent('#man-resin', 'change');
      await h.wait(300);

      const tlDesalt = (await h.timeline()).find(x => x.k === manKey);
      const ssDesalt = (await p.textContent('#ssTitle')).trim();
      const phDesalt = await p.getAttribute('#man-name', 'placeholder');

      /* Quick-fill save with blank custom name uses manDefName(set) -> 'Buffer exchange' */
      await p.click('#ssQuick [data-qsave="1"]');
      await h.wait(200);
      const qChipDesalt = (await p.locator('#ssQuick .qchip.mine').last().textContent()).trim();
      await p.locator('#ssQuick .qx[data-qdel]').last().click();
      await h.wait(150);

      await h.step('figure');
      const methDesalt = await h.methods();
      const wfPhDesalt = await clickWfPanel(p, h, manId);
      if (await p.locator('#wfTool [data-wf="close"]').isVisible()) {
        await p.click('#wfTool [data-wf="close"]');
        await h.wait(100);
      }

      const svgDesalt = await h.exportSvg();
      const bxDesalt = await h.svgBoxes(svgDesalt);
      const txDesalt = bxDesalt.texts.map(x => x.t.trim()).filter(Boolean);

      T.check(
        'desalt-step-heading-placeholders-and-quickfill-say-buffer-exchange',
        !!(tlDesalt && tlDesalt.t === 'Buffer exchange' &&
          ssDesalt === 'Buffer exchange' &&
          phDesalt === 'Buffer exchange' &&
          wfPhDesalt === 'Buffer exchange' &&
          qChipDesalt === 'Buffer exchange'),
        JSON.stringify({tl: tlDesalt, ssDesalt, phDesalt, wfPhDesalt, qChipDesalt})
      );

      T.check(
        'desalt-methods-and-workflow-svg-say-buffer-exchange-not-dialysis',
        methDesalt.includes('Buffer exchange (panel B): the sample was buffer exchanged on Sephadex G-25 column') &&
        !/dialysis|dialyzed/i.test(methDesalt) &&
        txDesalt.some(t => /^B\s+Buffer exchange$/.test(t)) &&
        txDesalt.includes('Buffer exchange') &&
        !txDesalt.some(t => /dialysis/i.test(t)) &&
        bxDesalt.clipped.length === 0,
        JSON.stringify({methDesalt, txDesalt, clipped: bxDesalt.clipped})
      );

      /* Switch #man-resin to membrane device 'Slide-A-Lyzer' -> 'Dialysis' and 'Dialysis / Exch.' return */
      await h.step(manKey);
      await p.fill('#man-resin', 'Slide-A-Lyzer');
      await p.dispatchEvent('#man-resin', 'change');
      await h.wait(300);

      const tlMem = (await h.timeline()).find(x => x.k === manKey);
      const ssMem = (await p.textContent('#ssTitle')).trim();
      const phMem = await p.getAttribute('#man-name', 'placeholder');

      await h.step('figure');
      const methMem = await h.methods();
      const wfPhMem = await clickWfPanel(p, h, manId);
      if (await p.locator('#wfTool [data-wf="close"]').isVisible()) {
        await p.click('#wfTool [data-wf="close"]');
        await h.wait(100);
      }

      const svgMem = await h.exportSvg();
      const bxMem = await h.svgBoxes(svgMem);
      const txMem = bxMem.texts.map(x => x.t.trim()).filter(Boolean);

      T.check(
        'membrane-resin-restores-dialysis-and-dialysis-exch',
        !!(tlMem && tlMem.t === 'Dialysis' &&
          ssMem === 'Dialysis' &&
          phMem === 'Dialysis' &&
          wfPhMem === 'Dialysis' &&
          methMem.includes('Dialysis (panel B): the sample was dialyzed (Slide-A-Lyzer)') &&
          txMem.some(t => /^B\s+Dialysis$/.test(t)) &&
          txMem.includes('Dialysis / Exch.') &&
          bxMem.clipped.length === 0),
        JSON.stringify({tl: tlMem, ssMem, phMem, wfPhMem, methMem, txMem, clipped: bxMem.clipped})
      );

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
