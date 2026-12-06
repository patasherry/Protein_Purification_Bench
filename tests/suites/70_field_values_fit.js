// 70 field values fit: a small field that shows a value the app chose (the assumed UV path, the "Show" crop choice,
// the "Comes from" branch choice and its example) shows the whole value, at desktop and phone width.
// UI and DOM only: measures the rendered text with the field's own font against the field's content box.
const {open, H, suite, src} = require('../lib/harness');

/* text width of the shown value (or the placeholder when empty) vs the room inside the field.
   A number input loses about 18 px to its spinner, a select about 20 px to its arrow, both kept out of the room. */
const fit = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null;
  const cs = getComputedStyle(e), c = document.createElement('canvas').getContext('2d'); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const t = e.tagName === 'SELECT' ? (e.options[e.selectedIndex] || {}).text || '' : e.value || e.placeholder || '';
  const room = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (e.type === 'number' ? 18 : 0) - (e.tagName === 'SELECT' && parseFloat(cs.paddingRight) < 16 ? 20 : 0);
  return {t, need: Math.ceil(c.measureText(t).width), room: Math.floor(room)}; }, sel);
const ok = r => !!r && !!r.t && r.need <= r.room;

(async () => {
  const T = suite('70_field_values_fit');
  for (const w of [1440, 390]) {
    const {p, errs, close} = await open({width: w, height: 900}), h = H(p);
    await T.t(`${w}`, async () => {
      await h.newProject('Field fit'); await h.addRun(src('his')); await h.addRun(src('s200'));
      /* the SEC run card: the UV path is not in the file, so the field shows the assumed path */
      const path = await fit(p, '#list .trace:last-of-type input[data-k="path"]') || await fit(p, 'input[data-k="path"]');
      T.check(`${w}:uv_path_assumed_fits`, ok(path), JSON.stringify(path));
      /* the crop choice, set to the one with the longest label */
      const crop = await p.$$eval('select[data-k="crop"]', ss => ss.filter(s => s.getClientRects().length).map(s => '#' + s.id));
      T.check(`${w}:crop_select_shown`, crop.length > 0, JSON.stringify(crop));
      if (crop.length) { const longest = await p.$eval(crop[0], s => [...s.options].sort((a, b) => b.text.length - a.text.length)[0].value);
        await p.selectOption(crop[0], longest); await h.wait(400);
        const r = await fit(p, crop[0]); T.check(`${w}:crop_choice_fits`, ok(r), JSON.stringify(r)); }
      /* the second step's branch box: "Comes from" at its default, and the example in "Which fraction or pool" */
      const from = await fit(p, '#ssFrom');
      T.check(`${w}:comes_from_default_fits`, ok(from), JSON.stringify(from));
      const note = await fit(p, '#ssFromNote');
      T.check(`${w}:branch_note_example_fits`, ok(note), JSON.stringify(note));
    });
    T.check(`${w}:no_page_errors`, !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
