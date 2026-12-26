// quick: ^composite: run with gels, and the workflow$
// #2492 (F03.3): Gel lane link colours (LANE_COLORS) must have pairwise CIELAB dE2000 >= 10 in normal vision
// and >= 6 under deuteranopia/protanopia simulation across the first 12 lane bars, measured via getComputedStyle
// on the exported workflow figure SVG. Synthetic data, UI and DOM only.
const {open, H, suite, fs} = require('../lib/harness');

function parseRgb(str) {
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(String(str || '').trim());
  if (!m) throw new Error('Expected computed rgb() fill, got: ' + str);
  return [+m[1], +m[2], +m[3]];
}

function srgbToLin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

const clamp01 = x => Math.max(0, Math.min(1, x));
const mul3 = (M, [r, g, b]) => [
  clamp01(M[0][0] * r + M[0][1] * g + M[0][2] * b),
  clamp01(M[1][0] * r + M[1][1] * g + M[1][2] * b),
  clamp01(M[2][0] * r + M[2][1] * g + M[2][2] * b)
];

// Standard Viénot, Brettel & Mollon (1999) and Machado, Oliveira & Fernandes (2009) full-severity linear-RGB matrices
const DEUT_VIENOT = [
  [0.29275, 0.70725, 0.00000],
  [0.29275, 0.70725, 0.00000],
  [-0.02234, 0.02234, 1.00000]
];
const DEUT_MACHADO = [
  [0.367322, 0.860646, -0.227968],
  [0.280085, 0.672501, 0.047413],
  [-0.011820, 0.042940, 0.968881]
];
const PROT_VIENOT = [
  [0.11238, 0.88762, 0.00000],
  [0.11238, 0.88762, 0.00000],
  [0.00401, -0.00401, 1.00000]
];
const PROT_MACHADO = [
  [0.152286, 1.052583, -0.204868],
  [0.114503, 0.786281, 0.099216],
  [-0.003882, -0.048116, 1.051998]
];

function linToLab([r, g, b]) {
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b) / 1.00000;
  const z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
  const f = t => (t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE2000([L1, a1, b1], [L2, a2, b2]) {
  const avgL = (L1 + L2) / 2;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const avgC = (C1 + C2) / 2;
  const c7 = Math.pow(avgC, 7);
  const G = 0.5 * (1 - Math.sqrt(c7 / (c7 + 6103515625)));
  const a1p = a1 * (1 + G), a2p = a2 * (1 + G);
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const avgCp = (C1p + C2p) / 2;
  const deg = 180 / Math.PI, rad = Math.PI / 180;
  const h1p = (b1 === 0 && a1p === 0) ? 0 : ((Math.atan2(b1, a1p) * deg) + 360) % 360;
  const h2p = (b2 === 0 && a2p === 0) ? 0 : ((Math.atan2(b2, a2p) * deg) + 360) % 360;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    if (Math.abs(h2p - h1p) <= 180) dhp = h2p - h1p;
    else if (h2p - h1p > 180) dhp = h2p - h1p - 360;
    else dhp = h2p - h1p + 360;
  }
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  let avgHp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) avgHp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) avgHp = (h1p + h2p + 360) / 2;
    else avgHp = (h1p + h2p - 360) / 2;
  }
  const T = 1
    - 0.17 * Math.cos((avgHp - 30) * rad)
    + 0.24 * Math.cos((2 * avgHp) * rad)
    + 0.32 * Math.cos((3 * avgHp + 6) * rad)
    - 0.20 * Math.cos((4 * avgHp - 63) * rad);
  const dTheta = 30 * Math.exp(-Math.pow((avgHp - 275) / 25, 2));
  const cp7 = Math.pow(avgCp, 7);
  const RC = 2 * Math.sqrt(cp7 / (cp7 + 6103515625));
  const SL = 1 + (0.015 * Math.pow(avgL - 50, 2)) / Math.sqrt(20 + Math.pow(avgL - 50, 2));
  const SC = 1 + 0.045 * avgCp;
  const SH = 1 + 0.015 * avgCp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;
  return Math.sqrt(
    Math.pow(dLp / SL, 2) +
    Math.pow(dCp / SC, 2) +
    Math.pow(dHp / SH, 2) +
    RT * (dCp / SC) * (dHp / SH)
  );
}

function minPairwiseDe(labs, rgbs) {
  let min = Infinity, worst = '';
  for (let i = 0; i < labs.length; i++) {
    for (let j = i + 1; j < labs.length; j++) {
      const d = deltaE2000(labs[i], labs[j]);
      if (d < min) {
        min = d;
        worst = `lanes ${i + 1}&${j + 1} (${rgbs[i]} vs ${rgbs[j]}): dE2000=${d.toFixed(2)}`;
      }
    }
  }
  return {min, worst};
}

function makeTwelveFractionRunCsv() {
  const rows = [
    'Chrom.1,,Chrom.1,,Chrom.1,',
    'UV,,Gradient Concentration,,Fraction,',
    'ml,mAU,ml,%B,ml,Fraction'
  ];
  for (let i = 0; i <= 800; i++) {
    const x = i * 0.05;
    const uv = 8 + 420 * Math.exp(-0.5 * Math.pow((x - 26) / 2.8, 2));
    const pctB = x < 18 ? 0 : Math.min(100, (x - 18) * 5);
    const fr = i >= 1 && i <= 12
      ? `${(19 + i).toFixed(4)},T${i}`
      : i === 13
        ? '32.0000,Waste'
        : ',';
    rows.push(`${x.toFixed(4)},${uv.toFixed(3)},${x.toFixed(4)},${pctB.toFixed(2)},${fr}`);
  }
  return rows.join('\r\n') + '\r\n';
}

async function readExportedLaneBarFills(p, svg) {
  const pg = await p.context().newPage();
  try {
    await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>');
    await pg.waitForSelector('svg', {timeout: 5000});
    return await pg.evaluate(() => {
      const root = document.querySelector('svg');
      const gelSvg = [...root.querySelectorAll('svg')].find(s => s.querySelector('use'));
      if (!gelSvg) return [];
      const gr = gelSvg.getBoundingClientRect();
      const bars = [...root.querySelectorAll('rect')]
        .filter(el => !el.closest('defs, clipPath, [data-wfp]'))
        .map(el => ({el, r: el.getBoundingClientRect(), fill: getComputedStyle(el).fill}))
        .filter(x =>
          /^rgb/.test(x.fill) &&
          x.r.width > 0 &&
          x.r.width < gr.width * 0.25 &&
          x.r.height > 0 &&
          x.r.height < gr.height * 0.25 &&
          x.r.bottom <= gr.top + 4 &&
          x.r.top >= gr.top - 24 &&
          x.r.left >= gr.left - 4 &&
          x.r.right <= gr.right + 4
        )
        .sort((a, b) => a.r.left - b.r.left);
      return bars.map(x => x.fill);
    });
  } finally {
    await pg.close();
  }
}

(async () => {
  const T = suite('test_2492_lane_colours');

  const ensureVisible = loc => loc.evaluate(e => {
    let cur = e;
    while (cur && cur !== document.body) {
      if (cur.tagName === 'DETAILS') cur.open = true;
      if (cur.classList && cur.classList.contains('collapsed')) cur.classList.remove('collapsed');
      cur = cur.parentElement;
    }
  });

  await T.t('twelve-linked-gel-lanes-distinct-normal-and-cvd', async () => {
    const {p, errs, close} = await open({width: 1440, height: 1000}), h = H(p);
    p.setDefaultTimeout(15000);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('Lane Colours 2492');
      await h.addRun({
        name: 'imac_12frac_2492.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(makeTwelveFractionRunCsv(), 'utf8')
      });
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      const runId = runStep.k.slice(4);
      await h.step(runStep.k);
      await h.pool('T6');

      const b64 = await p.evaluate(() => {
        const W = 520, H = 320, lw = W / 13;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d');
        const im = ctx.createImageData(W, H);
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const lane = Math.min(12, Math.floor(x / lw));
            const dx = Math.abs((x - (lane + 0.5) * lw));
            const w = Math.exp(-0.5 * Math.pow(dx / (lw * 0.26), 6));
            const bands = lane === 0
              ? [[55, 85, 4], [115, 85, 4], [185, 85, 4], [255, 90, 4]]
              : [[150, 45 + 12 * (6 - Math.abs(lane - 6)), 6.5], [225, 22, 6]];
            const dark = bands.reduce((s, [mu, ht, sd]) => s + ht * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
            const v = Math.round(Math.max(18, 242 - dark));
            const j = 4 * (W * y + x);
            im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
            im.data[j + 3] = 255;
          }
        }
        ctx.putImageData(im, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      });
      await p.setInputFiles('#gelFile', {
        name: 'lanes13_2492.png',
        mimeType: 'image/png',
        buffer: Buffer.from(b64, 'base64')
      });
      await h.wait(1000);

      const gelStep = (await h.timeline()).find(x => /^gel:/.test(x.k));
      if (gelStep) await h.step(gelStep.k);
      await h.wait(300);

      await p.click('#moreBtn').catch(() => {});
      await h.wait(150);
      const autoCropCb = p.locator('#o-gelAutoCrop');
      if (await autoCropCb.count()) {
        await ensureVisible(autoCropCb);
        if (await autoCropCb.isChecked()) await autoCropCb.uncheck();
      }
      const labels13 = ['M', ...Array.from({length: 12}, (_, i) => 'T' + (i + 1))].join(', ');
      for (const [sel, val] of [
        ['#g-cl', '0'], ['#g-cr', '0'], ['#g-ct', '0'], ['#g-cb', '0'],
        ['#g-n', '13'], ['#g-labels', labels13]
      ]) {
        const el = p.locator(sel);
        await ensureVisible(el);
        await el.fill(val);
        await el.dispatchEvent('input');
        await el.dispatchEvent('change');
      }
      await h.wait(400);

      for (let i = 0; i < 13; i++) {
        const el = p.locator('#la' + i);
        if (await el.count()) {
          await ensureVisible(el);
          await el.selectOption(i === 0 ? 'marker' : runId);
        }
      }
      await h.wait(350);

      await h.step('figure');
      await h.wait(400);
      const laneColorsCb = p.locator('#o-laneColors');
      if (await laneColorsCb.count()) {
        await ensureVisible(laneColorsCb);
        if (!(await laneColorsCb.isChecked())) await laneColorsCb.check();
      }
      await h.wait(300);

      const svg = await h.exportSvg();
      const fills = await readExportedLaneBarFills(p, svg);
      T.check('twelve-lane-bars-rendered', fills.length === 12, `count=${fills.length} fills=${JSON.stringify(fills)}`);

      const lins = fills.map(f => parseRgb(f).map(srgbToLin));
      const normalRes = minPairwiseDe(lins.map(linToLab), fills);
      const deutVienotRes = minPairwiseDe(lins.map(l => linToLab(mul3(DEUT_VIENOT, l))), fills);
      const deutMachadoRes = minPairwiseDe(lins.map(l => linToLab(mul3(DEUT_MACHADO, l))), fills);
      const minDeut = Math.min(deutVienotRes.min, deutMachadoRes.min);
      const worstDeut = deutVienotRes.min <= deutMachadoRes.min ? deutVienotRes.worst : deutMachadoRes.worst;

      const protVienotRes = minPairwiseDe(lins.map(l => linToLab(mul3(PROT_VIENOT, l))), fills);
      const protMachadoRes = minPairwiseDe(lins.map(l => linToLab(mul3(PROT_MACHADO, l))), fills);
      const minProt = Math.min(protVienotRes.min, protMachadoRes.min);
      const worstProt = protVienotRes.min <= protMachadoRes.min ? protVienotRes.worst : protMachadoRes.worst;

      T.check('lane-bars-pairwise-de2000-normal', fills.length === 12 && normalRes.min >= 10,
        `min=${normalRes.min.toFixed(2)} (${normalRes.worst})`);
      T.check('lane-bars-pairwise-de2000-deuteranopia', fills.length === 12 && minDeut >= 6,
        `min=${minDeut.toFixed(2)} (${worstDeut})`);
      T.check('lane-bars-pairwise-de2000-protanopia', fills.length === 12 && minProt >= 6,
        `min=${minProt.toFixed(2)} (${worstProt})`);

      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
      const projJson = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      const savedGel = (projJson.gels || [])[0] || {};
      const hasStoredLaneColors = Object.keys(savedGel).some(k => k !== 'color' && /colou?r/i.test(k));
      T.check('no-per-lane-colour-stored-in-project',
        Array.isArray(projJson.gels) && projJson.gels.length === 1 && !hasStoredLaneColors,
        `gelKeys=${Object.keys(savedGel).join(',')}`);

      await p.setInputFiles('#projFile', {
        name: 'reimport_2492_project.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(projJson), 'utf8')
      });
      await h.wait(800);
      await h.step('figure');
      await h.wait(350);
      const svgReloaded = await h.exportSvg();
      const fillsReloaded = await readExportedLaneBarFills(p, svgReloaded);
      T.check('reloaded-project-keeps-twelve-lane-bars',
        fillsReloaded.length === 12 && JSON.stringify(fillsReloaded) === JSON.stringify(fills),
        `reloadedCount=${fillsReloaded.length}`);

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
