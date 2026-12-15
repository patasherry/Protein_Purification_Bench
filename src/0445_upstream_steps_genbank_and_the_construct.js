/* ---------- upstream steps: GenBank and the construct model ---------- */
/* ---- GenBank: name, length, features with positions and qualifiers, and the sequence ---- */
const CODON = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', NT = {T: 0, C: 1, A: 2, G: 3, U: 0};
const revComp = s => s.split('').reverse().map(c => ({A: 'T', T: 'A', G: 'C', C: 'G'})[c] || 'N').join('');
function translateNt(nt, codonStart, table, isPartial5){ if (table && table !== 1 && table !== 11) return ''; let p = ''; const startIdx = (codonStart - 1) || 0; for (let i = startIdx; i + 2 < nt.length; i += 3) { const a = NT[nt[i]], b = NT[nt[i+1]], c = NT[nt[i+2]]; let aa = a == null || b == null || c == null ? 'X' : CODON[a*16 + b*4 + c]; if (i === startIdx && !isPartial5) { const codon = nt.slice(i, i+3).toUpperCase(); if (table === 11 && ['TTG', 'CTG', 'ATT', 'ATC', 'ATA', 'ATG', 'GTG'].includes(codon)) aa = 'M'; else if ((table === 1 || !table) && ['ATG', 'TTG', 'CTG'].includes(codon)) aa = 'M'; } p += aa; } return p; }
/* a GenBank location as segments in reading order, each with its own strand (#1811). complement(join(901..1000,1..80)) and
   join(complement(1..80),complement(901..1000)) are the same reverse-strand feature, and single bases (join(1..100,150)) count. */
function gbSegs(loc){
  const s = String(loc || '').replace(/[<>\s]/g, ''); let i = 0;
  const node = () => { const m = /^(complement|join|order)\(/.exec(s.slice(i));
    if (m) { i += m[0].length; const kids = []; for (;;) { kids.push(...node()); if (s[i] !== ',') break; i++; } if (s[i] === ')') i++;
      return m[1] === 'complement' ? kids.reverse().map(g => ({s: g.s, e: g.e, comp: !g.comp})) : kids; }
    const r = /^(?:[\w.]+:)?(\d+)(?:(?:\.\.|\^)(\d+))?/.exec(s.slice(i)); if (!r) { i = s.length; return []; } i += r[0].length;
    return [{s: +r[1], e: r[2] ? +r[2] : +r[1], comp: false}]; };
  try { return node(); } catch (e) { return []; }
}
/* the coding strand's bases of a feature: each segment on its own strand, in reading order */
function gbFeatNt(f, seq){ const sg = gbSegs(f.loc);
  if (!sg.length) { const nt = seq.slice(f.a - 1, f.b); return f.rev ? revComp(nt) : nt; }
  return sg.map(g => { const x = seq.slice(g.s - 1, g.e); return g.comp ? revComp(x) : x; }).join(''); }
function parseGenBank(text){
  const L0 = text.replace(/\r/g, '').split('\n'), ei = L0.findIndex(l => /^\/\//.test(l)), L = ei < 0 ? L0 : L0.slice(0, ei), recs = Math.max(1, L0.filter(l => /^LOCUS/.test(l)).length), loc = L.find(l => /^LOCUS/.test(l)) || '', lm = loc.match(/^LOCUS\s+(\S+)\s+(\d+)\s*bp/i);
  if (!lm && !L.some(l => /^FEATURES/.test(l))) throw new Error('not GenBank');
  if (/^LOCUS\s+\S+\s+\d+\s*aa\b/i.test(loc)) throw new Error('protein record');
  const def = (() => { const i = L.findIndex(l => /^DEFINITION/.test(l)); if (i < 0) return ''; let t = L[i].slice(12).trim(); for (let k = i + 1; k < L.length && /^ {12}/.test(L[k]); k++) t += ' ' + L[k].trim(); return t.replace(/\.$/, ''); })();
  const feats = [], closesQ = s => /(?:^|[^"])(?:"")*"$/.test(s), metaNote = /^\s*(?:(?:colou?r|direction)\s*:[^;]*;?\s*)+$|^\s*#[0-9a-f]{3,8}\s*$/i;
  let inF = false, cur = null, qk = null, inQ = false;
  for (const l of L) {
    if (/^FEATURES/.test(l)) { inF = true; continue; } if (/^(ORIGIN|CONTIG|BASE COUNT)/.test(l)) { inF = false; inQ = false; } if (!inF) continue;
    const m = l.match(/^ {5}(\S+)\s+(\S.*)$/);
    if (m) { cur = {type: m[1], loc: m[2].trim(), q: {}, notes: []}; feats.push(cur); qk = null; inQ = false; continue; }
    if (!cur || !/^ {21}/.test(l)) continue; const t = l.slice(21);
    const qm = !inQ && t.match(/^\/([\w-]+)(?:=(.*))?$/);
    if (qm) { qk = qm[1]; const raw = (qm[2] || '').trimEnd(); let v = raw;
      if (raw.startsWith('"')) { const s = raw.slice(1); inQ = !closesQ(s); v = (inQ ? s : s.slice(0, -1)).replace(/""/g, '"'); } else inQ = false;
      cur.q[qk] = v; if (qk === 'note') cur.notes.push(v); }
    else if (qk) { const tt = t.trim(); let part = tt;
      if (inQ) { const cl = closesQ(tt); if (cl) inQ = false; part = (cl ? tt.slice(0, -1) : tt).replace(/""/g, '"'); } else part = tt.replace(/"$/, '');
      const sep = qk === 'translation' ? '' : ' '; cur.q[qk] += sep + part; if (qk === 'note' && cur.notes.length) cur.notes[cur.notes.length - 1] += sep + part; }
    else cur.loc += t.trim();
  }
  const oi = L.findIndex(l => /^ORIGIN/.test(l)); const seq = oi < 0 ? '' : L.slice(oi + 1).join('').replace(/[^A-Za-z]/g, '').toUpperCase();
  const len = lm ? +lm[2] : seq.length;
  const out = feats.map(f => { const nums = (f.loc.match(/\d+/g) || []).map(Number); if (!nums.length) return null;
    /* a SnapGene note that is only a colour/direction ("color: #993366; direction: RIGHT", or a bare hex code) is not a name (#2020, #2434) */
    const notes = f.notes.map(s => String(s || '').replace(/\s+/g, ' ').trim()).filter(s => s && !metaNote.test(s)), nt = notes[0] || '';
    const lab = String(f.q.label || f.q.gene || f.q.product || nt || f.type).replace(/\s+/g, ' ').trim();
    /* strand and span from the segments: on the reverse strand the reading order runs backwards along the plasmid, so the
       span is taken in plasmid order, and a segment that starts before the previous one ends crosses the origin */
    const sg = gbSegs(f.loc), rev = sg.length ? sg.every(g => g.comp) : /complement/.test(f.loc), gs = rev ? sg.slice().reverse() : sg;
    const wrap = sg.length ? gs.length > 1 && gs.some((g, k) => k > 0 && g.s < gs[k - 1].e) : /join/.test(f.loc) && nums[0] > nums[nums.length - 1];
    const codonStart = parseInt(f.q.codon_start) || 1, translTable = parseInt(f.q.transl_table) || 1, partial5 = rev ? />/.test(f.loc) : /</.test(f.loc);
    return {type: f.type, a: wrap ? (sg.length ? gs[0].s : nums[0]) : Math.min(...nums), b: wrap ? (sg.length ? gs[gs.length - 1].e : nums[nums.length - 1]) : Math.max(...nums), rev, label: lab, qtxt: [f.q.label, f.q.gene, f.q.product, ...notes].filter(Boolean).join(' '), tx: (f.q.translation || '').replace(/[^A-Z*]/gi, '').toUpperCase(), wrap, loc: f.loc, codonStart, translTable, partial5}; }).filter(Boolean);
  return {name: lm ? lm[1] : 'plasmid', len, circ: /circular/i.test(loc), def, feats: out, seq, recs, lenBad: !!lm && seq.length >= 100 && seq.length !== +lm[2]};
}
const RES_RE = /\bkan|neo|aph\(|nptii|\bbla\b|amp|beta-lactamase|\bcat\b|chloramph|\bcmr?\b|\btet|spec|aad|(?<!twin[-_ ]?)strep(?![-_ ]?(?:tag|ii|tactin))|gent|zeo|\bble\b|hyg|\bbsd/i, REG_RE = /laci|\blac\s*repressor\b|\brop\b|arac|\bara\s*repressor\b|tetr|\btet\s*repressor\b|lacz|lac ?y|\bori\b/i;
const isBackbone = f => RES_RE.test(f.qtxt || f.label) || REG_RE.test(f.qtxt || f.label);
const resName = t => /kan|neo|aph|nptii/i.test(t) ? 'kanamycin' : /bla|amp|lactamase/i.test(t) ? 'ampicillin' : /\bcat\b|chloramph|\bcm/i.test(t) ? 'chloramphenicol' : /tet/i.test(t) ? 'tetracycline' : /spec|aad/i.test(t) ? 'spectinomycin' : /(?<!twin[-_ ]?)strep(?![-_ ]?(?:tag|ii|tactin))/i.test(t) ? 'streptomycin' : /gent/i.test(t) ? 'gentamicin' : /zeo|ble/i.test(t) ? 'zeocin' : /hyg/i.test(t) ? 'hygromycin' : t;
const RES_SHORT = {Kan: 'kanamycin', Amp: 'ampicillin', Cm: 'chloramphenicol', Spec: 'spectinomycin', Tet: 'tetracycline'};
/* the expressed ORF in a GenBank file: the CDS that contains the protein sequence, else the longest CDS that is not a marker or regulator */
function gbCassette(gb){
  const ps = cleanSeq(opt.protSeq), probe = ps.slice(0, Math.min(25, ps.length));
  const cds = gb.feats.filter(f => f.type === 'CDS').map(f => { let tx = f.tx; if (!tx && gb.seq) tx = translateNt(gbFeatNt(f, gb.seq), f.codonStart, f.translTable, f.partial5); return Object.assign({}, f, {tx: tx.replace(/\*[\s\S]*$/, '')}); }).filter(c => c.tx.length >= 30);
  let main = (probe && cds.find(c => !isBackbone(c) && c.tx.includes(probe))) || (probe && cds.find(c => c.tx.includes(probe))) || cds.filter(c => !isBackbone(c)).sort((p, q) => q.tx.length - p.tx.length)[0];
  if (!main && gb.seq && gb.seq.length >= 93) {
    const N = gb.seq.length, rc = revComp(gb.seq), ins = gb.feats.filter(f => (f.type === 'CDS' || f.type === 'misc_feature') && !isBackbone(f) && !/promoter|terminator|\boperator\b|\blac ?o\b|\brbs\b|ribosom|shine/i.test(f.label));
    const bb = gb.feats.filter(f => (f.type === 'CDS' && isBackbone(f)) || f.type === 'rep_origin'), rbsFs = gb.feats.filter(f => f.type === 'RBS' || /\brbs\b|ribosom|shine/i.test(f.label));
    const pfs = gb.feats.filter(f => !isBackbone(f) && (f.type === 'promoter' || f.type === 'RBS' || /promoter|\brbs\b|ribosom|shine/i.test(f.label))), seen = new Set(), cands = [];
    if (ins.length && pfs.length) pfs.forEach(pf => {
      const s = pf.rev ? rc : gb.seq, base0 = pf.rev ? N - pf.a : pf.b, lo0 = Math.max(0, base0 - 3), hi0 = gb.circ ? base0 + 250 : Math.min(N - 93, base0 + 250);
      const fSpan = f => f.wrap ? (pf.rev ? [N - f.b, 2*N - f.a + 1] : [f.a - 1, N + f.b]) : (pf.rev ? [N - f.b, N - f.a + 1] : [f.a - 1, f.b]);
      for (let st0 = lo0; st0 <= hi0; st0++) {
        const p0 = st0 % N, cod0 = p0 + 3 <= N ? s.slice(p0, p0 + 3) : gb.circ ? (s + s).slice(p0, p0 + 3) : '';
        if (cod0 !== 'ATG') continue;
        const maxNt = gb.circ ? N - 3 : N - p0 - 3;
        for (let ln = 3; ln <= maxNt; ln += 3) {
          const q0 = (p0 + ln) % N, cd = q0 + 3 <= N ? s.slice(q0, q0 + 3) : (s + s).slice(q0, q0 + 3);
          if (cd !== 'TAA' && cd !== 'TAG' && cd !== 'TGA') continue;
          if (ln >= 90) {
            const e0 = p0 + ln + 3, wrap = gb.circ && e0 > N, key = `${pf.rev ? 1 : 0}:${p0}:${ln}`;
            if (!seen.has(key)) {
              seen.add(key);
              const ovBp = f => { const [fs, fe] = fSpan(f); return Math.max(0, Math.min(e0, fe) - Math.max(p0, fs)) + (gb.circ ? Math.max(0, Math.min(e0, fe + N) - Math.max(p0, fs + N)) + Math.max(0, Math.min(e0, fe - N) - Math.max(p0, fs - N)) : 0); };
              const ov = ins.filter(f => ovBp(f) > 0);
              if (ov.length && !bb.some(f => ovBp(f) >= 30)) {
                const nt = p0 + ln <= N ? s.slice(p0, p0 + ln) : (s + s).slice(p0, p0 + ln), tx = translateNt(nt, 1, 11, false).replace(/\*+$/, '');
                if (tx.length >= 30) {
                  const a = pf.rev ? (wrap ? N - p0 : N - e0 + 1) : p0 + 1, b = pf.rev ? (wrap ? N - ((e0 - 1) % N) : N - p0) : (wrap ? ((e0 - 1) % N) + 1 : e0);
                  const ovCds = ov.filter(f => f.type === 'CDS' && f.rev === pf.rev);
                  const inFr = !ovCds.length || ovCds.every(f => { const [fs, fe] = fSpan(f), d = Math.min(e0, fe) > Math.max(p0, fs) ? fs - p0 : Math.min(e0, fe + N) > Math.max(p0, fs + N) ? fs + N - p0 : fs - N - p0; return (((d + (f.codonStart || 1) - 1) % 3) + 3) % 3 === 0; }) ? 1 : 0;
                  const cov = ov.reduce((sum, f) => sum + ovBp(f), 0);
                  const maxFe = Math.max(...ov.map(f => { const [fs, fe] = fSpan(f); return Math.min(e0, fe) > Math.max(p0, fs) ? fe : Math.min(e0, fe + N) > Math.max(p0, fs + N) ? fe + N : fe - N; }));
                  const goodEnd = maxFe >= e0 - 30 ? 1 : 0;
                  const hasRbs = rbsFs.some(r => { const [, re] = fSpan(r), d = p0 >= re ? p0 - re : gb.circ ? p0 + N - re : 999; return d >= 2 && d <= 20; }) ? 1 : 0;
                  const best = ov.slice().sort((u, v) => ovBp(v) - ovBp(u))[0];
                  cands.push({type: 'ORF', a, b, rev: pf.rev, wrap, label: best.label, tx, inFr, cov, goodEnd, hasRbs});
                }
              }
            }
          }
          break;
        }
      }
    });
    if (cands.length) {
      cands.sort((p, q) => (q.inFr - p.inFr) || (q.cov - p.cov) || (q.goodEnd - p.goodEnd) || (q.hasRbs - p.hasRbs) || (q.tx.length - p.tx.length));
      main = (probe && cands.find(c => c.tx.includes(probe))) || cands[0];
    }
  }
  if (!main) return null;
  const mod = x => main.wrap ? ((x + gb.len/2) % gb.len + gb.len) % gb.len - gb.len/2 : x;
  const up = f => mod(main.rev ? f.a - main.b : main.a - f.b), down = f => mod(main.rev ? main.a - f.b : f.a - main.b);
  const near = (re, lo, hi, d) => gb.feats.filter(f => f !== main && re(f) && d(f) >= lo && d(f) <= hi).sort((p, q) => d(p) - d(q))[0] || null;
  const prom = near(f => f.type === 'promoter' || /promoter/i.test(f.label), -30, 500, up), lacO = near(f => /lac ?o|operator/i.test(f.label) || (f.type === 'protein_bind' && /lac/i.test(f.label)), -30, 300, up);
  const rbs = near(f => f.type === 'RBS' || /\brbs\b|ribosom|shine/i.test(f.label), -5, 80, up), term = near(f => f.type === 'terminator' || /terminator/i.test(f.label), -30, 600, down);
  const res = gb.feats.filter(f => f.type === 'CDS' && RES_RE.test(f.qtxt || f.label)).map(f => resName(f.qtxt || f.label)), ori = gb.feats.filter(f => (f.type === 'rep_origin' || /\bori\b/i.test(f.label)) && !/f1|m13/i.test(f.label)).map(f => { const o = f.label.replace(/\s*(ori(gin)?( of replication)?)$/i, '').trim(); /* a sentence-length note is not an origin name (#2021) */ return o.split(/\s+/).length > 3 || o.length > 24 || /[,;]/.test(o) ? (/\b(pBR322|ColE1|pUC|p15A|pSC101|RSF1030|CloDF13|R6K)\b/i.exec(o) || ['ori'])[0] : o; });
  const modP = x => main.wrap ? ((x % gb.len) + gb.len) % gb.len : x;
  const mLen = modP(main.b - main.a);
  const inRange = f => { if (!main.wrap) return f.a >= main.a - 3 && f.b <= main.b + 3; const s = modP(f.a - main.a), e = modP(f.b - main.a); return (s <= mLen + 3 || s >= gb.len - 3) && (e <= mLen + 3 || e >= gb.len - 3); };
  const inner = gb.feats.filter(f => f !== main && inRange(f) && modP(f.b - f.a) < 0.9*mLen).map(f => ({label: f.label, a: Math.floor((main.rev ? modP(main.b - f.b) : modP(f.a - main.a))/3) + 1, b: Math.ceil(((main.rev ? modP(main.b - f.a) : modP(f.b - main.a)) + 1)/3)}));
  /* a promoter named only by a sentence ("tac promoter for inducible expression of …") is cut to the words before "promoter", at most three (#2021) */
  const promShort = l => { let t = String(l || ''); const pi = t.search(/promoter/i); t = pi >= 0 ? t.slice(0, pi) : t.split(/\s+(?:for|of)\s+|,|;/)[0]; t = t.replace(/[\s_\\-]+$/, '').trim(); const w = t.split(/\s+/).filter(Boolean); return (w.length > 3 ? w.slice(-3) : w).join(' '); };
  const promName = prom ? promShort(prom.label) || 'promoter' : '';
  return {main, tx: main.tx, prom: promName, lacO: !!lacO, rbs: !!rbs, term: !!term, res: [...new Set(res)], ori: [...new Set(ori)], inner};
}
/* where the tag ends and the protein begins: a protease site, else where the protein sequence starts */
const SITES = [['sumo', /(QIGG|EQTGG|QTGG)/g, 0, 'SUMO protease'], ['tev', /ENLYFQ(?=[^P])/g, 0, 'TEV protease'], ['3c', /LEVLFQ(?=GP)/g, 0, '3C protease'], ['thrombin', /LVPR(?=GS)/g, 0, 'thrombin'], ['ek', /DDDDK/g, 0, 'enterokinase'], ['xa', /IEGR/g, 0, 'factor Xa']];
const TAG_NAME_RE = [[/smt3|sumo/i, 'SUMO'], [/\bgst\b|glutathione/i, 'GST'], [/\bmbp\b|male|maltose/i, 'MBP'], [/\btrx|thioredoxin/i, 'Trx'], [/gfp/i, 'GFP'], [/strep/i, 'Strep-tag'], [/flag/i, 'FLAG'], [/avi/i, 'Avi']];
function splitOrf(tx, ps, inner){
  ps = ps || ''; const n = tx.length, pi = ps.length >= 8 ? tx.indexOf(ps.slice(0, Math.min(20, ps.length))) : -1;
  const specRe = /QIGG|EQTGG|QTGG|ENLYFQ(?=[^P])|LEVLFQ(?=GP)|LVPR(?=GS)/, affMot = /WSHPQFEK|DYKDDDDK|GLNDIFEAQKIEWHE/;
  const hasNtag = /^.{0,30}H{6}/.test(tx) || new RegExp(`^.{0,30}(?:${affMot.source})`).test(tx) || (inner || []).some(x => x.a <= 40 && TAG_NAME_RE.some(([re]) => re.test(x.label))) || specRe.test(tx.slice(0, 60));
  const hasCtag = /H{6}[^H]{0,30}$/.test(tx) || new RegExp(`(?:${affMot.source}).{0,30}$`).test(tx) || (inner || []).some(x => (x.b >= n - 40 || x.a >= n - 60) && TAG_NAME_RE.some(([re]) => re.test(x.label))) || specRe.test(tx.slice(Math.max(0, n - 60)));
  const cterm = pi === 0 || (pi < 0 && hasCtag && !hasNtag);
  let cut = null; SITES.forEach(([k, re, , nm]) => { re.lastIndex = 0; let m; while ((m = re.exec(tx))) { const pos = m.index + m[0].length;
    /* enterokinase and factor Xa motifs also occur in native proteins, so they count only close to the ends */
    const isSpec = k === 'sumo' || k === 'tev' || k === '3c' || k === 'thrombin';
    const tagPart = cterm ? tx.slice(pos) : tx.slice(0, pos);
    const hasFusion = /H{6}|KIEEG|MKIKTG|MKTEEG|KLVIW|FWYAVR|MSPIL|PILGYWK|GDHPPK|M?SDSEV|EQIGG|M?SDKII|WCGPC|M[VS]?SKGEE|FSYGVQC|MDELYK|WSHPQFEK|DYKDDDDK|GLNDIFEAQKIEWHE/i.test(tagPart) || (inner || []).some(x => (cterm ? x.b >= pos : x.a <= pos) && TAG_NAME_RE.some(([r]) => r.test(x.label)));
    const nearEnd = k !== 'ek' && k !== 'xa' || (cterm ? pos > n - 60 : pos < 60);
    const ok = nearEnd && (cterm ? (pi === 0 ? pos >= ps.length - 2 && pos <= ps.length + 30 : pos >= (isSpec && hasFusion ? n*0.18 : n*0.55)) : (pi > 0 ? pos <= pi + 2 && pos >= pi - 30 : pos <= (isSpec && hasFusion ? n*0.82 : n*0.55)));
    if (ok && (!cut || (cterm ? pos < cut.pos : pos > cut.pos))) cut = {pos, k, name: nm}; } });
  const bnd = cut ? cut.pos : pi > 0 ? pi : cterm && pi === 0 ? ps.length : 0; /* consistent cleavage boundary */
  const tagPart = cterm ? tx.slice(bnd) : tx.slice(0, bnd), prot = cterm ? tx.slice(0, bnd) : tx.slice(bnd);
  if (!tagPart.length || !prot.length) return {segs: [{name: '', a: 1, b: n, kind: 'prot'}], cut: null, tag: '', prot: tx, cterm: false};
  /* the tag in parts: the His run with its linker, then any larger tag (SUMO, GST, MBP ...) */
  const off = cterm ? bnd : 0, hm = /H{6,10}/.exec(tagPart), segs = [];
  const tagName = (a, b) => { const f = (inner || []).find(x => x.a <= b && x.b >= a && TAG_NAME_RE.some(([re]) => re.test(x.label))); if (f) return TAG_NAME_RE.find(([re]) => re.test(f.label))[1];
    if (cut && cut.k === 'sumo') return 'SUMO';
    const sub = tx.slice(Math.max(0, a - 1), b);
    if (/KIEEG|MKIKTG|MKTEEG|KLVIW|FWYAVR/i.test(sub)) return 'MBP';
    if (/MSPIL|PILGYWK|GDHPPK/i.test(sub)) return 'GST';
    if (/M?SDSEV/i.test(sub)) return 'SUMO';
    if (/M?SDKII|WCGPC/i.test(sub)) return 'Trx';
    if (/M[VS]?SKGEE|FSYGVQC|MDELYK/i.test(sub)) return 'GFP';
    if (/WSHPQFEK/i.test(sub)) return 'Strep-tag';
    if (/DYKDDDDK/i.test(sub)) return 'FLAG';
    if (/GLNDIFEAQKIEWHE/i.test(sub)) return 'Avi';
    const p = {gst: 'GST', hisgst: 'GST', mbp: 'MBP', hismbp: 'MBP', trx: 'Trx', gfp: 'GFP'}[opt.tagPreset]; return p || 'tag'; };
  if (hm) { const hEnd = hm.index + hm[0].length, rest = tagPart.length - hEnd;
    if (!cterm) { if (rest > 25) {
        /* the larger tag starts where the file's feature starts, or at SUMO's own first residues; the linker between (often a thrombin site) stays with His */
        const f = (inner || []).find(x => x.a > hEnd && x.a < bnd - 10 && TAG_NAME_RE.some(([re]) => re.test(x.label))), sm = /M?SDSEV/.exec(tagPart.slice(hEnd));
        const ts = f ? f.a : cut && cut.k === 'sumo' && sm ? hEnd + sm.index + 1 : hEnd + 1;
        segs.push({name: 'His' + hm[0].length, a: 1, b: ts - 1, kind: 'his'}, {name: tagName(ts, bnd), a: ts, b: bnd, kind: 'tag'}); } else segs.push({name: 'His' + hm[0].length, a: 1, b: bnd, kind: 'his'}); }
    else { const hs = hm.index; if (hs > 25) segs.push({name: tagName(off + 1, off + hs), a: off + 1, b: off + hs, kind: 'tag'}, {name: 'His' + hm[0].length, a: off + hs + 1, b: n, kind: 'his'}); else segs.push({name: 'His' + hm[0].length, a: off + 1, b: n, kind: 'his'}); } }
  else segs.push({name: tagName(off + 1, off + tagPart.length), a: off + 1, b: off + tagPart.length, kind: 'tag'});
  const pseg = {name: '', a: cterm ? 1 : bnd + 1, b: cterm ? bnd : n, kind: 'prot'};
  return {segs: cterm ? [pseg].concat(segs) : segs.concat([pseg]), cut, tag: tagPart, prot, cterm};
}
/* one model of the construct for the figure, from the GenBank file or from the Protein section */
function constructModel(){
  const ps = cleanSeq(opt.protSeq); let tx = '', cas = null, src = 'seq';
  if (prep.gb) { cas = gbCassette(prep.gb); if (cas && cas.tx) { tx = cas.tx; src = 'gb'; } }
  if (!tx) { const F = protForms(); if (!F.length) return null; tx = (F[1] || F[0]).seq; }
  const sp = splitOrf(tx, ps, cas && cas.inner), cdsN = cas && !/^(cds|orf|gene|insert)$/i.test(cas.main.label) ? (cas.main.label.split(/[-_ ]+/).filter(w => w.length >= 3 && !/^(rev|fwd|for|opt|co|wt|his\d*|\d+x?his|sumo|smt3|tev|gst|mbp|trx|gfp|tag|v\d+|\d+)$/i.test(w)).pop() || '') : '', sdesc = struct ? String((struct.ents.find(e => e.id === struct.ent) || {}).desc || '').trim() : '';
  const pn = String(opt.targetName || '').trim() || (cdsN && cdsN.length <= 12 && !/^his\d*$|^sumo$|^tag$/i.test(cdsN) ? cdsN : '') || (sdesc && sdesc.length <= 14 ? sdesc : '') || 'protein';
  sp.segs.forEach(s => { if (s.kind === 'prot') s.name = pn; });
  const tagParts = sp.segs.filter(s => s.kind !== 'prot').map(s => s.name), tn = String(opt.taggedName || '').trim() || (tagParts.length ? (sp.cterm ? [pn].concat(tagParts) : tagParts.concat([pn])).join('-') : pn);
  const gb = prep.gb, res = src === 'gb' && cas.res.length ? cas.res : prep.resist ? [RES_SHORT[prep.resist] || prep.resist] : [];
  /* how the ORF compares with the Protein section's sequence */
  let match = null; if (ps && !sp.tag) match = tx === ps ? {ok: true} : tx.includes(ps) ? {ok: true, extra: tx.length - ps.length} : {ok: false, mm: null};
  if (ps && sp.tag) { if (sp.prot === ps) match = {ok: true}; else if (tx.includes(ps)) match = {ok: true, extra: sp.prot.length - ps.length};
    else if (sp.prot.length === ps.length) { const mm = []; for (let i = 0; i < ps.length; i++) if (sp.prot[i] !== ps[i]) mm.push(`${ps[i]}${i + 1}${sp.prot[i]}`); match = {ok: false, mm}; } else match = {ok: false, mm: null}; }
  return {src, tx, segs: sp.segs, cut: sp.cut, cterm: sp.cterm, tagSeq: sp.tag, protSeq: sp.prot, pn, tn, tagParts,
    name: String(prep.name || '').trim() || (gb ? gb.name : ''), len: gb ? gb.len : null, circ: gb ? gb.circ : true, backbone: String(prep.backbone || '').trim(),
    prom: src === 'gb' ? (cas.prom || '') : (prep.promoter || 'T7'), lacO: src === 'gb' ? cas.lacO : /lac/i.test(prep.promoter || ''), rbs: src === 'gb' ? cas.rbs || !!cas.prom : true, term: src === 'gb' ? cas.term : /T7/i.test(prep.promoter || 'T7'),
    res, ori: src === 'gb' ? cas.ori : [], mTag: seqMass(tx)/1000, mProt: sp.tag ? seqMass(sp.prot)/1000 : null, mFree: sp.tag ? seqMass(sp.tag)/1000 : null, match, pi: seqPI(sp.prot) /* model incorporates remnant */,
    parentConstructId: prep.parentConstructId || null, derivedConstructIds: Array.isArray(prep.derivedConstructIds) ? prep.derivedConstructIds.slice() : []};
}
