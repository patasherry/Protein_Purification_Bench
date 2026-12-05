// 2055 PDF drop message: dropping a PDF run report says to export the curves as CSV or text (or a gel as an image), not that it is
// "a picture format" (#2055). A tiny synthetic PDF. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2055_pdf_message');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  try {
    const pdf = '%PDF-1.4\n1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj\n2 0 obj <</Type /Pages /Kids [] /Count 0>> endobj\ntrailer <</Root 1 0 R>>\n%%EOF\n';
    for (const where of ['#file', '#gelFile']) {
      await p.reload(); await h.wait(400); await h.newProject('PDF drop ' + where);
      await p.locator('#toast').evaluate(e => e.replaceChildren()).catch(() => {});
      await p.setInputFiles(where, {name: 'run_report.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf)}); await h.wait(600);
      const t = (await h.toasts()).join(' | ');
      T.check(`pdf${where}.message`, /CSV/.test(t) && !/picture format/i.test(t), t);
    }
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
