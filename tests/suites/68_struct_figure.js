// 68 struct figure: optional 3D protein structure panel in the composite workflow figure,
// pinned target-protein title card in the side menu, and Cα thumbnail previews on Home project cards.
// Drives only UI and DOM with a synthetic 2-chain mmCIF model; verifies exported SVG geometry via harness helpers.
const {open, H, suite, path, fs, RES, src} = require('../lib/harness');

function makeSyntheticCif() {
  const seq = 'MKKVLIVYGGGSKLEQAAKLLN';
  const aa3 = {
    M: 'MET', K: 'LYS', V: 'VAL', L: 'LEU', I: 'ILE', Y: 'TYR',
    G: 'GLY', S: 'SER', E: 'GLU', Q: 'GLN', A: 'ALA', N: 'ASN'
  };
  const lines = [
    'data_9AB1',
    '_entry.id 9AB1',
    "_struct.title 'Synthetic homodimeric kinase domain'",
    "_exptl.method 'X-RAY DIFFRACTION'",
    '_refine.ls_d_res_high 1.85',
    'loop_',
    '_entity.id',
    '_entity.type',
    '_entity.pdbx_description',
    '_entity.formula_weight',
    '_entity.pdbx_number_of_molecules',
    "1 polymer 'Kinase catalytic subunit' 12450.0 2",
    'loop_',
    '_entity_poly.entity_id',
    '_entity_poly.type',
    '_entity_poly.pdbx_strand_id',
    '_entity_poly.pdbx_seq_one_letter_code_can',
    `1 'polypeptide(L)' A,B ${seq}`,
    'loop_',
    '_atom_site.group_PDB',
    '_atom_site.id',
    '_atom_site.label_atom_id',
    '_atom_site.label_comp_id',
    '_atom_site.label_asym_id',
    '_atom_site.auth_asym_id',
    '_atom_site.label_entity_id',
    '_atom_site.label_seq_id',
    '_atom_site.Cartn_x',
    '_atom_site.Cartn_y',
    '_atom_site.Cartn_z',
    '_atom_site.pdbx_PDB_model_num'
  ];
  let atomId = 1;
  ['A', 'B'].forEach((ch, ci) => {
    const sign = ci === 0 ? 1 : -1;
    const yOff = ci === 0 ? -6.5 : 6.5;
    for (let i = 0; i < seq.length; i++) {
      const ang = i * 1.745;
      const x = (i * 1.52).toFixed(3);
      const y = (yOff + sign * 2.3 * Math.cos(ang)).toFixed(3);
      const z = (sign * 2.3 * Math.sin(ang)).toFixed(3);
      const comp = aa3[seq[i]] || 'ALA';
      lines.push(`ATOM ${atomId++} CA ${comp} ${ch} ${ch} 1 ${i + 1} ${x} ${y} ${z} 1`);
    }
  });
  return lines.join('\n') + '\n';
}

const inspectExportSvg = (p, svg) => svg ? p.evaluate(raw => {
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
  const err = doc.querySelector('parsererror');
  const ids = [...doc.querySelectorAll('[id]')].map(e => e.getAttribute('id'));
  const dupIds = ids.filter((id, i) => ids.indexOf(id) !== i);
  const stGroup = doc.querySelector('[data-wf-struct]');
  const stLines = stGroup ? [...stGroup.querySelectorAll('line')] : [];
  const strokes = stLines.map(l => l.getAttribute('stroke') || '');
  const allGray = strokes.length > 0 && strokes.every(c => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c.trim());
    return !!m && m[1].toLowerCase() === m[2].toLowerCase() && m[2].toLowerCase() === m[3].toLowerCase();
  });
  const wfps = [...doc.querySelectorAll('[data-wfp]')].map(g => {
    const tr = g.getAttribute('transform') || '';
    const m = /translate\(\s*([-\d.]+)[,\s]+([-\d.]+)\s*\)/.exec(tr);
    return {id: g.getAttribute('data-wfp'), x: m ? +m[1] : 0, y: m ? +m[2] : 0};
  });
  const texts = [...doc.querySelectorAll('text')].map(t => t.textContent.replace(/\u00a0/g, ' ').trim()).filter(Boolean);
  const arrowHeads = [...doc.querySelectorAll('path[fill="#666666"][d*="Z"]')].length;
  return {
    xmlOk: !err,
    dupIds,
    hasUiFont: /Instrument Sans/i.test(raw),
    structCode: stGroup ? stGroup.getAttribute('data-wf-struct') : '',
    structLineCount: stLines.length,
    allGray,
    wfps,
    texts,
    arrowHeads
  };
}, svg) : Promise.resolve({xmlOk: false, dupIds: [], hasUiFont: false, structCode: '', structLineCount: 0, allGray: false, wfps: [], texts: [], arrowHeads: 0});

(async () => {
  const T = suite('68_struct_figure');
  const cifPath = path.join(RES, 'synth_dimer_9ab1.cif');
  fs.writeFileSync(cifPath, makeSyntheticCif());

  await T.t('title_card_workflow_panel_and_home_thumb', async () => {
    const {p, errs, close} = await open({width: 1440, height: 960}), h = H(p);
    await p.fill('#npProt', 'Kinase-9AB1');
    await h.newProject('Kinase Prep 1');

    /* 1. Title card is hidden when no structure is loaded */
    const tcInitVis = (await p.locator('#projTitleCard').count()) > 0 && await p.locator('#projTitleCard').isVisible();
    T.check('title_card.hidden_without_structure', !tcInitVis, 'title card should be hidden before loading structure');

    /* 2. The visible file control opens the existing structure picker and names predicted-model sources. */
    await h.step('construct');
    const fileButton = p.locator('#pdbFileBtn');
    const structureControls = await p.evaluate(() => {
      const button = document.querySelector('#pdbFileBtn');
      const label = button && button.closest('label');
      const hints = [...document.querySelectorAll('#protPanel .hint')].map(el => el.innerText.replace(/\s+/g, ' ').trim());
      return {visible: !!(button && button.offsetParent), label: label ? label.innerText.replace(/\s+/g, ' ').trim() : '', hint: hints.find(t => /AlphaFold DB/.test(t)) || ''};
    });
    T.check('structure_file_control.visible_and_predicted_models_named', !!(structureControls.visible && /PDB entry or predicted model/.test(structureControls.label) && /AlphaFold DB, ColabFold, or AlphaFold 3/.test(structureControls.hint)), JSON.stringify(structureControls));
    const [chooser] = await Promise.all([
      p.waitForEvent('filechooser'),
      fileButton.click()
    ]);
    T.check('structure_file_control.opens_existing_picker', await chooser.element().evaluate(el => el.id === 'pdbFile'), await chooser.element().evaluate(el => el.id));

    /* Load synthetic 2-chain mmCIF via the existing #pdbFile input. */
    await p.setInputFiles('#pdbFile', cifPath);
    await h.wait(500);

    const tcGeom = await p.evaluate(() => {
      const tc = document.getElementById('projTitleCard');
      const ps = document.querySelector('#panel .psearch');
      if (!tc || tc.hidden) return null;
      const r = tc.getBoundingClientRect(), pr = ps ? ps.getBoundingClientRect() : null;
      const svg = tc.querySelector('svg.struct-thumb-svg');
      const sr = svg ? svg.getBoundingClientRect() : null;
      return {
        w: r.width, h: r.height, top: r.top,
        aboveSearch: pr ? r.bottom <= pr.top + 4 : false,
        svgW: sr ? sr.width : 0, svgH: sr ? sr.height : 0,
        lines: svg ? svg.querySelectorAll('line').length : 0,
        text: tc.innerText.replace(/\s+/g, ' ').trim(),
        hasToggle: !!tc.querySelector('#tc-structPanel')
      };
    });
    T.check('title_card.visible_above_search', !!(tcGeom && tcGeom.w > 180 && tcGeom.h > 50 && tcGeom.aboveSearch), JSON.stringify(tcGeom));
    T.check('title_card.renders_ca_thumb_and_meta', !!(tcGeom && tcGeom.svgW >= 36 && tcGeom.svgH >= 24 && tcGeom.lines >= 20 && /9AB1/.test(tcGeom.text) && /2 chains/.test(tcGeom.text) && /24\.9 kDa/.test(tcGeom.text) && /1\.85 Å/.test(tcGeom.text) && tcGeom.hasToggle), JSON.stringify(tcGeom));

    /* Searching settings keeps the pinned title card visible */
    await p.fill('#panelSearch', 'chromatogram');
    await h.wait(250);
    const tcDuringSearch = (await p.locator('#projTitleCard').count()) > 0 && await p.locator('#projTitleCard').isVisible();
    T.check('title_card.stays_visible_during_search', tcDuringSearch, 'pinned title card must remain visible during settings search');
    await p.fill('#panelSearch', '');
    await h.wait(200);

    /* 3. Add two chromatography runs to form a purification workflow */
    await h.addRun(src('his'));
    await h.suggest();
    await h.addRun(src('s200'));
    await h.suggest();

    /* Title card stays pinned when on run and workflow steps */
    await h.step('figure');
    await h.wait(300);
    const tcOnWf = (await p.locator('#projTitleCard').count()) > 0 && await p.locator('#projTitleCard').isVisible();
    T.check('title_card.visible_across_steps', tcOnWf, 'title card stays visible on workflow step');

    /* Baseline workflow figure (before enabling structure panel) */
    const sumBefore = JSON.stringify(await h.sumTable());
    const methBefore = await h.methods();
    const svgBase = await h.exportSvg();
    const infoBase = await inspectExportSvg(p, svgBase);
    T.check('wf.off_by_default', infoBase.xmlOk && !infoBase.structCode, infoBase.structCode);

    /* 4. Enable structure panel from the pinned title card and verify checkbox sync */
    if (await p.locator('#tc-structPanel').count()) {
      await p.locator('#tc-structPanel').check();
      await h.wait(350);
    }
    const wfCbSynced = (await p.locator('#wf-structPanel').count()) > 0 && await p.locator('#wf-structPanel').isChecked();
    T.check('wf.checkboxes_synced', wfCbSynced, 'wf-structPanel synced with tc-structPanel');

    /* Row layout (default end placement): structure panel at end, valid SVG, no clipped/overlapping text, no extra flow arrow */
    const svgRowEnd = await h.exportSvg();
    const infoRowEnd = await inspectExportSvg(p, svgRowEnd);
    const boxesRowEnd = await h.svgBoxes(svgRowEnd);
    const ovRowEnd = await h.overlaps();
    const wfStructEnd = infoRowEnd.wfps.find(x => x.id === 'wfstruct');
    const otherMaxX = Math.max(0, ...infoRowEnd.wfps.filter(x => x.id !== 'wfstruct').map(x => x.x));

    T.check('wf.row_end_renders_structure', infoRowEnd.xmlOk && !infoRowEnd.dupIds.length && !infoRowEnd.hasUiFont && infoRowEnd.structCode === '9AB1' && infoRowEnd.structLineCount >= 30, JSON.stringify(infoRowEnd));
    T.check('wf.row_end_has_caption_and_scalebar', infoRowEnd.texts.some(t => /Protein structure/.test(t)) && infoRowEnd.texts.includes('10 Å') && infoRowEnd.texts.some(t => /9AB1.*2 chains.*24\.9 kDa/.test(t)), infoRowEnd.texts.join(' | '));
    T.check('wf.row_end_placed_after_runs', !!(wfStructEnd && wfStructEnd.x > otherMaxX), JSON.stringify(infoRowEnd.wfps));
    T.check('wf.row_end_no_extra_flow_arrow', infoRowEnd.arrowHeads === infoBase.arrowHeads, `arrows before=${infoBase.arrowHeads}, after=${infoRowEnd.arrowHeads}`);
    T.check('wf.row_end_no_clipped_or_overlapping_text', boxesRowEnd.clipped.length === 0 && ovRowEnd.length === 0, `clipped=${JSON.stringify(boxesRowEnd.clipped)} overlaps=${JSON.stringify(ovRowEnd)}`);

    await p.screenshot({path: path.join(RES, 'shot_wf_struct_row.png')});

    /* 5. Placement at start (with Construct) */
    await h.step('construct');
    if ((await p.locator('#pr-structPos').count()) > 0 && await p.locator('#pr-structPos').isVisible()) {
      await p.selectOption('#pr-structPos', 'start');
      await h.wait(300);
    }
    await h.step('figure');
    await h.wait(300);
    const svgRowStart = await h.exportSvg();
    const infoRowStart = await inspectExportSvg(p, svgRowStart);
    const boxesRowStart = await h.svgBoxes(svgRowStart);
    const wfStructStart = infoRowStart.wfps.find(x => x.id === 'wfstruct');
    const runMinX = Math.min(...infoRowStart.wfps.filter(x => x.id !== 'wfstruct').map(x => x.x));
    T.check('wf.row_start_placed_first', !!(wfStructStart && wfStructStart.x < runMinX && boxesRowStart.clipped.length === 0), JSON.stringify({wfps: infoRowStart.wfps, clipped: boxesRowStart.clipped}));

    /* Restore placement to 'end' */
    await h.step('construct');
    if ((await p.locator('#pr-structPos').count()) > 0 && await p.locator('#pr-structPos').isVisible()) {
      await p.selectOption('#pr-structPos', 'end');
      await h.wait(250);
    }
    await h.step('figure');
    await h.wait(250);

    /* 6. Grid and Stacked layouts: zero text clipping, structure rendered */
    await p.locator('label[for="wf-grid"]').click();
    await h.wait(300);
    const svgGrid = await h.exportSvg();
    const infoGrid = await inspectExportSvg(p, svgGrid);
    const boxesGrid = await h.svgBoxes(svgGrid);
    T.check('wf.grid_layout_fits', infoGrid.xmlOk && infoGrid.structCode === '9AB1' && boxesGrid.clipped.length === 0, JSON.stringify(boxesGrid.clipped));

    await p.locator('label[for="wf-stack"]').click();
    await h.wait(300);
    const svgStack = await h.exportSvg();
    const infoStack = await inspectExportSvg(p, svgStack);
    const boxesStack = await h.svgBoxes(svgStack);
    T.check('wf.stack_layout_fits', infoStack.xmlOk && infoStack.structCode === '9AB1' && boxesStack.clipped.length === 0, JSON.stringify(boxesStack.clipped));

    await p.locator('label[for="wf-row"]').click();
    await h.wait(300);

    /* 7. Grayscale palette compliance */
    if (await p.locator('#moreBtn').isVisible()) {
      await p.click('#moreBtn');
      await h.wait(200);
    }
    await p.selectOption('#o-palette', 'gray');
    await h.wait(300);
    const svgGray = await h.exportSvg();
    const infoGray = await inspectExportSvg(p, svgGray);
    T.check('wf.grayscale_palette_pure_neutral', infoGray.structLineCount >= 30 && infoGray.allGray, `lines=${infoGray.structLineCount}, allGray=${infoGray.allGray}`);
    await p.selectOption('#o-palette', 'okabe');
    await h.wait(250);

    /* 8. Interactive click-to-edit panel title via #wfTool */
    const stBox = await p.evaluate(() => {
      const g = document.querySelector('#paper svg [data-wfp="wfstruct"]');
      if (!g) return null;
      const r = g.getBoundingClientRect();
      return {x: r.left + r.width / 2, y: r.top + Math.min(24, r.height / 3)};
    });
    if (stBox) {
      await p.mouse.click(stBox.x, stBox.y);
      await h.wait(250);
      if (await p.locator('#wfT').isVisible()) {
        await p.fill('#wfT', 'Crystal dimer (9AB1)');
        await p.dispatchEvent('#wfT', 'input');
        await h.wait(300);
        await p.keyboard.press('Escape');
      }
    }
    const svgCustomTitle = await h.exportSvg();
    const infoCustomTitle = await inspectExportSvg(p, svgCustomTitle);
    T.check('wf.custom_panel_title_saved', infoCustomTitle.texts.some(t => /Crystal dimer \(9AB1\)/.test(t)), infoCustomTitle.texts.join(' | '));

    /* 9. Scientific invariance: summary table and Methods text unchanged */
    const sumAfter = JSON.stringify(await h.sumTable());
    const methAfter = await h.methods();
    T.check('wf.summary_and_methods_unchanged', sumAfter === sumBefore && methAfter === methBefore, 'summary table and methods text must not change');

    /* 10. Home screen project card Cα thumbnail and PDB badge in List & Grid views + reload persistence */
    await h.wait(400);
    await p.click('#homeBtn');
    await h.wait(500);

    const homeListCard = await p.evaluate(() => {
      const card = document.querySelector('#projList .pcard');
      if (!card) return null;
      const svg = card.querySelector('.pstruct-thumb svg.struct-thumb-svg');
      const badge = card.querySelector('.pdb-badge');
      const sr = svg ? svg.getBoundingClientRect() : null;
      return {
        hasSvg: !!svg,
        w: sr ? sr.width : 0,
        h: sr ? sr.height : 0,
        lines: svg ? svg.querySelectorAll('line').length : 0,
        badge: badge ? badge.textContent.trim() : ''
      };
    });
    T.check('home.list_card_has_struct_thumb_and_badge', !!(homeListCard && homeListCard.hasSvg && homeListCard.w >= 28 && homeListCard.h >= 18 && homeListCard.lines >= 20 && homeListCard.badge === '9AB1'), JSON.stringify(homeListCard));

    await p.click('#homeViewGrid');
    await h.wait(300);
    const homeGridCard = await p.evaluate(() => {
      const svg = document.querySelector('#projList .pcard .pstruct-thumb svg.struct-thumb-svg');
      const sr = svg ? svg.getBoundingClientRect() : null;
      return sr ? {w: sr.width, h: sr.height} : null;
    });
    T.check('home.grid_card_has_larger_struct_thumb', !!(homeGridCard && homeGridCard.w >= 40 && homeGridCard.h >= 28), JSON.stringify(homeGridCard));

    await p.screenshot({path: path.join(RES, 'shot_home_struct_cards.png')});

    /* Reload page and verify thumbnail persists from IndexedDB metadata without opening the project */
    await p.reload();
    await h.wait(900);
    const homeAfterReload = await p.evaluate(() => {
      const svg = document.querySelector('#projList .pcard .pstruct-thumb svg.struct-thumb-svg');
      const badge = document.querySelector('#projList .pcard .pdb-badge');
      return {hasSvg: !!(svg && svg.querySelectorAll('line').length >= 20), badge: badge ? badge.textContent.trim() : ''};
    });
    T.check('home.persists_across_reload', !!(homeAfterReload && homeAfterReload.hasSvg && homeAfterReload.badge === '9AB1'), JSON.stringify(homeAfterReload));

    T.check('no_page_errors', !errs.length, errs.join(' | '));
    await close();
  });

  await T.t('predicted_model_alphafold_filename_caption', async () => {
    const {p, errs, close} = await open({width: 1440, height: 960}), h = H(p);
    try {
      const seq = 'MKKVLIVYGGGSKLEQAAKLLN';
      const aa3 = {M: 'MET', K: 'LYS', V: 'VAL', L: 'LEU', I: 'ILE', Y: 'TYR', G: 'GLY', S: 'SER', E: 'GLU', Q: 'GLN', A: 'ALA', N: 'ASN'};
      const f8 = v => v.toFixed(3).padStart(8);
      const pdbLines = [];
      for (let i = 0; i < seq.length; i++) {
        const ang = i * 1.745;
        pdbLines.push(`ATOM  ${String(i + 1).padStart(5)}  CA  ${aa3[seq[i]] || 'ALA'} A${String(i + 1).padStart(4)}    ${f8(i * 1.52)}${f8(2.3 * Math.cos(ang))}${f8(2.3 * Math.sin(ang))}  1.00 90.00           C`);
      }
      pdbLines.push('TER', 'END', '');
      await h.newProject('Predicted Model Caption');
      await h.step('construct');
      await p.setInputFiles('#pdbFile', {name: 'AF-Q5VSL9-F1-model_v4.pdb', mimeType: 'chemical/x-pdb', buffer: Buffer.from(pdbLines.join('\n'))});
      await h.wait(600);
      const pdbCodeVal = await p.locator('#pdbCode').inputValue();
      await h.addRun(src('his'));
      await h.suggest();
      await h.step('figure');
      await h.wait(300);
      if (await p.locator('#tc-structPanel').count()) {
        await p.locator('#tc-structPanel').check();
        await h.wait(350);
      }
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const txtList = boxes.texts.map(t => t.t.replace(/\u00a0/g, ' ').trim());
      const joined = txtList.join(' | ');
      T.check('predicted_model.no_invented_pdb_code_5vsl', !txtList.some(t => /\b5VSL\b/.test(t)) && pdbCodeVal === '', JSON.stringify({pdbCodeVal, txtList}));
      T.check('predicted_model.shows_accession_and_predicted_label', /Q5VSL9/.test(joined) && /Predicted model/i.test(joined) && boxes.clipped.length === 0, JSON.stringify({joined, clipped: boxes.clipped}));
      T.check('predicted_model.no_page_errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
  process.exit(0);
})();
