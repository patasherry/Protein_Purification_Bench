// 2066 QC Passport wording: a UV path typed on the run card is "entered", not "measured"; the NanoDrop box shows one ratio convention
// (A260/A280, as NanoDrop reports it); the SEC oligomer sentence in Results carries a shape caveat (#2066). UI, downloads and the saved SVG only.
const {open, H, suite, src, RES, path, fs} = require('../lib/harness');
(async () => {
  const T = suite('2066_passport_wording');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(15000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Passport wording'); await h.addRun(src('his')); await h.suggest(); await h.wait(300);
    const rid = ((await h.timeline()).find(x => /^run:/.test(x.k)) || {k: 'run:'}).k.slice(4);
    await h.step('run:' + rid);
    const pathInp = p.locator(`#list .trace.run[data-id="${rid}"] [data-k="path"]`);
    await pathInp.evaluate(el => { let d = el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
    await pathInp.fill('5'); await pathInp.dispatchEvent('change'); await h.wait(200);
    await h.step('final'); await h.wait(250); await p.click('#ndManual'); await h.wait(200);
    const nd = async (k, v) => { await p.fill(`#ndList .ndr [data-ndk="${k}"]`, v); await p.dispatchEvent(`#ndList .ndr [data-ndk="${k}"]`, 'change'); };
    await nd('name', 'IMAC Eluate'); await nd('a280', '1.60'); await nd('r280', '0.55');
    await p.locator('#ndList .ndr details.nd-edit').evaluate(d => { d.open = true; });
    await p.selectOption('#ndList .ndr select[data-ndk="runId"]', rid); await h.wait(300);
    const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#savePassportSvg')]);
    const f = path.join(RES, 'passport-2066-' + Date.now() + '.svg'); await dl.saveAs(f); const svg = fs.readFileSync(f, 'utf8');
    const texts = (await h.svgBoxes(svg)).texts.map(t => t.t).join(' | ');
    T.check('passport.path-entered-not-measured', /Path 5(\.0)? mm \(entered\)/.test(texts) && !/Path 5(\.0)? mm \(measured\)/.test(texts), texts.slice(0, 600));
    T.check('passport.one-ratio-convention', /A260\/A280: 0\.55/.test(texts) && !/A280\/A260: /.test(texts) && !/\b260\/280: /.test(texts), texts.slice(0, 900));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
