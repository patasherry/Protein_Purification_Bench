// 2064/2573 densitometry citation: the Methods text cites gel densitometry (Gassmann et al.) only when a quantity read off a
// lane profile actually reaches the output, never because a gel image is loaded (#2064) or a lane carries a label (#2573).
// Narrowing it to purity alone would be wrong: cleavage and expression gels report real percentages with purity null, so
// the method would be used and not cited. Synthetic gels throughout. UI and DOM only.
const {open, H, src, suite} = require('../lib/harness');

const GEL = p => p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 360; const x = c.getContext('2d'), im = x.createImageData(300, 360);
  for (let y = 0; y < 360; y++) for (let col = 0; col < 300; col++) { const ln = Math.floor(col/100), w = Math.exp(-0.5*((Math.abs(col % 100 - 50))/24)**8);
    const bs = ln === 0 ? [[72, 60], [145, 65], [216, 65], [288, 70]] : [[120, 110], [230, 55]], d = bs.reduce((s, [mu, hh]) => s + hh*Math.exp(-0.5*((y - mu)/5)**2), 0)*w, v = Math.round(235 - d), j = 4*(300*y + col);
    im.data[j] = im.data[j+1] = im.data[j+2] = v; im.data[j+3] = 255; }
  x.putImageData(im, 0, 0); return c.toDataURL('image/png'); });

/* a saved project is a file the app imports, so this stays a UI path */
const loadProject = async (p, d) => { await p.setInputFiles('#projFile', {name: 'synthetic_gel_project.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d))}); await p.waitForTimeout(600); };
const gelOf = (image, x) => Object.assign({id: 'g1', name: 'synthetic gel', image, nLanes: 3, labels: 'M, A, B',
  marksManual: true, marks: [{kda: 100, y: 0.2}, {kda: 10, y: 0.8}], black: 0, white: 255, autoLv: false, tags: [], assign: [],
  cl: 0, cr: 0, ct: 0, cb: 0, rot: 0, fine: 0}, x || {});
const projectOf = (g, o, extra) => Object.assign({app: 'HPLC Figure Bench', version: 1, runs: [], traces: [], gels: [g], cur: 'g1',
  opt: Object.assign({gelAutoCrop: false, bandSens: 5, purBase: 'lane', purRow: true, knownOn: false, tagPreset: 'custom', tagSeq: '', tidy13: true, tidy14: true}, o || {})}, extra || {});

const methodsOf = async (p, h) => { await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400); return h.methods(); };
const cited = m => /densitometry/i.test(m) || /Gassmann/.test(m);
const densSentence = m => { const i = m.search(/densitometry/i); return i < 0 ? '(no densitometry sentence)' : m.slice(Math.max(0, m.lastIndexOf('.', i) + 1), (j => j < 0 ? m.length : j + 1)(m.indexOf('.', i))).trim(); };
const home = async p => { await p.click('#homeBtn'); await p.waitForSelector('#npName', {state: 'visible'}); };

(async () => {
  const T = suite('2064_densitometry_cited');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    /* #2064: a loaded image with nothing assigned and nothing quantified cites nothing */
    await h.newProject('Gel no lanes');
    const img = await GEL(p);
    await p.setInputFiles('#gelFile', {name: 'gel_no_lanes.png', mimeType: 'image/png', buffer: Buffer.from(img.split(',')[1], 'base64')}); await h.wait(900);
    const m = await methodsOf(p, h);
    T.check('no-lanes.no-densitometry-sentence', !cited(m), densSentence(m));

    /* #2573: a lane assigned to a step is a labelling act. With no purity and no band quantity reported, the Methods
       text must not claim densitometry, nor cite Gassmann et al. for an analysis never run. */
    await home(p);
    await h.newProject('Lane assigned, nothing quantified');
    await h.addRun(src('his'));
    const runId = (await h.timeline()).find(x => /^run:/.test(x.k)).k.slice(4);
    await p.setInputFiles('#gelFile', {name: 'gel_assigned.png', mimeType: 'image/png', buffer: Buffer.from(img.split(',')[1], 'base64')}); await h.wait(900);
    await p.waitForSelector('#la1', {state: 'attached'});
    await p.selectOption('#la1', runId); await h.wait(700);
    const asg = await p.$eval('#la1', e => e.value);
    T.check('assigned.lane-is-really-assigned', asg === runId, `#la1="${asg}" wanted "${runId}"`);
    const bandsShown = await p.$$eval('#bandTable tr', rs => rs.map(r => r.textContent.trim()).join(' | ').slice(0, 200)).catch(() => '(no band table)');
    const m2 = await methodsOf(p, h);
    T.check('assigned-no-quantity.no-densitometry-sentence', !cited(m2), densSentence(m2) + ' :: bands=' + bandsShown);

    /* the gate is narrowed, not removed: a reported lane purity must still cite the method. Passes on main too. */
    await home(p);
    await h.newProject('Purity reported');
    await loadProject(p, projectOf(gelOf(img, {tags: [{kind: 'target', lane: 1, y: 120.5/360}]})));
    const m3 = await methodsOf(p, h);
    T.check('purity-reported.densitometry-still-cited', cited(m3), densSentence(m3));

    /* the case a purity-only gate would break: an expression gel reports a level and a solubility share in the Results
       text while every lane purity is null, so the method is used and must still be cited. Passes on main too. */
    await home(p);
    await h.newProject('Expression gel');
    await loadProject(p, projectOf(
      gelOf(img, {labels: 'M, Induced, S', assign: ['marker', 'expr', 'expr']}),
      {protKda: 60},
      {prep: {on: true, exStrain: 'BL21(DE3)', exMedium: 'LB', exInducer: 'IPTG'}}));
    const m4 = await methodsOf(p, h);
    const said4 = /% of total cell protein|% soluble/.test(m4);
    T.check('expression-gel.reports-a-percentage', said4, m4.slice(0, 400));
    T.check('expression-gel.densitometry-still-cited', !said4 || cited(m4), densSentence(m4));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
