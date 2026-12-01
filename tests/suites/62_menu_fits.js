// Side menu (#panel) never runs past the bottom of the window (#1925), both before and after scrolling.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('62_menu_fits');
  const sizes = [[1366, 768], [1440, 900], [1920, 1080]];
  for (const [width, height] of sizes) {
    await T.t(`desktop-${width}x${height}`, async () => {
      const {p, errs, close} = await open({width, height}), h = H(p);
      try {
        await h.newProject('Menu fits');
        await h.addRun(src('his'));
        await h.addRun(src('q'));
        const tl = await h.timeline();
        const runStep = tl.find(s => s.k && s.k.startsWith('run:'));
        T.check(`menu-fits/${width}x${height}/has-run-step`, !!runStep, JSON.stringify(tl.map(s => s.k)));
        if (runStep) await h.step(runStep.k);
        await h.wait(300);

        await p.evaluate(() => window.scrollTo(0, 0));
        await h.wait(150);
        const topBox = await p.evaluate(() => {
          const el = document.querySelector('#panel');
          const r = el.getBoundingClientRect();
          return {top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, height: Math.round(r.height * 10) / 10, innerHeight, scrollY};
        });
        T.check(`menu-fits/${width}x${height}/top-scroll-bottom-fits`, topBox.bottom <= topBox.innerHeight + 1, JSON.stringify(topBox));

        await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await h.wait(150);
        const botBox = await p.evaluate(() => {
          const el = document.querySelector('#panel');
          const r = el.getBoundingClientRect();
          return {top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, height: Math.round(r.height * 10) / 10, innerHeight, scrollY};
        });
        T.check(`menu-fits/${width}x${height}/bottom-scroll-bottom-fits`, botBox.bottom <= botBox.innerHeight + 1, JSON.stringify(botBox));
        T.check(`menu-fits/${width}x${height}/no-page-errors`, !errs.length, errs.join(' | '));
      } finally {
        await close();
      }
    });
  }
  T.done();
  process.exit(0);
})();
