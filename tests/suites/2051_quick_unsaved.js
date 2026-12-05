// 2051 Quick-figure work: after loading the user's own data in Quick mode, closing the tab asks first (beforeunload) and a visible line
// says quick figures are not saved; the built-in example alone does not ask (#2051). Synthetic CSV. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2051_quick_unsaved');
  const A = await open(), p = A.p, h = H(p); p.setDefaultTimeout(10000);
  try {
    await p.click('#homeQuick'); await h.wait(500);
    const ex = await p.evaluate(() => { const e = new Event('beforeunload', {cancelable: true}); window.dispatchEvent(e); return e.defaultPrevented; });
    T.check('quick.example-only-no-prompt', ex === false, `defaultPrevented=${ex}`);
    let csv = 'Time (min),UV (mAU)\n'; for (let i = 0; i <= 200; i++) { const x = i/10; csv += `${x.toFixed(1)},${(100*Math.exp(-0.5*((x - 8)/0.4)**2)).toFixed(3)}\n`; }
    await p.setInputFiles('#file', {name: 'my_trace.csv', mimeType: 'text/csv', buffer: Buffer.from(csv)}); await h.wait(600);
    const note = await p.$eval('#quickNote', e => !e.hidden && e.getClientRects().length > 0 ? e.textContent : '').catch(() => '');
    T.check('quick.visible-note', /not saved/.test(note), note);
    const dialogs = []; p.on('dialog', d => { dialogs.push(d.type()); d.dismiss().catch(() => {}); });
    await p.close({runBeforeUnload: true}); await new Promise(r => setTimeout(r, 800));
    T.check('quick.close-asks', dialogs.includes('beforeunload'), JSON.stringify(dialogs));
  } finally { T.check('no page errors', !A.errs.length, A.errs.join(' | ')); await A.close().catch(() => {}); }
  T.done();
})();
