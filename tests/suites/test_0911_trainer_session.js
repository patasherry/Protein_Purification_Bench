// quick: ^trainer: session and state$
// quick: ^trainer: mode and shell$
// quick: ^app boot$
const {open, suite, H, src, fs} = require('../lib/harness');
(async () => {
  const T = suite('test_0911_trainer_session');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  const downloadJson = async (page, sel = '#practiceSave') => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
    return JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  };
  const uploadJson = (page, obj) => page.setInputFiles('#practiceFile', {
    name: 'session.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj))
  });
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#homeSettings');
    await p.click('label[for="ht-dark"]');
    await p.click('#homeSettingsClose');
    await p.click('#homeTutorial');
    await p.click('#tutNext');
    await p.goto(p.url().split('#')[0]);
    await p.reload();
    await p.waitForSelector('#practice');
    const otherStorage = () => p.evaluate(() => Object.entries(localStorage)
      .filter(([key]) => key !== 'ppb-trainer-session').sort());
    const original = await otherStorage();
    await p.click('#practice');
    if (!T.check('#practiceNew available', await p.isVisible('#practiceNew'))) return;
    const identity = () => p.innerText('#practiceIdentity');
    const first = await identity();
    const pending = p.waitForEvent('download');
    await p.click('#practiceSave');
    const path = await (await pending).path();
    await p.click('#practiceNew');
    const second = await identity();
    T.check('new id', first !== second);
    for (const text of ['{', '{}', '{"kind":"ppb-trainer-session","schemaVersion":100}']) {
      await p.setInputFiles('#practiceFile', {name:'bad.json', mimeType:'application/json', buffer:Buffer.from(text)});
      await p.waitForSelector('#practiceNotice:not(:empty)');
      await p.reload();
      T.check('rejected ' + text, await identity() === second);
    }
    const tamperedPath = require('path').join(__dirname, '..', 'data', 'trainer_tampered_a280.json');
    await p.setInputFiles('#practiceFile', tamperedPath);
    await p.waitForFunction(() => document.querySelector('#practiceNotice').textContent.trim().length > 0 || document.querySelector('#trainer').innerText.includes('999.999'));
    const tamperedNotice = await p.innerText('#practiceNotice');
    const tamperedTrainer = await p.innerText('#trainer');
    T.check('tampered notice shown', tamperedNotice.trim().length > 0, tamperedNotice);
    T.check('tampered keeps active session', await identity() === second, await identity());
    T.check('tampered value absent', !tamperedTrainer.includes('999.999'));
    await p.reload();
    T.check('tampered absent after reload', await identity() === second && !(await p.innerText('#trainer')).includes('999.999'));
    await p.setInputFiles('#practiceFile', path);
    await p.getByText(first, {exact:true}).waitFor();
    await p.reload();
    T.check('restored', await identity() === first);
    T.check('storage isolation', JSON.stringify(await otherStorage()) === JSON.stringify(original));
    await p.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){ throw new Error('blocked'); }}));
    await p.reload();
    T.check('fallback', (await p.innerText('#practiceStorage')).includes('unavailable'));
  });

  await T.t('boundary and invalid seeds', async () => {
    const b = await open();
    const bp = b.p;
    bp.setDefaultTimeout(3000);
    try {
      await bp.click('#practice');
      await bp.waitForSelector('#trainer:not([hidden])');
      const startSeeded = async raw => {
        if (await bp.isVisible('#practiceSeed')) {
          await bp.fill('#practiceSeed', raw);
          await bp.click('#practiceNew');
          if (await bp.isVisible('#practiceNewConfirmBtn')) await bp.click('#practiceNewConfirmBtn');
        } else {
          await bp.goto(bp.url().split('#')[0] + '#trainer?seed=' + encodeURIComponent(raw));
          if (!(await bp.isVisible('#trainer'))) await bp.click('#practice');
        }
      };

      await startSeeded('0');
      const s0 = await downloadJson(bp);
      const id0 = await bp.innerText('#practiceIdentity');
      T.check('seed 0 accepted in Guided Standin',
        s0.scenario === 'standin' && Number.isInteger(s0.seed) && s0.seed === 0 && id0.includes('Seed 0 · standin'), id0);

      if (await bp.isVisible('#practiceSeed')) await bp.fill('#practiceSeed', '');
      await bp.click('#practiceNew');
      const sRand = await downloadJson(bp);
      T.check('blank seed generates valid uint32 session',
        sRand.id !== s0.id && Number.isInteger(sRand.seed) && sRand.seed >= 0 && sRand.seed <= 4294967295);

      await uploadJson(bp, s0);
      await bp.waitForFunction(id =>
        document.querySelector('#practiceIdentity').innerText.includes(id) ||
        document.querySelector('#practiceNotice').textContent.trim().length > 0, s0.id);
      const s0Re = await downloadJson(bp);
      T.check('seed 0 survives export and re-import',
        s0Re.id === s0.id && Number.isInteger(s0Re.seed) && s0Re.seed === 0 &&
        (await bp.innerText('#practiceIdentity')).includes('Seed 0 · standin'));

      await startSeeded('4294967295');
      const sMax = await downloadJson(bp);
      const idMax = await bp.innerText('#practiceIdentity');
      T.check('max uint32 seed 4294967295 accepted',
        sMax.scenario === 'standin' && Number.isInteger(sMax.seed) && sMax.seed === 4294967295 &&
        idMax.includes('Seed 4294967295 · standin'), idMax);

      await bp.click('#practiceNew');
      await uploadJson(bp, sMax);
      await bp.waitForFunction(id =>
        document.querySelector('#practiceIdentity').innerText.includes(id) ||
        document.querySelector('#practiceNotice').textContent.trim().length > 0, sMax.id);
      const sMaxRe = await downloadJson(bp);
      T.check('max uint32 seed 4294967295 survives export and re-import',
        sMaxRe.id === sMax.id && Number.isInteger(sMaxRe.seed) && sMaxRe.seed === 4294967295 &&
        (await bp.innerText('#practiceIdentity')).includes('Seed 4294967295 · standin'));

      const readStored = () => bp.evaluate(() => {
        const raw = localStorage.getItem('ppb-trainer-session');
        return raw ? JSON.parse(raw) : null;
      });

      // Active session with 1 operation to verify invalid seeds never reset active work
      await bp.click('#practiceCleave');
      const active = await readStored();
      const activeIdentity = await bp.innerText('#practiceIdentity');

      for (const badText of ['-1', '3.14', '4294967296', 'abc']) {
        await uploadJson(bp, active);
        await bp.waitForFunction(id => document.querySelector('#practiceIdentity').innerText.includes(id), active.id);
        if (await bp.isVisible('#practiceSeed')) {
          await bp.fill('#practiceSeed', badText);
          await bp.click('#practiceNew');
        }
        const notice = (await bp.innerText('#practiceNotice')).trim();
        const cur = await readStored();
        T.check('UI rejects invalid seed ' + badText + ' with notice and keeps session intact',
          /seed/i.test(notice) && !(await bp.isVisible('#practiceNewConfirm')) &&
          cur && cur.id === active.id && cur.seed === active.seed && cur.nodes.length === 1 &&
          (await bp.innerText('#practiceIdentity')) === activeIdentity, 'notice=' + notice);
      }

      const baseCandidate = {...active, nodes: []};
      delete baseCandidate.selectedDecisionId;
      const badImports = [['-1', -1], ['3.14', 3.14], ['4294967296', 4294967296], ['abc', 'abc']];
      for (let i = 0; i < badImports.length; i++) {
        const [label, badSeed] = badImports[i];
        await uploadJson(bp, active);
        await bp.waitForFunction(id => document.querySelector('#practiceIdentity').innerText.includes(id), active.id);
        const badId = 'bad-import-seed-' + i;
        await uploadJson(bp, {...baseCandidate, id: badId, seed: badSeed});
        await bp.waitForFunction(id =>
          document.querySelector('#practiceNotice').textContent.trim().length > 0 ||
          document.querySelector('#practiceIdentity').innerText.includes(id), badId);
        const notice = (await bp.innerText('#practiceNotice')).trim();
        const cur = await readStored();
        T.check('parsePractice rejects invalid seed ' + label + ' and preserves active session',
          notice.length > 0 && cur && cur.id === active.id && cur.seed === active.seed && cur.nodes.length === 1,
          'notice=' + notice + ' id=' + (cur && cur.id));
      }
    } finally {
      T.check('no page errors (boundary seeds)', !b.errs.length, b.errs.join(' | '));
      await b.close();
    }
  });

  await T.t('multi-step cross-student reproducibility', async () => {
    const sA = await open(), sB = await open();
    sA.p.setDefaultTimeout(3000);
    sB.p.setDefaultTimeout(3000);
    const runWorkflow = async sp => {
      await sp.click('#practiceCleave');
      const cleaveResult = (await sp.innerText('#practiceResult')).trim();
      const cleaveCard = await sp.innerText('#practiceSample');
      await sp.click('#practiceColumn');
      const columnResult = (await sp.innerText('#practiceResult')).trim();
      await sp.locator('#practiceResult button[data-output]', {hasText: 'Flow-through'}).click();
      await sp.click('[data-measure="A280"]');
      const ftA280_1 = (await sp.innerText('#practiceResult')).trim();
      const ftCard_1 = await sp.innerText('#practiceSample');
      await sp.click('[data-measure="A280"]');
      const ftA280_2 = (await sp.innerText('#practiceResult')).trim();
      const ftCard_2 = await sp.innerText('#practiceSample');
      const poolVal = await sp.locator('#practiceInput option', {hasText: /^Pool · /}).getAttribute('value');
      await sp.selectOption('#practiceInput', poolVal);
      await sp.click('[data-measure="activity"]');
      const poolActivity = (await sp.innerText('#practiceResult')).trim();
      const poolCard = await sp.innerText('#practiceSample');
      const exported = await downloadJson(sp);
      return {cleaveResult, cleaveCard, columnResult, ftA280_1, ftCard_1, ftA280_2, ftCard_2, poolActivity, poolCard, exported};
    };
    try {
      // Student A enters seed 20261220 via New session UI
      await sA.p.click('#practice');
      await sA.p.waitForSelector('#trainer:not([hidden])');
      if (await sA.p.isVisible('#practiceSeed')) {
        await sA.p.fill('#practiceSeed', '20261220');
        await sA.p.click('#practiceNew');
      }
      // Student B opens instructor link #trainer?seed=20261220 directly on a separate empty browser session
      const baseB = sB.p.url().split('#')[0];
      await sB.p.goto(baseB + '#trainer?seed=20261220');
      await sB.p.reload();
      if (!(await sB.p.isVisible('#trainer'))) {
        await sB.p.click('#practice');
        await sB.p.waitForSelector('#trainer:not([hidden])');
      }

      const resA = await runWorkflow(sA.p);
      const resB = await runWorkflow(sB.p);
      T.check('two independent Guided Standin sessions initialize with seed 20261220 and distinct session IDs',
        resA.exported.scenario === 'standin' && resB.exported.scenario === 'standin' &&
        resA.exported.seed === 20261220 && resB.exported.seed === 20261220 &&
        resA.exported.id !== resB.exported.id,
        `seeds=${resA.exported.seed},${resB.exported.seed}`);
      T.check('every displayed measurement matches character-for-character across independent sessions',
        /^\d+\.\d{3} AU$/.test(resA.ftA280_1) &&
        /^\d+\.\d{3} AU$/.test(resA.ftA280_2) &&
        /^\d+\.\d U$/.test(resA.poolActivity) &&
        resA.cleaveResult === resB.cleaveResult &&
        resA.cleaveCard === resB.cleaveCard &&
        resA.columnResult === resB.columnResult &&
        resA.ftA280_1 === resB.ftA280_1 &&
        resA.ftCard_1 === resB.ftCard_1 &&
        resA.ftA280_2 === resB.ftA280_2 &&
        resA.ftCard_2 === resB.ftCard_2 &&
        resA.poolActivity === resB.poolActivity &&
        resA.poolCard === resB.poolCard,
        `A=(${resA.ftA280_1}, ${resA.ftA280_2}, ${resA.poolActivity}) B=(${resB.ftA280_1}, ${resB.ftA280_2}, ${resB.poolActivity})`);
      T.check('repeat A280 ordinals on Flow-through remain distinct from each other',
        resA.exported.nodes[2]?.conditions?.ordinal === 1 &&
        resA.exported.nodes[3]?.conditions?.ordinal === 2 &&
        resA.exported.nodes[2]?.conditions?.measurementId !== resA.exported.nodes[3]?.conditions?.measurementId &&
        resA.ftA280_1 !== resA.ftA280_2,
        `${resA.ftA280_1} vs ${resA.ftA280_2}`);
    } finally {
      T.check('no page errors (reproducibility)', !sA.errs.length && !sB.errs.length, [...sA.errs, ...sB.errs].join(' | '));
      await sA.close();
      await sB.close();
    }
  });

  await T.t('existing-session protection on #trainer?seed=99', async () => {
    const e = await open();
    const ep = e.p;
    ep.setDefaultTimeout(3000);
    const readStored = () => ep.evaluate(() => {
      const raw = localStorage.getItem('ppb-trainer-session');
      return raw ? JSON.parse(raw) : null;
    });
    try {
      const base = ep.url().split('#')[0];
      await ep.click('#practice');
      await ep.waitForSelector('#trainer:not([hidden])');
      await ep.goto(base + '#trainer?seed=12345');
      const emptySeeded = await readStored();
      T.check('empty session with no nodes or notes initializes immediately from #trainer?seed=12345',
        !(await ep.isVisible('#practiceNewConfirm')) &&
        emptySeeded && emptySeeded.seed === 12345 &&
        emptySeeded.nodes.length === 0 &&
        (await ep.innerText('#practiceIdentity')).includes('Seed 12345 · standin'),
        `seed=${emptySeeded && emptySeeded.seed}`);

      if (await ep.isVisible('#practiceSeed')) {
        await ep.fill('#practiceSeed', '777');
        await ep.click('#practiceNew');
      }
      await ep.click('#practiceColumn');
      await ep.fill('#practiceNoteForm [name="observation"]', 'Sharp bound peak on IMAC');
      await ep.fill('#practiceNoteForm [name="interpretation"]', 'His6-SUMO fusion bound resin');
      await ep.fill('#practiceNoteForm [name="confidence"]', 'High');
      await ep.click('#practiceNoteForm button[type="submit"]');

      const orig = await readStored();
      const origIdentity = await ep.innerText('#practiceIdentity');
      const origEntries = await ep.innerText('#practiceEntries');

      // 1. In-page navigation to #trainer?seed=99 must NOT clobber active session
      await ep.goto(base + '#trainer?seed=99');
      const confirmInPage = await ep.isVisible('#practiceNewConfirm');
      const afterInPage = await readStored();
      T.check('in-page #trainer?seed=99 preserves session id, seed, node, and note and prompts',
        confirmInPage &&
        afterInPage.id === orig.id &&
        afterInPage.seed === orig.seed &&
        afterInPage.nodes.length === 1 &&
        JSON.stringify(afterInPage.nodes) === JSON.stringify(orig.nodes) &&
        (await ep.innerText('#practiceIdentity')) === origIdentity &&
        (await ep.innerText('#practiceEntries')) === origEntries,
        confirmInPage ? `id=${afterInPage.id} seed=${afterInPage.seed}` : 'confirmation prompt not shown');

      // 2. Reload at #trainer?seed=99 (cold load with non-empty localStorage) must ALSO protect active session
      await ep.reload();
      const trainerOpenOnReload = await ep.isVisible('#trainer');
      const confirmOnReload = trainerOpenOnReload && await ep.isVisible('#practiceNewConfirm');
      const savedBeforeReplace = confirmOnReload && await ep.isVisible('#practiceNewSaveBtn')
        ? await downloadJson(ep, '#practiceNewSaveBtn')
        : (trainerOpenOnReload ? await readStored() : null);
      T.check('reload at #trainer?seed=99 keeps existing session intact and offers download before replacing',
        trainerOpenOnReload &&
        confirmOnReload &&
        savedBeforeReplace !== null &&
        savedBeforeReplace.id === orig.id &&
        savedBeforeReplace.seed === orig.seed &&
        JSON.stringify(savedBeforeReplace.nodes) === JSON.stringify(orig.nodes) &&
        (await ep.innerText('#practiceEntries')).includes('Sharp bound peak on IMAC'),
        `trainerOpen=${trainerOpenOnReload} confirm=${confirmOnReload}`);

      // 3. Cancelling keeps existing session intact
      if (confirmOnReload) {
        await ep.click('#practiceNewCancel');
      } else if (!trainerOpenOnReload) {
        await ep.click('#practice');
        await ep.waitForSelector('#trainer:not([hidden])');
      }
      const afterCancel = await readStored();
      T.check('cancelling #trainer?seed=99 prompt keeps existing session intact',
        !(await ep.isVisible('#practiceNewConfirm')) &&
        afterCancel.id === orig.id &&
        afterCancel.seed === orig.seed &&
        afterCancel.nodes.length === 1 &&
        (await ep.innerText('#practiceEntries')).includes('Sharp bound peak on IMAC'));

      // 4. Confirming replaces the session with seed 99
      await ep.goto(base + '#trainer?seed=99');
      if (await ep.isVisible('#practiceNewConfirmBtn')) {
        await ep.click('#practiceNewConfirmBtn');
      }
      const replaced = await readStored();
      T.check('confirming #trainer?seed=99 starts fresh session with seed 99',
        !(await ep.isVisible('#practiceNewConfirm')) &&
        replaced.id !== orig.id &&
        replaced.seed === 99 &&
        replaced.nodes.length === 0 &&
        (await ep.innerText('#practiceIdentity')).includes('Seed 99 · standin'),
        `seed=${replaced.seed} nodes=${replaced.nodes.length}`);

      // 5. Invalid ?seed= URL leaves non-empty active session intact with notice
      await ep.click('[data-measure="A280"]');
      const seededActive = await readStored();
      await ep.goto(base + '#trainer?seed=abc');
      const badUrlNotice = (await ep.innerText('#practiceNotice')).trim();
      const afterBadUrl = await readStored();
      T.check('invalid #trainer?seed=abc shows notice without clobbering active session',
        /seed/i.test(badUrlNotice) &&
        !(await ep.isVisible('#practiceNewConfirm')) &&
        afterBadUrl.id === seededActive.id &&
        afterBadUrl.seed === seededActive.seed &&
        afterBadUrl.nodes.length === seededActive.nodes.length,
        'notice=' + badUrlNotice);
    } finally {
      T.check('no page errors (existing-session protection)', !e.errs.length, e.errs.join(' | '));
      await e.close();
    }
  });

  await T.t('pseudonymous assignment or lab ID on exported sessions', async () => {
    const sA = await open(), sB = await open();
    sA.p.setDefaultTimeout(3000);
    sB.p.setDefaultTimeout(3000);
    const downloadWithMeta = async (page, sel = '#practiceSave') => {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
      return {
        filename: dl.suggestedFilename(),
        json: JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
      };
    };
    const readStored = page => page.evaluate(() => {
      const raw = localStorage.getItem('ppb-trainer-session');
      return raw ? JSON.parse(raw) : null;
    });
    const runPoolA280 = async page => {
      await page.click('#practiceColumn');
      const colResult = (await page.innerText('#practiceResult')).trim();
      const poolVal = await page.locator('#practiceInput option', {hasText: /^Pool · /}).getAttribute('value');
      await page.selectOption('#practiceInput', poolVal);
      await page.click('[data-measure="A280"]');
      const a280 = (await page.innerText('#practiceResult')).trim();
      const sampleCard = await page.innerText('#practiceSample');
      return {colResult, a280, sampleCard};
    };
    try {
      await sA.p.click('#practice');
      await sA.p.waitForSelector('#trainer:not([hidden])');
      await sB.p.click('#practice');
      await sB.p.waitForSelector('#trainer:not([hidden])');

      const fieldB = sB.p.locator('#practiceAssignmentId');
      const hasField = (await fieldB.count()) > 0 && await fieldB.isVisible();
      let labelText = '', helpText = '', isRequired = true;
      if (hasField) {
        const meta = await sB.p.evaluate(() => {
          const input = document.querySelector('#practiceAssignmentId');
          const label = document.querySelector('label[for="practiceAssignmentId"]') || input?.closest('label');
          const descId = input?.getAttribute('aria-describedby');
          const desc = descId ? document.getElementById(descId) : null;
          return {
            labelText: label ? label.innerText.trim() : '',
            helpText: desc ? desc.innerText.trim() : '',
            required: Boolean(input?.required)
          };
        });
        labelText = meta.labelText;
        helpText = meta.helpText;
        isRequired = meta.required;
      }
      T.check('optional Assignment/Lab ID label avoids student name and discloses local storage and file inclusion',
        hasField &&
        !isRequired &&
        /Assignment ID|Lab ID/i.test(labelText) &&
        !/student\s*name|legal\s*name|full\s*name/i.test(labelText) &&
        /pseudonym|course|bench/i.test(helpText) &&
        /local/i.test(helpText) &&
        /download/i.test(helpText) &&
        /file/i.test(helpText),
        `label=${JSON.stringify(labelText)} help=${JSON.stringify(helpText)}`);

      // Check 2: Two Guided Standin sessions with identical seed 424242; empty in A, "Sec02-Bench04 <script>" in B
      await sA.p.fill('#practiceSeed', '424242');
      await sA.p.click('#practiceNew');
      await sB.p.fill('#practiceSeed', '424242');
      await sB.p.click('#practiceNew');
      if (hasField) {
        await sB.p.fill('#practiceAssignmentId', 'Sec02-Bench04 <script>');
      }

      const outA = await runPoolA280(sA.p);
      const outB = await runPoolA280(sB.p);
      const dlA = await downloadWithMeta(sA.p);
      const dlB = await downloadWithMeta(sB.p);

      const identityB = await sB.p.innerText('#practiceIdentity');
      const inputValB = hasField ? await sB.p.inputValue('#practiceAssignmentId') : '';
      const scriptCountB = await sB.p.locator('#trainer script').count();

      T.check('seed 424242 Pool A280 is identical with or without Assignment ID and <script> renders strictly as plain text',
        dlA.json.scenario === 'standin' &&
        dlB.json.scenario === 'standin' &&
        dlA.json.seed === 424242 &&
        dlB.json.seed === 424242 &&
        /^\d+\.\d{3} AU$/.test(outA.a280) &&
        outA.a280 === outB.a280 &&
        outA.colResult === outB.colResult &&
        outA.sampleCard === outB.sampleCard &&
        !JSON.stringify(dlB.json.nodes).includes('Sec02-Bench04') &&
        inputValB === 'Sec02-Bench04 <script>' &&
        identityB.includes('Sec02-Bench04 <script>') &&
        scriptCountB === 0,
        `A280=(${outA.a280} vs ${outB.a280}) identityB=${identityB}`);

      // Check 3: Download filename sanitization + JSON assignmentId + empty fallback
      T.check('downloaded session B filename uses sanitized ASCII slug practice-sec02-bench04-*.json and preserves assignmentId in JSON',
        dlB.filename.startsWith('practice-sec02-bench04-') &&
        dlB.filename.endsWith('.json') &&
        /^practice-sec02-bench04-[a-z0-9]+\.json$/.test(dlB.filename) &&
        dlB.json.assignmentId === 'Sec02-Bench04 <script>' &&
        dlA.filename === 'practice-' + dlA.json.id + '.json' &&
        dlA.json.assignmentId === '',
        `fileB=${dlB.filename} assignB=${JSON.stringify(dlB.json.assignmentId)} fileA=${dlA.filename}`);

      // Re-import session B into page A, verify faithful text round-trip, trimming/80-char cap, empty-slug fallback, and malformed rejection
      await uploadJson(sA.p, dlB.json);
      await sA.p.waitForFunction(id => document.querySelector('#practiceIdentity').innerText.includes(id), dlB.json.id);
      const reimportedVal = hasField ? await sA.p.inputValue('#practiceAssignmentId') : '';
      const reimportedIdentity = await sA.p.innerText('#practiceIdentity');
      const reimportedScripts = await sA.p.locator('#trainer script').count();

      let cappedVal = '', fallbackFile = '';
      if (hasField) {
        await sA.p.fill('#practiceAssignmentId', '   ' + 'Sec02-Bench04-'.repeat(7) + '   ');
        const dlCapped = await downloadWithMeta(sA.p);
        cappedVal = dlCapped.json.assignmentId;
        await sA.p.fill('#practiceAssignmentId', '   <script>   ');
        const dlTagOnly = await downloadWithMeta(sA.p);
        fallbackFile = dlTagOnly.filename;
      }

      const activeBeforeBad = await readStored(sB.p);
      await uploadJson(sB.p, {...dlA.json, id: 'bad-assign-type', assignmentId: 12345});
      await sB.p.waitForFunction(id =>
        document.querySelector('#practiceNotice').textContent.trim().length > 0 ||
        document.querySelector('#practiceIdentity').innerText.includes(id), 'bad-assign-type');
      const badAssignNotice = (await sB.p.innerText('#practiceNotice')).trim();
      const activeAfterBad = await readStored(sB.p);

      T.check('assignmentId survives re-import as plain text, trims and caps at 80 chars, falls back when slug is empty, and rejects non-string types atomically',
        reimportedVal === 'Sec02-Bench04 <script>' &&
        reimportedIdentity.includes('Sec02-Bench04 <script>') &&
        reimportedScripts === 0 &&
        typeof cappedVal === 'string' && cappedVal.length > 0 && cappedVal.length <= 80 && cappedVal === cappedVal.trim() &&
        fallbackFile === 'practice-' + dlB.json.id + '.json' &&
        badAssignNotice.length > 0 &&
        activeAfterBad && activeAfterBad.id === activeBeforeBad.id &&
        activeAfterBad.assignmentId === 'Sec02-Bench04 <script>',
        `reimport=${JSON.stringify(reimportedVal)} len=${cappedVal.length} fallback=${fallbackFile} notice=${badAssignNotice}`);

      // Check 4: Import a Batch 1 session lacking assignmentId and confirm it loads cleanly with assignmentId === ''
      const batch1 = structuredClone(dlA.json);
      batch1.id = 'batch1-no-assignment-id';
      delete batch1.assignmentId;
      delete batch1.selectedDecisionId;
      for (const node of batch1.nodes) {
        delete node.notes;
        delete node.prediction;
        delete node.decisionId;
        delete node.attemptId;
      }
      await uploadJson(sB.p, batch1);
      await sB.p.waitForFunction(id =>
        document.querySelector('#practiceIdentity').innerText.includes(id) ||
        document.querySelector('#practiceNotice').textContent.trim().length > 0, batch1.id);
      const storedBatch1 = await readStored(sB.p);
      const dlBatch1 = await downloadWithMeta(sB.p);
      const inputBatch1 = hasField ? await sB.p.inputValue('#practiceAssignmentId') : null;
      const noticeBatch1 = (await sB.p.innerText('#practiceNotice')).trim();

      T.check('Batch 1 session lacking assignmentId loads cleanly with assignmentId === ""',
        noticeBatch1 === '' &&
        storedBatch1 && storedBatch1.id === batch1.id &&
        storedBatch1.assignmentId === '' &&
        dlBatch1.json.id === batch1.id &&
        dlBatch1.json.nodes.length === 2 &&
        dlBatch1.json.assignmentId === '' &&
        dlBatch1.filename === 'practice-' + batch1.id + '.json' &&
        inputBatch1 === '' &&
        !(await sB.p.innerText('#practiceIdentity')).includes('Sec02-Bench04'),
        `notice=${JSON.stringify(noticeBatch1)} assign=${JSON.stringify(dlBatch1.json.assignmentId)} file=${dlBatch1.filename}`);
    } finally {
      T.check('no page errors (assignment ID)', !sA.errs.length && !sB.errs.length, [...sA.errs, ...sB.errs].join(' | '));
      await sA.close();
      await sB.close();
    }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
