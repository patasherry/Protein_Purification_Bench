// README labels must be words the user can find in the app (#1806). Two README forms name a control: a bold label followed
// by its element id, **Label** (`#id`), and a bold quoted button name, **"Label"**. Each one must appear in the app's page,
// or a user searching the UI for the README's words concludes the feature is missing.
// baseline: fresh
const {spawnSync} = require('child_process');
const {open, suite, APP, ROOT, RES, path, fs} = require('../lib/harness');
(async () => { const T = suite('51_readme_labels'), {p, errs, close} = await open();
  const repo = path.join(ROOT, '..'), appDir = path.dirname(path.resolve(APP)), isBase = path.resolve(APP) === path.join(RES, 'base.html');
  const baseRef = process.env.BASE && !fs.existsSync(process.env.BASE) ? process.env.BASE : 'origin/main';
  const readDoc = rel => {
    if (isBase) {
      const r = spawnSync('git', ['-C', repo, 'show', `${baseRef}:${rel}`], {encoding: 'utf8', maxBuffer: 1 << 24});
      return r.status === 0 ? r.stdout : null;
    }
    const f = path.join(fs.existsSync(path.join(appDir, 'README.md')) ? appDir : repo, rel);
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  };
  const DOCS = ['README.md', 'docs/METHODS.md', 'docs/DEVELOPERS.md'];
  const texts = Object.fromEntries(DOCS.map(f => [f, readDoc(f)]));
  const md = DOCS.map(f => texts[f] || '').filter(Boolean).join('\n');
  const withId = [...md.matchAll(/\*\*"?([^*"]+?)"?\*\*\s*\(`#([\w-]+)`/g)].map(m => ({label: m[1].trim(), id: m[2]}));
  const quoted = [...new Set([...md.matchAll(/\*\*"([^*"]+)"\*\*/g)].map(m => m[1].trim()))];
  /* the whole document's text (hidden panels and the strings the script writes into controls included), plus placeholder, aria-label, title and value attributes */
  const page = await p.evaluate(() => (document.documentElement.textContent + ' ' + [...document.querySelectorAll('[placeholder],[aria-label],[title],input[value]')]
    .map(e => ['placeholder', 'aria-label', 'title', 'value'].map(a => e.getAttribute(a) || '').join(' ')).join(' ')).replace(/\s+/g, ' '));
  const norm = s => s.replace(/\s+/g, ' ');

  await T.t('labels-with-ids', async () => {
    T.check('found labelled controls in README', withId.length >= 5, `${withId.length} found`);
    const ids = await p.evaluate(list => list.filter(id => !document.getElementById(id)), withId.map(x => x.id));
    for (const {label, id} of withId) {
      T.check(`label "${label}" (#${id}) is in the app`, page.includes(norm(label)), 'README label not found in the app');
      T.check(`#${id} exists`, !ids.includes(id), 'no element with this id');
    }
  });

  await T.t('quoted-button-names', async () => {
    T.check('found quoted button names in README', quoted.length >= 5, `${quoted.length} found`);
    for (const q of quoted) T.check(`button "${q}" is in the app`, page.includes(norm(q)), 'README name not found in the app');
  });

  await T.t('split-docs', async () => {
    const readme = texts['README.md'] || '', methods = texts['docs/METHODS.md'] || '', devs = texts['docs/DEVELOPERS.md'] || '';
    const qRe = /\*\*"([^*"]+)"\*\*/g;
    const mQuoted = [...new Set([...methods.matchAll(qRe)].map(m => m[1].trim()))];
    const dQuoted = [...new Set([...devs.matchAll(qRe)].map(m => m[1].trim()))];
    T.check('split-docs/methods-doc-sections',
      /^## Protein mg from the UV area and NanoDrop$/m.test(methods) && /^## Gel measurements$/m.test(methods) && /^## Import and SEC calibration$/m.test(methods),
      methods ? 'missing calculation headings in docs/METHODS.md' : 'docs/METHODS.md missing');
    T.check('split-docs/methods-labels-in-app',
      mQuoted.length >= 2 && mQuoted.every(q => page.includes(norm(q))),
      `${mQuoted.length} quoted controls in docs/METHODS.md`);
    T.check('split-docs/developers-doc-sections',
      /^## Storage and Backups$/m.test(devs) && /^## External Libraries and Network Dependencies$/m.test(devs) && /^## Repository Layout$/m.test(devs) && devs.includes('**A note on the name.**'),
      devs ? 'missing developer headings in docs/DEVELOPERS.md' : 'docs/DEVELOPERS.md missing');
    T.check('split-docs/developers-labels-in-app',
      dQuoted.length >= 2 && dQuoted.every(q => page.includes(norm(q))),
      `${dQuoted.length} quoted controls in docs/DEVELOPERS.md`);
    T.check('split-docs/readme-links-and-no-inline-duplication',
      /\((?:\.\/)?docs\/METHODS\.md\)/.test(readme) && /\((?:\.\/)?docs\/DEVELOPERS\.md\)/.test(readme) &&
      !/^## Protein mg from the UV area and NanoDrop$/m.test(readme) && !/^## Gel measurements$/m.test(readme) &&
      !/^## Import and SEC calibration$/m.test(readme) && !/^## Storage and Backups$/m.test(readme) &&
      !/^## External Libraries and Network Dependencies$/m.test(readme) && !/^## Repository Layout$/m.test(readme),
      'README.md must link to docs/METHODS.md and docs/DEVELOPERS.md without inline duplication');
    T.check('readme-no-dom-id-selectors',
      !/`#(?!quick\b|tutorial\b)[\w-]+`/.test(readme) && !/`details\.more`/.test(readme),
      'README.md must not expose raw DOM #id or details.more selectors');
    T.check('readme-no-latex-math',
      !/\$[^$\n]+\$/.test(readme),
      'README.md must use plain Unicode rather than $...$ LaTeX math');
    T.check('readme-quickstart-browsers-backup',
      /Chrome,\s*Edge,\s*Firefox,?\s*or\s*Safari/i.test(readme) && /^## Quick start$/m.test(readme) && /^>\s*\*\*Important/m.test(readme),
      'README.md must open with supported browsers, an Important backup callout, and a ## Quick start section');
  });

  T.check('no-page-errors', !errs.length, errs.join(' | '));
  await close(); T.done(); process.exit(0);
})();
