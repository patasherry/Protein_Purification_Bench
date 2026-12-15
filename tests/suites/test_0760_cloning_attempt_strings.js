// quick: ^projects: everything in one JSON file$
const os = require('os');
const {open, H, suite, path, fs} = require('../lib/harness');

(async () => {
  const T = suite('test_0760_cloning_attempt_strings');

  await T.t('cloning_attempt_conc_and_batch_id_survive_export_import_and_inactive_preps', async () => {
    const {p, errs, close} = await open(), h = H(p), tmpFiles = [];
    try {
      p.setDefaultTimeout(15000);
      await h.newProject('Asm Conc Roundtrip', 'cloning');
      await p.locator('#clonePanel [data-cl="tpl"][data-v="pcr"]').click();
      await h.wait(450);
      await h.allSteps();

      const goStage = async title => {
        await h.allSteps();
        const row = (await h.timeline()).find(x => x.t === title);
        if (!row) throw new Error(`Missing stage: ${title}`);
        await h.step(row.k);
        await h.wait(250);
      };

      await goStage('DNA assembly or ligation');
      const concVal = 'Vector 55 ng/µL; insert 42 ng/µL';
      await p.locator('#clonePanel [data-cf="conc"]').fill(concVal);
      await p.locator('#clonePanel [data-cf="conc"]').dispatchEvent('input');
      await p.locator('#clonePanel [data-cf="conc"]').dispatchEvent('change');
      await h.wait(200);

      await p.locator('#clonePanel select[data-cadd="1"]').selectOption('cc_batch');
      await p.locator('#clonePanel select[data-cadd="1"]').dispatchEvent('change');
      await h.wait(300);

      await goStage('Competent-cell batch');
      const batchVal = 'CC "A&B" #1';
      await p.locator('#clonePanel [data-cf="id"]').fill(batchVal);
      await p.locator('#clonePanel [data-cf="id"]').dispatchEvent('input');
      await p.locator('#clonePanel [data-cf="id"]').dispatchEvent('change');
      await h.wait(250);

      const [dl1] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#projSave')]);
      const jsonPath = path.join(os.tmpdir(), 'cloning-attempt-roundtrip-' + process.pid + '-' + Date.now() + '.json');
      tmpFiles.push(jsonPath);
      await dl1.saveAs(jsonPath);

      await p.setInputFiles('#projFile', jsonPath);
      await h.wait(1200);

      await goStage('DNA assembly or ligation');
      const gotConc = await p.locator('#clonePanel [data-cf="conc"]').inputValue();
      T.check('assembly_conc_preserved_on_reimport', gotConc === concVal, `got conc="${gotConc}"`);

      await goStage('Competent-cell batch');
      const gotBatchId = await p.locator('#clonePanel [data-cf="id"]').inputValue();
      T.check('cc_batch_id_preserved_on_reimport', gotBatchId === batchVal, `got id="${gotBatchId}"`);

      // Also verify directory.preparations[].data.prep.cloning.stages[].at[].f, entity-ID fix() isolation,
      // non-primitive coercion inside at[].f, and sanitization outside at[].f
      const baseJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const inactivePrepData = JSON.parse(JSON.stringify({prep: baseJson.prep, runs: [], traces: [], gels: [], nanodrop: [], assays: []}));
      const activeCloning = JSON.parse(JSON.stringify(baseJson.prep));
      const asmStage = activeCloning.cloning.stages.find(s => s.kind === 'assembly');
      const trStage = activeCloning.cloning.stages.find(s => s.kind === 'transfer');
      if (asmStage && asmStage.at[0]) asmStage.at[0].f.conc = ['55 ng/µL', '42 ng/µL'];
      if (trStage && trStage.at[0]) trStage.at[0].f.bypass = [true];

      const multiJson = Object.assign({}, baseJson, {
        name: 'Multi Prep Cloning Strings',
        prep: activeCloning,
        nanodrop: [{id: batchVal, name: 'ND Pool', a280: 1.1, conc: 'not-a-number', stage: 'pool'}],
        directory: {
          folders: [{id: 'root', name: 'Project Root', parentId: null}],
          activePrepId: 'prep_active',
          currentFolderId: 'root',
          files: [],
          preparations: [
            {id: 'prep_inactive', name: 'Prep 001', folderId: 'root', data: inactivePrepData},
            {id: 'prep_active', name: 'Prep 002', folderId: 'root', data: null}
          ]
        }
      });

      await p.setInputFiles('#projFile', {
        name: 'multi_prep_cloning.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(multiJson))
      });
      await h.wait(1200);

      const [dl2] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#projSave')]);
      const reExpPath = path.join(os.tmpdir(), 'cloning-multi-reexport-' + process.pid + '-' + Date.now() + '.json');
      tmpFiles.push(reExpPath);
      await dl2.saveAs(reExpPath);
      const reExp = JSON.parse(fs.readFileSync(reExpPath, 'utf8'));

      const inactPrep = (reExp.directory && reExp.directory.preparations || []).find(x => x.id === 'prep_inactive');
      const inactStages = inactPrep && inactPrep.data && inactPrep.data.prep && inactPrep.data.prep.cloning && inactPrep.data.prep.cloning.stages || [];
      const inactAsm = inactStages.find(s => s.kind === 'assembly');
      const inactBatch = inactStages.find(s => s.kind === 'cc_batch');
      T.check('inactive_directory_prep_cloning_strings_preserved',
        !!(inactAsm && inactAsm.at[0].f.conc === concVal && inactBatch && inactBatch.at[0].f.id === batchVal),
        JSON.stringify({conc: inactAsm && inactAsm.at[0].f.conc, id: inactBatch && inactBatch.at[0].f.id}));

      const actStages = reExp.prep && reExp.prep.cloning && reExp.prep.cloning.stages || [];
      const actAsm = actStages.find(s => s.kind === 'assembly');
      const actTr = actStages.find(s => s.kind === 'transfer');
      T.check('nonprimitive_attempt_values_coerced_to_string_or_boolean',
        !!(actAsm && typeof actAsm.at[0].f.conc === 'string' && actAsm.at[0].f.conc.includes('55 ng/µL') && actTr && actTr.at[0].f.bypass === true),
        JSON.stringify({conc: actAsm && actAsm.at[0].f.conc, bypass: actTr && actTr.at[0].f.bypass}));

      const nd0 = (reExp.nanodrop || [])[0] || {};
      T.check('outside_entities_still_sanitized',
        typeof nd0.id === 'string' && /^imp1_/.test(nd0.id) && (nd0.conc === '' || nd0.conc === null),
        JSON.stringify(nd0));

      T.check('no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      tmpFiles.forEach(f => { try { fs.unlinkSync(f); } catch (_) {} });
      await close();
    }
  });

  T.done();
})();
