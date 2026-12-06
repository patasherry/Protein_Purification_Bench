// 77 project settings menu: Project settings in the project header opens as a menu over the page. The header keeps
// its height (the figure does not jump down), the menu stays inside the window on a phone, and a click elsewhere
// or Escape closes it (header buttons such as Export project leave it open). UI and DOM only: boxes of what is on screen.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('77_project_settings_menu');
  for (const w of [1440, 390]) {
    const {p, errs, close} = await open({width: w, height: 900}), h = H(p);
    await T.t(`${w}`, async () => {
      await h.newProject('Settings menu check with a fairly long project name');
      const sum = p.locator('#projSettings > summary');
      T.check(`${w}:summary_visible`, await sum.isVisible(), 'Project settings shown in the header');
      const hd = () => p.evaluate(() => Math.round(document.querySelector('header.top').getBoundingClientRect().height));
      const before = await hd(); await sum.click(); await h.wait(200); const after = await hd();
      const box = await p.evaluate(() => { const b = document.querySelector('#projSettings .proj-settings-body').getBoundingClientRect(); return {l: Math.round(b.left), r: Math.round(b.right), w: innerWidth}; });
      T.check(`${w}:header_keeps_height`, Math.abs(after - before) <= 2, `before ${before} after ${after}`);
      T.check(`${w}:menu_inside_window`, box.l >= 0 && box.r <= box.w, JSON.stringify(box));
      await p.locator('#panel').click({position: {x: 8, y: 8}}); await h.wait(150); /* a click in the page below the header */
      T.check(`${w}:click_elsewhere_closes`, !(await p.$eval('#projSettings', d => d.open)), 'closed after a click outside');
      await sum.click(); await h.wait(150); await p.focus('#projName'); await p.keyboard.press('Escape'); await h.wait(150);
      T.check(`${w}:escape_closes`, !(await p.$eval('#projSettings', d => d.open)), 'closed after Escape');
    });
    T.check(`${w}:no_page_errors`, !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
