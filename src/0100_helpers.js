/* ---------- helpers ---------- */
const UID_RE = /^(?:[a-z]+)?(\d+)$/i;
function maxEntityUid(extra){
  let mx = 0;
  const scan = list => { if (!Array.isArray(list)) return; for (let i = 0; i < list.length; i++) { const x = list[i]; if (!x || x.id == null) continue; const m = UID_RE.exec(String(x.id).trim()); if (m) mx = Math.max(mx, +m[1]); } };
  scan(runs); scan(traces); scan(gels); scan(ndSamples); scan(assays);
  if (prep) { scan(prep.manual); scan(prep.constructs); scan(prep.primers); scan(prep.clones); scan(prep.growth); }
  if (opt) scan(opt.secCals);
  if (PROJ && PROJ.directory && Array.isArray(PROJ.directory.preparations)) PROJ.directory.preparations.forEach(ip => {
    const pd = ip && ip.data; if (!pd) return;
    scan(pd.runs); scan(pd.traces); scan(pd.gels); scan(pd.ndSamples || pd.nanodrop); scan(pd.assays);
    if (pd.prep) { scan(pd.prep.manual); scan(pd.prep.constructs); scan(pd.prep.primers); scan(pd.prep.clones); scan(pd.prep.growth); }
    if (pd.opt) scan(pd.opt.secCals);
  });
  if (Array.isArray(extra)) extra.forEach(scan);
  return mx;
}
function nextUid(prefix){
  const n = Math.max(uid, maxEntityUid() + 1, numOr(prep && prep.nextUid, 0));
  uid = n + 1; ndUid = uid;
  return prefix ? prefix + n : n;
}
const csvQuote = v => `"${String(v).replace(/"/g, '""')}"`;
const RANGE_SPLIT_RE = /\s*[-–]\s*/;
const FRAC_NAME_RE = /^[A-Z]{0,3}\d{1,3}$|^\d+\.[A-Z]\.\d+$/;
const XML_BAD_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g;
const esc = s => String(s).replace(XML_BAD_RE,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const r2 = v => Math.round(v*100)/100;
function arrMin(a){ let m=Infinity; for (let i=0;i<a.length;i++) if (a[i]<m) m=a[i]; return m; }
function arrMax(a){ let m=-Infinity; for (let i=0;i<a.length;i++) if (a[i]>m) m=a[i]; return m; }
function numOr(v, d){ return (v === '' || String(v).trim() === '' || v === null || v === undefined || !isFinite(+v)) ? d : +v; }
const manEps = () => { const a = numOr(opt.eps, 0), b = numOr(opt.extinction, 0); return a > 0 ? a : b > 0 ? b : 0; };
function lerpHex(a, b, t){
  const pa = [1,3,5].map(i=>parseInt(a.substr(i,2),16)), pb = [1,3,5].map(i=>parseInt(b.substr(i,2),16));
  return '#' + pa.map((v,i)=>Math.round(v+(pb[i]-v)*t).toString(16).padStart(2,'0')).join('');
}
function paletteColor(i, n){
  if (opt.palette === 'blues' || opt.palette === 'warm') {
    const [a,b] = opt.palette === 'blues' ? ['#08306b','#74b3dc'] : ['#67000d','#f4a259'];
    return lerpHex(a, b, n <= 1 ? 0 : i/(n-1));
  }
  const p = PAL[opt.palette] || PAL.okabe; return p[i % p.length];
}
function applyPalette(){ traces.forEach((t,i)=>{ t.color = paletteColor(i, traces.length); }); }
function lowerBound(xs, x){ let lo=0, hi=xs.length; while (lo<hi){ const m=(lo+hi)>>1; if (xs[m]<x) lo=m+1; else hi=m; } return lo; }
function nearestIdx(xs, x){ const i = lowerBound(xs, x); if (i<=0) return 0; if (i>=xs.length) return xs.length-1; return (x-xs[i-1] <= xs[i]-x) ? i-1 : i; }
function niceStep(x){ const e = Math.pow(10, Math.floor(Math.log10(x))); const f = x/e; return (f<1.5?1:f<3?2:f<7?5:10)*e; }
function ticks(lo, hi, n){
  lo = +lo; hi = +hi;
  if (!isFinite(lo) || !isFinite(hi)) return {v: [0], dec: 0, step: 1};
  const minStep = Math.max(Math.abs(lo), Math.abs(hi), 1) * Number.EPSILON * 8;
  if (!(hi > lo)) return {v: [+lo.toFixed(10)], dec: 0, step: minStep};
  const cnt = Math.max(1, isFinite(+n) ? +n : 5), span = hi - lo, raw = isFinite(span) ? span / cnt : (hi / cnt) - (lo / cnt);
  let step = niceStep(Math.max(raw, minStep)); if (!(step >= minStep)) step = minStep;
  const dec = Math.min(20, Math.max(0, -Math.floor(Math.log10(step) + 1e-9))), fx = Math.min(20, Math.max(10, dec));
  const v = [], k0 = Math.ceil(lo / step - 1e-9);
  for (let i = 0; i < 512; i++) { const x = (k0 + i) * step; if (!(x <= hi + step * 1e-9)) break; v.push(+x.toFixed(fx)); }
  return {v, dec, step};
}
/* fewer x ticks when their labels would touch in a narrow plot */
/* a run's name without the words it shares with another run's name ("Human NADK ..."), for tabs and tight titles */
/* what kind of step a run is, from its name: the default panel title */
/* a desalting or gel-filtration buffer-exchange device, by name. Shared by guessStep (column names) and manSentence
   (the manual step's "Membrane or device" field), so the two cannot drift apart (#2572) */
const DESALT_DEV = /desalt|hitrap[\s.-]*desalting|\bpd[\s.-]*10\b|sephadex[\s.-]*g[\s.-]*25/i;
/* the device text already names its own format, so a noun must not be appended after it ("G-25 columns column") */
const DEV_FORMAT = /\b(columns?|plates?|cartridges?|cassettes?|devices?|tubes?)\b/i;
function guessStep(r){ const n = ' ' + String(r.name || '').replace(/[_]+/g, ' ') + ' ';
  if (/reverse(?!\s*phase)|\bortho\b|subtract|negative[\s.-]*imac|\brimac\b|2nd[\s.-]*(imac|histrap|ni)|second[\s.-]*(imac|histrap|ni)/i.test(n)) return 'Reverse IMAC';
  if (/his[\s.-]*trap|\bimac\b|ni[\s.-]*nta|ni[\s.-]*ida|hisprep|talon|ni[\s.-]*sepharose|ni[\s.-]*excel|cobalt|\bco[\s.-]*resin/i.test(n)) return 'IMAC';
  if (DESALT_DEV.test(n)) return 'Desalting';
  if (isSec(r) || /\bsec\b|superdex|superose|sephacryl|\bs-?(75|100|200|300|400)\b|\b(16|26)\/600\b|10\/300|gel[\s.-]*filtration|\bgf\b|size[\s.-]*excl/i.test(n)) return 'Size exclusion';
  if (/heparin|\bhep\b/i.test(n)) return 'Heparin';
  if (/hydroxyapatite|\bcht\b/i.test(n)) return 'Hydroxyapatite';
  if (/\bblue\b|cibacron/i.test(n)) return 'Blue Sepharose';
  if (/\bq\b|anion|mono[\s.-]*q|hi[\s.-]*trap[\s.-]*q|\bhiq\b|source[\s.-]*(15|30)?[\s.-]*q\b|resource[\s.-]*q|capto[\s.-]*q|poros[\s.-]*h?q\b|\bhq\b|\bdeae\b|\baex\b|\bqff\b|\bqhp\b/i.test(n)) return 'Anion exchange';
  if (/cation|mono[\s.-]*s\b|hi[\s.-]*trap[\s.-]*sp?\b|\bsp\b|source[\s.-]*(15|30)?[\s.-]*s\b|resource[\s.-]*s\b|capto[\s.-]*s\b|poros[\s.-]*h?s\b|\bhs\b|\bcm\b|\bcex\b|\bspff\b|\bsphp\b/i.test(n)) return 'Cation exchange';
  if (/\biex\b|ion[\s.-]*exchange/i.test(n)) return 'Ion exchange';
  if (/phenyl|butyl|octyl|\bhic\b/i.test(n)) return 'Hydrophobic interaction';
  if (/gst|glutathione/i.test(n)) return 'GST affinity'; if (/strep/i.test(n)) return 'Strep-Tactin'; if (/amylose|\bmbp\b/i.test(n)) return 'Amylose';
  return ''; }
/* the title a run gets in the workflow figure: what the user typed, else its step type, else its file name */
const stepTitle = r => String(r.stepName || '').trim() || (opt.wfTitle !== 'name' && guessStep(r)) || r.name;
function shortRunName(r){
  const w = String(r.name).split(/\s+/), lcp = b => { let k = 0; while (k < w.length - 1 && k < b.length && w[k].toLowerCase() === b[k].toLowerCase()) k++; return k; };
  const k = Math.max(0, ...runs.filter(x => x !== r).map(x => lcp(String(x.name).split(/\s+/))));
  return k >= 2 ? w.slice(k).join(' ') : r.name; }
function fitTicks(t, lo, hi, n, plotW, cw, fs){
  for (let k = n; k > 1 && t.v.length > 2; k--) { const w = cw ? Math.max(...t.v.map(v => fmt(v, t.dec).length))*cw + fs*0.9 : fs*1.05; if ((plotW/(hi - lo))*t.step >= w) break; t = ticks(lo, hi, k - 1); }
  return t; }
function fmt(v, dec){ const d = isFinite(+dec) ? Math.min(20, Math.max(0, Math.trunc(+dec))) : (dec > 0 ? 20 : 0); let s = (+v).toFixed(d); if (/^-0(\.0+)?$/.test(s)) s = s.slice(1); return s; }
/* tick numbers use a true minus sign */
const tkf = (v, d) => fmt(v, d).replace(/^-/, '\u2212');
function fmtAuto(v){ const a = Math.abs(v); const dec = a>=10 ? 0 : a>=1 ? 1 : Math.min(20, Math.max(0, -Math.floor(Math.log10(a||1))+1)); return fmt(v, dec); }
const fontSize = () => Math.max(3, numOr(opt.fs, 8));
function svgHead(Wpt, Hpt){
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${r2(Wpt/72)}in" height="${r2(Hpt/72)}in" viewBox="0 0 ${r2(Wpt)} ${r2(Hpt)}" font-family="${FONTS[opt.font] || FONTS.Arial}" font-size="${fontSize()}">`;
}

