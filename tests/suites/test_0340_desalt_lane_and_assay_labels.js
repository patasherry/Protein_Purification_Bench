// quick: ^gels$
// quick: ^activity assays: calculation engine$
// #2726: Unnamed manual desalting steps (m.kind === 'dialysis' with DESALT_DEV resin such as Sephadex G-25)
// display 'Buffer exchange' in #laneTable <select> titles, Suggested lane candidate tooltips, and activity-assay
// step-reference options/toasts, and revert to 'Dialysis' when changed to a membrane device. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

async function ensureSectionOpen(p, sub) {
  await p.evaluate(s => {
    const d = document.querySelector(`details[data-sub="${s}"]`);
    if (!d) return;
    let cur = d;
    while (cur && cur !== document.body) {
      if (cur.tagName === 'DETAILS') cur.open = true;
      if (cur.classList && cur.classList.contains('collapsed')) cur.classList.remove('collapsed');
      cur = cur.parentElement;
    }
  }, sub);
}

(async () => {
  const T = suite('test_0340_desalt_lane_and_assay_labels');

  await T.t('desalt_vs_membrane_lane_tooltips_and_assay_step_refs', async () => {
    const {p, errs, close} = await open({width: 1440, height: 960}), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Desalt Lane & Assay Labels');
      await h.addRun(src('his'));

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:dialysis"]');
      await h.wait(250);

      const tl0 = await h.timeline();
      const manRow0 = tl0.find(x => x.k.startsWith('man:'));
      const manKey = manRow0.k, manId = manKey.slice(4);

      /* Set desalting column matching DESALT_DEV on unnamed manual step */
      await p.fill('#man-resin', 'Sephadex G-25');
      await p.dispatchEvent('#man-resin', 'input');
      await p.dispatchEvent('#man-resin', 'change');
      await h.wait(250);

      /* Load synthetic gel and inspect Suggested candidate tooltip + assigned lane <select> title */
      await p.setInputFiles('#gelFile', src('gel'));
      await p.waitForFunction(() => document.querySelector('#g-n') && document.querySelector('#ln1') && document.querySelector('#la1'), null, {timeout: 15000});

      await ensureSectionOpen(p, 'glanes');
      await p.fill('#g-n', '4');
      await p.dispatchEvent('#g-n', 'change');
      await p.fill('#g-labels', 'M, Eluate, Load, T3');
      await p.dispatchEvent('#g-labels', 'input');
      await p.dispatchEvent('#g-labels', 'change');
      await p.click('#g-match');
      await h.wait(250);

      const sugRowTitleDesalt = await p.$eval('#ln2', el => (el.closest('.lrow') || {}).title || '');
      await p.selectOption('#la1', manId);
      await h.wait(150);
      const la1TitleDesalt = await p.$eval('#la1', el => el.title);

      T.check(
        'gel_lane_select_and_suggested_tooltip_say_buffer_exchange',
        la1TitleDesalt === 'Buffer exchange' &&
          sugRowTitleDesalt.includes('Buffer exchange') &&
          !/Dialysis/.test(sugRowTitleDesalt),
        JSON.stringify({la1TitleDesalt, sugRowTitleDesalt})
      );

      /* Add standard-curve assay via UI and inspect stepRef <option> + apply-conc toast */
      await h.step('final');
      await p.click('#finAssayBtn');
      await h.wait(250);
      await p.click('#assayPasteToggle');
      const stdCsv = [
        'Role,Sample,Conc (mg/mL),Dilution,Rep1,Rep2',
        'Blank,Buffer,,,0.050,0.050',
        'Standard,BSA 0.25,0.25,1,0.175,0.175',
        'Standard,BSA 0.50,0.50,1,0.300,0.300',
        'Standard,BSA 1.00,1.00,1,0.550,0.550',
        'Sample,Desalted pool,,1,0.425,0.425'
      ].join('\n');
      await p.fill('#assayPaste', stdCsv);
      await p.click('#assayPasteGo');
      await h.wait(400);

      const card = p.locator('#assayPanel .assay-card').first();
      const stepSel = card.locator('tr[data-entry-role="sample"]').first().locator('select[data-ek="stepRef"]');
      const optDesalt = await stepSel.locator(`option[value="${manKey}"]`).textContent();

      await stepSel.selectOption(manKey);
      await h.wait(200);
      await card.locator('[data-assay-act="apply-conc"]').click();
      await h.wait(250);
      const toastDesalt = (await p.locator('#toast .pill').last().textContent()).trim();

      T.check(
        'assay_step_ref_option_and_apply_toast_say_buffer_exchange',
        optDesalt.trim() === 'Buffer exchange' &&
          toastDesalt === 'Applied mg/mL to 1 step: Buffer exchange (0.75 mg/mL)',
        JSON.stringify({optDesalt, toastDesalt})
      );

      /* Change #man-resin to membrane device 'Slide-A-Lyzer' -> both revert to 'Dialysis' */
      await h.step(manKey);
      const manConcApplied = await p.locator('#man-conc').inputValue();
      T.check('assay_apply_conc_wrote_manual_step_conc', manConcApplied === '0.75', `manConc=${manConcApplied}`);

      await p.fill('#man-resin', 'Slide-A-Lyzer');
      await p.dispatchEvent('#man-resin', 'input');
      await p.dispatchEvent('#man-resin', 'change');
      await h.wait(250);

      /* Re-open the gel via the step's gel chip and verify #la1 title + Suggested row tooltip revert to 'Dialysis' */
      await p.locator('#ssGels [data-gelopen]').first().click();
      await p.waitForFunction(() => document.querySelector('#la1') && document.querySelector('#ln2'), null, {timeout: 10000});
      await ensureSectionOpen(p, 'glanes');
      await h.wait(150);

      const la1TitleMem = await p.$eval('#la1', el => el.title);
      const sugRowTitleMem = await p.$eval('#ln2', el => (el.closest('.lrow') || {}).title || '');

      T.check(
        'membrane_resin_reverts_gel_lane_tooltips_to_dialysis',
        la1TitleMem === 'Dialysis' &&
          sugRowTitleMem.includes('Dialysis') &&
          !/Buffer exchange/.test(sugRowTitleMem),
        JSON.stringify({la1TitleMem, sugRowTitleMem})
      );

      /* Return to assay step and verify stepRef <option> and apply-conc toast revert to 'Dialysis' */
      const assayRow = (await h.timeline()).find(x => x.k.startsWith('assay:'));
      await h.step(assayRow.k);
      await h.wait(200);

      const cardMem = p.locator('#assayPanel .assay-card').first();
      const stepSelMem = cardMem.locator('tr[data-entry-role="sample"]').first().locator('select[data-ek="stepRef"]');
      const optMem = await stepSelMem.locator(`option[value="${manKey}"]`).textContent();

      await cardMem.locator('[data-assay-act="apply-conc"]').click();
      await h.wait(250);
      const toastMem = (await p.locator('#toast .pill').last().textContent()).trim();

      T.check(
        'membrane_resin_reverts_assay_step_ref_and_toast_to_dialysis',
        optMem.trim() === 'Dialysis' &&
          toastMem === 'Applied mg/mL to 1 step: Dialysis (0.75 mg/mL)',
        JSON.stringify({optMem, toastMem})
      );

      T.check('no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
