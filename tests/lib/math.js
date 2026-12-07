// The one place where a test may call the app's own calculation functions (Patrick's OK, 2026-12-07, #2196). Only the math suite uses it.
// It opens a copy of the page with the named functions put on window.__math. The shipped app is not changed.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const APP = require('./app'), RES = path.resolve(__dirname, '..', 'results');
/* edit: an optional function that changes the page source, for checking that a broken app is caught */
async function openMath(names, edit){
  let src = fs.readFileSync(APP, 'utf8'); if (edit) src = edit(src);
  const at = src.lastIndexOf('})();'); if (at < 0) throw new Error('the end of the app script was not found');
  src = src.slice(0, at) + `window.__math = {opt${names.map(n => `, ${n}: typeof ${n} === 'undefined' ? null : ${n}`).join('')}};\n` + src.slice(at);
  fs.mkdirSync(RES, {recursive: true}); const f = path.join(RES, `math-${process.pid}-${Date.now()}.html`); fs.writeFileSync(f, src);
  const b = await chromium.launch(), p = await (await b.newContext()).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://**', r => r.abort()); await p.goto('file://' + f); await p.waitForFunction(() => !!window.__math, null, {timeout: 15000});
  return {p, errs, close: async () => { await b.close(); fs.unlinkSync(f); }};
}
module.exports = {openMath};
