// #1926: the side menu has one scroll area: the step list does not scroll inside itself, and on a short window the selected step settings start high.
const {open, H, suite, src} = require("../lib/harness");
(async () => { const T = suite("63_menu_one_scroll"), {p, errs, close} = await open({width: 1366, height: 768}), h = H(p);
  await T.t("menu-one-scroll", async () => {
    await h.newProject("One scroll"); await h.addRun(src("his")); await h.addRun(src("s200"));
    await p.locator("#tl button.tl-i[data-step^=run]").first().click(); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const tl = document.querySelector("#tl"), cur = tl.querySelector("li.cur"), hd = [...document.querySelectorAll("aside#panel h2, aside#panel h3")].find(e => e.offsetParent && e.getBoundingClientRect().top > tl.getBoundingClientRect().bottom - 2);
      return {over: tl.scrollHeight - tl.clientHeight, top: hd ? hd.getBoundingClientRect().top : null, ih: innerHeight, title: cur && cur.querySelector("button").title}; });
    T.check("menu-one-scroll/tl-no-inner-overflow", r.over <= 1, "#tl scrolls inside itself by " + r.over + " px");
    T.check("menu-one-scroll/settings-start-high", r.top !== null && r.top < 0.7 * r.ih, "settings heading top " + r.top + " of " + r.ih);
  });
  T.check("no-page-errors", !errs.length, errs.join(" | "));
  await close(); T.done(); process.exit(0);
})();
