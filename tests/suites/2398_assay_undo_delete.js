// 2398 deleting an assay card, assay row, or blank pushes an undo snapshot so #undoBtn / Ctrl+Z and #redoBtn / Ctrl+Y restore and replay deletions (#2398).
// quick: ^activity assays:
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2398_assay_undo_delete');

  await T.t('assay-row-blank-and-card-deletions-support-undo-and-redo', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('Assay Undo 2398');
      const csv = [
        'Substrate (mM),Rate (U/mL)',
        'Blank,0.5',
        '0.10,12',
        '0.50,45',
        '2.00,90'
      ].join('\n');

      await p.setInputFiles('#assayFile', {
        name: 'undo_kinetics.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(csv)
      });
      await h.wait(400);

      const rowsBefore = await p.locator('#assayPanel .assay-card [data-entry-idx]').count();
      T.check('setup.three-rows-imported', rowsBefore === 3, `rowsBefore=${rowsBefore}`);

      /* 1. Delete a row and undo via #undoBtn */
      await p.locator('#assayPanel .assay-card [data-entry-del="1"]').click();
      await h.wait(250);
      const rowsAfterDel = await p.locator('#assayPanel .assay-card [data-entry-idx]').count();
      const undoDisabledRow = await p.locator('#undoBtn').isDisabled();
      T.check('row-delete.enables-undo', rowsAfterDel === 2 && !undoDisabledRow, `rowsAfterDel=${rowsAfterDel} undoDisabled=${undoDisabledRow}`);

      if (!undoDisabledRow) {
        await p.locator('#undoBtn').click();
        await h.wait(250);
      }
      const rowsAfterUndo = await p.locator('#assayPanel .assay-card [data-entry-idx]').count();
      T.check('row-delete.undo-restores-row', rowsAfterUndo === 3, `rowsAfterUndo=${rowsAfterUndo}`);

      /* 2. Open Blanks, delete blank 0, and undo via #undoBtn */
      const blankDet = p.locator('#assayPanel .assay-card details.assay-blanks');
      if (!(await blankDet.evaluate(el => el.open))) await blankDet.locator('summary').click();
      await h.wait(150);
      await p.locator('#assayPanel .assay-card [data-blank-del="0"]').click();
      await h.wait(250);
      const blanksAfterDel = await p.locator('#assayPanel .assay-card [data-blank-idx]').count();
      if (!(await p.locator('#undoBtn').isDisabled())) {
        await p.locator('#undoBtn').click();
        await h.wait(250);
      }
      const blanksAfterUndo = await p.locator('#assayPanel .assay-card [data-blank-idx]').count();
      T.check('blank-delete.undo-restores-blank', blanksAfterDel === 0 && blanksAfterUndo === 1, `afterDel=${blanksAfterDel} afterUndo=${blanksAfterUndo}`);

      /* 3. Delete the entire assay card via [data-assay-del], undo with Ctrl+Z, and redo with #redoBtn */
      await p.locator('#assayPanel .assay-card [data-assay-del]').click();
      await h.wait(300);
      const tlAssayAfterCardDel = await p.locator('#tl [data-step^="assay:"]').count();
      const undoDisabledCard = await p.locator('#undoBtn').isDisabled();
      T.check('card-delete.enables-undo', tlAssayAfterCardDel === 0 && !undoDisabledCard, `tlAssay=${tlAssayAfterCardDel} undoDisabled=${undoDisabledCard}`);

      await p.keyboard.press('Control+z');
      await h.wait(350);
      const tlAssayAfterCardUndo = await p.locator('#tl [data-step^="assay:"]').count();
      const cardsRestored = await p.locator('#assayPanel .assay-card').count();
      const rowsRestored = await p.locator('#assayPanel .assay-card [data-entry-idx]').count();
      T.check('card-delete.ctrl-z-restores-card-and-rows', tlAssayAfterCardUndo === 1 && cardsRestored === 1 && rowsRestored === 3, `tl=${tlAssayAfterCardUndo} cards=${cardsRestored} rows=${rowsRestored}`);

      if (!(await p.locator('#redoBtn').isDisabled())) {
        await p.locator('#redoBtn').click();
        await h.wait(300);
      }
      const tlAssayAfterRedo = await p.locator('#tl [data-step^="assay:"]').count();
      T.check('card-delete.redo-removes-card-again', cardsRestored === 1 && tlAssayAfterRedo === 0, `cardsRestored=${cardsRestored} tlAfterRedo=${tlAssayAfterRedo}`);
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
