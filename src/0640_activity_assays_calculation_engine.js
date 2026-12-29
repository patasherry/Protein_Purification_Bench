/* ---------- activity assays: calculation engine ---------- */
/* 1 U = 1 umol/min (NC-IUB 1979); 1 kat = 1 mol/s = 6e7 U (CGPM Res. 12, 1999) => 1 U = 1000/60 nkat */
const NKAT_PER_U = 1000 / 60;
const ASSAY_CONC_M = {M: 1, mM: 1e-3, uM: 1e-6, nM: 1e-9, pM: 1e-12};
function assayNormUnit(u){
  const s = String(u || '').trim().replace(/[µμ]/g, 'u').replace(/\s+/g, '');
  if (!s) return '';
  if (/^(dA|ΔA|AU|A)\/min$/i.test(s)) return 'dA/min';
  if (/^(dA|ΔA|AU|A)\/s(ec)?$/i.test(s)) return 'dA/s';
  if (/^(mAU|mdA|mΔA)\/min$/i.test(s)) return 'mAU/min';
  if (/^(mAU|mdA|mΔA)\/s(ec)?$/i.test(s)) return 'mAU/s';
  if (/^(I?U|umol\/min)\/mL$/i.test(s)) return 'U/mL';
  if (/^(mI?U|nmol\/min)\/mL$/i.test(s)) return 'mU/mL';
  if (/^nkat\/mL$/i.test(s)) return 'nkat/mL';
  if (/^kat\/L$/i.test(s)) return 'kat/L';
  if (/^uM\/min$/i.test(s)) return 'uM/min';
  if (/^uM\/s(ec)?$/i.test(s)) return 'uM/s';
  if (/^nM\/s(ec)?$/i.test(s)) return 'nM/s';
  if (/^(umol\/min|I?U)$/i.test(s)) return 'umol/min';
  if (/^(nmol\/min|mI?U)$/i.test(s)) return 'nmol/min';
  if (/^I?U\/mg$/i.test(s)) return 'U/mg';
  if (/^(s\^-1|s-1|1\/s|\/s|s⁻¹)$/i.test(s)) return 's^-1';
  return s;
}
function assayNormConcUnit(u){
  const s = String(u || '').trim().replace(/[µμ]/g, 'u').replace(/\s+/g, '');
  return /^M$/.test(s) ? 'M' : /^mM$/i.test(s) ? 'mM' : /^uM$/i.test(s) ? 'uM' : /^nM$/i.test(s) ? 'nM' : /^pM$/i.test(s) ? 'pM' : '';
}
/* the substrate concentration unit of a kinetics assay, and how it is written (#2042: µM data used to be reported as mM) */
const assayConcUnit = a => (a && a.entries && a.entries[0] && a.entries[0].concUnit) || (a && a.kinetics && a.kinetics.unit) || 'mM';
const concUnitTxt = u => String(u || 'mM').trim() || 'mM';
/* a header such as "Substrate (uM)" or "[S] (µM)" names the unit; with none, mM as before */
const concUnitFromHeader = h => { const m = String(h || '').match(/\(\s*([pnuµμm]?)M\s*\)/); return m ? ({'': 'M', m: 'mM', u: 'uM', 'µ': 'µM', 'μ': 'µM', n: 'nM', p: 'pM'})[m[1]] : null; };
function assayExtractNum(item, assay){
  if (typeof item === 'number') return isFinite(item) ? item : null;
  if (typeof item === 'string') return numOr(item, null);
  if (!item || typeof item !== 'object') return null;
  if (numOr(item.slope, null) !== null) return +item.slope;
  if (numOr(item.rate, null) !== null) return +item.rate;
  if (numOr(item.v, null) !== null) return +item.v;
  const t = numOr(item.timeMin, numOr(assay && assay.timeMin, null));
  if (numOr(item.deltaA, null) !== null && t > 0) return (+item.deltaA) / t;
  if (numOr(item.abs, null) !== null && t > 0) return (+item.abs - numOr(item.abs0, 0)) / t;
  if (numOr(item.product, null) !== null && t > 0) return (+item.product) / t;
  if (numOr(item.value, null) !== null) return +item.value;
  return null;
}
function assaySampleStats(arr){
  const vs = arr.filter(x => typeof x === 'number' && isFinite(x));
  const n = vs.length;
  if (!n) return {n: 0, mean: null, sd: null, sem: null};
  const mean = vs.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(vs.reduce((t, x) => t + (x - mean) * (x - mean), 0) / (n - 1)) : null;
  return {n, mean, sd, sem: sd != null ? sd / Math.sqrt(n) : null};
}
function assayVolToMl(v, unit){
  const n = numOr(v, null);
  if (n === null) return null;
  const u = String(unit || 'uL').trim().replace(/[µμ]/g, 'u').toLowerCase();
  if (u === 'ml') return n;
  if (u === 'l') return n * 1000;
  if (u === 'nl') return n * 1e-6;
  return n / 1000; /* default uL -> mL */
}
/* first-order relative-error quadrature for Z = x*y and Z = x/y, keeping x = 0 finite (#2230) */
const assayPropMul = (x, sdX, y, relY) => sdX == null || x == null || y == null ? null : Math.hypot(sdX * y, relY > 0 ? x * y * relY : 0);
const assayPropDiv = (x, sdX, y, relY) => sdX == null || x == null || !(y > 0) ? null : Math.hypot(sdX / y, relY > 0 ? (x / y) * relY : 0);
function assayResolveProtein(assay, ctx){
  const a = assay || {};
  const ov = a.proteinOverride && typeof a.proteinOverride === 'object' ? a.proteinOverride : {};
  const prot = a.protocol && typeof a.protocol === 'object' ? a.protocol : {};
  const useLive = !ctx;
  const rList = ctx && Array.isArray(ctx.runs) ? ctx.runs : runs;
  const pObj = ctx && ctx.prep ? ctx.prep : prep;
  const stepKey = String(a.stepId || '').trim(), runKey = String(a.runId || '').trim();
  const r = (runKey ? rList.find(x => x && x.id === runKey) : null) || (stepKey ? rList.find(x => x && x.id === stepKey) : null);
  let kda = numOr(ctx && ctx.kda, null);
  if (kda === null && useLive) {
    const E = r ? ndEpsFor(r.id) : (protForms()[0] ? {kda: protForms()[0].mass / 1000} : null);
    if (E && E.kda > 0) kda = E.kda;
    else if (numOr(opt.protKda, 0) > 0) kda = +opt.protKda;
  }
  let conc = null, concSd = null, concN = null, concSrc = '', vol = null, volSd = null, volSrc = '', mass = null, massSd = null, massSrc = '';
  /* 1. Linked step defaults (lowest priority, overridden by proteinOverride) */
  if (r) {
    const nd = useLive ? ndForRun(r) : null;
    if (nd) {
      const ndSt = nd.fmg != null ? nd.F : (nd.P || nd.F);
      if (nd.mgml > 0) { conc = nd.mgml; concSd = ndSt && ndSt.sd != null ? ndSt.sd : null; concN = ndSt ? ndSt.n : null; concSrc = 'nanodrop'; }
      if (nd.vol > 0) { vol = nd.vol; volSrc = 'nanodrop'; }
      if (nd.mg > 0) { mass = nd.mg; massSrc = 'nanodrop'; }
      if (nd.kda > 0 && !(kda > 0)) kda = nd.kda;
    }
    if (useLive) {
      const p = poolRows(r);
      if (p) {
        if (conc === null && p.conc > 0) { conc = p.conc; concSrc = 'pool'; }
        else if (conc === null && p.mg > 0 && p.volMl > 0) { conc = p.mg / p.volMl; concSrc = 'uv-area'; }
        if (vol === null && (p.measVol > 0 || p.volMl > 0)) { vol = p.measVol > 0 ? p.measVol : p.volMl; volSrc = 'pool'; }
        if (mass === null && p.mg > 0) { mass = p.mg; massSrc = 'pool'; }
      }
    }
  } else if (/^(?:man:)?m\d+$/i.test(stepKey) && pObj && Array.isArray(pObj.manual)) {
    const mid = stepKey.replace(/^man:/i, ''), m = pObj.manual.find(x => x && x.id === mid);
    if (m) {
      if (numOr(m.conc, 0) > 0) { conc = +m.conc; concSrc = 'manual'; }
      if (numOr(m.vol, 0) > 0) { vol = +m.vol; volSrc = 'manual'; }
    }
  } else if (stepKey === 'final' && pObj) {
    if (numOr(pObj.finConc, 0) > 0) { conc = +pObj.finConc; concSrc = 'final'; }
    if (numOr(pObj.finVol, 0) > 0) { vol = +pObj.finVol; volSrc = 'final'; }
  } else if (stepKey === 'lysis' && pObj) {
    if (numOr(pObj.lysConc, 0) > 0) { conc = +pObj.lysConc; concSrc = 'standard'; if (numOr(pObj.lysConcSd, null) != null && +pObj.lysConcSd >= 0) concSd = +pObj.lysConcSd; }
    if (numOr(pObj.lysVol, 0) > 0) { vol = +pObj.lysVol; volSrc = 'lysis'; }
  }
  /* 2. Explicit proteinOverride fields take precedence */
  const ovConcRaw = numOr(ov.conc, null), ovVolRaw = numOr(ov.vol, null), ovMassRaw = numOr(ov.mass, null);
  const ovConcSdRaw = numOr(ov.concSd, null), ovVolSdRaw = numOr(ov.volSd, null), ovMassSdRaw = numOr(ov.massSd, null);
  const convConc = v => {
    const cu = String(ov.unit || 'mg/mL').trim().replace(/[µμ]/g, 'u').replace(/\s+/g, '');
    if (/^(mg\/mL|ug\/uL|g\/L)$/i.test(cu)) return v;
    if (/^(ug\/mL|ng\/uL)$/i.test(cu)) return v / 1000;
    if (/^uM$/i.test(cu) && kda > 0) return v * kda / 1000;
    if (/^mM$/i.test(cu) && kda > 0) return v * kda;
    return null;
  };
  if (ovVolRaw !== null && ovVolRaw > 0) {
    vol = ov.volUnit ? assayVolToMl(ovVolRaw, ov.volUnit) : ovVolRaw;
    volSd = null;
    volSrc = 'override';
  }
  if (ovVolSdRaw !== null && ovVolSdRaw >= 0) volSd = ov.volUnit ? assayVolToMl(ovVolSdRaw, ov.volUnit) : ovVolSdRaw;
  if (ovMassRaw !== null && ovMassRaw > 0) {
    mass = ovMassRaw;
    massSd = null;
    massSrc = 'override';
  }
  if (ovMassSdRaw !== null && ovMassSdRaw >= 0) massSd = ovMassSdRaw;
  if (ovConcRaw !== null && ovConcRaw > 0) {
    const cConv = convConc(ovConcRaw);
    if (cConv !== null) { conc = cConv; concSd = null; concN = null; concSrc = 'override'; }
  } else if (conc === null && ovMassRaw > 0 && vol > 0) {
    conc = ovMassRaw / vol;
    concSrc = 'override-mass-vol';
  }
  if (ovConcSdRaw !== null && ovConcSdRaw >= 0) {
    const sdConv = convConc(ovConcSdRaw);
    if (sdConv !== null) { concSd = sdConv; concN = null; }
  }
  const protCvPct = numOr(ov.concCvPct, numOr(ov.protCvPct, numOr(prot.protCvPct, numOr(a.protCvPct, null))));
  const volCvPct = numOr(ov.volCvPct, numOr(prot.volCvPct, numOr(a.volCvPct, null)));
  if (concSd === null && conc > 0 && protCvPct > 0) concSd = conc * protCvPct / 100;
  if (volSd === null && vol > 0 && volCvPct > 0) volSd = vol * volCvPct / 100;
  if (concSrc === 'override-mass-vol' && concSd === null && conc > 0 && (massSd > 0 || volSd > 0)) {
    concSd = conc * Math.hypot(massSd > 0 && mass > 0 ? massSd / mass : 0, volSd > 0 && vol > 0 ? volSd / vol : 0);
  }
  if (!(ovMassRaw > 0) && conc > 0 && vol > 0 && (mass === null || ovConcRaw > 0 || ovVolRaw > 0)) { mass = conc * vol; massSrc = (ovConcRaw > 0 || ovVolRaw > 0) ? 'override' : (concSrc || volSrc); }
  if (massSd === null && mass > 0) {
    if (concSd > 0 || volSd > 0) massSd = mass * Math.hypot(concSd > 0 && conc > 0 ? concSd / conc : 0, volSd > 0 && vol > 0 ? volSd / vol : 0);
    else if (protCvPct > 0) massSd = mass * protCvPct / 100;
  }
  return {conc_mg_mL: conc, concSd_mg_mL: concSd, concN, vol_mL: vol, volSd_mL: volSd, proteinMg: mass, proteinMgSd: massSd, concSrc, volSrc, massSrc, kda};
}
function assayCalcRate(assay){
  const a = assay || {}, warnings = [];
  const reps = (Array.isArray(a.replicates) ? a.replicates : []).map(x => assayExtractNum(x, a)).filter(x => x !== null);
  const blks = (Array.isArray(a.blanks) ? a.blanks : []).map(x => assayExtractNum(x, a)).filter(x => x !== null);
  const sSt = assaySampleStats(reps), bSt = assaySampleStats(blks);
  if (!sSt.n) return {ok: false, nSamples: 0, nBlanks: bSt.n, warnings: ['No numeric replicate rates'], rawUnit: assayNormUnit(a.rawUnit)};
  const blankMean = bSt.n ? bSt.mean : 0;
  const netRate = sSt.mean - blankMean;
  const netSd = sSt.sd != null ? (bSt.sd != null ? Math.hypot(sSt.sd, bSt.sd) : sSt.sd) : null;
  const netSem = sSt.sem != null ? (bSt.sem != null ? Math.hypot(sSt.sem, bSt.sem) : sSt.sem) : null;
  const belowBlank = netRate <= 0;
  if (belowBlank) warnings.push('Net rate is at or below blank');
  const df = numOr(a.dilution, 1);
  if (!(df > 0)) {
    warnings.push('Dilution factor must be positive');
    return {ok: false, nSamples: sSt.n, nBlanks: bSt.n, sampleMean: sSt.mean, sampleSd: sSt.sd, sampleSem: sSt.sem, blankMean, blankSd: bSt.sd, blankSem: bSt.sem, netRate, netSd, netSem, belowBlank, warnings};
  }
  const op = a.optics && typeof a.optics === 'object' ? a.optics : {};
  const eps = numOr(op.epsilon, null), pathCm = numOr(op.pathCm, 1), stoich = numOr(op.stoichiometry, 1);
  const rawUnit = assayNormUnit(a.rawUnit) || (eps > 0 ? 'dA/min' : 'U/mL');
  const vl = a.volumes && typeof a.volumes === 'object' ? a.volumes : {};
  const vA = numOr(vl.assay, null), vS = numOr(vl.sample, null), vUnit = vl.unit || 'uL';
  let volRatio = 1, hasVolRatio = false;
  if (vA !== null || vS !== null) {
    if (vA > 0 && vS > 0) {
      volRatio = vA / vS; hasVolRatio = true;
      if (vS > vA) warnings.push('Sample volume exceeds total assay volume');
    } else {
      volRatio = null;
      warnings.push('Both assay and sample volumes must be positive when specified');
    }
  }
  const vSampleMl = vS > 0 ? assayVolToMl(vS, vUnit) : null;
  let rxnFactor = null, sampleFactor = null, directSpecific_U_mg = null;
  const isOpt = rawUnit === 'dA/min' || rawUnit === 'dA/s' || rawUnit === 'mAU/min' || rawUnit === 'mAU/s';
  if (isOpt) {
    if (!(eps > 0)) warnings.push('Molar extinction coefficient (epsilon) must be positive for absorbance rates');
    if (!(pathCm > 0)) warnings.push('Optical path length must be positive');
    if (!(stoich > 0)) warnings.push('Reaction stoichiometry must be positive');
    if (eps > 0 && pathCm > 0 && stoich > 0) {
      const num = rawUnit === 'dA/min' ? 1000 : rawUnit === 'dA/s' ? 60000 : rawUnit === 'mAU/min' ? 1 : 60;
      rxnFactor = num / (eps * pathCm * stoich);
      if (volRatio !== null) sampleFactor = rxnFactor * volRatio * df;
    }
  } else if (rawUnit === 'uM/min') {
    rxnFactor = 1e-3; if (volRatio !== null) sampleFactor = rxnFactor * volRatio * df;
  } else if (rawUnit === 'uM/s') {
    rxnFactor = 0.06; if (volRatio !== null) sampleFactor = rxnFactor * volRatio * df;
  } else if (rawUnit === 'nM/s') {
    rxnFactor = 6e-5; if (volRatio !== null) sampleFactor = rxnFactor * volRatio * df;
  } else if (rawUnit === 'umol/min' || rawUnit === 'nmol/min') {
    const wellToU = rawUnit === 'umol/min' ? 1 : 1e-3;
    if (vSampleMl > 0) sampleFactor = wellToU * df / vSampleMl;
    else warnings.push('Sample volume is required to convert per-well activity to U/mL');
  } else if (rawUnit === 'U/mL') {
    sampleFactor = df;
  } else if (rawUnit === 'mU/mL') {
    sampleFactor = 1e-3 * df;
  } else if (rawUnit === 'nkat/mL') {
    sampleFactor = df / NKAT_PER_U;
  } else if (rawUnit === 'kat/L') {
    sampleFactor = 60000 * df;
  } else if (rawUnit === 'U/mg') {
    directSpecific_U_mg = netRate * df;
  } else {
    warnings.push(`Unrecognized rate unit: ${rawUnit}`);
  }
  const rxnRate_U_mL = rxnFactor != null ? netRate * rxnFactor : null;
  const volActivity_U_mL = sampleFactor != null ? netRate * sampleFactor : null;
  const volActivitySd_U_mL = sampleFactor != null && netSd != null ? netSd * sampleFactor : null;
  const volActivitySem_U_mL = sampleFactor != null && netSem != null ? netSem * sampleFactor : null;
  return {
    ok: volActivity_U_mL != null || directSpecific_U_mg != null,
    rawUnit, dilution: df, volRatio: hasVolRatio ? volRatio : (volRatio === 1 ? 1 : null),
    nSamples: sSt.n, nBlanks: bSt.n,
    sampleMean: sSt.mean, sampleSd: sSt.sd, sampleSem: sSt.sem,
    blankMean, blankSd: bSt.sd, blankSem: bSt.sem,
    netRate, netSd, netSem, belowBlank,
    rxnRate_U_mL,
    rxnRate_uM_min: rxnRate_U_mL != null ? rxnRate_U_mL * 1000 : null,
    rxnRate_uM_s: rxnRate_U_mL != null ? rxnRate_U_mL * 1000 / 60 : null,
    volActivity_U_mL, volActivitySd_U_mL, volActivitySem_U_mL,
    volActivity_nkat_mL: volActivity_U_mL != null ? volActivity_U_mL * NKAT_PER_U : null,
    directSpecific_U_mg,
    directSpecificSd_U_mg: directSpecific_U_mg != null && netSd != null ? netSd * df : null,
    directSpecificSem_U_mg: directSpecific_U_mg != null && netSem != null ? netSem * df : null,
    warnings
  };
}
function assayCalcSpecific(assay, ctx){
  const rate = assayCalcRate(assay);
  const protein = assayResolveProtein(assay, ctx);
  const warnings = rate.warnings.slice();
  const relConcSd = protein.concSd_mg_mL > 0 && protein.conc_mg_mL > 0 ? protein.concSd_mg_mL / protein.conc_mg_mL : 0;
  const relConcSem = relConcSd > 0 ? (protein.concN > 1 ? relConcSd / Math.sqrt(protein.concN) : relConcSd) : 0;
  const relVol = protein.volSd_mL > 0 && protein.vol_mL > 0 ? protein.volSd_mL / protein.vol_mL : 0;
  const relMass = protein.proteinMgSd > 0 && protein.proteinMg > 0 ? protein.proteinMgSd / protein.proteinMg : 0;
  let specificActivity_U_mg = null, specificActivitySd_U_mg = null, specificActivitySem_U_mg = null;
  if (rate.directSpecific_U_mg != null) {
    specificActivity_U_mg = rate.directSpecific_U_mg;
    specificActivitySd_U_mg = rate.directSpecificSd_U_mg;
    specificActivitySem_U_mg = rate.directSpecificSem_U_mg;
  } else if (rate.volActivity_U_mL != null && protein.conc_mg_mL > 0) {
    specificActivity_U_mg = rate.volActivity_U_mL / protein.conc_mg_mL;
    specificActivitySd_U_mg = assayPropDiv(rate.volActivity_U_mL, rate.volActivitySd_U_mL, protein.conc_mg_mL, relConcSd);
    specificActivitySem_U_mg = assayPropDiv(rate.volActivity_U_mL, rate.volActivitySem_U_mL, protein.conc_mg_mL, relConcSem);
  }
  let totalActivity_U = null, totalActivitySd_U = null, totalActivitySem_U = null;
  if (rate.volActivity_U_mL != null && protein.vol_mL > 0) {
    totalActivity_U = rate.volActivity_U_mL * protein.vol_mL;
    totalActivitySd_U = assayPropMul(rate.volActivity_U_mL, rate.volActivitySd_U_mL, protein.vol_mL, relVol);
    totalActivitySem_U = assayPropMul(rate.volActivity_U_mL, rate.volActivitySem_U_mL, protein.vol_mL, relVol);
  } else if (specificActivity_U_mg != null && protein.proteinMg > 0) {
    totalActivity_U = specificActivity_U_mg * protein.proteinMg;
    totalActivitySd_U = assayPropMul(specificActivity_U_mg, specificActivitySd_U_mg, protein.proteinMg, relMass);
    totalActivitySem_U = assayPropMul(specificActivity_U_mg, specificActivitySem_U_mg, protein.proteinMg, relMass);
  }
  return {
    ok: rate.ok,
    rate, protein,
    volActivity_U_mL: rate.volActivity_U_mL,
    volActivity_nkat_mL: rate.volActivity_nkat_mL,
    specificActivity_U_mg, specificActivitySd_U_mg, specificActivitySem_U_mg,
    specificActivity_nkat_mg: specificActivity_U_mg != null ? specificActivity_U_mg * NKAT_PER_U : null,
    totalActivity_U, totalActivitySd_U, totalActivitySem_U,
    totalActivity_nkat: totalActivity_U != null ? totalActivity_U * NKAT_PER_U : null,
    warnings
  };
}
function assayCalcTable(assayList, ctx){
  const list = (Array.isArray(assayList) ? assayList : []).filter(a => a && !a.hide && a.mode !== 'standard' && (a.kind !== 'kinetics' || (Array.isArray(a.replicates) && a.replicates.length > 0)));
  const rows = list.map(a => {
    const sp = assayCalcSpecific(a, ctx);
    return {
      id: a.id || '', name: a.name || '', stepId: a.stepId || '', runId: a.runId || '', stage: a.stage || 'pool',
      isBaseline: !!a.isBaseline,
      vol_mL: sp.protein.vol_mL,
      volSd_mL: sp.protein.volSd_mL,
      conc_mg_mL: sp.protein.conc_mg_mL,
      concSd_mg_mL: sp.protein.concSd_mg_mL,
      proteinMg: sp.protein.proteinMg,
      proteinMgSd: sp.protein.proteinMgSd,
      volActivity_U_mL: sp.volActivity_U_mL,
      specificActivity_U_mg: sp.specificActivity_U_mg,
      specificActivitySd_U_mg: sp.specificActivitySd_U_mg,
      totalActivity_U: sp.totalActivity_U,
      totalActivitySd_U: sp.totalActivitySd_U,
      fold: null, foldSd: null, activityYieldPct: null, activityYieldSdPct: null, stepActivityYieldPct: null, stepActivityYieldSdPct: null, proteinYieldPct: null, proteinYieldSdPct: null,
      yieldOver100: false,
      warnings: sp.warnings.slice()
    };
  });
  const baseRow = rows.find(r => r.isBaseline) || rows[0] || null;
  const baseSaRow = baseRow && baseRow.specificActivity_U_mg > 0 ? baseRow : null;
  const baseTotRow = baseRow && baseRow.totalActivity_U > 0 ? baseRow : null;
  const baseProtRow = baseRow && baseRow.proteinMg > 0 ? baseRow : null;
  const baseRelSa = baseSaRow && baseSaRow.specificActivitySd_U_mg != null ? baseSaRow.specificActivitySd_U_mg / baseSaRow.specificActivity_U_mg : 0;
  const baseRelTot = baseTotRow && baseTotRow.totalActivitySd_U != null ? baseTotRow.totalActivitySd_U / baseTotRow.totalActivity_U : 0;
  const baseRelProt = baseProtRow && baseProtRow.proteinMgSd != null ? baseProtRow.proteinMgSd / baseProtRow.proteinMg : 0;
  let prevTot = null, prevTotSd = null;
  rows.forEach(r => {
    const isBase = r === baseRow;
    if (baseSaRow && r.specificActivity_U_mg != null) {
      r.fold = r.specificActivity_U_mg / baseSaRow.specificActivity_U_mg;
      r.foldSd = isBase ? null : assayPropDiv(r.specificActivity_U_mg, r.specificActivitySd_U_mg, baseSaRow.specificActivity_U_mg, baseRelSa);
    }
    if (baseTotRow && r.totalActivity_U != null) {
      r.activityYieldPct = 100 * r.totalActivity_U / baseTotRow.totalActivity_U;
      r.activityYieldSdPct = isBase ? null : assayPropDiv(100 * r.totalActivity_U, r.totalActivitySd_U != null ? 100 * r.totalActivitySd_U : null, baseTotRow.totalActivity_U, baseRelTot);
      if (r.activityYieldPct > 105) { r.yieldOver100 = true; r.warnings.push('Activity yield exceeds 105% (possible inhibitor removal or dilution/volume error)'); }
    }
    if (prevTot > 0 && r.totalActivity_U != null) {
      r.stepActivityYieldPct = 100 * r.totalActivity_U / prevTot;
      r.stepActivityYieldSdPct = assayPropDiv(100 * r.totalActivity_U, r.totalActivitySd_U != null ? 100 * r.totalActivitySd_U : null, prevTot, prevTotSd != null ? prevTotSd / prevTot : 0);
    }
    if (r.totalActivity_U > 0) { prevTot = r.totalActivity_U; prevTotSd = r.totalActivitySd_U; }
    if (baseProtRow && r.proteinMg != null) {
      r.proteinYieldPct = 100 * r.proteinMg / baseProtRow.proteinMg;
      r.proteinYieldSdPct = isBase ? null : assayPropDiv(100 * r.proteinMg, r.proteinMgSd != null ? 100 * r.proteinMgSd : null, baseProtRow.proteinMg, baseRelProt);
    }
  });
  return {
    rows,
    baselineId: (baseRow && baseRow.id) || ''
  };
}
/* small dense linear solver & matrix inverse (Gaussian elimination with partial pivoting) for 2x2 / 3x3 LM steps */
function lmSolve(A, b){
  const n = b.length; if (!n) return [];
  const cScale = new Float64Array(n);
  for (let j = 0; j < n; j++) { let m = 0; for (let i = 0; i < n; i++) { const v = Math.abs(A[i][j]); if (v > m) m = v; } if (!(m > 0) || !isFinite(m)) return null; cScale[j] = m; }
  const M = A.map((r, i) => {
    let rm = 0; const row = new Float64Array(n + 1);
    for (let j = 0; j < n; j++) { const v = r[j] / cScale[j]; row[j] = v; const av = Math.abs(v); if (av > rm) rm = av; }
    row[n] = b[i];
    if (!(rm > 0) || !isFinite(rm)) return null;
    for (let j = 0; j <= n; j++) row[j] /= rm;
    return row;
  });
  if (M.some(r => !r)) return null;
  for (let col = 0; col < n; col++) {
    let piv = col, best = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) { const v = Math.abs(M[r][col]); if (v > best) { best = v; piv = r; } }
    if (!(best > 1e-13)) return null;
    if (piv !== col) { const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp; }
    const d = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      if (f === 0) continue;
      for (let j = col; j <= n; j++) M[r][j] -= f * M[col][j];
    }
  }
  const out = new Array(n);
  for (let j = 0; j < n; j++) { const v = M[j][n] / cScale[j]; if (!isFinite(v)) return null; out[j] = v; }
  return out;
}
function lmInvert(A){
  const n = A.length, inv = [];
  for (let col = 0; col < n; col++) {
    const e = new Array(n).fill(0); e[col] = 1;
    const x = lmSolve(A, e);
    if (!x) return null;
    inv.push(x);
  }
  return Array.from({length: n}, (_, i) => Array.from({length: n}, (_, j) => inv[j][i]));
}
/* convert kinetics raw velocity unit to a canonical velocity unit AND return the updated vUnit in lockstep */
function assayKineticsScale(rawUnitIn, optics, dilution){
  const df = numOr(dilution, 1);
  if (!(df > 0)) return {ok: false, factor: null, vUnit: '', error: 'Dilution factor must be positive'};
  const op = optics && typeof optics === 'object' ? optics : {};
  const eps = numOr(op.epsilon, null), pathCm = numOr(op.pathCm, 1), stoich = numOr(op.stoichiometry, 1);
  const u = assayNormUnit(rawUnitIn) || (eps > 0 ? 'dA/min' : 'U/mL'), toWell = 1 / df;
  if (u === 'dA/min' || u === 'dA/s' || u === 'mAU/min' || u === 'mAU/s') {
    if (!(eps > 0) || !(pathCm > 0) || !(stoich > 0)) return {ok: false, factor: null, vUnit: u, error: 'Positive epsilon, pathCm, and stoichiometry are required for absorbance kinetics'};
    const num = u === 'dA/min' ? 1000 : u === 'dA/s' ? 60000 : u === 'mAU/min' ? 1 : 60;
    return {ok: true, factor: num * df / (eps * pathCm * stoich), vUnit: 'U/mL', toWell};
  }
  if (u === 'nkat/mL') return {ok: true, factor: df / NKAT_PER_U, vUnit: 'U/mL', toWell};
  if (u === 'mU/mL') return {ok: true, factor: df / 1000, vUnit: 'U/mL', toWell};
  if (u === 'kat/L') return {ok: true, factor: 60000 * df, vUnit: 'U/mL', toWell};
  if (u === 'U/mL' || u === 'uM/min' || u === 'uM/s' || u === 'nM/s' || u === 's^-1' || u === 'U/mg') return {ok: true, factor: df, vUnit: u, toWell};
  return {ok: true, factor: df, vUnit: u, toWell};
}
/* scale factor from fitted Vmax (in canonical vUnit) to kcat (s^-1), given effEnz_uM = enzConc_uM * activeSitesPerMol */
function assayKcatScale(vUnit, effEnz_uM, activeSites, mwKda){
  const u = assayNormUnit(vUnit);
  if (u === 's^-1') return 1;
  if (u === 'U/mg') return (mwKda > 0 && activeSites > 0) ? mwKda / (60 * activeSites) : null;
  if (!(effEnz_uM > 0)) return null;
  if (u === 'U/mL') return 1000 / (60 * effEnz_uM);       /* 1 U/mL = 1000 uM/min = (1000/60) uM/s */
  if (u === 'mU/mL' || u === 'uM/min') return 1 / (60 * effEnz_uM);
  if (u === 'uM/s' || u === 'nkat/mL') return 1 / effEnz_uM; /* 1 nkat/mL = 1 nmol/s/mL = 1 uM/s */
  if (u === 'nM/s') return 1 / (1000 * effEnz_uM);
  return null;
}
function fmtKcatKm(v){ return v == null || !(v > 0) ? '0' : v >= 1e4 || v < 0.01 ? v.toExponential(2) : sig2(v); }
function fitKineticsLM(assayOrPoints, fitOpts){
  const isArr = Array.isArray(assayOrPoints);
  const a = isArr ? {} : (assayOrPoints && typeof assayOrPoints === 'object' ? assayOrPoints : {});
  const kin = a.kinetics && typeof a.kinetics === 'object' ? a.kinetics : {};
  const rawPts = isArr ? assayOrPoints : (Array.isArray(kin.points) ? kin.points : []);
  const fOpt = Object.assign({model: 'mm', enzConc_uM: null, activeSitesPerMol: 1, weight: 'none'},
    a.fit && typeof a.fit === 'object' ? a.fit : {},
    kin.fit && typeof kin.fit === 'object' ? kin.fit : {},
    fitOpts && typeof fitOpts === 'object' ? fitOpts : {});
  const model = ['mm', 'hill', 'subInhib'].includes(fOpt.model) ? fOpt.model : 'mm';
  const weightMode = fOpt.weight === 'sd' ? 'sd' : 'none';
  const warnings = [];
  /* blank subtraction */
  const blks = (Array.isArray(a.blanks) ? a.blanks : []).map(x => assayExtractNum(x, a)).filter(x => x !== null);
  const blankMean = blks.length ? blks.reduce((x, y) => x + y, 0) / blks.length : 0;
  /* unit conversion (always returns converted factor AND matching canonical vUnit) */
  const rawUnitIn = fOpt.vUnit || fOpt.rawUnit || kin.vUnit || a.rawUnit || '';
  const sc = assayKineticsScale(rawUnitIn, fOpt.optics || a.optics, fOpt.dilution != null ? fOpt.dilution : a.dilution);
  if (!sc.ok) return {ok: false, model, weight: weightMode, error: sc.error, warnings: [sc.error]};
  const factor = sc.factor, vUnit = sc.vUnit;
  const sUnit = String(fOpt.sUnit || kin.unit || 'mM').trim();
  /* parse and prepare observations */
  const obs = [];
  if (weightMode === 'sd') {
    const groups = new Map();
    rawPts.forEach(pt => {
      if (!pt || typeof pt !== 'object') return;
      const s = numOr(pt.s != null ? pt.s : pt.S, null);
      if (s === null || s < 0) return;
      if (Array.isArray(pt.replicates) && pt.replicates.length) {
        const vals = pt.replicates.map(x => assayExtractNum(x, a)).filter(x => x !== null).map(v => (v - blankMean) * factor);
        const st = assaySampleStats(vals);
        vals.forEach(y => obs.push({s, y, sd: st.sd}));
      } else {
        const vr = numOr(pt.v != null ? pt.v : (pt.rate != null ? pt.rate : pt.slope), null);
        if (vr === null) return;
        const y = (vr - blankMean) * factor;
        const sdRaw = numOr(pt.sd, null);
        if (sdRaw !== null) {
          obs.push({s, y, sd: sdRaw >= 0 ? sdRaw * factor : null});
        } else {
          const key = String(s);
          if (!groups.has(key)) groups.set(key, {s, ys: []});
          groups.get(key).ys.push(y);
        }
      }
    });
    groups.forEach(g => { const st = assaySampleStats(g.ys); g.ys.forEach(y => obs.push({s: g.s, y, sd: st.sd})); });
  } else {
    rawPts.forEach(pt => {
      if (!pt || typeof pt !== 'object') return;
      const s = numOr(pt.s != null ? pt.s : pt.S, null);
      if (s === null || s < 0) return;
      if (Array.isArray(pt.replicates) && pt.replicates.length) {
        pt.replicates.map(x => assayExtractNum(x, a)).filter(x => x !== null).forEach(v => obs.push({s, y: (v - blankMean) * factor, sd: null}));
      } else {
        const vr = numOr(pt.v != null ? pt.v : (pt.rate != null ? pt.rate : pt.slope), null);
        if (vr === null) return;
        const sdRaw = numOr(pt.sd, null);
        obs.push({s, y: (vr - blankMean) * factor, sd: sdRaw != null && sdRaw >= 0 ? sdRaw * factor : null});
      }
    });
  }
  const pCount = model === 'mm' ? 2 : 3;
  const distinctS = new Set(obs.map(o => o.s)).size;
  if (obs.length < pCount || distinctS < pCount) {
    return {ok: false, model, weight: weightMode, vUnit, sUnit, n: obs.length, p: pCount, error: `At least ${pCount} distinct substrate concentrations are required for ${model}`, warnings: [`Need at least ${pCount} distinct substrate concentrations`]};
  }
  /* inverse-variance weighting w_i = 1 / sd_i^2 when weight === 'sd' */
  let weightFallback = false;
  if (weightMode === 'sd') {
    const posSds = obs.map(o => o.sd).filter(x => x != null && x > 0).sort((x, y) => x - y);
    if (!posSds.length) {
      weightFallback = true;
      warnings.push('No positive SD values available; fell back to unweighted fit');
      obs.forEach(o => { o.w = 1; });
    } else {
      const medSd = posSds[posSds.length >> 1];
      obs.forEach(o => { const sdEff = (o.sd != null && o.sd > 0) ? o.sd : medSd; o.w = 1 / (sdEff * sdEff); });
    }
  } else {
    obs.forEach(o => { o.w = 1; });
  }
  /* model function & exact analytic Jacobian */
  function evalModel(s, th){
    if (model === 'mm') {
      const [vm, km] = th;
      if (s === 0) return [0, 0, 0];
      const d = km + s;
      return [vm * s / d, s / d, -vm * s / (d * d)];
    }
    if (model === 'hill') {
      const [vm, k05, nh] = th;
      if (s <= 0) return [0, 0, 0, 0];
      const sn = Math.pow(s, nh), kn = Math.pow(k05, nh), d = sn + kn;
      if (!isFinite(sn) || !isFinite(kn) || !(d > 0)) return [NaN, NaN, NaN, NaN];
      const dd = d * d;
      return [vm * sn / d, sn / d, -vm * sn * nh * kn / (k05 * dd), vm * sn * kn * Math.log(s / k05) / dd];
    }
    /* subInhib: v = Vmax * S / (Km + S * (1 + S / Ki)) */
    const [vm, km, ki] = th;
    if (s === 0) return [0, 0, 0, 0];
    const d = km + s + (s * s) / ki, dd = d * d;
    return [vm * s / d, s / d, -vm * s / dd, vm * s * s * s / (ki * ki * dd)];
  }
  const inBounds = th => {
    if (!th.every(x => isFinite(x) && x > 1e-15 && x < 1e15)) return false;
    if (model === 'hill' && (th[2] < 0.05 || th[2] > 20)) return false;
    return true;
  };
  const calcSsr = th => {
    let ss = 0;
    for (let i = 0; i < obs.length; i++) {
      const f = evalModel(obs[i].s, th)[0];
      if (!isFinite(f)) return Infinity;
      const r = obs[i].y - f;
      ss += obs[i].w * r * r;
    }
    return ss;
  };
  function runLM(init){
    let th = init.slice(), ssr = calcSsr(th), lam = 1e-3, conv = false;
    for (let iter = 0; iter < 200; iter++) {
      const JtWJ = Array.from({length: pCount}, () => new Array(pCount).fill(0));
      const JtWr = new Array(pCount).fill(0);
      for (let i = 0; i < obs.length; i++) {
        const ev = evalModel(obs[i].s, th), r = obs[i].y - ev[0], w = obs[i].w;
        for (let a1 = 0; a1 < pCount; a1++) {
          const wa = w * ev[a1 + 1];
          JtWr[a1] += wa * r;
          for (let b1 = a1; b1 < pCount; b1++) JtWJ[a1][b1] += wa * ev[b1 + 1];
        }
      }
      for (let a1 = 0; a1 < pCount; a1++) for (let b1 = 0; b1 < a1; b1++) JtWJ[a1][b1] = JtWJ[b1][a1];
      let accepted = false;
      for (let tries = 0; tries < 18; tries++) {
        const A = JtWJ.map((row, i) => row.map((v, j) => i === j ? v + lam * Math.max(v, 1e-12) : v));
        const step = lmSolve(A, JtWr);
        if (!step) { lam = Math.min(lam * 10, 1e12); continue; }
        const cand = th.map((v, j) => v + step[j]);
        if (!inBounds(cand)) { lam = Math.min(lam * 5, 1e12); continue; }
        const candSsr = calcSsr(cand);
        if (candSsr < ssr) {
          const relSsr = Math.abs(ssr - candSsr) / Math.max(ssr, 1e-18);
          const relStep = Math.max(...step.map((d, j) => Math.abs(d) / Math.max(Math.abs(th[j]), 1e-12)));
          th = cand; ssr = candSsr; lam = Math.max(lam / 3, 1e-12); accepted = true;
          if (relSsr < 1e-12 && relStep < 1e-9) { conv = true; }
          break;
        }
        lam = Math.min(lam * 5, 1e12);
      }
      if (conv) break;
      if (!accepted) {
        if (Math.max(...JtWr.map(Math.abs)) < 1e-12) { conv = true; break; }
        if (lam >= 1e11) break;
      }
    }
    return {th, ssr, conv};
  }
  /* multi-start initial guesses tailored to each kinetic model */
  const posObs = obs.filter(o => o.s > 0 && o.y > 0).sort((x, y) => x.s - y.s);
  const maxY = Math.max(...obs.map(o => o.y), 1e-9);
  const posS = obs.map(o => o.s).filter(x => x > 0).sort((x, y) => x - y);
  const medS = posS.length ? posS[posS.length >> 1] : 1;
  const maxS = posS.length ? posS[posS.length - 1] : 1;
  let peakIdx = 0;
  for (let i = 1; i < posObs.length; i++) if (posObs[i].y > posObs[peakIdx].y) peakIdx = i;
  const sPeak = posObs.length ? posObs[peakIdx].s : medS;
  const halfHit = posObs.find(o => o.y >= 0.5 * maxY);
  const kmGuess = halfHit ? halfHit.s : medS;
  const starts = [];
  if (model === 'mm') {
    starts.push([maxY * 1.15, kmGuess], [maxY * 1.5, medS], [maxY * 1.05, Math.max(posS[0] || 1e-4, kmGuess * 0.3)]);
  } else if (model === 'hill') {
    [1.0, 2.0, 0.6, 3.5, 1.4].forEach(nh => starts.push([maxY * 1.1, kmGuess, nh]));
    starts.push([maxY * 1.3, medS, 2.0]);
  } else {
    [2, 5, 10, 1.5, 25].forEach(r => {
      const km0 = Math.max(1e-6, sPeak / r), ki0 = Math.max(1e-6, sPeak * r);
      const vm0 = maxY * (1 + 2 * Math.sqrt(km0 / ki0));
      starts.push([vm0, km0, ki0]);
    });
    starts.push([maxY * 1.3, kmGuess, maxS * 2]);
  }
  let best = null;
  starts.forEach(st => {
    if (!inBounds(st)) return;
    const res = runLM(st);
    if (isFinite(res.ssr) && (!best || res.ssr < best.ssr)) best = res;
  });
  if (!best) return {ok: false, model, weight: weightMode, vUnit, sUnit, n: obs.length, p: pCount, error: 'Nonlinear fit failed to converge', warnings: ['Fit failed to converge']};
  const th = best.th, df = obs.length - pCount;
  /* compute covariance matrix, SEs, R2, RMSE, AICc */
  const JtWJ = Array.from({length: pCount}, () => new Array(pCount).fill(0));
  let ssrW = 0, ssrUnw = 0, sumW = 0, sumWy = 0;
  const ptsOut = obs.map(o => {
    const ev = evalModel(o.s, th), yHat = ev[0], resid = o.y - yHat;
    ssrW += o.w * resid * resid;
    ssrUnw += resid * resid;
    sumW += o.w; sumWy += o.w * o.y;
    for (let a1 = 0; a1 < pCount; a1++) for (let b1 = 0; b1 < pCount; b1++) JtWJ[a1][b1] += o.w * ev[a1 + 1] * ev[b1 + 1];
    return {s: o.s, y: o.y, sd: o.sd, w: o.w, yHat, resid};
  });
  const yBarW = sumW > 0 ? sumWy / sumW : 0;
  let sstW = 0;
  obs.forEach(o => { sstW += o.w * (o.y - yBarW) * (o.y - yBarW); });
  const r2 = sstW > 0 ? 1 - ssrW / sstW : null;
  const rmse = df > 0 ? Math.sqrt(ssrUnw / df) : null;
  const sumLogW = obs.reduce((s, o) => s + Math.log(o.w), 0), K = pCount + 1;
  const aic = ssrW > 0 ? obs.length * Math.log(ssrW / obs.length) - sumLogW + 2 * K : null;
  const aicc = (aic != null && obs.length > K + 1) ? aic + (2 * K * (K + 1)) / (obs.length - K - 1) : null;
  let cov = null;
  if (df > 0) {
    const inv = lmInvert(JtWJ);
    if (inv) {
      const s2 = ssrW / df;
      cov = inv.map(row => row.map(v => v * s2));
    }
  }
  const seAt = j => cov && cov[j][j] >= 0 ? Math.sqrt(cov[j][j]) : null;
  let params, se;
  if (model === 'mm') {
    params = {Vmax: th[0], Km: th[1]};
    se = {Vmax: seAt(0), Km: seAt(1)};
  } else if (model === 'hill') {
    params = {Vmax: th[0], K05: th[1], nH: th[2]};
    se = {Vmax: seAt(0), K05: seAt(1), nH: seAt(2)};
  } else {
    const sOpt = Math.sqrt(th[1] * th[2]);
    const vPeak = th[0] / (1 + 2 * Math.sqrt(th[1] / th[2]));
    params = {Vmax: th[0], Km: th[1], Ki: th[2], Sopt: sOpt, Vpeak: vPeak};
    se = {Vmax: seAt(0), Km: seAt(1), Ki: seAt(2)};
  }
  /* kcat (s^-1) and catalytic efficiency kcat/Km (M^-1 s^-1) */
  const enzConc = numOr(fOpt.enzConc_uM, null);
  const sites = numOr(fOpt.activeSitesPerMol, 1);
  const effEnz_uM = (enzConc > 0 && sites > 0) ? enzConc * sites : null;
  const mwKda = numOr(fOpt.mwKda, null) || (assayResolveProtein(a).kda);
  const kcatScale0 = assayKcatScale(vUnit, effEnz_uM, sites, mwKda), kcatScale = kcatScale0 != null && sc.toWell > 0 ? kcatScale0 * sc.toWell : kcatScale0;
  const kcat = kcatScale != null ? params.Vmax * kcatScale : null;
  const seKcat = kcatScale != null && se.Vmax != null ? se.Vmax * kcatScale : null;
  let kcatKm = null, seKcatKm = null;
  const sFactorM = ASSAY_CONC_M[assayNormConcUnit(sUnit)] || null;
  if (kcat != null && model !== 'hill' && sFactorM && params.Km > 0) {
    const kmM = params.Km * sFactorM;
    kcatKm = kcat / kmM;
    if (cov && se.Vmax != null && se.Km != null && params.Vmax > 0) {
      const relVar = Math.pow(se.Vmax / params.Vmax, 2) + Math.pow(se.Km / params.Km, 2) - 2 * cov[0][1] / (params.Vmax * params.Km);
      seKcatKm = kcatKm * Math.sqrt(Math.max(0, relVar));
    }
  }
  const nonPos = !obs.some(o => o.y > 0);
  const onBound = th.some(x => x <= 1.05e-15 || x >= 0.95e15) || (model === 'hill' && (th[2] <= 0.0505 || th[2] >= 19.95));
  if (nonPos) warnings.push('All observed rates are non-positive');
  if (onBound) warnings.push('A fitted parameter sits on its boundary constraint');
  if (!best.conv) warnings.push('Nonlinear fit did not converge');
  if (r2 != null && r2 < 0) warnings.push('Fit is worse than a horizontal line (R² < 0)');
  const fitOk = !(nonPos || onBound);
  return {
    ok: fitOk, model, weight: weightMode, weightFallback,
    error: !fitOk ? warnings[0] : undefined,
    n: obs.length, p: pCount, df,
    vUnit, sUnit,
    params, se,
    kcat, seKcat, kcatKm, seKcatKm, effEnz_uM,
    r2, ssr: ssrW, ssrUnweighted: ssrUnw, rmse, aic, aicc,
    converged: best.conv,
    points: ptsOut,
    warnings
  };
}
function assayComputeAll(assayList, ctx){
  const list = Array.isArray(assayList) ? assayList : assays;
  const items = list.map(a => {
    const hasReps = Array.isArray(a.replicates) && a.replicates.length > 0;
    const hasKin = a.kinetics && Array.isArray(a.kinetics.points) && a.kinetics.points.length >= 2;
    const specific = hasReps ? assayCalcSpecific(a, ctx) : null;
    const fit = hasKin ? fitKineticsLM(a) : null;
    return {
      id: a.id || '', name: a.name || '', kind: a.kind || 'continuous',
      stepId: a.stepId || '', runId: a.runId || '', stage: a.stage || 'pool',
      rate: specific ? specific.rate : null,
      specific,
      fit
    };
  });
  return {assays: items, table: assayCalcTable(list, ctx)};
}
function syncAssayDerived(){
  const el = $('#assayCalcData');
  if (!assays.length) { if (el) el.textContent = ''; return null; }
  const res = assayComputeAll(assays);
  if (el) el.textContent = JSON.stringify(res);
  return res;
}
function syncUid(){
  uid = Math.max(1, maxEntityUid() + 1, numOr(prep && prep.nextUid, 0));
  ndUid = uid;
  return uid;
}
function assayNum(v){
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = clean(String(v ?? '')); if (!s || /^[<>]|^(?:ovrflw|overflow|masked|nan|nd|n\.d\.|---)$/i.test(s)) return null;
  const r = parseMeas(s); return r && !r.sat && isFinite(r.v) ? r.v : null;
}
function assayBlankStats(assay){
  const bs = Array.isArray(assay && assay.blanks) ? assay.blanks.map(b => b && typeof b === 'object' ? (assayNum(b.val) ?? assayExtractNum(b, assay)) : assayNum(b)).filter(v => v != null) : [];
  if (!bs.length) return {n: 0, mean: 0, sd: 0, sem: 0};
  const n = bs.length, mean = bs.reduce((a, b) => a + b, 0)/n;
  const sd = n > 1 ? Math.sqrt(bs.reduce((t, x) => t + (x - mean)**2, 0)/(n - 1)) : 0;
  return {n, mean, sd, sem: n > 1 ? sd/Math.sqrt(n) : 0};
}
function assayLegacyUpgrade(a, mutate){
  if (!a || typeof a !== 'object') return null;
  const op = a.optics && typeof a.optics === 'object' ? a.optics : {};
  const vl = a.volumes && typeof a.volumes === 'object' ? a.volumes : {};
  const vUnit = vl.unit || 'uL';
  const prot = a.protocol && typeof a.protocol === 'object' ? a.protocol : {};
  const epsOpt = assayNum(op.epsilon);
  const eps_mM = assayNum(prot.eps_mM) ?? (epsOpt > 0 ? epsOpt/1000 : null);
  const pathCm = (assayNum(op.pathCm) > 0 && +op.pathCm !== 1 && (prot.pathCm == null || +prot.pathCm === 1)) ? +op.pathCm : (assayNum(prot.pathCm) ?? assayNum(op.pathCm) ?? 1);
  const stoich = (assayNum(prot.stoichiometry) ?? (assayNum(op.stoichiometry) > 0 ? +op.stoichiometry : 1)) || 1;
  const rxnVolMl = assayNum(prot.rxnVolMl) ?? (assayNum(vl.assay) > 0 ? assayVolToMl(vl.assay, vUnit) : null);
  const enzVolMl = assayNum(prot.enzVolMl) ?? (assayNum(vl.sample) > 0 ? assayVolToMl(vl.sample, vUnit) : null);
  const wl = assayNum(prot.wavelengthNm) ?? assayNum(op.wavelength);
  const d0 = assayNum(a.dilution) ?? (Array.isArray(a.dilutions) && a.dilutions.length ? assayNum(a.dilutions[0]) : null);
  const dil = d0 != null && d0 > 0 ? d0 : 1;
  const rawUnit = String(assayNormUnit(a.rawUnit) || a.rawUnit || prot.readoutUnit || 'dA/min').trim();
  const ov = a.proteinOverride && typeof a.proteinOverride === 'object' ? a.proteinOverride : null;
  let protMgMl = ov ? assayNum(ov.conc) : assayNum(a.proteinOverride), protSd = ov ? assayNum(ov.concSd) : null;
  if (protMgMl != null && ov && ov.unit) {
    const cu = String(ov.unit).trim().replace(/[µμ]/g, 'u').replace(/\s+/g, '');
    if (/^(ug\/mL|ng\/uL)$/i.test(cu)) { protMgMl = protMgMl/1000; if (protSd != null) protSd = protSd/1000; }
  }
  const volMl = a.poolVolMl ?? (ov && assayNum(ov.vol) > 0 ? (ov.volUnit ? assayVolToMl(ov.vol, ov.volUnit) : +ov.vol) : null);
  const entry = {
    stepRef: a.stepId || a.runId || '',
    name: a.stepId || a.runId || 'Step 1',
    rawVals: Array.isArray(a.replicates) ? a.replicates.slice() : [],
    rawUnit,
    dil,
    volMl: volMl ?? null,
    volSd: ov ? (assayNum(ov.volSd) ?? null) : null,
    protMgMl: protMgMl ?? null,
    protSd: protSd ?? null
  };
  if (eps_mM != null) entry.eps_mM = eps_mM;
  if (pathCm !== 1) entry.pathCm = pathCm;
  if (stoich !== 1) entry.stoichiometry = stoich;
  if (rxnVolMl != null) entry.rxnVolMl = rxnVolMl;
  if (enzVolMl != null) entry.enzVolMl = enzVolMl;
  if (mutate) {
    if (!a.protocol || typeof a.protocol !== 'object') a.protocol = Object.assign({}, ASSAY_PROTOCOL_DEF);
    if (a.protocol.eps_mM == null && eps_mM != null) a.protocol.eps_mM = eps_mM;
    if ((a.protocol.pathCm == null || +a.protocol.pathCm === 1) && pathCm !== 1) a.protocol.pathCm = pathCm;
    if (a.protocol.stoichiometry == null && stoich !== 1) a.protocol.stoichiometry = stoich;
    if (a.protocol.rxnVolMl == null && rxnVolMl != null) a.protocol.rxnVolMl = rxnVolMl;
    if (a.protocol.enzVolMl == null && enzVolMl != null) a.protocol.enzVolMl = enzVolMl;
    if (a.protocol.wavelengthNm == null && wl != null) a.protocol.wavelengthNm = wl;
    if ((!Array.isArray(a.entries) || !a.entries.length) && Array.isArray(a.replicates) && a.replicates.length) {
      a.entries = [entry];
      a.replicates = [];
    }
  }
  return entry;
}
/* Beer-Lambert rate conversion & quadrature blank variance propagation (STRENDA Level 1A) */
function assayRate(entryOrAssay, parentAssay){
  const e = entryOrAssay && typeof entryOrAssay === 'object' ? entryOrAssay : null; if (!e || e.excluded) return null;
  const a = parentAssay && typeof parentAssay === 'object' ? parentAssay : e;
  const rawArr = Array.isArray(e.rawVals) ? e.rawVals : Array.isArray(e.replicates) ? e.replicates : e.val !== undefined ? [e.val] : [];
  const vals = rawArr.map(v => v && typeof v === 'object' ? (assayNum(v.val) ?? assayExtractNum(v, a)) : assayNum(v)).filter(v => v != null);
  if (!vals.length) return null;
  const n = vals.length, meanRaw = vals.reduce((s, x) => s + x, 0)/n;
  const expSd = assayNum(e.rawSd);
  const sdRaw = n > 1 ? Math.sqrt(vals.reduce((t, x) => t + (x - meanRaw)**2, 0)/(n - 1)) : (expSd != null ? Math.abs(expSd) : null);
  const repN = assayNum(e.n);
  const semN = n > 1 ? n : (repN > 1 ? repN : null);
  const semRaw = sdRaw != null && semN != null ? sdRaw/Math.sqrt(semN) : null;
  const prot = (a && a.protocol) || {};
  const rawUnit = String(e.rawUnit || (e === a && a.rawUnit) || prot.readoutUnit || 'dA/min').trim();
  const sign = a && a.signalDecreases ? -1 : 1;
  const B = a ? assayBlankStats(a) : {n: 0, mean: 0, sd: 0, sem: 0};
  /* the blank is entered in the same unit as the rates, so it is subtracted whatever the unit; subtractBlank: false is the only opt-out (#2043) */
  const useBlank = B.n > 0 && e.subtractBlank !== false;
  const netRaw = (useBlank ? meanRaw - B.mean : meanRaw)*sign;
  /* a single sample (sdRaw == null) with n > 1 blanks must not report the blank SD alone (#2230) */
  const hasSd = sdRaw != null;
  const sdNet = hasSd ? Math.hypot(sdRaw, useBlank && B.n > 1 ? B.sd : 0) : null;
  /* no SEM without a known count (#2229) */
  const semNet = semRaw != null ? Math.hypot(semRaw, useBlank && B.n > 1 ? B.sem : 0) : null;
  const d0 = assayNum(e.dil) ?? (e === a ? assayNum(a.dilution) : null) ?? (Array.isArray(a.dilutions) && a.dilutions.length ? assayNum(a.dilutions[0]) : null);
  const df = d0 != null && d0 > 0 ? d0 : 1;
  const op = (a && a.optics && typeof a.optics === 'object') ? a.optics : {};
  const epsOpt = assayNum(op.epsilon);
  const epsRaw = assayNum(e.eps_mM) ?? assayNum(prot.eps_mM) ?? (epsOpt > 0 ? epsOpt/1000 : null);
  const extLegacy = assayNum(e.extCoeff) ?? assayNum(a.extCoeff) ?? assayNum(a.extinctionCoefficient);
  const eps_mM = epsRaw != null && epsRaw > 0 ? epsRaw : (extLegacy != null && extLegacy > 0 ? (a.extCoeffUnit === 'mM' || extLegacy < 100 ? extLegacy : extLegacy/1000) : null);
  const pathCm = (assayNum(e.pathCm) ?? (assayNum(op.pathCm) > 0 && +op.pathCm !== 1 && (prot.pathCm == null || +prot.pathCm === 1) ? +op.pathCm : assayNum(prot.pathCm)) ?? assayNum(op.pathCm) ?? 1) || 1;
  const stoich = (assayNum(e.stoichiometry) ?? assayNum(prot.stoichiometry) ?? (assayNum(op.stoichiometry) > 0 ? +op.stoichiometry : 1)) || 1;
  const vl = (a && a.volumes && typeof a.volumes === 'object') ? a.volumes : {}, vUnit = vl.unit || 'uL';
  const rxnVolMl = assayNum(e.rxnVolMl) ?? assayNum(prot.rxnVolMl) ?? (assayNum(vl.assay) > 0 ? assayVolToMl(vl.assay, vUnit) : null) ?? (assayNum(a.assayVolumeMl) ?? (assayNum(a.assayVolume) != null ? (+a.assayVolume > 10 ? +a.assayVolume/1000 : +a.assayVolume) : null));
  const enzVolMl = assayNum(e.enzVolMl) ?? assayNum(prot.enzVolMl) ?? (assayNum(vl.sample) > 0 ? assayVolToMl(vl.sample, vUnit) : null) ?? assayNum(a.enzVolMl);
  const volMl = assayNum(e.volMl);
  const volSdRaw = assayNum(e.volSd);
  const volCvPct = assayNum(e.volCvPct) ?? assayNum(prot.volCvPct);
  const volSd = volSdRaw != null && volSdRaw >= 0 ? volSdRaw : (volMl > 0 && volCvPct > 0 ? volMl * volCvPct / 100 : null);
  const relVol = volSd > 0 && volMl > 0 ? volSd / volMl : 0;
  let uPerMl = null, sdUPerMl = null, semUPerMl = null, totalU = null, sdTotalU = null, sa = null, sdSa = null, semSa = null, fRate = df, rate = netRaw*df, sdRate = sdNet != null ? sdNet*df : null, semRate = semNet != null ? semNet*df : null;
  const nu = assayNormUnit(rawUnit), warnings = [];
  const isOpt = nu === 'dA/min' || nu === 'dA/s' || nu === 'mAU/min' || nu === 'mAU/s';
  const isConcRate = nu === 'uM/min' || nu === 'uM/s' || nu === 'nM/s';
  if (isOpt) {
    if (eps_mM > 0 && pathCm > 0 && rxnVolMl > 0 && enzVolMl > 0 && stoich > 0) {
      const optMul = nu === 'dA/min' ? 1 : nu === 'dA/s' ? 60 : nu === 'mAU/min' ? 1e-3 : 0.06;
      const f = (optMul*rxnVolMl*df)/(eps_mM*pathCm*stoich*enzVolMl);
      fRate = f; uPerMl = netRaw*f; sdUPerMl = sdNet != null ? sdNet*Math.abs(f) : null; semUPerMl = semNet != null ? semNet*Math.abs(f) : null;
      rate = uPerMl; sdRate = sdUPerMl; semRate = semUPerMl;
    }
  } else if (isConcRate) {
    if (rxnVolMl > 0 && enzVolMl > 0) {
      const cMul = nu === 'uM/min' ? 1e-3 : nu === 'uM/s' ? 0.06 : 6e-5;
      const f = (cMul*rxnVolMl*df)/enzVolMl;
      fRate = f; uPerMl = netRaw*f; sdUPerMl = sdNet != null ? sdNet*Math.abs(f) : null; semUPerMl = semNet != null ? semNet*Math.abs(f) : null;
      rate = uPerMl; sdRate = sdUPerMl; semRate = semUPerMl;
    }
  } else if (nu === 'U/mL' || nu === 'mU/mL' || nu === 'nkat/mL' || nu === 'kat/L') {
    const f = nu === 'U/mL' ? df : nu === 'mU/mL' ? 1e-3*df : nu === 'nkat/mL' ? df/KAT_PER_U : 60000*df;
    fRate = f; uPerMl = netRaw*f; sdUPerMl = sdNet != null ? sdNet*f : null; semUPerMl = semNet != null ? semNet*f : null;
    rate = uPerMl; sdRate = sdUPerMl; semRate = semUPerMl;
  } else if (nu === 'umol/min' || nu === 'nmol/min') {
    const wellToU = nu === 'nmol/min' ? 1e-3 : 1, isStepU = /^m?I?U$/i.test(String(rawUnit || '').trim());
    totalU = netRaw*wellToU*df; sdTotalU = sdNet != null ? sdNet*wellToU*df : null;
    if (volMl > 0) { fRate = (wellToU*df)/volMl; uPerMl = totalU/volMl; sdUPerMl = assayPropDiv(totalU, sdTotalU, volMl, relVol); semUPerMl = assayPropDiv(totalU, semNet != null ? semNet*wellToU*df : null, volMl, relVol); }
    else if (!isStepU && enzVolMl > 0) { fRate = (wellToU*df)/enzVolMl; uPerMl = totalU/enzVolMl; sdUPerMl = sdNet != null ? sdNet*Math.abs(fRate) : null; semUPerMl = semNet != null ? semNet*Math.abs(fRate) : null; totalU = null; sdTotalU = null; }
    rate = uPerMl != null ? uPerMl : totalU; sdRate = uPerMl != null ? sdUPerMl : sdTotalU; semRate = uPerMl != null ? semUPerMl : (semNet != null ? semNet*wellToU*df : null);
  } else if (nu === 'U/mg') {
    fRate = df; sa = netRaw*df; sdSa = sdNet != null ? sdNet*df : null; semSa = semNet != null ? semNet*df : null;
    rate = sa; sdRate = sdSa; semRate = semSa;
  } else if (nu !== 's^-1') {
    warnings.push(`Unrecognized rate unit: ${rawUnit}`);
  }
  if (totalU == null && uPerMl != null && volMl > 0) { totalU = uPerMl*volMl; sdTotalU = assayPropMul(uPerMl, sdUPerMl, volMl, relVol); }
  const nkatPerMl = uPerMl != null ? uPerMl*KAT_PER_U : null;
  const sdNkatPerMl = sdUPerMl != null ? sdUPerMl*KAT_PER_U : null;
  const absVals = rawArr.filter(v => v && typeof v === 'object').flatMap(v => [numOr(v.abs, null), numOr(v.abs0, null)]).filter(v => v != null);
  if (numOr(e.maxAbs, null) != null) absVals.push(+e.maxAbs);
  if (numOr(e.abs, null) != null) absVals.push(+e.abs);
  const noteMaxA = typeof e.rateNote === 'string' ? e.rateNote.match(/max A\s*=\s*([-+]?\d+(?:\.\d+)?)/i) : null;
  if (noteMaxA) absVals.push(+noteMaxA[1]);
  if (/^(?:a|au|abs|od|da)(?:\d+)?$/i.test(rawUnit)) absVals.push(...vals);
  const maxAbs = absVals.length ? Math.max(...absVals) : null;
  if (maxAbs != null && maxAbs > 1.5) warnings.push(`Absorbance (${fmt(maxAbs, 3)}) is above 1.5 (outside linear range)`);
  if (useBlank && B.n > 1 && B.sd > 0 && Math.abs(netRaw) < 3*B.sd) warnings.push(`Blank-corrected rate (${assayRateTxt(netRaw)} ${rawUnit}) is below LOQ (3× blank SD = ${assayRateTxt(3*B.sd)} ${rawUnit})`);
  /* n for the export and the error note: the count when known, 1 for a single reading with no SD, blank when an SD came without a count (#2229) */
  const nOut = semN != null ? semN : (sdRaw == null ? n : null);
  return {n: nOut, vals, meanRaw, sdRaw, blankMean: useBlank ? B.mean : 0, blankSd: useBlank ? B.sd : 0, netRaw, sdNet, semNet, df, fRate, sign, rawUnit,
    uPerMl, sdUPerMl, semUPerMl, nkatPerMl, sdNkatPerMl, totalU, sdTotalU, sa, sdSa, semSa, rate, sdRate, semRate, warnings};
}
function assayStepMwKda(stepRef){
  const ref = String(stepRef || '').trim(), rid = ref.startsWith('btw:') || ref.startsWith('nc:') ? ref.slice(ref.indexOf(':') + 1) : ref.startsWith('run:') ? ref.slice(4) : ref;
  const r = rid ? runs.find(x => x.id === rid) : null;
  if (r) { const E = ndEpsFor(r.id); if (E && E.kda > 0) return E.kda; }
  if (numOr(opt.protKda, 0) > 0) return +opt.protKda;
  const cm = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null;
  if (cm) { const clv = ref === 'final' ? !!prep.cleave || cutAfterIndex() >= 0 : r ? isCleavedStep(r) : false; return clv && cm.mCut > 0 ? cm.mCut : cm.mTag || cm.mCut || null; }
  return null;
}
function assayStepProt(stepRef){
  const ref = String(stepRef || '').trim(); if (!ref) return {volMl: null, mgMl: null, mg: null, mgMlSd: null, src: ''};
  if (ref === 'lysis') { const c = numOr(prep.lysConc, null), v = numOr(prep.lysVol, null), sd = numOr(prep.lysConcSd, null); return {volMl: v > 0 ? v : null, mgMl: c > 0 ? c : null, mg: c > 0 && v > 0 ? c*v : null, mgMlSd: sd != null && sd >= 0 ? sd : null, src: c > 0 ? 'standard' : 'lysis'}; }
  if (ref === 'final') { const c = numOr(prep.finConc, null), v = numOr(prep.finVol, null); return {volMl: v > 0 ? v : null, mgMl: c > 0 ? c : null, mg: c > 0 && v > 0 ? c*v : null, mgMlSd: null, src: 'final'}; }
  if (ref.startsWith('btw:') || ref.startsWith('nc:')) {
    const rid = ref.slice(ref.indexOf(':') + 1), r = runs.find(x => x.id === rid), b = r && btwOf(r);
    if (!r || !b) return {volMl: null, mgMl: null, mg: null, mgMlSd: null, src: ''};
    const ms = poolMeas(r), bw = btwMg(r), vo = numOr(b.vOut, null);
    return {volMl: vo > 0 ? volMl(vo, r) : null, mgMl: ms && ms.c > 0 ? ms.c : null, mg: bw && bw.mg > 0 ? bw.mg : null, mgMlSd: ms && ms.nd && ms.nd.sd != null ? ms.nd.sd : null, src: 'btw'};
  }
  const mid = ref.startsWith('man:') ? ref.slice(4) : ref, man = (prep.manual || []).find(m => m.id === mid);
  if (man) { const c = numOr(man.conc, null), v = numOr(man.vol, null), mg = manMg(man); return {volMl: v > 0 ? v : null, mgMl: c > 0 ? c : null, mg: mg > 0 ? mg : null, mgMlSd: null, src: 'manual'}; }
  const rid = ref.startsWith('run:') ? ref.slice(4) : ref, r = runs.find(x => x.id === rid);
  if (r) {
    const nd = ndForRun(r), p = poolRows(r);
    if (nd && (nd.mgml > 0 || nd.mg > 0)) {
      const ndSt = nd.fmg != null ? nd.F : (nd.P || nd.F);
      return {volMl: nd.vol > 0 ? nd.vol : (p && p.volMl > 0 ? p.volMl : null), mgMl: nd.mgml > 0 ? nd.mgml : null, mg: nd.mg > 0 ? nd.mg : null, mgMlSd: ndSt && ndSt.sd != null ? ndSt.sd : null, src: 'nd'};
    }
    if (p) return {volMl: p.volMl > 0 ? p.volMl : null, mgMl: p.conc > 0 ? p.conc : (p.mg > 0 && p.volMl > 0 ? p.mg/p.volMl : null), mg: p.mg > 0 ? p.mg : null, mgMlSd: null, src: p.measured ? 'measured' : 'area'};
  }
  return {volMl: null, mgMl: null, mg: null, mgMlSd: null, src: ''};
}
function assayOverrideMgMl(ov, kda){
  if (ov == null) return null;
  if (typeof ov !== 'object') { const n = assayNum(ov); return n != null && n > 0 ? n : null; }
  const c = assayNum(ov.conc);
  if (c == null || !(c > 0)) return null;
  const cu = String(ov.unit || 'mg/mL').trim().replace(/[µμ]/g, 'u').replace(/\s+/g, '');
  if (/^(mg\/mL|ug\/uL|g\/L)$/i.test(cu)) return c;
  if (/^(ug\/mL|ng\/uL)$/i.test(cu)) return c / 1000;
  if (/^uM$/i.test(cu)) return kda > 0 ? c * kda / 1000 : null;
  if (/^mM$/i.test(cu)) return kda > 0 ? c * kda : null;
  return c;
}
/* Multi-step purification activity summary with full floating-point SA/Fold, relative-error quadrature (#2230), and btwSplit cumulative yield propagation */
function assayStepSummary(assay){
  const a = assay && typeof assay === 'object' ? assay : null; if (!a) return [];
  const ov = a.proteinOverride && typeof a.proteinOverride === 'object' ? a.proteinOverride : null;
  const prot = (a.protocol && typeof a.protocol === 'object') ? a.protocol : {};
  const protCvPct = assayNum(prot.protCvPct) ?? assayNum(a.protCvPct);
  const protCvDef = protCvPct > 0 ? protCvPct / 100 : 0;
  const volCvPct = assayNum(prot.volCvPct) ?? assayNum(a.volCvPct);
  const volCvDef = volCvPct > 0 ? volCvPct / 100 : 0;
  const rawList = Array.isArray(a.entries) && a.entries.length ? a.entries
    /* the legacy upgrade gives unit, dilution, optics and volumes; the override itself goes in whole, so #2221's unit conversion (µM with the MW) applies */
    : (Array.isArray(a.replicates) && a.replicates.length ? [Object.assign(assayLegacyUpgrade(a), {protMgMl: a.proteinOverride ?? null, protSd: ov ? ov.concSd ?? null : null})] : []);
  const baseIdx = (() => { const i = rawList.findIndex(e => e && !e.excluded && e.isBaseline); if (i >= 0) return i; const j = rawList.findIndex(e => e && !e.excluded); return j >= 0 ? j : 0; })();
  let cumSplit = 1, prevLoadedU = null, prevLoadedSdU = null;
  const pre = rawList.map((e, idx) => {
    const ref = String(e.stepRef || e.stepId || e.runId || (rawList.length === 1 ? (a.stepId || a.runId || '') : '')).trim();
    const label = String(e.name || e.stepName || e.label || ref || `Step ${idx + 1}`).trim();
    const rc = assayRate(e, a);
    const linked = (e.protSource || 'auto') !== 'none' ? assayStepProt(ref) : {volMl: null, mgMl: null, mg: null, mgMlSd: null, src: ''};
    const vMl = assayNum(e.volMl) ?? linked.volMl;
    const eVolSd = assayNum(e.volSd), eVolCv = assayNum(e.volCvPct);
    const volCv = eVolCv != null && eVolCv >= 0 ? eVolCv / 100 : volCvDef;
    const volSd = eVolSd != null && eVolSd >= 0 ? eVolSd : (vMl > 0 && volCv > 0 ? vMl * volCv : null);
    const relVol = volSd > 0 && vMl > 0 ? volSd / vMl : 0;
    const mwKda = assayNum(e.mwKda) ?? assayNum(a.protocol && a.protocol.mwKda) ?? assayStepMwKda(ref);
    const eMgMl = assayOverrideMgMl(e.protMgMl, mwKda) ?? (e.protSource !== 'none' && rawList.length === 1 ? assayOverrideMgMl(a.proteinOverride, mwKda) : null);
    /* an override given as {conc, concSd, unit} is in its own unit: convert its SD with the same factor as its value (#2221) */
    const ovObj = e.protMgMl && typeof e.protMgMl === 'object' ? e.protMgMl : null, ovF = o => o ? assayOverrideMgMl(Object.assign({}, o, {conc: 1}), mwKda) : 1;
    const eProtSd0 = assayNum(e.protSd) ?? assayNum(e.protMgMlSd) ?? assayNum(e.concSd);
    const eProtSd = eProtSd0 != null ? (ovF(ovObj) != null ? eProtSd0 * ovF(ovObj) : null) : (e.protSource !== 'none' && ov && rawList.length === 1 && assayNum(ov.concSd) != null && ovF(ov) != null ? assayNum(ov.concSd) * ovF(ov) : null);
    const eProtCv = assayNum(e.protCvPct);
    const protCv = eProtCv != null && eProtCv >= 0 ? eProtCv / 100 : protCvDef;
    const eTotMg = assayNum(e.protTotalMg), eTotSd = assayNum(e.protTotalSd) ?? assayNum(e.protMgSd);
    let protMgMl = eMgMl != null ? eMgMl : linked.mgMl, protMg = null;
    let protSd = null, protMgSd = null;
    if (eMgMl != null) {
      protSd = eProtSd != null && eProtSd >= 0 ? eProtSd : (protMgMl > 0 && protCv > 0 ? protMgMl * protCv : null);
    } else if (linked.mgMl != null) {
      protSd = eProtSd != null && eProtSd >= 0 ? eProtSd : (linked.mgMlSd != null && linked.mgMlSd >= 0 ? linked.mgMlSd : (protMgMl > 0 && protCv > 0 ? protMgMl * protCv : null));
    }
    if (eMgMl != null && vMl > 0) {
      protMg = eMgMl*vMl;
      if (protSd != null || volSd != null) protMgSd = protMg * Math.hypot(protSd > 0 && protMgMl > 0 ? protSd / protMgMl : 0, relVol);
    } else if (eTotMg != null) {
      protMg = eTotMg;
      protMgSd = eTotSd != null && eTotSd >= 0 ? eTotSd : (protMg > 0 && protCv > 0 ? protMg * protCv : null);
      if (protMgMl == null && vMl > 0) {
        protMgMl = eTotMg/vMl;
        if (protSd == null && (protMgSd != null || volSd != null)) protSd = protMgMl * Math.hypot(protMgSd > 0 && protMg > 0 ? protMgSd / protMg : 0, relVol);
      }
    } else if (linked.mg != null) {
      protMg = linked.mg;
      const rC = protSd > 0 && protMgMl > 0 ? protSd / protMgMl : protCv;
      if (rC > 0 || relVol > 0) protMgSd = protMg * Math.hypot(rC, relVol);
      if (protMgMl == null && vMl > 0) {
        protMgMl = linked.mg/vMl;
        if (protSd == null && (protMgSd != null || volSd != null)) protSd = protMgMl * Math.hypot(protMgSd > 0 && protMg > 0 ? protMgSd / protMg : 0, relVol);
      }
    } else if (protMgMl != null && vMl > 0) {
      protMg = protMgMl*vMl;
      if (protSd != null || volSd != null) protMgSd = protMg * Math.hypot(protSd > 0 && protMgMl > 0 ? protSd / protMgMl : 0, relVol);
    }
    const relProtC = protSd > 0 && protMgMl > 0 ? protSd / protMgMl : 0;
    const relProtM = protMgSd > 0 && protMg > 0 ? protMgSd / protMg : (protCv > 0 ? protCv : 0);
    if (!rc) return {index: idx, stepRef: ref, label, unassayed: true, isBaseline: idx === baseIdx, volMl: vMl, volSd, protMgMl, protSd, protMg, protMgSd, uPerMl: null, sdUPerMl: null, nkatPerMl: null, totalU: null, sdTotalU: null, sa: null, sdSa: null, fold: null, sdFold: null, yieldPct: null, sdYieldPct: null, rawYieldPct: null, sdRawYieldPct: null, stepYieldPct: null, sdStepYieldPct: null, kcat: null, sdKcat: null, splitFactor: cumSplit, warn: false, warnings: []};
    const uPerMl = rc.uPerMl != null ? rc.uPerMl : (rc.totalU != null && vMl > 0 ? rc.totalU/vMl : null);
    const sdUPerMl = rc.uPerMl != null ? rc.sdUPerMl : (rc.totalU != null && vMl > 0 ? assayPropDiv(rc.totalU, rc.sdTotalU, vMl, relVol) : null);
    const semUPerMl = rc.uPerMl != null ? rc.semUPerMl : (rc.totalU != null && vMl > 0 ? assayPropDiv(rc.totalU, rc.semNet != null ? rc.semNet*rc.df : null, vMl, relVol) : null);
    const totalU = rc.rawUnit === 'U' ? rc.totalU : (uPerMl != null && vMl > 0 ? uPerMl*vMl : rc.totalU);
    const sdTotalU = rc.rawUnit === 'U' ? rc.sdTotalU : (uPerMl != null && vMl > 0 ? assayPropMul(uPerMl, sdUPerMl, vMl, relVol) : rc.sdTotalU);
    /* Rule 2: full floating-point SA, preferring (U/mL)/(mg/mL) when concentrations are known, with relative-error quadrature (#2230) */
    const sa = rc.sa != null ? rc.sa : (uPerMl != null && protMgMl > 0 ? uPerMl/protMgMl : (totalU != null && protMg > 0 ? totalU/protMg : null));
    const sdSa = rc.sa != null ? rc.sdSa : (uPerMl != null && protMgMl > 0 ? assayPropDiv(uPerMl, sdUPerMl, protMgMl, relProtC) : (totalU != null && protMg > 0 ? assayPropDiv(totalU, sdTotalU, protMg, relProtM) : null));
    const isBaseStepY = idx === baseIdx && totalU != null && totalU > 0 && prevLoadedU == null;
    const stepYieldPct = isBaseStepY ? 100 : (totalU != null && prevLoadedU > 0 ? (100*totalU)/prevLoadedU : null);
    const sdStepYieldPct = isBaseStepY ? null : (totalU != null && prevLoadedU > 0 ? assayPropDiv(100*totalU, sdTotalU != null ? 100*sdTotalU : null, prevLoadedU, prevLoadedSdU != null ? prevLoadedSdU/prevLoadedU : 0) : null);
    const activeSites = assayNum(a.fit && a.fit.activeSitesPerMol) > 0 ? +a.fit.activeSitesPerMol : 1;
    const kcat = sa != null && mwKda > 0 ? (sa*mwKda)/(60*activeSites) : null;
    const sdKcat = sdSa != null && mwKda > 0 ? (sdSa*mwKda)/(60*activeSites) : null;
    const warnings = (rc.warnings || []).slice();
    if (eMgMl != null && vMl > 0 && eTotMg != null && eTotMg > 0 && totalU != null && sa != null) {
      const saPrinted = totalU/eTotMg, rel = saPrinted > 0 ? (sa - saPrinted)/saPrinted : 0;
      if (Math.abs(rel) > 0.02) warnings.push(`Rounded protein mass (${eTotMg} mg) shifts SA by ${rel >= 0 ? '+' : ''}${fmt(rel*100, 2)}% (${fmt(saPrinted, 2)} vs ${fmt(sa, 2)} U/mg)`);
    }
    const rSa = assayNum(e.reportedSa);
    if (rSa != null && sa != null && sa > 0) {
      const rel = (rSa - sa)/sa;
      if (Math.abs(rel) > 0.02) warnings.push(`Reported SA (${rSa} U/mg) differs from computed (${fmt(sa, 2)} U/mg) by ${rel >= 0 ? '+' : ''}${fmt(rel*100, 2)}%`);
    }
    const usedSplit = cumSplit;
    /* Rule 3: propagate btwSplit factor leaving this step to downstream steps */
    let fAfter = 1;
    const eSp = btwSplit(e);
    if (eSp.set && eSp.f > 0 && eSp.f < 1) fAfter = eSp.f;
    else if (assayNum(e.splitFactor) != null && +e.splitFactor > 0 && +e.splitFactor < 1) fAfter = +e.splitFactor;
    else if (ref) {
      const nextRef = String((rawList[idx + 1] && (rawList[idx + 1].stepRef || rawList[idx + 1].stepId || rawList[idx + 1].runId)) || '').trim();
      if (ref.startsWith('btw:') || ref.startsWith('nc:')) {
        const rid = ref.slice(ref.indexOf(':') + 1), sp = btwSplit((prep.btw || {})[rid]);
        if (sp.set && sp.f > 0 && sp.f < 1) fAfter = sp.f;
      } else {
        const rid = ref.startsWith('run:') ? ref.slice(4) : ref;
        if (rid && nextRef !== 'btw:' + rid && nextRef !== 'nc:' + rid && prep.btw && prep.btw[rid]) {
          const sp = btwSplit(prep.btw[rid]);
          if (sp.set && sp.f > 0 && sp.f < 1) fAfter = sp.f;
        }
      }
    }
    if (totalU != null && totalU > 0) { prevLoadedU = totalU*fAfter; prevLoadedSdU = sdTotalU != null ? sdTotalU*fAfter : null; }
    cumSplit *= fAfter;
    return {_e: e, index: idx, stepRef: ref, label, unassayed: false, isBaseline: idx === baseIdx, volMl: vMl, volSd, protMgMl, protSd, protMg, protMgSd,
      uPerMl, sdUPerMl, semUPerMl, nkatPerMl: uPerMl != null ? uPerMl*KAT_PER_U : null,
      totalU, sdTotalU, sa, sdSa, stepYieldPct, sdStepYieldPct,
      mwKda, kcat, sdKcat, splitFactor: usedSplit, loadedNextU: totalU != null && fAfter < 1 ? totalU*fAfter : null,
      warnings};
  });
  const baseRow = pre[baseIdx] || null;
  const baseU = baseRow && !baseRow.unassayed && baseRow.totalU != null && baseRow.totalU > 0 ? baseRow.totalU : null;
  const baseSa = baseRow && !baseRow.unassayed && baseRow.sa != null && baseRow.sa > 0 ? baseRow.sa : null;
  const baseRelU = baseU > 0 && baseRow.sdTotalU != null ? baseRow.sdTotalU/baseU : 0;
  const baseRelSa = baseSa > 0 && baseRow.sdSa != null ? baseRow.sdSa/baseSa : 0;
  return pre.map(p => {
    const warnings = p.warnings;
    if (p.isBaseline) {
      if (p.index !== 0) warnings.push('Fold/yield baseline is not the first step');
      if (baseSa == null) warnings.push('Baseline row lacks specific activity (protein) for fold calculation');
      if (baseU == null) warnings.push('Baseline row lacks total activity (volume) for yield calculation');
    }
    if (p.unassayed) return Object.assign({}, p, {warn: warnings.length > 0});
    const e = p._e;
    const fold = p.sa != null && baseSa > 0 ? p.sa/baseSa : null;
    const sdFold = !p.isBaseline && p.sa != null && baseSa > 0 ? assayPropDiv(p.sa, p.sdSa, baseSa, baseRelSa) : null;
    const rawYieldPct = p.totalU != null && baseU > 0 ? (100*p.totalU)/baseU : null;
    const sdRawYieldPct = !p.isBaseline && p.totalU != null && baseU > 0 ? assayPropDiv(100*p.totalU, p.sdTotalU != null ? 100*p.sdTotalU : null, baseU, baseRelU) : null;
    const adjTotalU = p.totalU != null && p.splitFactor > 0 ? p.totalU/p.splitFactor : null;
    const yieldPct = adjTotalU != null && baseU > 0 ? (100*adjTotalU)/baseU : null;
    const sdYieldPct = !p.isBaseline && adjTotalU != null && baseU > 0 && p.splitFactor > 0 ? assayPropDiv(100*adjTotalU, p.sdTotalU != null ? 100*p.sdTotalU/p.splitFactor : null, baseU, baseRelU) : null;
    if (yieldPct != null && yieldPct > 105) {
      warnings.push('Activity yield exceeds 105% (possible inhibitor removal or dilution/volume error)');
    }
    const rFold = assayNum(e.reportedFold);
    if (rFold != null && fold != null) {
      if (p.isBaseline && rFold === 0) warnings.push('Baseline purification fold reported as 0 instead of 1.00×');
      else if (fold > 0 && Math.abs(rFold - fold)/fold > 0.02) warnings.push(`Reported fold (${rFold}×) differs from computed (${fmt(fold, 2)}×) by ${((rFold - fold)/fold >= 0 ? '+' : '') + fmt(((rFold - fold)/fold)*100, 2)}%`);
    }
    const rYld = assayNum(e.reportedYield);
    if (rYld != null && yieldPct != null && yieldPct > 0 && Math.abs(rYld - yieldPct)/yieldPct > 0.02) {
      warnings.push(`Reported yield (${rYld}%) differs from computed (${fmt(yieldPct, 2)}%) by ${((rYld - yieldPct)/yieldPct >= 0 ? '+' : '') + fmt(((rYld - yieldPct)/yieldPct)*100, 2)}%`);
    }
    return {index: p.index, stepRef: p.stepRef, label: p.label, unassayed: false, isBaseline: p.isBaseline, volMl: p.volMl, volSd: p.volSd, protMgMl: p.protMgMl, protSd: p.protSd, protMg: p.protMg, protMgSd: p.protMgSd,
      uPerMl: p.uPerMl, sdUPerMl: p.sdUPerMl, semUPerMl: p.semUPerMl, nkatPerMl: p.nkatPerMl,
      totalU: p.totalU, sdTotalU: p.sdTotalU, sa: p.sa, sdSa: p.sdSa, fold, sdFold, yieldPct, sdYieldPct, rawYieldPct, sdRawYieldPct, stepYieldPct: p.stepYieldPct, sdStepYieldPct: p.sdStepYieldPct,
      mwKda: p.mwKda, kcat: p.kcat, sdKcat: p.sdKcat, splitFactor: p.splitFactor, loadedNextU: p.loadedNextU,
      warn: warnings.length > 0, warnings};
  });
}
function invertSmallMat(M){
  return lmInvert(M);
}
function hanesWoolfInit(pts){
  const pos = pts.filter(p => p.x > 0 && p.y > 0);
  if (pos.length >= 2) {
    const n = pos.length, mx = pos.reduce((s, p) => s + p.x, 0)/n, mz = pos.reduce((s, p) => s + p.x/p.y, 0)/n;
    let sxx = 0, sxz = 0;
    for (const p of pos) { const dx = p.x - mx; sxx += dx*dx; sxz += dx*(p.x/p.y - mz); }
    const slope = sxx > 0 ? sxz/sxx : 0, icpt = mz - slope*mx;
    if (slope > 1e-12 && icpt > 0) return [1/slope, icpt/slope];
  }
  const maxY = Math.max(1e-30, ...pts.map(p => p.y)), xs = pts.map(p => p.x).filter(x => x > 0).sort((a, b) => a - b);
  return [maxY*1.2, xs.length ? xs[xs.length >> 1] : 1];
}
/* Nonlinear kinetics regression via Levenberg-Marquardt (MM, Hill, substrate and inhibitor models) with Hanes-Woolf init, SE, R2, RMSE, AICc */
/* why a kinetics fit was refused, shown on the assay card in place of the fit (#2045) */
const assayFitWhy = new WeakMap();
function fitAssayKinetics(assayOrPoints, fitOpts){
  if (assayOrPoints && typeof assayOrPoints === 'object' && !Array.isArray(assayOrPoints)) assayFitWhy.delete(assayOrPoints);
  let pts = [], cfg = Object.assign({}, ASSAY_FIT_DEF, fitOpts || {}), vUnit = String((fitOpts && fitOpts.vUnit) || '').trim(), sUnit = String((fitOpts && (fitOpts.sUnit || fitOpts.concUnit)) || '').trim(), unitMixNote = '', optWellKcat = false;
  if (Array.isArray(assayOrPoints)) {
    pts = assayOrPoints.flatMap(p => {
      if (Array.isArray(p)) { const x = assayNum(p[0]), y = assayNum(p[1]); return x != null && y != null ? [{x, y, sd: assayNum(p[2]), i: assayNum(p[3])}] : []; }
      if (!p || typeof p !== 'object') return [];
      const x = assayNum(p.conc ?? p.x); if (x == null) return [];
      if (Array.isArray(p.rawVals)) {
        const vs = p.rawVals.map(assayNum).filter(v => v != null), m = vs.length ? vs.reduce((a, b) => a + b, 0)/vs.length : 0;
        const sd = vs.length > 1 ? Math.sqrt(vs.reduce((t, v) => t + (v - m)**2, 0)/(vs.length - 1)) : assayNum(p.sd);
        const df = assayNum(p.dil) > 0 ? +p.dil : 1;
        return vs.map(v => ({x, y: v*df, sd: sd != null ? sd*df : null, toWell: 1/df, series: p.series || '', i: assayNum(p.inhibConc ?? p.i)}));
      }
      const y = assayNum(p.rate ?? p.y ?? p.val);
      return y != null ? [{x, y, sd: assayNum(p.sd ?? p.rawSd), series: p.series || '', i: assayNum(p.inhibConc ?? p.i)}] : [];
    });
  } else if (assayOrPoints && typeof assayOrPoints === 'object') {
    const a = assayOrPoints; cfg = Object.assign({}, ASSAY_FIT_DEF, a.fit || {}, fitOpts || {});
    if (!sUnit) sUnit = String((a.entries && a.entries[0] && a.entries[0].concUnit) || (a.kinetics && a.kinetics.unit) || 'mM').trim();
    /* An explicit empty series filter selects the unlabelled rows.  It is distinct
       from no filter, which retains the legacy single-series fit. */
    const seriesCfg = fitOpts && Object.prototype.hasOwnProperty.call(fitOpts, 'series') ? fitOpts : (a.fit && Object.prototype.hasOwnProperty.call(a.fit, 'series') ? a.fit : null);
    const hasSeriesFilter = !!seriesCfg, seriesFilter = hasSeriesFilter ? String(seriesCfg.series || '').trim() : '';
    const B = assayBlankStats(a), prot = a.protocol || {}, op = (a.optics && typeof a.optics === 'object') ? a.optics : {}, entryUnits = new Set(), badUnits = new Set();
    const wantY = fitOpts && ['U/mL', 'U/mg', 'nkat/mL'].includes(fitOpts.yUnit) ? fitOpts.yUnit : '';
    const reqY = fitOpts && fitOpts.yUnit ? assayNormUnit(fitOpts.yUnit) : '';
    const linkedRun = wantY && a.runId && typeof runs !== 'undefined' ? runs.find(r => r.id === a.runId) : null;
    const iList = String(cfg.inhibConcList || '').split(/[,;\s]+/).map(assayNum);
    (a.entries || []).forEach((e, ei) => {
      if (!e || e.excluded || (hasSeriesFilter && String(e.series || '').trim() !== seriesFilter)) return;
      const x = assayNum(e.conc ?? e.x); if (x == null || x < 0) return;
      const ru = String(e.rawUnit || prot.readoutUnit || '').trim(), nu = assayNormUnit(ru);
      if (!vUnit && ru) vUnit = ru;
      const vs = (Array.isArray(e.rawVals) ? e.rawVals : e.val !== undefined ? [e.val] : []).map(assayNum).filter(v => v != null);
      if (!vs.length) return;
      const df = assayNum(e.dil) > 0 ? +e.dil : (Array.isArray(a.dilutions) && assayNum(a.dilutions[0]) > 0 ? +a.dilutions[0] : 1);
      const useBlank = B.n > 0 && e.subtractBlank !== false;
      const eps = assayNum(e.eps_mM) ?? assayNum(prot.eps_mM), pathCm = (assayNum(e.pathCm) ?? assayNum(prot.pathCm) ?? 1) || 1;
      const stoich = (assayNum(e.stoichiometry) ?? assayNum(prot.stoichiometry) ?? (assayNum(op.stoichiometry) > 0 ? +op.stoichiometry : 1)) || 1;
      const rxnV = assayNum(e.rxnVolMl) ?? assayNum(prot.rxnVolMl), enzV = assayNum(e.enzVolMl) ?? assayNum(prot.enzVolMl);
      const volMl = assayNum(e.volMl);
      const isOpt = nu === 'dA/min' || nu === 'dA/s' || nu === 'mAU/min' || nu === 'mAU/s';
      const isConcRate = nu === 'uM/min' || nu === 'uM/s' || nu === 'nM/s';
      const optMul = nu === 'dA/min' ? 1 : nu === 'dA/s' ? 60 : nu === 'mAU/min' ? 1e-3 : 0.06;
      const concMul = nu === 'uM/min' ? 1e-3 : nu === 'uM/s' ? 0.06 : 6e-5;
      const beerConv = isOpt && eps > 0 && pathCm > 0 && rxnV > 0 && enzV > 0 && stoich > 0;
      const keepOptRaw = !!(reqY && isOpt && reqY === nu);
      const beerWellConv = !beerConv && !keepOptRaw && isOpt && eps > 0 && pathCm > 0 && stoich > 0;
      const rawOptWell = !beerConv && keepOptRaw && isOpt && eps > 0 && pathCm > 0 && stoich > 0;
      if (rawOptWell) optWellKcat = true;
      const concConv = isConcRate && rxnV > 0 && enzV > 0;
      const isVolAct = nu === 'U/mL' || nu === 'mU/mL' || nu === 'nkat/mL' || nu === 'kat/L';
      const isAmtAct = nu === 'umol/min' || nu === 'nmol/min', wellToU = nu === 'nmol/min' ? 1e-3 : 1, isStepU = /^m?I?U$/i.test(ru);
      const uVolConv = isAmtAct && (volMl > 0 || (!isStepU && enzV > 0)), amtDen = volMl > 0 ? volMl : enzV;
      const isSa = nu === 'U/mg';
      if (!(isOpt || isConcRate || isVolAct || isAmtAct || isSa || nu === 's^-1' || !nu)) badUnits.add(ru);
      const canConv = beerConv || concConv || uVolConv || isVolAct || isSa;
      let mul = 1;
      if (wantY && canConv) {
        const mgMl = assayEntryMgMl(e, a, linkedRun, x);
        if (wantY === 'nkat/mL') mul = isSa ? (mgMl > 0 ? mgMl*KAT_PER_U : 1) : KAT_PER_U;
        else if (wantY === 'U/mg') mul = isSa ? 1 : (mgMl > 0 ? 1/mgMl : 1);
        else if (wantY === 'U/mL' && isSa) mul = mgMl > 0 ? mgMl : 1;
      }
      const rawScale = beerConv ? (optMul*rxnV*df)/(eps*pathCm*stoich*enzV)
        : beerWellConv ? (1000*optMul*df)/(eps*pathCm*stoich)
        : concConv ? (concMul*rxnV*df)/enzV
        : nu === 'U/mL' ? df
        : nu === 'mU/mL' ? 1e-3*df
        : nu === 'nkat/mL' ? df/KAT_PER_U
        : nu === 'kat/L' ? 60000*df
        : uVolConv ? (wellToU*df)/amtDen
        : isAmtAct ? wellToU*df : df;
      const scale = rawScale*mul;
      /* the Beer-Lambert path gives U per mL of undiluted enzyme; [E] is in the assay well, so kcat takes both volumes and DF back to the well (#2044, #2212) */
      const explicitProt = wantY === 'U/mg' && !isSa && (assayNum(e.protMgMl) != null || assayNum(a.proteinOverride) != null || !!e.stepRef);
      const ew = wantY === 'U/mg' && !isSa ? (explicitProt ? 1 : 1/df)
        : ((beerConv || concConv) ? enzV/(rxnV*df) : (rawOptWell ? (1000*optMul)/(eps*pathCm*stoich*df) : (isSa || nu === 's^-1' ? 1 : 1/df)));
      const toUPerMl = beerConv || concConv || isVolAct || uVolConv;
      const baseUnit = toUPerMl ? 'U/mL' : beerWellConv ? 'uM/min' : isSa ? 'U/mg' : (nu || ru || 'dA/min');
      const effUnit = wantY && canConv ? wantY : baseUnit;
      if (wantY && canConv) vUnit = wantY;
      else if (toUPerMl) vUnit = 'U/mL';
      else if (beerWellConv) vUnit = 'uM/min';
      else if (isSa) vUnit = 'U/mg';
      entryUnits.add(effUnit);
      const conv = vs.map(v => (v - (useBlank ? B.mean : 0))*scale*(a.signalDecreases ? -1 : 1));
      const m = conv.reduce((s, v) => s + v, 0)/conv.length;
      const sdSample = conv.length > 1 ? Math.sqrt(conv.reduce((t, v) => t + (v - m)**2, 0)/(conv.length - 1)) : (assayNum(e.rawSd) != null ? Math.abs(assayNum(e.rawSd))*Math.abs(scale) : null);
      const sd = sdSample != null ? Math.hypot(sdSample, useBlank && B.n > 1 ? B.sd*Math.abs(scale) : 0) : null;
      const iRaw = assayNum(e.inhibConc ?? e.i ?? iList[ei]);
      const iUnit = assayNormConcUnit(e.inhibUnit || cfg.inhibUnit || sUnit) || assayNormConcUnit(sUnit);
      const iScale = (ASSAY_CONC_M[iUnit] || 1) / (ASSAY_CONC_M[assayNormConcUnit(sUnit)] || 1);
      conv.forEach(y => pts.push({x, y, sd, toWell: ew, i: iRaw == null ? null : iRaw*iScale}));
    });
    const uNotes = [];
    if (badUnits.size) uNotes.push(`Unrecognized rate unit: ${[...badUnits].join(', ')}`);
    if (entryUnits.size > 1) uNotes.push(`Mixed rate units in one fit (${[...entryUnits].join(', ')}): convert all rows to the same unit.`);
    unitMixNote = uNotes.join(' ');
  }
  const cleanPts = pts.filter(p => p && isFinite(p.x) && isFinite(p.y) && p.x >= 0);
  /* plate readers export a falling signal (NADH consumed in a coupled assay) as negative slopes: when most rates are negative, fit their size and say so (#2045) */
  let flipNote = ''; const flipped = !!(cleanPts.length && cleanPts.filter(q => q.y < 0).length > cleanPts.length/2);
  if (flipped) { cleanPts.forEach(q => { q.y = -q.y; }); flipNote = 'Rates are negative (signal falling, e.g. NADH consumed), so |rate| was fitted.'; }
  const modelName = ['hill', 'subInhib', 'compInhib', 'noncompInhib', 'mixedInhib', 'ic50'].includes(cfg.model) ? cfg.model : 'mm';
  const inhibModel = ['compInhib', 'noncompInhib', 'mixedInhib'].includes(modelName), ic50Model = modelName === 'ic50';
  if (inhibModel && cleanPts.some(q => q.i == null || q.i < 0)) {
    if (assayOrPoints && typeof assayOrPoints === 'object' && !Array.isArray(assayOrPoints)) assayFitWhy.set(assayOrPoints, 'Enter a non-negative inhibitor concentration for every included row.');
    return null;
  }
  const pDim = ic50Model || modelName === 'mixedInhib' ? 4 : modelName === 'mm' ? 2 : 3, n = cleanPts.length;
  const distinctS = new Set(cleanPts.map(q => q.x)).size;
  if (n < pDim || distinctS < pDim) return null;
  const warn = [n === pDim ? '0 degrees of freedom (exact interpolation; add substrate concentrations or replicates)' : '', flipNote, unitMixNote].filter(Boolean).join(' ');
  let sdByX = null, medSd = null;
  if (cfg.weight === 'sd') {
    const grp = new Map();
    cleanPts.forEach(p => { const k = String(p.x); if (!grp.has(k)) grp.set(k, []); grp.get(k).push(p.y); });
    sdByX = new Map();
    grp.forEach((ys, k) => { if (ys.length > 1) { const m = ys.reduce((a, b) => a + b, 0)/ys.length; sdByX.set(k, Math.sqrt(ys.reduce((t, v) => t + (v - m)**2, 0)/(ys.length - 1))); } });
    const posSds = cleanPts.map(p => p.sd > 0 ? p.sd : (sdByX.get(String(p.x)) > 0 ? sdByX.get(String(p.x)) : null)).filter(x => x != null && x > 0).sort((x, y) => x - y);
    if (posSds.length) medSd = posSds[posSds.length >> 1];
  }
  const ws = cleanPts.map(p => {
    if (cfg.weight !== 'sd') return 1;
    const s = p.sd > 0 ? p.sd : (sdByX && sdByX.get(String(p.x)) > 0 ? sdByX.get(String(p.x)) : medSd);
    return s > 0 ? 1/(s*s) : 1;
  });
  const evalF = (q, x, i = 0) => {
    if (modelName === 'mm') { const den = q[1] + x; return den > 0 ? q[0]*x/den : 0; }
    if (modelName === 'hill') { if (x <= 0) return 0; const xh = Math.pow(x, q[2]), kh = Math.pow(q[1], q[2]), den = kh + xh; return den > 0 ? q[0]*xh/den : 0; }
    if (modelName === 'ic50') { if (x <= 0) return q[0]; const z = Math.pow(x/q[2], q[3]); return q[1] + (q[0] - q[1])/(1 + z); }
    if (modelName === 'compInhib') { const den = q[1]*(1 + i/q[2]) + x; return den > 0 ? q[0]*x/den : 0; }
    if (modelName === 'noncompInhib') { const den = (q[1] + x)*(1 + i/q[2]); return den > 0 ? q[0]*x/den : 0; }
    if (modelName === 'mixedInhib') { const den = q[1]*(1 + i/q[2]) + x*(1 + i/(q[3]*q[2])); return den > 0 ? q[0]*x/den : 0; }
    const den = q[1] + x + (x*x)/q[2]; return den > 0 ? q[0]*x/den : 0;
  };
  const evalJ = (q, x, i = 0) => {
    if (modelName === 'mm') { const den = q[1] + x; return [x/den, -q[0]*x/(den*den)]; }
    if (modelName === 'hill') { if (x <= 0) return [0, 0, 0]; const xh = Math.pow(x, q[2]), kh = Math.pow(q[1], q[2]), den = kh + xh, d2 = den*den;
      return [xh/den, -q[0]*xh*q[2]*Math.pow(q[1], q[2] - 1)/d2, q[0]*xh*kh*Math.log(x/q[1])/d2]; }
    if (modelName === 'ic50') { if (x <= 0) return [1, 0, 0, 0]; const z = Math.pow(x/q[2], q[3]), den = 1 + z, d2 = den*den, span = q[0] - q[1]; return [1/den, z/den, span*q[3]*z/(q[2]*d2), -span*z*Math.log(x/q[2])/d2]; }
    if (modelName === 'compInhib') { const a = 1 + i/q[2], den = q[1]*a + x, d2 = den*den; return [x/den, -q[0]*x*a/d2, q[0]*x*q[1]*i/(q[2]*q[2]*d2)]; }
    if (modelName === 'noncompInhib') { const a = 1 + i/q[2], den = (q[1] + x)*a, d2 = den*den; return [x/den, -q[0]*x*a/d2, q[0]*x*(q[1] + x)*i/(q[2]*q[2]*d2)]; }
    if (modelName === 'mixedInhib') { const a = 1 + i/q[2], ap = 1 + i/(q[3]*q[2]), den = q[1]*a + x*ap, d2 = den*den; return [x/den, -q[0]*x*a/d2, q[0]*x*i*(q[1] + x/q[3])/(q[2]*q[2]*d2), q[0]*x*x*i/(q[3]*q[3]*q[2]*d2)]; }
    const den = q[1] + x + (x*x)/q[2], d2 = den*den;
    return [x/den, -q[0]*x/d2, q[0]*x*x*x/(q[2]*q[2]*d2)];
  };
  const clamp = q => {
    const out = q.slice(); out[0] = Math.max(1e-30, out[0]); if (!ic50Model) out[1] = Math.max(1e-30, out[1]);
    if (modelName === 'hill') out[2] = Math.min(20, Math.max(0.05, out[2]));
    else if (modelName === 'subInhib' || inhibModel || ic50Model) out[2] = Math.max(1e-30, out[2]);
    if (modelName === 'mixedInhib') out[3] = Math.max(1e-30, out[3]);
    if (ic50Model) out[3] = Math.min(20, Math.max(0.05, out[3]));
    return out;
  };
  const wrss = q => { let s = 0; for (let i = 0; i < n; i++) { const r = cleanPts[i].y - evalF(q, cleanPts[i].x, cleanPts[i].i || 0); s += ws[i]*r*r; } return s; };
  const sorted = cleanPts.slice().sort((a, b) => a.x - b.x);
  let peakIdx = 0; for (let i = 1; i < sorted.length; i++) if (sorted[i].y > sorted[peakIdx].y) peakIdx = i;
  const rising = modelName === 'subInhib' && peakIdx >= 2 ? sorted.slice(0, peakIdx + 1) : sorted;
  const [v0, k0] = hanesWoolfInit(rising), maxX = Math.max(1e-30, ...cleanPts.map(p => p.x)), maxY = Math.max(1e-30, ...cleanPts.map(p => p.y));
  const minY = Math.min(...cleanPts.map(p => p.y));
  const starts = modelName === 'mm' ? [[v0, k0], [maxY*1.15, maxX*0.25]]
    : modelName === 'hill' ? [[v0, k0, 1], [maxY*1.15, maxX*0.25, 1.5], [maxY*1.15, maxX*0.25, 0.8]]
    : ic50Model ? [[maxY, minY, k0, 1], [maxY*1.05, minY, maxX*0.25, 1.5], [maxY, minY, maxX*0.5, 0.8]]
    : modelName === 'mixedInhib' ? [[v0, k0, maxX, 1], [maxY*1.5, maxX*0.25, maxX, 2], [maxY*1.2, maxX, maxX*0.5, 0.5]]
    : inhibModel ? [[v0, k0, maxX], [maxY*1.5, maxX*0.25, maxX], [maxY*1.2, maxX, maxX*0.5]]
    : [[v0*1.3, k0, maxX*1.5], [maxY*2, sorted[peakIdx].x*0.5 || maxX*0.2, maxX], [maxY*1.5, maxX*0.1, maxX*3]];
  let bestP = null, bestE = Infinity;
  for (const st of starts) {
    let q = clamp(st), cur = wrss(q), lam = 1e-3;
    for (let it = 0; it < 200; it++) {
      const A = Array.from({length: pDim}, () => new Float64Array(pDim)), g = new Float64Array(pDim);
      for (let i = 0; i < n; i++) {
        const x = cleanPts[i].x, r = cleanPts[i].y - evalF(q, x, cleanPts[i].i || 0), J = evalJ(q, x, cleanPts[i].i || 0), w = ws[i];
        for (let a = 0; a < pDim; a++) { g[a] += w*J[a]*r; for (let b = a; b < pDim; b++) A[a][b] += w*J[a]*J[b]; }
      }
      for (let a = 0; a < pDim; a++) for (let b = 0; b < a; b++) A[a][b] = A[b][a];
      let imp = false;
      for (let tr = 0; tr < 10 && !imp; tr++) {
        const Ad = A.map((row, a) => { const rr = Array.from(row); rr[a] += lam*(row[a] > 0 ? row[a] : 1e-30); return rr; });
        const dlt = lmSolve(Ad, Array.from(g));
        if (!dlt) { lam *= 4; continue; }
        const qn = clamp(q.map((v, k) => v + dlt[k])), e = wrss(qn);
        if (isFinite(e) && e < cur) { const rel = (cur - e)/(cur || 1); q = qn; cur = e; lam = Math.max(1e-11, lam/3); imp = true; if (rel < 1e-12) it = 1e9; }
        else lam *= 4;
      }
      if (!imp) break;
    }
    if (cur < bestE) { bestE = cur; bestP = q; }
  }
  const H = Array.from({length: pDim}, () => new Float64Array(pDim));
  let rss = 0, ssrW = 0, sumW = 0, sumWy = 0;
  for (let i = 0; i < n; i++) {
    const y = cleanPts[i].y, f = evalF(bestP, cleanPts[i].x, cleanPts[i].i || 0), r = y - f, J = evalJ(bestP, cleanPts[i].x, cleanPts[i].i || 0), w = ws[i];
    rss += r*r; ssrW += w*r*r; sumW += w; sumWy += w*y;
    for (let a = 0; a < pDim; a++) for (let b = 0; b < pDim; b++) H[a][b] += w*J[a]*J[b];
  }
  const inv = n > pDim ? invertSmallMat(H) : null, s2 = n > pDim ? ssrW/(n - pDim) : null;
  const se = inv && s2 != null ? bestP.map((_, i) => inv[i][i] >= 0 ? Math.sqrt(s2*inv[i][i]) : null) : bestP.map(() => null);
  const yBarW = sumW > 0 ? sumWy/sumW : 0;
  let sstW = 0;
  for (let i = 0; i < n; i++) sstW += ws[i]*(cleanPts[i].y - yBarW)**2;
  const r2 = sstW > 0 ? 1 - ssrW/sstW : null, rmse = n > pDim ? Math.sqrt(rss/(n - pDim)) : null;
  /* a Km far beyond the highest [S], or a fit worse than a flat line, is not a result: refuse it with the reason instead of printing it (#2045) */
  if ((!ic50Model && !(bestP[1] <= 1e3*maxX)) || (r2 != null && r2 < 0)) {
    if (assayOrPoints && typeof assayOrPoints === 'object' && !Array.isArray(assayOrPoints)) assayFitWhy.set(assayOrPoints, `No fit: ${r2 != null && r2 < 0 ? `the curve fits worse than a flat line (R² ${fmt(r2, 2)})` : 'Km runs far beyond the highest substrate concentration'}. Check the sign and units of the rates, and that [S] reaches saturation.`);
    return null;
  }
  /* Burnham & Anderson (2002) weighted Gaussian log-likelihood AIC/AICc with k = p + 1 (parameters plus residual variance σ²) */
  const sumLogW = ws.reduce((s, w) => s + Math.log(w), 0), k = pDim + 1;
  const aic = ssrW > 0 ? n*Math.log(ssrW/n) - sumLogW + 2*k : null;
  const aicc = aic != null && n > k + 1 ? aic + 2*k*(k + 1)/(n - k - 1) : null;
  const enzU = assayNum(cfg.enzConc_uM), sites = assayNum(cfg.activeSitesPerMol) > 0 ? +cfg.activeSitesPerMol : 1, et = enzU > 0 ? enzU*sites : null;
  const mwKda = assayNum(cfg.mwKda) || (!Array.isArray(assayOrPoints) && assayOrPoints ? assayResolveProtein(assayOrPoints).kda : null);
  const tws = cleanPts.map(p => p.toWell).filter(w => w > 0), uniTw = tws.length ? (tws.length === cleanPts.length && tws.every(w => Math.abs(w - tws[0]) <= 1e-9*tws[0]) ? tws[0] : -1) : null;
  const kcatUnit = optWellKcat ? 'uM/min' : (vUnit || 'dA/min');
  const kcatScale0 = ic50Model ? null : assayKcatScale(kcatUnit, et, sites, mwKda), wf = kcatScale0 != null && uniTw === -1 && !(fitOpts && fitOpts._wf) ? _fitAssayKinetics(cleanPts.map(p => ({x: p.x, rate: p.y*(p.toWell > 0 ? p.toWell : 1), sd: p.sd != null ? p.sd*(p.toWell > 0 ? p.toWell : 1) : null, i: p.i})), Object.assign({}, cfg, {vUnit: kcatUnit, sUnit: sUnit || 'mM', enzConc_uM: null, _wf: true})) : null;
  const kcatScale = kcatScale0 != null ? (uniTw > 0 ? kcatScale0*uniTw : uniTw === -1 ? null : kcatScale0) : null, kcat = wf ? wf.Vmax*kcatScale0 : (kcatScale != null ? bestP[0]*kcatScale : null), seKcat = wf ? (wf.seVmax != null ? wf.seVmax*kcatScale0 : null) : (kcatScale != null && se[0] != null ? se[0]*kcatScale : null);
  let kcatKm = null, seKcatKm = null;
  const sFactorM = ASSAY_CONC_M[assayNormConcUnit(sUnit || 'mM')] || null, kmForEff = wf ? wf.Km : bestP[1];
  if (kcat != null && modelName !== 'hill' && !inhibModel && !ic50Model && sFactorM && kmForEff > 0) {
    kcatKm = kcat/(kmForEff*sFactorM);
    if (!wf && inv && s2 != null && se[0] != null && se[1] != null && bestP[0] > 0) {
      const relVar = (se[0]/bestP[0])**2 + (se[1]/bestP[1])**2 - 2*(s2*inv[0][1])/(bestP[0]*bestP[1]);
      seKcatKm = kcatKm*Math.sqrt(Math.max(0, relVar));
    } else if (wf && wf.seVmax != null && wf.seKm != null && wf.Vmax > 0) seKcatKm = kcatKm*Math.hypot(wf.seVmax/wf.Vmax, wf.seKm/wf.Km);
  }
  const kiOut = modelName === 'subInhib' && (!(bestP[2] <= 100*maxX) || se[2] == null) /* no inhibition in the range: Ki runs away (#2047) */;
  /* STRENDA: [S] should span about 0.2–5 Km. Say when the design leaves a parameter poorly determined; the values are unchanged (#2237) */
  const kNm = modelName === 'hill' ? 'K0.5' : 'Km', minX = Math.min(...cleanPts.map(q => q.x).filter(x => x > 0)), poor = [[bestP[0], se[0], ic50Model ? 'Top' : 'Vmax'], [!ic50Model ? bestP[1] : bestP[2], !ic50Model ? se[1] : se[2], ic50Model ? 'IC50' : kNm], [modelName === 'hill' ? bestP[2] : ic50Model ? bestP[3] : null, modelName === 'hill' ? se[2] : ic50Model ? se[3] : null, modelName === 'hill' ? 'nH' : 'Hill slope'], [(modelName === 'subInhib' || inhibModel) && !kiOut ? bestP[2] : null, se[2], 'Ki']].filter(([v, s]) => v != null && s != null && v > 0 && s/v > 0.5).map(q => q[2]);
  const weighted = !!(cfg.weight === 'sd' && medSd > 0);
  const weightWarn = cfg.weight === 'sd' && !weighted ? '1/SD² weighting needs replicates or row SDs (unweighted fit used).' : '';
  const designWarn = [!ic50Model && bestP[1] > maxX ? `${kNm} is above the highest [S] (Vmax extrapolated): extend [S] to about 5 ${kNm}.` : '', !ic50Model && isFinite(minX) && minX > bestP[1] ? `The lowest [S] is above ${kNm}: add [S] down to about 0.2 ${kNm}.` : '',
    poor.length ? `Poorly determined: relative SE over 50% for ${poor.join(', ')}.` : '', distinctS < 5 ? `Fewer than 5 distinct [S] (${distinctS}).` : '', modelName === 'subInhib' && !kiOut && bestP[2] > 10*maxX ? 'Ki is over 10× the highest [S]: substrate inhibition is barely sampled.' : ''].filter(Boolean).join(' ');
  const alphaKi = modelName === 'mixedInhib' ? bestP[2]*bestP[3] : null, seAlphaKi = modelName === 'mixedInhib' && inv && s2 != null ? Math.sqrt(Math.max(0, bestP[3]*bestP[3]*s2*inv[2][2] + bestP[2]*bestP[2]*s2*inv[3][3] + 2*bestP[2]*bestP[3]*s2*inv[2][3])) : null;
  const cpS = assayNum(cfg.cpSubstrate), cpKm = assayNum(cfg.cpKm), cpKi = ic50Model && bestP[2] > 0 && cpS >= 0 && cpKm > 0 ? bestP[2]/(1 + cpS/cpKm) : null;
  return {model: modelName, Vmax: ic50Model ? null : bestP[0], Km: ic50Model ? null : bestP[1], hillN: modelName === 'hill' ? bestP[2] : null, Ki: modelName === 'subInhib' || inhibModel ? bestP[2] : null, alpha: modelName === 'mixedInhib' ? bestP[3] : null, alphaKi, IC50: ic50Model ? bestP[2] : null, Top: ic50Model ? bestP[0] : null, Bottom: ic50Model ? bestP[1] : null, hillSlope: ic50Model ? bestP[3] : null, chengPrusoffKi: cpKi, kiOut,
    seVmax: ic50Model ? null : se[0], seKm: ic50Model ? null : se[1], seHillN: modelName === 'hill' ? se[2] : null, seKi: modelName === 'subInhib' || inhibModel ? se[2] : null, seAlpha: modelName === 'mixedInhib' ? se[3] : null, seAlphaKi, seIC50: ic50Model ? se[2] : null, seTop: ic50Model ? se[0] : null, seBottom: ic50Model ? se[1] : null, seHillSlope: ic50Model ? se[3] : null,
    kcat, seKcat, kcatKm, seKcatKm, n, p: pDim, rss, wrss: ssrW, r2, rmse, aic, aicc, flipped, weighted, warn: [warn, weightWarn, designWarn].filter(Boolean).join(' '), sUnit: sUnit || 'mM', vUnit: vUnit || null, predict: (x, i) => evalF(bestP, x, i == null ? 0 : i)};
}
const _fitAssayKinetics = fitAssayKinetics, assayFitCache = new WeakMap();
fitAssayKinetics = function(assayOrPoints, fitOpts){
  if (!assayOrPoints || typeof assayOrPoints !== 'object' || Array.isArray(assayOrPoints)) return _fitAssayKinetics(assayOrPoints, fitOpts);
  const a = assayOrPoints, protKda = assayResolveProtein(a).kda;
  const sig = JSON.stringify([fitOpts || null, !!a.signalDecreases, a.fit || null, a.protocol || null, a.optics || null, a.blanks || null, a.kinetics || null, a.dilutions || null, a.entries || null, protKda]);
  let m = assayFitCache.get(a);
  if (m && m.has(sig)) { const hit = m.get(sig); if (hit.why) assayFitWhy.set(a, hit.why); else assayFitWhy.delete(a); return hit.res; }
  const res = _fitAssayKinetics(a, fitOpts), why = assayFitWhy.get(a) || '';
  if (!m) { m = new Map(); assayFitCache.set(a, m); } else if (m.size >= 12) m.delete(m.keys().next().value);
  m.set(sig, {res, why});
  return res;
};
/* Two or more series (including blank labels) are separate enzymes: one fit each, as the figure draws them. null for a single series. */
function assaySeriesFits(a){
  const series = [];
  (a.entries || []).filter(e => e && !e.excluded).forEach(e => {
    const key = String(e.series || '').trim();
    if (!series.some(s => s.key === key)) series.push({key, name: key || '(unlabelled)'});
  });
  if (series.length < 2) return null;
  return series.map(s => { const fit = fitAssayKinetics(a, {series: s.key}); return {name: s.name, fit, why: assayFitWhy.get(a) || ''}; });
}
const ASSAY_MASS_CONC_MGML = {'mg/mL': 1, 'g/L': 1, 'µg/µL': 1, 'µg/mL': 1e-3, 'mg/L': 1e-3, 'ng/µL': 1e-3, 'ng/mL': 1e-6};
const ASSAY_MOLAR_CONC_M = {M: 1, mM: 1e-3, 'µM': 1e-6, nM: 1e-9, pM: 1e-12};
const ASSAY_AMT_UMOL = {'µmol': 1, nmol: 1e-3, pmol: 1e-6};
const ASSAY_AMT_MG = {mg: 1, 'µg': 1e-3, ng: 1e-6};
function assayNormStdUnit(u){
  const s = String(u || '').trim().replace(/μ/g, 'µ').replace(/\s+/g, '');
  if (!s) return '';
  if (/^mg\/ml$/i.test(s)) return 'mg/mL';
  if (/^[uµ]g\/ml$/i.test(s)) return 'µg/mL';
  if (/^ng\/ml$/i.test(s)) return 'ng/mL';
  if (/^g\/l$/i.test(s)) return 'g/L';
  if (/^mg\/l$/i.test(s)) return 'mg/L';
  if (/^[uµ]g\/[uµ]l$/i.test(s)) return 'µg/µL';
  if (/^ng\/[uµ]l$/i.test(s)) return 'ng/µL';
  if (/^M$/.test(s)) return 'M';
  if (/^mM$/i.test(s)) return 'mM';
  if (/^[uµ]M$/i.test(s)) return 'µM';
  if (/^nM$/i.test(s)) return 'nM';
  if (/^pM$/i.test(s)) return 'pM';
  if (/^[uµ]mol$/i.test(s)) return 'µmol';
  if (/^nmol$/i.test(s)) return 'nmol';
  if (/^pmol$/i.test(s)) return 'pmol';
  if (/^mg$/i.test(s)) return 'mg';
  if (/^[uµ]g$/i.test(s)) return 'µg';
  if (/^ng$/i.test(s)) return 'ng';
  return s;
}
const assayIsMassConcUnit = u => Object.prototype.hasOwnProperty.call(ASSAY_MASS_CONC_MGML, assayNormStdUnit(u));
function assayConcUnitFactor(fromU, toU){
  const a = assayNormStdUnit(fromU), b = assayNormStdUnit(toU);
  if (!a || !b) return null;
  if (a === b) return 1;
  for (const tbl of [ASSAY_MASS_CONC_MGML, ASSAY_MOLAR_CONC_M, ASSAY_AMT_UMOL, ASSAY_AMT_MG]) {
    if (a in tbl && b in tbl) return tbl[a] / tbl[b];
  }
  return null;
}
function stdConcUnitFromHeader(h){
  const m = String(h || '').match(/[\[(]\s*([^)\]]+?)\s*[\])]/);
  if (!m) return null;
  const u = assayNormStdUnit(m[1]);
  return (u in ASSAY_MASS_CONC_MGML || u in ASSAY_MOLAR_CONC_M || u in ASSAY_AMT_UMOL || u in ASSAY_AMT_MG) ? u : null;
}
function parseStdConc(raw, allowUnitless){
  const s0 = String(raw || '').trim(); if (!s0) return null;
  const s = s0.replace(/^(?:std|standard|cal(?:ibrant)?)\b(?:\s*(?:#\d+|\d+\s*:))?[:\s-]*/i, '').replace(/^(?:bsa|protein|pnp|nadh|product)\b[:\s-]*/i, '').replace(/^\[\s*s\s*\]\s*=?\s*/i, '').trim();
  const m = s.match(/^([-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][-+]?\d+)?)\s*(mg\/mL|[uµμ]g\/mL|ng\/mL|g\/L|mg\/L|[uµμ]g\/[uµμ]L|ng\/[uµμ]L|[pnuµμm]?M|[uµμ]mol|nmol|pmol|mg|[uµμ]g|ng)(?:\s+(?:bsa|std|standard|protein|pnp|nadh|product|cal|\([^)]*\)))?\s*$/i);
  if (m && m[2] !== 'm') return {conc: +m[1].replace(',', '.'), concUnit: assayNormStdUnit(m[2])};
  if (allowUnitless) {
    const m2 = s.match(/^([-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][-+]?\d+)?)(?:\s*(?:bsa|std|standard|\([^)]*\)))?\s*$/i);
    if (m2) return {conc: +m2[1].replace(',', '.'), concUnit: ''};
  }
  return null;
}
/* Standard-curve calibration (Bradford, BCA, endpoint product curves): blank subtraction, linear/quadratic OLS fit, range checks & dilution-adjusted interpolation (#2401) */
function assayStandardCalc(a){
  if (!a || typeof a !== 'object') return null;
  const cfg = Object.assign({}, ASSAY_STANDARD_DEF, a.standard || {});
  const model = cfg.model === 'quadratic' ? 'quadratic' : 'linear';
  const B = assayBlankStats(a);
  const sign = a.signalDecreases ? -1 : 1;
  const rawEntries = Array.isArray(a.entries) ? a.entries : [];
  const roleOf = e => e && (e.role === 'standard' || e.role === 'sample') ? e.role : (e && assayNum(e.conc) != null ? 'standard' : 'sample');
  const firstStdUnit = rawEntries.map(e => roleOf(e) === 'standard' && e.concUnit ? assayNormStdUnit(e.concUnit) : '').find(Boolean);
  const concUnit = assayNormStdUnit(cfg.concUnit) || firstStdUnit || 'mg/mL';
  const signalLabel = String(cfg.signalLabel || '').trim() || (assayNum(a.protocol && a.protocol.wavelengthNm) > 0 ? `Net absorbance (${+a.protocol.wavelengthNm} nm)` : 'Net absorbance');
  const allRows = rawEntries.map((e, idx) => {
    const role = roleOf(e);
    const rawArr = Array.isArray(e.rawVals) ? e.rawVals : (e.val !== undefined ? [e.val] : []);
    const vals = rawArr.map(v => v && typeof v === 'object' ? (assayNum(v.val) ?? assayExtractNum(v, a)) : assayNum(v)).filter(v => v != null);
    const useBlank = B.n > 0 && e.subtractBlank !== false;
    const blankMean = useBlank ? B.mean : 0, blankSd = useBlank && B.n > 1 ? B.sd : 0, blankSem = useBlank && B.n > 1 ? B.sem : 0;
    const netVals = vals.map(v => (v - blankMean) * sign);
    const st = assaySampleStats(netVals);
    const expSd = assayNum(e.rawSd);
    const sdRep = st.sd != null ? st.sd : (expSd != null ? Math.abs(expSd) : null);
    const netMean = st.mean;
    const netSd = sdRep != null ? Math.hypot(sdRep, blankSd) : null;
    const repN = assayNum(e.n), semN = st.n > 1 ? st.n : (repN > 1 ? repN : null);
    const netSem = sdRep != null && semN != null ? Math.hypot(sdRep / Math.sqrt(semN), blankSem) : null;
    const d0 = assayNum(e.dil), df = d0 != null && d0 > 0 ? d0 : 1;
    let stdConc = role === 'standard' ? assayNum(e.conc) : null;
    if (stdConc != null && e.concUnit && assayNormStdUnit(e.concUnit) !== concUnit) {
      const f = assayConcUnitFactor(e.concUnit, concUnit);
      if (f != null) stdConc *= f;
    }
    return {index: idx, entry: e, role, excluded: !!e.excluded,
      name: String(e.name || (role === 'standard' && stdConc != null ? `${fmtAuto(stdConc)} ${concUnit}` : `Row ${idx + 1}`)).trim(),
      stepRef: String(e.stepRef || '').trim(), concStd: stdConc, dil: df, n: st.n, vals, netVals, netMean, netSd, netSem, useBlank, warnings: []};
  });
  const standards = allRows.filter(r => r.role === 'standard');
  const samples = allRows.filter(r => r.role === 'sample');
  const obs = [];
  standards.forEach(r => {
    if (r.excluded || r.concStd == null || !(r.concStd >= 0) || !r.netVals.length) return;
    r.netVals.forEach(y => obs.push({x: r.concStd, y}));
  });
  const fitWarnings = [];
  let fit = null;
  const distinctX = [...new Set(obs.map(o => o.x))].sort((u, v) => u - v);
  const minPts = model === 'quadratic' ? 3 : 2;
  if (obs.length >= minPts && distinctX.length >= minPts) {
    const N = obs.length, xMin = distinctX[0], xMax = distinctX[distinctX.length - 1];
    const my = obs.reduce((s, o) => s + o.y, 0) / N;
    let syy = 0; obs.forEach(o => { syy += (o.y - my) ** 2; });
    if (model === 'linear') {
      const mx = obs.reduce((s, o) => s + o.x, 0) / N;
      let sxx = 0, sxy = 0;
      obs.forEach(o => { const dx = o.x - mx; sxx += dx * dx; sxy += dx * (o.y - my); });
      if (sxx > 0) {
        const b1 = sxy / sxx, b0 = my - b1 * mx;
        let ssr = 0; obs.forEach(o => { const r = o.y - (b0 + b1 * o.x); ssr += r * r; });
        const r2 = syy > 0 ? 1 - ssr / syy : 1;
        const df = N - 2, rmse = df > 0 ? Math.sqrt(ssr / df) : null, s2 = df > 0 ? ssr / df : null;
        const seSlope = s2 != null ? Math.sqrt(s2 / sxx) : null;
        const seIntercept = s2 != null ? Math.sqrt(s2 * (1 / N + (mx * mx) / sxx)) : null;
        const predict = x => b0 + b1 * x, slopeAt = () => b1;
        const invert = y => Math.abs(b1) > 1e-15 ? (y - b0) / b1 : null;
        if (!(Math.abs(b1) > 1e-15)) fitWarnings.push('Calibration slope is zero; cannot interpolate');
        else if (b1 < 0) fitWarnings.push('Calibration slope is negative (check "Signal decreases" if signal falls with concentration)');
        if (r2 != null && r2 < 0.98) fitWarnings.push(`Low calibration R² (${fmt(r2, 4)}); check standards or try quadratic fit`);
        const yLo = Math.min(predict(xMin), predict(xMax)), yHi = Math.max(predict(xMin), predict(xMax));
        fit = {model: 'linear', coeffs: [b0, b1], intercept: b0, slope: b1, seIntercept, seSlope, r2, rmse, n: N, nStd: distinctX.length, p: 2, df, xMin, xMax, yLo, yHi, predict, slopeAt, invert, warnings: fitWarnings};
      }
    } else {
      const scaleX = Math.max(Math.abs(xMax), Math.abs(xMin), 1e-12);
      let s0 = N, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
      obs.forEach(o => { const u = o.x / scaleX, u2 = u * u; s1 += u; s2 += u2; s3 += u2 * u; s4 += u2 * u2; t0 += o.y; t1 += u * o.y; t2 += u2 * o.y; });
      const sol = lmSolve([[s0, s1, s2], [s1, s2, s3], [s2, s3, s4]], [t0, t1, t2]);
      if (sol) {
        const c0 = sol[0], c1 = sol[1] / scaleX, c2 = sol[2] / (scaleX * scaleX);
        const predict = x => c0 + c1 * x + c2 * x * x, slopeAt = x => c1 + 2 * c2 * x;
        let ssr = 0; obs.forEach(o => { const r = o.y - predict(o.x); ssr += r * r; });
        const r2 = syy > 0 ? 1 - ssr / syy : 1;
        const df = N - 3, rmse = df > 0 ? Math.sqrt(ssr / df) : null;
        const dir = predict(xMax) - predict(xMin) >= 0 ? 1 : -1;
        const xv = Math.abs(c2) > 1e-15 ? -c1 / (2 * c2) : null;
        if (xv != null && xv > xMin + 1e-9 * (xMax - xMin) && xv < xMax - 1e-9 * (xMax - xMin)) {
          fitWarnings.push(`Quadratic curve turns over inside the standard range (vertex at ${fmtAuto(xv)} ${concUnit})`);
        }
        if (r2 != null && r2 < 0.98) fitWarnings.push(`Low calibration R² (${fmt(r2, 4)}); check standards`);
        const invert = y => {
          const span = Math.max(xMax - xMin, scaleX, 1e-12);
          if (Math.abs(c2) * span <= 1e-12 * Math.max(Math.abs(c1), 1e-12)) return Math.abs(c1) > 1e-15 ? (y - c0) / c1 : null;
          const disc = c1 * c1 - 4 * c2 * (c0 - y);
          if (disc < 0) return null;
          const sq = Math.sqrt(disc), r1 = (-c1 + sq) / (2 * c2), r2r = (-c1 - sq) / (2 * c2);
          const d1 = slopeAt(r1) * dir > 0, d2 = slopeAt(r2r) * dir > 0;
          const distRange = x => x < xMin ? xMin - x : x > xMax ? x - xMax : 0;
          if (d1 && !d2) return r1;
          if (d2 && !d1) return r2r;
          return distRange(r1) <= distRange(r2r) ? r1 : r2r;
        };
        const yLo = Math.min(predict(xMin), predict(xMax)), yHi = Math.max(predict(xMin), predict(xMax));
        fit = {model: 'quadratic', coeffs: [c0, c1, c2], intercept: c0, slope: c1, quad: c2, r2, rmse, n: N, nStd: distinctX.length, p: 3, df, xMin, xMax, yLo, yHi, predict, slopeAt, invert, warnings: fitWarnings};
      }
    }
  }
  samples.forEach(s => {
    s.wellConc = null; s.conc = null; s.concSd = null; s.concSem = null; s.outOfRange = false; s.rangeStatus = '';
    if (s.excluded || s.netMean == null || !fit) return;
    const blankSd = s.useBlank && B.n > 1 ? B.sd : 0, blankSem = s.useBlank && B.n > 1 ? B.sem : 0;
    const repWell = s.netVals.map(y => fit.invert(y)).filter(x => x != null && isFinite(x));
    const xMean = repWell.length === s.netVals.length && repWell.length > 0 ? repWell.reduce((u, v) => u + v, 0) / repWell.length : fit.invert(s.netMean);
    if (xMean == null || !isFinite(xMean)) {
      s.outOfRange = true; s.rangeStatus = 'Out of range';
      s.warnings.push('Signal is outside the invertible range of the calibration curve');
      return;
    }
    s.wellConc = xMean;
    s.conc = xMean * s.dil;
    const slopeLocal = Math.abs(fit.slopeAt(xMean));
    if (repWell.length > 1) {
      const stX = assaySampleStats(repWell);
      const bProp = slopeLocal > 1e-15 ? blankSd / slopeLocal : 0, bPropSem = slopeLocal > 1e-15 ? blankSem / slopeLocal : 0;
      s.concSd = stX.sd != null ? Math.hypot(stX.sd, bProp) * s.dil : null;
      s.concSem = stX.sem != null ? Math.hypot(stX.sem, bPropSem) * s.dil : null;
    } else if (s.netSd != null && slopeLocal > 1e-15) {
      s.concSd = (s.netSd / slopeLocal) * s.dil;
      s.concSem = s.netSem != null ? (s.netSem / slopeLocal) * s.dil : null;
    }
    const tol = 1e-9 * Math.max(1, fit.xMax);
    if (xMean < fit.xMin - tol) {
      s.outOfRange = true; s.rangeStatus = 'Below min';
      s.warnings.push(`Below lowest standard (${fmtAuto(fit.xMin)} ${concUnit}); extrapolated`);
    } else if (xMean > fit.xMax + tol) {
      s.outOfRange = true; s.rangeStatus = 'Above max';
      s.warnings.push(`Above highest standard (${fmtAuto(fit.xMax)} ${concUnit}); dilute and re-assay`);
    } else {
      s.rangeStatus = 'In range';
    }
    if (s.useBlank && B.n > 1 && B.sd > 0 && Math.abs(s.netMean) < 3 * B.sd) {
      s.warnings.push(`Blank-corrected signal (${assayRateTxt(s.netMean)}) is below LOQ (3× blank SD = ${assayRateTxt(3 * B.sd)})`);
    }
  });
  const warnings = fitWarnings.slice();
  samples.forEach(s => { if (!s.excluded && s.warnings.length) s.warnings.forEach(w => warnings.push(`${s.name}: ${w}`)); });
  return {model, concUnit, signalLabel, blank: B, fit, standards, samples, allRows, warnings};
}
function assayCalc(a){
  if (!a || typeof a !== 'object') return null;
  const mode = a.mode || 'steps';
  if (mode === 'standard') return {mode, standard: assayStandardCalc(a)};
  if (mode === 'kinetics') { const fits = assaySeriesFits(a); return {mode, fits, fit: fits ? null : fitAssayKinetics(a), entries: (a.entries || []).map(e => ({entry: e, rate: assayRate(e, a)}))}; }
  if (mode === 'fractions' || mode === 'profile') return {mode, entries: (a.entries || []).map(e => ({entry: e, rate: assayRate(e, a)}))};
  return {mode: 'steps', steps: assayStepSummary(a), rate: (!a.entries || !a.entries.length) && Array.isArray(a.replicates) && a.replicates.length ? assayRate(a, a) : null};
}
function assayFracMatch(run, e){
  if (assayNum(e && e.xOverride) != null) return {matched: true, x: +e.xOverride, idx: -1};
  const lbl = String((e && e.fracLabel) || '').trim();
  if (!run || !Array.isArray(run.fracs) || !run.fracs.length) return {matched: true, x: null, idx: -1};
  if (!lbl) return {matched: false, x: null, idx: -1};
  const idx = fracIdx(run, lbl);
  if (idx < 0) return {matched: false, x: null, idx: -1};
  const uv = uvOf(run), segs = fracSegments(run, uv.xs.length ? uv.xs[uv.xs.length - 1] : 0), sg = segs.find(s => s.i === idx) || null;
  return {matched: true, x: sg ? (sg.a + sg.b)/2 : run.fracs[idx].x, idx};
}
function parseAssayCell(v, dc){
  const s = clean(String(v ?? '')).replace(/\u2212/g, '-'); if (!s || /^[<>]|^(?:ovrflw|overflow|masked|nan|nd|n\.d\.|---)$/i.test(s)) return null;
  let norm = s;
  if (dc) norm = norm.replace(/^[-+]?\d+,\d+(?:[eE][-+]?\d+)?$/, m => m.replace(',', '.'));
  else if (/^[-+]?\d+,\d+$/.test(norm) && !/^[1-9]\d{0,2},\d{3}$/.test(norm)) norm = norm.replace(',', '.');
  if (/[*#]$/.test(norm)) return null;
  return measurementNumber(norm);
}
function parseRawValsInput(str){
  return String(str ?? '').split(/[,;\s]+/).map(t => clean(t)).filter(Boolean).map(t => {
    const n = parseAssayCell(t, false);
    return n != null ? n : t;
  });
}
/* 96-well (8x12, A-H) and 384-well (16x24, A-P) plate grid import with optional layout grid or well-role mapping (#2257) */
function parseAssayPlateGrid(lines, delimOf, modeHint){
  const specs = [[16, 24, 'ABCDEFGHIJKLMNOP'], [8, 12, 'ABCDEFGH']];
  const grids = [];
  for (const [nRows, nCols, rowChars] of specs) {
    if (grids.length) break;
    for (let i = 0; i <= lines.length - nRows; i++) {
      const hLine = i > 0 ? lines[i - 1] : '', hDelim = hLine ? delimOf(hLine) : '';
      const hFs = hLine ? splitFields(hLine, hDelim).map(clean) : [];
      const hNums = hFs.length && !hFs[0] ? hFs.slice(1) : hFs;
      const hasColHdr = hNums.length === nCols && hNums.every((v, k) => v === String(k + 1));
      const rows = []; let ok = true, numCnt = 0, txtCnt = 0;
      for (let r = 0; r < nRows; r++) {
        const l = lines[i + r], d0 = delimOf(l), d = d0 === 'ws' && hasColHdr ? hDelim : d0, dc = d === ';', fs = splitFields(l, d).map(clean);
        if ((!hasColHdr && fs.length < 1 + nCols) || !fs.length || fs.slice(1 + nCols).some(Boolean) || fs[0].toUpperCase() !== rowChars[r]) { ok = false; break; }
        const cells = fs.slice(1, 1 + nCols);
        while (cells.length < nCols) cells.push('');
        for (const c of cells) {
          if (!c) continue;
          if (parseAssayCell(c, dc) != null) numCnt++;
          else if (!/^(?:ovrflw|overflow|masked|nan|nd|n\.d\.|---|[<>].*)$/i.test(c)) txtCnt++;
        }
        rows.push({cells, dc});
      }
      if (!ok || (!numCnt && !txtCnt)) continue;
      const kind = (numCnt > 0 && txtCnt === 0) ? 'data' : (txtCnt > 0 ? 'layout' : '');
      if (kind) { grids.push({start: i, end: i + nRows - 1, hdrIdx: hasColHdr ? i - 1 : -1, nRows, nCols, rowChars, rows, kind}); i += nRows - 1; }
    }
  }
  const dataGrid = grids.find(g => g.kind === 'data');
  if (!dataGrid) return null;
  const {nRows, nCols, rowChars} = dataGrid;
  const layoutGrid = grids.find(g => g.kind === 'layout' && g.nRows === nRows && g.nCols === nCols);
  const roleMap = new Map(), dilMap = new Map();
  const normWell = w => { const m = String(w || '').trim().match(/^([A-P])0?(\d{1,2})$/i); if (!m) return ''; const r = m[1].toUpperCase(), c = +m[2]; return rowChars.includes(r) && c >= 1 && c <= nCols ? r + c : ''; };
  const expandWells = spec => {
    const out = [];
    for (const part of String(spec || '').split(/[,;]+/).map(s => s.trim()).filter(Boolean)) {
      const rm = part.match(/^([A-P]0?\d{1,2})\s*[-–:]\s*([A-P]0?\d{1,2})$/i);
      if (rm) {
        const a = normWell(rm[1]), b = normWell(rm[2]);
        if (a && b) {
          const r0 = rowChars.indexOf(a[0]), c0 = +a.slice(1), r1 = rowChars.indexOf(b[0]), c1 = +b.slice(1);
          if (r0 === r1) { for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) out.push(rowChars[r0] + c); continue; }
          if (c0 === c1) { for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) out.push(rowChars[r] + c0); continue; }
        }
      }
      const w = normWell(part); if (w) out.push(w);
    }
    return out;
  };
  if (layoutGrid) {
    for (let r = 0; r < nRows; r++) for (let c = 0; c < nCols; c++) {
      const lbl = clean(layoutGrid.rows[r].cells[c]);
      if (lbl) roleMap.set(rowChars[r] + (c + 1), lbl);
    }
  } else {
    const used = new Set();
    grids.forEach(g => { if (g.hdrIdx >= 0) used.add(g.hdrIdx); for (let k = g.start; k <= g.end; k++) used.add(k); });
    for (let li = 0; li < lines.length; li++) {
      if (used.has(li)) continue;
      const line = lines[li].trim();
      const bm = line.match(/^(?:blanks?|blk|buffer\s*blank|no\s*enz(?:yme)?)\s*:\s*(.+)$/i);
      if (bm) { expandWells(bm[1]).forEach(w => roleMap.set(w, 'Blank')); continue; }
      const sm = line.match(/^(?:std|standards?)\s*:\s*(.+)$/i);
      if (sm) {
        sm[1].split(/[,;]+/).map(s => s.trim()).filter(Boolean).forEach(tok => {
          const eq = tok.match(/^([A-P]0?\d{1,2}(?:\s*[-–:]\s*[A-P]0?\d{1,2})?)\s*=\s*(.+)$/i);
          if (eq) { const lbl = /^std/i.test(eq[2].trim()) ? eq[2].trim() : `Std ${eq[2].trim()}`; expandWells(eq[1]).forEach(w => roleMap.set(w, lbl)); }
        });
        continue;
      }
      const xm = line.match(/^samples?\s*:\s*(.+)$/i);
      if (xm) {
        xm[1].split(/[,;]+/).map(s => s.trim()).filter(Boolean).forEach(tok => {
          const eq = tok.match(/^([A-P]0?\d{1,2}(?:\s*[-–:]\s*[A-P]0?\d{1,2})?)\s*=\s*(.+)$/i);
          if (eq) { const lbl = eq[2].trim(); expandWells(eq[1]).forEach(w => roleMap.set(w, lbl)); }
          else { expandWells(tok).forEach(w => roleMap.set(w, w)); }
        });
        continue;
      }
      const dm = line.match(/^(?:dil|dilutions?|df)\s*:\s*(.+)$/i);
      if (dm) {
        dm[1].split(/[,;]+/).map(s => s.trim()).filter(Boolean).forEach(tok => {
          const eq = tok.match(/^([A-P]0?\d{1,2}(?:\s*[-–:]\s*[A-P]0?\d{1,2})?)\s*=\s*(.+)$/i);
          if (eq) { const dv = parseAssayCell(eq[2], false); if (dv != null && dv > 0) expandWells(eq[1]).forEach(w => dilMap.set(w, dv)); }
        });
        continue;
      }
      const d = delimOf(line), fs = splitFields(line, d).map(clean);
      if (fs.length === 2) { const w = normWell(fs[0]); if (w && fs[1]) roleMap.set(w, fs[1]); }
    }
  }
  const blanks = [], items = [], skipped = [];
  for (let r = 0; r < nRows; r++) for (let c = 0; c < nCols; c++) {
    const well = rowChars[r] + (c + 1), rawCell = dataGrid.rows[r].cells[c], val = parseAssayCell(rawCell, dataGrid.rows[r].dc);
    if (val == null) { if (rawCell) skipped.push(rawCell); continue; }
    if (!roleMap.size) { items.push({role: 'sample', well, label: well, val, dil: dilMap.get(well) ?? 1}); continue; }
    const roleLbl = roleMap.get(well) || '';
    if (!roleLbl || /^(?:-|empty|unused|none|x)$/i.test(roleLbl)) continue;
    if (/^(?:blank|blk|buffer\s*blank|no\s*enz(?:yme)?|b)$/i.test(roleLbl)) { blanks.push({val, note: `${well}${!/^b$/i.test(roleLbl) ? ` (${roleLbl})` : ''}`}); continue; }
    const stdM = roleLbl.match(/^(?:std|standard|cal(?:ibrant)?)\b[:\s-]*(.*)$/i);
    const pc = parseStdConc(roleLbl, !!stdM);
    if (stdM || pc) {
      const conc = pc ? pc.conc : null;
      const concUnit = (pc && pc.concUnit) || 'mM';
      items.push({role: 'standard', well, label: roleLbl, conc, concUnit, val, dil: dilMap.get(well) ?? 1});
    } else {
      items.push({role: 'sample', well, label: roleLbl, val, dil: dilMap.get(well) ?? 1});
    }
  }
  const stdItems = items.filter(x => x.role === 'standard' && x.conc != null);
  const hasStds = stdItems.length > 0, hasSamples = items.some(x => x.role === 'sample');
  const distinctStdConcs = new Set(stdItems.map(x => `${x.conc}|${x.concUnit}`)).size;
  const hasMassStds = stdItems.some(x => assayIsMassConcUnit(x.concUnit));
  if (modeHint === 'standard' || (!modeHint && hasStds && (hasMassStds || (hasSamples && distinctStdConcs >= 2)))) {
    const primaryUnit = (stdItems.find(x => assayIsMassConcUnit(x.concUnit)) || stdItems[0])?.concUnit || 'mg/mL';
    const stdMap = new Map(), smpMap = new Map(), stdEntries = [], smpEntries = [];
    stdItems.forEach(x => {
      const f = assayConcUnitFactor(x.concUnit, primaryUnit);
      const cNorm = f != null ? +(x.conc * f).toPrecision(12) : x.conc;
      const uNorm = f != null ? primaryUnit : x.concUnit;
      const key = `${cNorm}|${uNorm}`;
      if (stdMap.has(key)) stdMap.get(key).rawVals.push(x.val);
      else {
        const e = {role: 'standard', name: `${fmtAuto(cNorm)} ${uNorm}`, conc: cNorm, concUnit: uNorm, rawVals: [x.val], dil: 1, excluded: false};
        stdMap.set(key, e); stdEntries.push(e);
      }
    });
    stdEntries.sort((u, v) => u.conc - v.conc);
    items.filter(x => x.role === 'sample').forEach(x => {
      if (smpMap.has(x.label)) { smpMap.get(x.label).rawVals.push(x.val); return; }
      const gRun = ndGuessRun(x.label);
      const stepRef = gRun.id || (/(?:^|\b)(?:lysis|lysate|crude)\b/i.test(x.label) ? 'lysis' : /(?:^|\b)final\b/i.test(x.label) ? 'final' : '');
      const e = {role: 'sample', name: x.label, stepRef, rawVals: [x.val], dil: x.dil ?? 1, excluded: false};
      smpMap.set(x.label, e); smpEntries.push(e);
    });
    return {mode: 'standard', blanks, entries: stdEntries.concat(smpEntries), standard: {model: 'linear', concUnit: primaryUnit}, skipped, sure: true, plateWells: nRows * nCols};
  }
  if (hasStds && (!hasSamples || modeHint === 'kinetics')) {
    const kinMap = new Map(), entries = [];
    items.filter(x => x.role === 'standard' && x.conc != null).forEach(x => {
      const key = `${x.conc}|${x.concUnit}`;
      if (kinMap.has(key)) kinMap.get(key).rawVals.push(x.val);
      else { const e = {conc: x.conc, concUnit: x.concUnit, rawVals: [x.val], rawUnit: 'dA/min', dil: 1, series: ''}; kinMap.set(key, e); entries.push(e); }
    });
    return {mode: 'kinetics', blanks, entries, skipped, sure: true, plateWells: nRows * nCols};
  }
  const outMode = modeHint || (roleMap.size > 0 && hasSamples ? 'steps' : 'fractions');
  const grpMap = new Map(), entries = [];
  items.forEach(x => {
    if (grpMap.has(x.label)) { grpMap.get(x.label).vals.push(x.val); return; }
    const g = {label: x.label, conc: x.conc, concUnit: x.concUnit, vals: [x.val]};
    grpMap.set(x.label, g); entries.push(g);
  });
  const mapped = entries.map((g, idx) => {
    if (outMode === 'fractions') return {fracLabel: g.label || `F${idx + 1}`, rawVals: g.vals, dil: 1, volMl: null, excluded: false};
    if (outMode === 'profile') return {group: 'pH', xLabel: g.label, xNum: parseAssayCell(g.label, false), series: '', rawVals: g.vals};
    if (outMode === 'kinetics') return {conc: g.conc ?? parseAssayCell(g.label, false), concUnit: g.concUnit || 'mM', rawVals: g.vals, rawUnit: 'dA/min', dil: 1, series: ''};
    const gRun = ndGuessRun(g.label);
    return {stepRef: gRun.id || (/^lysis|crude/i.test(g.label) ? 'lysis' : /^final/i.test(g.label) ? 'final' : ''), name: g.label, rawVals: g.vals, rawUnit: 'dA/min', dil: 1, volMl: null, protMgMl: null, protTotalMg: null, protSource: 'auto'};
  }).filter(e => outMode !== 'kinetics' || e.conc != null);
  return {mode: outMode, blanks, entries: mapped, skipped, sure: false, plateWells: nRows * nCols};
}
function rateUnitFromHeader(h){
  const s = String(h || '').trim();
  if (!s) return null;
  const m = s.match(/[\[(]\s*([^)\]]+?)\s*[\])]\s*$/);
  const inner = m ? m[1] : s, norm = assayNormUnit(inner);
  if (/^(?:dA\/min|dA\/s|mAU\/min|mAU\/s|U\/mL|mU\/mL|nkat\/mL|kat\/L|uM\/min|uM\/s|nM\/s|U\/mg)$/.test(norm)) return norm;
  if (norm === 'umol/min' || /^(?:total\s*u|total\s*activit)/i.test(s)) return 'U';
  if (/u\s*\/\s*ml/i.test(s)) return 'U/mL';
  if (/nkat\s*\/\s*ml/i.test(s)) return 'nkat/mL';
  if (/(?:dA|ΔA|delta\s*A)\s*\/\s*min/i.test(s)) return 'dA/min';
  return null;
}
/* CSV/TSV/plate-reader assay import reusing splitFields and measurementNumber(), preserving 0 and scrubbing OVRFLW/Masked/>3.5 */
function parseAssayText(text, modeHint){
  const raw = String(text ?? '').replace(/^\uFEFF/, '');
  const rawLines = raw.split(/\r\n|\n|\r/).filter(l => { const t = l.trim(); return t && !t.startsWith('#') && !t.startsWith('//'); });
  if (!rawLines.length) return {mode: modeHint || 'steps', blanks: [], entries: []};
  const delimOf = l => (l.match(/\t/g) || []).length >= 1 ? '\t' : (l.match(/;/g) || []).length > (l.match(/,/g) || []).length ? ';' : (l.includes(',') ? ',' : 'ws');
  const plateParsed = parseAssayPlateGrid(rawLines, delimOf, modeHint);
  if (plateParsed) return plateParsed;
  let lines = rawLines.map(l => l.trim());
  /* plate-reader preamble (Gen5, BMG, SoftMax: software, path, plate, date lines): skip leading lines until the delimiter and column count settle
     on an all-text header row followed by rows of the same shape (#2236) */
  const shape = l => { const dd = delimOf(l); return dd + splitFields(l, dd).length; };
  for (let i = 1; i < Math.min(lines.length - 1, 40); i++) {
    const sh = shape(lines[i]), dd = delimOf(lines[i]), hf = splitFields(lines[i], dd).map(clean), blk = lines.slice(i, i + 4);
    if (shape(lines[i - 1]) === sh || hf.length < 2 || !blk.every(l => shape(l) === sh)) continue;
    /* every skipped line is shorter than the header, so a mid-table text row ("IMAC,n.d.,n.d.") never drops the real header above it */
    if (hf.every(c => !c || (/[A-Za-z]/.test(c) && parseAssayCell(c, dd === ';') == null)) && lines.slice(0, i).every(l => splitFields(l, dd).length < hf.length)) lines = lines.slice(i);
    break;
  }
  const l0 = lines[0], d = delimOf(l0), rows = lines.map(l => splitFields(l, d).map(clean));
  const cells = rows.flat().map(c => c.replace(/\u2212/g, '-').replace(/\s/g, ''));
  const hasDotNum = cells.some(x => /^[+-]?(?:\d*\.\d+(?:[eE][+-]?\d+)?|\d{1,3}(?:,\d{3})+\.\d+|\d{1,3}(?:,\d{3}){2,})$/.test(x));
  const hasCommaNum = cells.some(x => { const m = x.match(/^[+-]?(\d+),(\d+)(?:[eE][+-]?\d+)?$/); return !!m && (m[2].length !== 3 || /^0+$/.test(m[1])); });
  const dc = !hasDotNum && (d === ';' || hasCommaNum);
  const head = rows[0], headHasText = head.some(h => /[A-Za-z]/.test(h) && parseAssayCell(h, dc) == null && !/^(?:ovrflw|overflow|masked)$/i.test(h));
  /* row 0 is a header only when it has no numbers where row 1 has them, or when it matches a known header keyword (#2222) */
  const headKeyRe = /^(?:step|sample|pool|stage|name|label|role|type|kind|frac(?:tion)?|well|tube|pos(?:ition)?|conc(?:entration)?|standard|std|bsa|substrate|\[\s*s\s*\]|series|state|condition|variant|mutant|enzyme|group|variable|factor|dil(?:ution)?|df|vol(?:ume)?|v_?ml|protein|prot(?:\s*conc)?|sd|std|stdev|se|sem|unit|raw\s*unit|rate\s*unit|rate(?:\s*\d+)?|rep(?:licate)?(?:\s*\d+)?|abs(?:orbance)?(?:\s*\d+)?|a\d{3}(?:[_-]?\d+)?|od\d{3}(?:[_-]?\d+)?|time|elapsed(?:\s*time)?)(?:\s*[\[(][^)\]]*[\])])?$/i;
  const headHasKey = head.some(h => headKeyRe.test(h.trim()) || /\(\s*[pnuµμm]?M\s*\)\s*$/.test(h) || stdConcUnitFromHeader(h) != null);
  const noNumWhereR1 = rows.length >= 2 && rows[1].some(v => parseAssayCell(v, dc) != null) && !rows[1].some((v, c) => parseAssayCell(v, dc) != null && parseAssayCell(head[c], dc) != null);
  const hasHeader = headHasText && (noNumWhereR1 || headHasKey);
  if (!hasHeader && !rows.some(r => /[A-Za-z]/.test(r[0] || '') && parseAssayCell(r[0], dc) == null)) {
    if (rows.length < 2) return {mode: modeHint || 'steps', blanks: [], entries: []};
    const m = modeHint || 'kinetics', skipped = [];
    const entries = rows.map((r, idx) => {
      const vals = r.slice(1).map(c => parseAssayCell(c, dc)).filter(v => v != null);
      r.slice(1).forEach(c => { const v = clean(String(c ?? '')); if (v && parseAssayCell(v, dc) == null) skipped.push(v); });
      if (m === 'standard') { const conc = parseAssayCell(r[0], dc); return conc != null ? {role: 'standard', name: `${fmtAuto(conc)} mg/mL`, conc, concUnit: 'mg/mL', rawVals: vals, dil: 1, excluded: false} : null; }
      if (m === 'kinetics') { const conc = parseAssayCell(r[0], dc); return conc != null ? {conc, rawVals: vals, rawUnit: 'dA/min'} : null; }
      if (m === 'fractions') return {fracLabel: String(r[0] ?? `F${idx + 1}`), rawVals: vals};
      if (m === 'profile') return {group: 'pH', xLabel: String(r[0] ?? ''), xNum: parseAssayCell(r[0], dc), rawVals: vals};
      const v0 = parseAssayCell(r[0], dc);
      if (v0 == null && !vals.length) return null;
      return {stepRef: '', name: `Step ${idx + 1}`, rawVals: vals.length ? vals : [v0], rawUnit: 'dA/min'};
    }).filter(Boolean);
    return {mode: m, blanks: [], entries, skipped};
  }
  const hn = head.map(h => h.toLowerCase().replace(/\s+/g, ' ')), dataRows = hasHeader ? rows.slice(1) : rows;
  const col = re => hn.findIndex(h => re.test(h));
  const cRole = hasHeader ? col(/^(?:role|type|kind|well\s*type)$/) : -1;
  const cSeries = hasHeader ? col(/^(series|state|condition|variant|mutant|enzyme)$/) : -1;
  const cGroup = hasHeader ? col(/^(group|variable|factor)$/) : -1;
  /* a concentration column is often named after the substrate ("ONPG (mM)", "NAD+ (mM)", "ATP (µM)"): a first column whose header carries a molar
     unit counts as [S] (#2048) */
  const cConc0 = hasHeader ? col(/^(conc|standard|bsa|substrate|\[\s*s\s*\]|s\b|conc\s*\(|substrate\s*\()/i) : -1;
  const cConc = cConc0 >= 0 || !hasHeader ? cConc0 : /\(\s*[pnuµμm]?M\s*\)\s*$/.test(String(head[0] || '')) && !/prot|vol|dil|step|frac|group|time|min/i.test(String(head[0] || '')) ? 0 : -1;
  const cFrac = hasHeader ? col(/^(frac|fraction|well|tube|pos)/i) : -1;
  const cStep = hasHeader ? col(/^(step|sample|pool|stage|name|label)/i) : -1;
  const cDil = hasHeader ? col(/^(dil|dilution|\bdf\b)/i) : -1;
  const cVolSd = hasHeader ? col(/^(vol(?:ume)?\s*(?:sd|std|stdev|err)|v_?ml_?sd)/i) : -1;
  const cVol = hasHeader ? hn.findIndex((h, i) => i !== cVolSd && /^(vol|volume|v_?ml)/i.test(h)) : -1;
  const cProtSd = hasHeader ? col(/^(prot(?:ein)?\s*(?:conc\s*)?(?:sd|std|stdev|err)|conc\s*sd|mg\s*\/\s*ml\s*sd)/i) : -1;
  const cProtC = hasHeader ? hn.findIndex((h, i) => i !== cProtSd && /^(prot.*conc|mg\s*\/\s*ml|protein\s*\(mg\/ml\)|conc.*mg)/i.test(h)) : -1;
  /* total protein in mg, not a concentration: "Protein (mg/mL)" is the concentration column, never also the total (#2046) */
  const cProtM0 = hasHeader ? hn.findIndex((h, i) => i !== cProtSd && /^(total\s*prot|prot[^/]*\bmg\b(?!\s*\/)|protein\s*\(mg\))/i.test(h)) : -1, cProtM = cProtM0 === cProtC ? -1 : cProtM0;
  const cSd = hasHeader ? col(/^(sd|std|stdev|se|sem)$/i) : -1;
  const cUnit = hasHeader ? col(/^(unit|raw\s*unit|rate\s*unit)$/i) : -1;
  const cSa = hasHeader ? col(/^(?:sa\b|specific\s*activit|spec\.?\s*act)/i) : -1;
  const cYield = hasHeader ? col(/^(?:yield|recovery|step\s*yield)\b/i) : -1;
  const cFold = hasHeader ? col(/^(?:fold\b|purif(?:ication)?\s*fold|enrichment\b)/i) : -1;
  const cTotU = hasHeader ? col(/^(?:total\s*(?:u|units?|activit(?:y|ies))|activit(?:y|ies)\s*[\[(]\s*I?U\s*[\])]|units?\s*[\[(]\s*I?U\s*[\])])(?:\s*[\[(][^)\]]+[\])])?$/i) : -1;
  const cAct = hasHeader ? col(/^(?:(?:volumetric\s*)?(?:enzyme\s*)?activit(?:y|ies)(?:\s*[\[(][^)\]]+[\])])?|(?:rate|slope)\s*[\[(][^)\]]+[\])]|u\s*\/\s*ml|nkat\s*\/\s*ml)$/i) : -1;
  const skipColRe = /^(?:mean|avg|average|sd|std|stdev|std\.?\s*dev|se|sem|cv|%?\s*cv|rsd|time|t\s*\(|duration|elapsed|temp|temperature|ph)\b/i;
  if (hasHeader && dataRows.length >= 4 && /^(?:time(?:\s*[\[(][^)\]]+[\])])?|elapsed(?:\s*time)?(?:\s*[\[(][^)\]]+[\])])?|t\s*[\[(]\s*(?:s|sec|secs|second|seconds|min|mins|minute|minutes|h|hr|hrs|hour|hours)\s*[\])])$/i.test(head[0])) {
    const tH = String(head[0] || ''), tScale = /(?:[\[(]\s*|\b|_)(?:s|sec|secs|second|seconds)(?:\s*[\])]|$)/i.test(tH) ? 1/60 : /(?:[\[(]\s*|\b|_)(?:h|hr|hrs|hour|hours)(?:\s*[\])]|$)/i.test(tH) ? 60 : 1;
    const tCol = dataRows.map(r => parseAssayCell(r[0], dc)), tOk = tCol.filter(v => v != null);
    if (tOk.length >= 4 && Math.max(...tOk) > Math.min(...tOk)) {
      const blanks = [], rawCols = [], skipped = [], tcFit = pts => {
        pts.sort((a, b) => a.t - b.t); const N = pts.length, ts = pts.map(q => q.t), ys = pts.map(q => q.a);
        const span = Math.max(...ys) - Math.min(...ys), wMin = N >= 8 ? Math.max(4, Math.min(6, Math.round(N*0.2))) : Math.min(N, Math.max(3, N - 1));
        const fitWin = (lo, hi) => {
          const k = hi - lo + 1; let sx = 0, sy = 0; for (let u = lo; u <= hi; u++) { sx += ts[u]; sy += ys[u]; }
          const mx = sx/k, my = sy/k; let sxx = 0, sxy = 0, syy = 0;
          for (let u = lo; u <= hi; u++) { const dx = ts[u] - mx, dy = ys[u] - my; sxx += dx*dx; sxy += dx*dy; syy += dy*dy; }
          if (!(sxx > 0)) return null;
          const b1 = sxy/sxx, b0 = my - b1*mx; let ssr = 0;
          for (let u = lo; u <= hi; u++) { const d1 = ys[u] - (b0 + b1*ts[u]); ssr += d1*d1; }
          const r2 = syy > 0 ? 1 - ssr/syy : 1, se = k > 2 ? Math.sqrt(Math.max(0, ssr/((k - 2)*sxx))) : 0;
          const conv = span > 1e-9 ? Math.abs(ys[hi] - ys[lo])/span : 0;
          return {lo, hi, k, slope: b1, se, r2, conv, t0: ts[lo], t1: ts[hi]};
        };
        const d2 = []; for (let i = 1; i < N - 1; i++) d2.push(Math.abs(ys[i + 1] - 2*ys[i] + ys[i - 1])/Math.sqrt(6));
        d2.sort((a, b) => a - b); const noise = d2.length ? d2[d2.length >> 1] : 0;
        const tailN = Math.max(2, Math.min(Math.floor(N/3) || 2, Math.round(N*0.2)));
        let tailSum = 0; for (let i = N - tailN; i < N; i++) tailSum += ys[i];
        const yEnd = tailSum/tailN, excur = yEnd - ys[0], full = fitWin(0, N - 1);
        if (Math.abs(excur) <= Math.max(1e-9, 3*noise) && (!full || full.r2 < 0.25)) return full;
        const sgn = excur >= 0 ? 1 : -1, maxLag = N >= 8 ? Math.min(3, Math.max(1, Math.floor(N/12))) : 1;
        const snr = Math.abs(excur)/Math.max(noise, 1e-9), maxFrac = snr > 25 ? 0.35 : snr > 10 ? 0.65 : 1.15;
        const early = []; let bestEarly = null;
        for (let lo = 0; lo <= Math.min(maxLag, N - wMin); lo++) {
          for (let hi = lo + wMin - 1; hi < N; hi++) {
            const w = fitWin(lo, hi); if (!w || w.slope*sgn <= 0) continue;
            const frac = ((ys[hi] - ys[lo])*sgn)/Math.max(Math.abs(excur), 1e-9);
            if (!bestEarly || (w.r2 > bestEarly.r2 && frac <= 1.15)) bestEarly = w;
            if ((frac <= maxFrac && (w.r2 >= 0.985 || (snr <= 25 && w.r2 >= 0.90) || (snr <= 8 && hi === lo + wMin - 1 && lo === 0))) || (frac <= 0.85 && w.r2 >= 0.998)) early.push(w);
          }
        }
        if (early.length) {
          const pool = early.filter(w => w.r2 >= 0.99);
          const pick = pool.length ? pool : (early.some(w => w.r2 >= 0.97) ? early.filter(w => w.r2 >= 0.97) : early);
          pick.sort((a, b) => (a.lo - b.lo) || (Math.min(b.k, 22) - Math.min(a.k, 22)) || (Math.abs(b.slope) - Math.abs(a.slope)));
          return pick[0];
        }
        return bestEarly || full;
      };
      const maxC = Math.max(head.length, ...dataRows.map(r => r.length));
      for (let c = 1; c < maxC; c++) {
        const hdr = String(head[c] ?? '').trim() || `Well ${c}`, pts = [];
        dataRows.forEach((r, ri) => {
          const tv = tCol[ri]; if (tv == null) return;
          const rawC = clean(String(r[c] ?? '')), av = parseAssayCell(rawC, dc);
          if (av != null) pts.push({t: tv*tScale, a: av}); else if (rawC) skipped.push(rawC);
        });
        if (pts.length < 3) continue;
        const w = tcFit(pts); if (!w) continue;
        const sl = +w.slope.toPrecision(6), se = w.se > 0 ? +w.se.toPrecision(4) : null, maxA = Math.max(...pts.map(q => q.a));
        const note = `Initial rate from A vs time: ${sl}${se != null ? ` ± ${se}` : ''} dA/min (${fmt(w.t0, 2)}–${fmt(w.t1, 2)} min, n = ${w.k}, R² = ${fmt(w.r2, 4)}${maxA > 1.5 ? `; max A = ${fmt(maxA, 3)}` : ''})`;
        if (/^(?:blank|blk|buffer\s*blank|no\s*enz(?:yme)?)$/i.test(hdr)) blanks.push({val: sl, note: `${hdr}: ${note}`});
        else rawCols.push({hdr, sl, se, note});
      }
      if (rawCols.length || blanks.length) {
        const parseConcH = s => { const m = String(s || '').trim().match(/^(?:\[\s*s\s*\]\s*=?\s*)?([-+]?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?)\s*([pnuµμm]?M)(?=$|[\s_.,;:/()\[\]-]|rep)/i); if (!m) return null; const u = m[2].length === 1 ? 'M' : ({m:'mM', u:'uM', 'µ':'µM', 'μ':'µM', n:'nM', p:'pM'})[m[2][0].toLowerCase()] || 'mM'; return {conc: +m[1].replace(',', '.'), concUnit: u}; };
        const parsedCols = rawCols.map(x => ({x, ch: parseConcH(x.hdr)}));
        const isKin = parsedCols.filter(q => q.ch && q.ch.conc > 0).length >= 2 && parsedCols.every(q => !!q.ch);
        const outMode = isKin ? 'kinetics' : (modeHint || 'steps');
        const entries = [], kinMap = new Map();
        parsedCols.forEach(({x, ch}, idx) => {
          if (outMode === 'kinetics') {
            const conc = ch ? ch.conc : parseAssayCell(x.hdr, dc); if (conc == null) return;
            if (isKin && conc === 0) { blanks.push({val: x.sl, note: `${x.hdr}: ${x.note}`}); return; }
            const cUnit = ch ? ch.concUnit : 'mM', key = `${conc}|${cUnit}`;
            if (kinMap.has(key)) { const e0 = kinMap.get(key); e0.rawVals.push(x.sl); e0.rawSd = null; return; }
            const e = {conc, concUnit: cUnit, rawVals: [x.sl], rawSd: x.se, rawUnit: 'dA/min', dil: 1, series: '', rateNote: x.note};
            kinMap.set(key, e); entries.push(e); return;
          }
          if (outMode === 'fractions') { entries.push({fracLabel: x.hdr || `F${idx + 1}`, rawVals: [x.sl], rawSd: x.se, rawUnit: 'dA/min', dil: 1, volMl: null, excluded: false, rateNote: x.note}); return; }
          if (outMode === 'profile') { entries.push({group: 'pH', xLabel: x.hdr, xNum: parseAssayCell(x.hdr, dc), series: '', rawVals: [x.sl], rawSd: x.se, rawUnit: 'dA/min', rateNote: x.note}); return; }
          const gRun = ndGuessRun(x.hdr);
          entries.push({stepRef: gRun.id || (/^lysis|crude/i.test(x.hdr) ? 'lysis' : /^final/i.test(x.hdr) ? 'final' : ''), name: x.hdr, rawVals: [x.sl], rawSd: x.se, rawUnit: 'dA/min', dil: 1, volMl: null, protMgMl: null, protTotalMg: null, protSource: 'auto', rateNote: x.note});
        });
        return {mode: outMode, blanks, entries, skipped, skippedCols: [], sure: isKin};
      }
    }
  }
  const cConcStdUnit = cConc >= 0 ? stdConcUnitFromHeader(head[cConc]) : null;
  const cRoleHasStd = cRole >= 0 && dataRows.some(r => /^(?:std|standard|cal(?:ibrant)?)$/i.test(String(r[cRole] || '').trim()));
  const lblColTry = cStep >= 0 ? cStep : (cFrac >= 0 ? cFrac : (cRole === 0 ? -1 : 0));
  const lblParsedStds = lblColTry >= 0 && cConc < 0 ? dataRows.map(r => {
    const s = String(r[lblColTry] || '').trim();
    if (!s || /^(?:blank|blk|buffer\s*blank|no\s*enz(?:yme)?)$/i.test(s)) return null;
    const isPref = /^(?:std|standard|bsa|cal(?:ibrant)?)\b/i.test(s);
    const pc = parseStdConc(s, isPref);
    return pc ? {pc, isPref} : null;
  }).filter(Boolean) : [];
  const lblDistinctStds = new Set(lblParsedStds.map(x => `${x.pc.conc}|${x.pc.concUnit}`)).size;
  const lblHasSamples = lblColTry >= 0 && dataRows.some(r => {
    const s = String(r[lblColTry] || '').trim();
    return s && !/^(?:blank|blk|buffer\s*blank|no\s*enz(?:yme)?)$/i.test(s) && !parseStdConc(s, /^(?:std|standard|bsa|cal(?:ibrant)?)\b/i.test(s));
  });
  const concIsMassStd = cConc >= 0 && assayIsMassConcUnit(cConcStdUnit) && cVol < 0 && cTotU < 0 && cSa < 0 && cYield < 0 && cFold < 0;
  const isStdTable = !modeHint && (cRoleHasStd || concIsMassStd || (lblDistinctStds >= 2 && (lblParsedStds.some(x => assayIsMassConcUnit(x.pc.concUnit)) || lblHasSamples)));
  const mode = modeHint || (isStdTable ? 'standard' : cConc >= 0 ? 'kinetics' : cFrac >= 0 ? 'fractions' : cGroup >= 0 ? 'profile' : 'steps'), sConcUnit = (cConc >= 0 && concUnitFromHeader(head[cConc])) || 'mM';
  const cLabel = mode === 'fractions' ? (cFrac >= 0 ? cFrac : cStep >= 0 ? cStep : 0)
    : mode === 'kinetics' ? (cConc >= 0 ? cConc : 0)
    : mode === 'standard' ? (cStep >= 0 ? cStep : cFrac >= 0 ? cFrac : (cRole === 0 ? -1 : 0))
    : (cStep >= 0 ? cStep : cFrac >= 0 ? cFrac : 0);
  const metaCols = new Set([cRole, cSeries, cGroup, cConc, cFrac, cStep, cDil, cVol, cVolSd, cProtC, cProtSd, cProtM, (mode === 'profile' || mode === 'standard') ? cSd : -1, cUnit, cSa, cYield, cFold, cLabel].filter(i => i >= 0));
  const maxCols = Math.max(head.length, ...dataRows.map(r => r.length));
  const repCols = [], skippedCols = [];
  if (cAct >= 0) {
    repCols.push(cAct);
    if (cTotU >= 0 && cTotU !== cAct && !metaCols.has(cTotU)) skippedCols.push(head[cTotU] || `Col ${cTotU + 1}`);
  } else if (cTotU >= 0) {
    repCols.push(cTotU);
  }
  for (let c = 0; c < maxCols; c++) {
    if (metaCols.has(c) || c === cAct || c === cTotU) continue;
    const h = String(head[c] ?? '').trim();
    if (hasHeader && skipColRe.test(h)) { skippedCols.push(h); continue; }
    if (hasHeader && /^(?:sa\b|specific\s*activit|spec\.?\s*act|yield|recovery|step\s*yield|fold\b|purif(?:ication)?\s*fold|enrichment)\b/i.test(h)) { skippedCols.push(h); continue; }
    if (!repCols.length || (cAct < 0 && cTotU < 0)) {
      if (dataRows.some(r => parseAssayCell(r[c], dc) != null || /^(?:ovrflw|overflow|masked|[<>])/i.test(clean(String(r[c] ?? ''))))) repCols.push(c);
    }
  }
  const hdrUnit = repCols.map(c => hasHeader ? rateUnitFromHeader(head[c]) : null).find(Boolean) || (cTotU >= 0 && cAct < 0 ? 'U' : null);
  const blanks = [], entries = [], kinMap = new Map(), stdMap = new Map(), smpMap = new Map(), skipped = [];
  const stdUnitDef = cConcStdUnit || (lblParsedStds.find(x => x.pc.concUnit)?.pc.concUnit) || 'mg/mL';
  dataRows.forEach((r, idx) => {
    const lab = cLabel >= 0 ? String(r[cLabel] ?? '').trim() : '';
    const roleCell = cRole >= 0 ? String(r[cRole] ?? '').trim() : '';
    const vals = repCols.map(c => parseAssayCell(r[c], dc)).filter(v => v != null);
    repCols.forEach(c => { const v = clean(String(r[c] ?? '')); if (v && parseAssayCell(v, dc) == null) skipped.push(v); }); /* OVRFLW, >3.5, n.d.: counted for the import summary (#2251) */
    if (/^(?:blank|blk|buffer\s*blank|no\s*enz(?:yme)?)$/i.test(lab) || (cRole >= 0 && /^(?:blank|blk|buffer\s*blank|no\s*enz(?:yme)?|b)$/i.test(roleCell))) {
      vals.forEach(v => blanks.push({val: v, note: lab || roleCell}));
      return;
    }
    const dil = cDil >= 0 ? parseAssayCell(r[cDil], dc) : null;
    const volMl = cVol >= 0 ? parseAssayCell(r[cVol], dc) : null;
    const rawUnit = cUnit >= 0 && r[cUnit] ? String(r[cUnit]).trim() : (hdrUnit || 'dA/min');
    if (mode === 'standard') {
      const cVal = cConc >= 0 ? parseAssayCell(r[cConc], dc) : null;
      const pc = parseStdConc(lab, /^(?:std|standard|bsa|cal(?:ibrant)?)\b/i.test(lab));
      const isStdRow = cRole >= 0 ? /^(?:std|standard|cal(?:ibrant)?)$/i.test(roleCell) : (cVal != null || pc != null);
      const sdVal = cSd >= 0 ? parseAssayCell(r[cSd], dc) : null;
      if (isStdRow) {
        const concRaw = cVal != null ? cVal : (pc ? pc.conc : null);
        if (concRaw == null || !vals.length) return;
        const uRaw = (pc && pc.concUnit) || stdUnitDef;
        const f = assayConcUnitFactor(uRaw, stdUnitDef);
        const conc = f != null ? +(concRaw * f).toPrecision(12) : concRaw;
        const uUse = f != null ? stdUnitDef : uRaw;
        const key = `${conc}|${uUse}`;
        if (stdMap.has(key)) stdMap.get(key).rawVals.push(...vals);
        else { const e = {role: 'standard', name: lab || `${fmtAuto(conc)} ${uUse}`, conc, concUnit: uUse, rawVals: vals, rawSd: sdVal, dil: 1, excluded: false}; stdMap.set(key, e); entries.push(e); }
        return;
      }
      if (!lab && !vals.length) return;
      const sName = lab || `Sample ${smpMap.size + 1}`, sDil = dil ?? 1, key = `${sName}|${sDil}`;
      if (smpMap.has(key)) smpMap.get(key).rawVals.push(...vals);
      else {
        const gRun = ndGuessRun(sName);
        const stepRef = gRun.id || (/(?:^|\b)(?:lysis|lysate|crude)\b/i.test(sName) ? 'lysis' : /(?:^|\b)final\b/i.test(sName) ? 'final' : '');
        const e = {role: 'sample', name: sName, stepRef, rawVals: vals, rawSd: sdVal, dil: sDil, excluded: false};
        smpMap.set(key, e); entries.push(e);
      }
      return;
    }
    if (mode === 'kinetics') {
      const conc = parseAssayCell(r[cConc >= 0 ? cConc : cLabel], dc); if (conc == null) return;
      const series = cSeries >= 0 ? String(r[cSeries] || '').trim() : '';
      const key = `${conc}|${series}|${dil ?? ''}|${rawUnit}`;
      if (kinMap.has(key)) { kinMap.get(key).rawVals.push(...vals); }
      else { const e = {conc, concUnit: sConcUnit, rawVals: vals, rawUnit, dil: dil ?? 1, series}; kinMap.set(key, e); entries.push(e); }
      return;
    }
    if (mode === 'fractions') {
      if (!lab && !vals.length) return;
      entries.push({fracLabel: lab || `F${idx + 1}`, rawVals: vals, rawUnit, dil: dil ?? 1, volMl, excluded: false});
      return;
    }
    if (mode === 'profile') {
      if (!lab && !vals.length) return;
      entries.push({group: cGroup >= 0 && r[cGroup] ? r[cGroup] : 'pH', xLabel: lab, xNum: parseAssayCell(lab, dc), series: cSeries >= 0 ? String(r[cSeries] || '').trim() : '', rawVals: vals, rawSd: cSd >= 0 ? parseAssayCell(r[cSd], dc) : null, rawUnit, dil: dil ?? 1});
      return;
    }
    if (!lab && !vals.length) return;
    const gRun = ndGuessRun(lab);
    const rSa = cSa >= 0 ? parseAssayCell(r[cSa], dc) : null;
    const rYield = cYield >= 0 ? parseAssayCell(String(r[cYield] ?? '').replace(/%\s*$/, ''), dc) : null;
    const rFold = cFold >= 0 ? parseAssayCell(String(r[cFold] ?? '').replace(/[×x]\s*$/i, ''), dc) : null;
    const entry = {
      stepRef: gRun.id || (/(?:^|\b)(?:lysis|lysate|crude)\b/i.test(lab) ? 'lysis' : /(?:^|\b)final\b/i.test(lab) ? 'final' : ''),
      name: lab || `Step ${idx + 1}`,
      rawVals: vals,
      rawUnit,
      dil: dil ?? 1,
      volMl,
      volSd: cVolSd >= 0 ? parseAssayCell(r[cVolSd], dc) : null,
      protMgMl: cProtC >= 0 ? parseAssayCell(r[cProtC], dc) : null,
      protSd: cProtSd >= 0 ? parseAssayCell(r[cProtSd], dc) : null,
      protTotalMg: cProtM >= 0 ? parseAssayCell(r[cProtM], dc) : null,
      protSource: (cProtC >= 0 || cProtM >= 0) ? 'bradford' : 'auto'
    };
    if (rSa != null) entry.reportedSa = rSa;
    if (rYield != null) entry.reportedYield = rYield;
    if (rFold != null) entry.reportedFold = rFold;
    entries.push(entry);
  });
  if (mode === 'standard') {
    const stds = entries.filter(e => e.role === 'standard').sort((u, v) => u.conc - v.conc);
    const smps = entries.filter(e => e.role !== 'standard');
    return {mode: 'standard', blanks, entries: stds.concat(smps), standard: {model: 'linear', concUnit: stdUnitDef}, skipped, skippedCols, sure: isStdTable || modeHint === 'standard'};
  }
  /* sure: the header itself names the mode (a substrate, fraction, group or step column), so an import into an assay of another mode starts a new one (#2235) */
  return {mode, blanks, entries, skipped, skippedCols, sure: hasHeader && [cConc, cFrac, cGroup, cStep].some(i => i >= 0)};
}
/* Cited molar extinction coefficients (mM^-1 cm^-1): NADH/NADPH 6.22 at 340 nm (Horecker & Kornberg 1948, J. Biol. Chem. 175:385),
   pNP pH >= 9 18.5 at 405 nm (Bessey, Lowry & Brock 1946, J. Biol. Chem. 164:321; Bowers & McComb 1966, Clin. Chem. 12:70),
   TNB2- / DTNB pH 7.3-8.0 14.15 at 412 nm (Riddles, Blakeley & Zerner 1979, Anal. Biochem. 94:75),
   ABTS.+ 36.0 at 420 nm (Childs & Bardsley 1975, Biochem. J. 145:93),
   DCPIP pH 7.0 20.6 at 600 nm (Armstrong 1964, Biochim. Biophys. Acta 86:194) */
const ASSAY_EPS_PRESETS = [
  {id: 'nadh', label: 'NADH / NADPH (340 nm, ε = 6.22)', wl: 340, eps: 6.22},
  {id: 'pnp', label: 'p-Nitrophenol / pNP, pH ≥ 9 (405 nm, ε = 18.5)', wl: 405, eps: 18.5},
  {id: 'tnb', label: 'TNB²⁻ / DTNB, pH 7.3–8.0 (412 nm, ε = 14.15)', wl: 412, eps: 14.15},
  {id: 'abts', label: 'ABTS•⁺ (420 nm, ε = 36.0)', wl: 420, eps: 36.0},
  {id: 'dcip', label: 'DCPIP, pH 7.0 (600 nm, ε = 20.6)', wl: 600, eps: 20.6}
];
const ASSAY_PATH_PRESETS = [
  {id: 'cuvette', label: '1 cm cuvette (1.0 cm)', path: 1},
  {id: '96well', label: '96-well plate (200 µL, 0.56 cm)', path: 0.56},
  {id: '384well', label: '384-well plate (50 µL, 0.45 cm)', path: 0.45}
];
const assayEpsPresetId = p => { const wl = p && +p.wavelengthNm, ep = p && p.eps_mM; if (!(wl > 0) || ep == null || ep === '' || !(+ep > 0)) return ''; const m = ASSAY_EPS_PRESETS.find(x => x.wl === wl && Math.abs(+ep - x.eps) < 1e-6); return m ? m.id : ''; };
const assayPathPresetId = p => { if (!p || p.pathCm === '' || p.pathCm == null) return ''; const v = +p.pathCm; if (!(v > 0)) return ''; const m = ASSAY_PATH_PRESETS.find(x => Math.abs(v - x.path) < 1e-6); return m ? m.id : ''; };
$('#assayCalcList').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.ap === 'wavelengthNm' || t.dataset.ap === 'eps_mM') {
    const card = t.closest('.assay-card'), sel = card && card.querySelector('[data-eps-preset]'); if (!sel) return;
    const wl = (card.querySelector('[data-ap="wavelengthNm"]') || {}).value, ep = (card.querySelector('[data-ap="eps_mM"]') || {}).value;
    sel.value = assayEpsPresetId({wavelengthNm: wl === '' ? null : +wl, eps_mM: ep === '' ? null : +ep});
  } else if (t.dataset.ap === 'pathCm') {
    const card = t.closest('.assay-card'), sel = card && card.querySelector('[data-path-preset]');
    if (sel) sel.value = assayPathPresetId({pathCm: t.value === '' ? null : +t.value});
  }
});
const assayProtoOpen = new Set(), assayBlankOpen = new Set(), assayMoreCols = new Map();
let activeAssayId = '';
/* two-sided 95% Student t critical value for df degrees of freedom (exact table to 30, then 1.96 + 2.5/df) */
function tCrit95(df){ const T = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042]; return !(df >= 1) ? null : df <= 30 ? T[Math.floor(df)] : 1.96 + 2.5/df; }
/* a rate or its SD below 0.1 keeps three significant figures: two decimals show typical ΔA/min rates (0.001–0.05) as 0.00 (#2247). Display only */
const assayRateTxt = v => v != null && isFinite(v) && v !== 0 && Math.abs(v) < 0.1 ? String(+(+v).toPrecision(3)) : fmt(v, 2);
function fitSummaryHtml(f, a, fits, sName){
  if (fits) return fits.map(s => `<div class="af-series"><b>${esc(s.name)}</b> ${s.fit ? fitSummaryHtml(s.fit, a, null, s.name) : `<div class="assay-fit ${s.why ? 'warnc' : 'muted'}">${esc(s.why || 'Insufficient points for fit')}</div>`}</div>`).join('');
  if (!f) { const why = a && assayFitWhy.get(a); return why ? `<div class="assay-fit"><span class="af-warn warnc">${esc(why)}</span></div>` : `<div class="assay-fit muted">Insufficient points for fit</div>`; }
  const kLbl = f.model === 'hill' ? 'K₀.₅' : 'Km';
  const fmtFit = (v, d) => v != null && isFinite(v) && v !== 0 && Math.abs(v) < Math.pow(10, 1 - d) ? (Math.abs(v) < 1e-4 ? (+v).toExponential(2) : String(+(+v).toPrecision(3))) : fmt(v, d);
  const df = f.n - f.p, t = tCrit95(df);
  const ciTxt = (v, se, dec) => t != null && v != null && se != null && isFinite(se) ? ` (95% CI ${fmtFit(Math.max(0, v - t*se), dec)}–${fmtFit(v + t*se, dec)})` : '';
  const kcatTxt = v => Math.abs(v) < 0.1 ? String(+(+v).toPrecision(3)) : fmt(v, 2);
  if (f.model === 'ic50') return `<div class="assay-fit" data-model="ic50"><span class="af-top">Top ${fmtFit(f.Top, 4)}</span> <span class="af-bottom">Bottom ${fmtFit(f.Bottom, 4)}</span> <span class="af-ic50">IC50 ${fmtFit(f.IC50, 6)}${f.seIC50 != null ? ` ± ${fmtFit(f.seIC50, 6)}` : ''}${f.sUnit ? ` ${esc(concUnitTxt(f.sUnit))}` : ''}${ciTxt(f.IC50, f.seIC50, 6)}</span> <span class="af-hill">Hill slope ${fmtFit(f.hillSlope, 4)}</span>` +
    (f.chengPrusoffKi != null ? ` <span class="af-cpki">Cheng-Prusoff Ki ${fmtFit(f.chengPrusoffKi, 6)}${f.sUnit ? ` ${esc(concUnitTxt(f.sUnit))}` : ''}</span>` : '') + ` <span class="af-r2">R2 ${f.r2 != null ? fmt(f.r2, 5) : 'n.d.'}</span> <span class="af-rmse">RMSE ${f.rmse != null ? fmt(f.rmse, 3) : 'n.d.'}</span>` + (f.warn ? ` <span class="af-warn warnc">${esc(f.warn)}</span>` : '') + `</div>`;
  const kcatCiTxt = t != null && f.kcat != null && f.seKcat != null && isFinite(f.seKcat) ? ` (95% CI ${kcatTxt(Math.max(0, f.kcat - t*f.seKcat))}–${kcatTxt(f.kcat + t*f.seKcat)})` : '';
  let dAiccHtml = '';
  if (a && !['compInhib', 'noncompInhib', 'mixedInhib', 'ic50'].includes(f.model) && f.aicc != null && isFinite(f.aicc)) {
    const prevWhy = assayFitWhy.get(a);
    const modOpts = [['mm', 'MM'], ['hill', 'Hill'], ['subInhib', 'Sub-inhib']].map(([m, lbl]) => {
      const mf = m === f.model ? f : fitAssayKinetics(a, sName ? {series: sName, model: m} : {model: m});
      return mf && mf.aicc != null && isFinite(mf.aicc) ? {m, lbl, aicc: mf.aicc} : null;
    }).filter(Boolean);
    if (prevWhy) assayFitWhy.set(a, prevWhy); else assayFitWhy.delete(a);
    if (modOpts.length >= 2) {
      const minAicc = Math.min(...modOpts.map(x => x.aicc));
      dAiccHtml = ` <span class="af-daicc">ΔAICc: ${modOpts.map(x => `${x.lbl} ${fmt(x.aicc - minAicc, 2)}`).join(', ')}</span>`;
    }
  }
  return `<div class="assay-fit" data-model="${esc(f.model)}"><span class="af-vmax">Vmax ${fmtFit(f.Vmax, 4)}${f.seVmax != null ? ` ± ${fmtFit(f.seVmax, 4)}` : ''}${f.vUnit ? ` ${esc(String(f.vUnit).replace(/^u(?=M)/, 'µ'))}` : ''}${ciTxt(f.Vmax, f.seVmax, 4)}</span> <span class="af-km">${kLbl} ${fmtFit(f.Km, 6)}${f.seKm != null ? ` ± ${fmtFit(f.seKm, 6)}` : ''}${f.sUnit ? ` ${esc(concUnitTxt(f.sUnit))}` : ''}${ciTxt(f.Km, f.seKm, 6)}</span>` +
    (f.hillN != null ? ` <span class="af-hill">n ${fmt(f.hillN, 4)}${f.seHillN != null ? ` ± ${fmt(f.seHillN, 4)}` : ''}${ciTxt(f.hillN, f.seHillN, 4)}</span>` : '') +
    (f.kiOut ? ` <span class="af-ki muted">no substrate inhibition detected in range (Ki > max [S])</span>` : f.Ki != null ? ` <span class="af-ki">Ki ${fmtFit(f.Ki, 4)}${f.seKi != null ? ` ± ${fmtFit(f.seKi, 4)}` : ''}${f.sUnit ? ` ${esc(concUnitTxt(f.sUnit))}` : ''}${ciTxt(f.Ki, f.seKi, 4)}</span>` : '') +
    /* a slow enzyme keeps its digits: two decimals hide kcat 0.004 as 0.00 (#2049) */
    (f.kcat != null ? ` <span class="af-kcat">kcat ${kcatTxt(f.kcat)} s⁻¹${f.seKcat != null ? ` (± ${String(+(+f.seKcat).toPrecision(2))})` : ''}${kcatCiTxt}</span>` : '') +
    (f.kcatKm != null ? ` <span class="af-kcatkm">kcat/Km ${fmtKcatKm(f.kcatKm)}${f.seKcatKm != null ? ` ± ${fmtKcatKm(f.seKcatKm)}` : ''} M⁻¹ s⁻¹</span>` : '') +
    ` <span class="af-r2">R² ${f.r2 != null ? fmt(f.r2, 5) : 'n.d.'}</span> <span class="af-rmse">RMSE ${f.rmse != null ? fmt(f.rmse, 3) : 'n.d.'}</span>` +
    (f.aicc != null ? ` <span class="af-aicc">AICc ${fmt(f.aicc, 2)}</span>${dAiccHtml}` : '') +
    (f.warn ? ` <span class="af-warn warnc">${esc(f.warn)}</span>` : '') + `</div>`;
}
const assayEntryLabel = (a, mode, e, i) => mode === 'kinetics' ? (e.conc != null ? `[S] ${e.conc} ${concUnitTxt(assayConcUnit(a))}` : `Row ${i + 1}`) : mode === 'fractions' ? (String(e.fracLabel || '').trim() || `Fraction ${i + 1}`) : (String(e.xLabel || '').trim() || `Row ${i + 1}`);
const assayPlatePathWarn = a => (a && a._plateWells && !a._pathTouched && (!a.protocol || a.protocol.pathCm == null || +a.protocol.pathCm === 1) && !(a.optics && +a.optics.pathCm > 0 && +a.optics.pathCm !== 1))
  ? `Imported ${a._plateWells}-well plate grid uses default 1 cm path length — select a plate preset or enter the well path length in STRENDA Assay Protocol.` : '';
const assayEntryWarnsHtml = (a, mode, entries) => {
  const pw = assayPlatePathWarn(a);
  const items = (pw ? [`<li class="warnc">${esc(pw)}</li>`] : []).concat(entries.flatMap(({entry: e, rate: r}, i) => (r && r.warnings || []).map(w => `<li class="warnc">${esc(assayEntryLabel(a, mode, e, i))}: ${esc(w)}</li>`)));
  return items.length ? `<ul class="assay-warns">${items.join('')}</ul>` : '';
};
const assayStepWarnsHtml = (a, rows) => {
  const pw = assayPlatePathWarn(a);
  const items = (pw ? [`<li class="warnc">${esc(pw)}</li>`] : []).concat(rows.flatMap(r => r.warnings.map(w => `<li class="warnc">${esc(r.label)}: ${esc(w)}</li>`)));
  return items.length ? `<ul class="assay-warns">${items.join('')}</ul>` : '';
};
const stdCoeffTxt = v => v == null || !isFinite(v) ? '0' : v === 0 ? '0' : (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5) ? v.toExponential(3) : String(+(+v).toPrecision(4));
const stdEqTxt = f => {
  if (!f) return '';
  const term = (v, suffix, first) => {
    const absV = Math.abs(v), txt = stdCoeffTxt(absV) + suffix;
    return first ? (v < 0 ? `-${txt}` : txt) : (v < 0 ? ` − ${txt}` : ` + ${txt}`);
  };
  if (f.model === 'quadratic') return `y = ${term(f.quad, 'x²', true)}${term(f.slope, 'x', false)}${term(f.intercept, '', false)}`;
  return `y = ${term(f.slope, 'x', true)}${term(f.intercept, '', false)}`;
};
function stdFitSummaryHtml(std){
  if (!std || !std.fit) {
    const need = std && std.model === 'quadratic' ? 3 : 2;
    return `<div class="assay-fit muted">Insufficient standards for ${std && std.model === 'quadratic' ? 'quadratic' : 'linear'} fit (need at least ${need} distinct concentrations)</div>`;
  }
  const f = std.fit;
  return `<div class="assay-fit" data-model="${esc(f.model)}"><span class="af-eq">${esc(stdEqTxt(f))}</span>` +
    ` <span class="af-r2">R² ${f.r2 != null ? fmt(f.r2, 5) : 'n.d.'}</span>` +
    (f.rmse != null ? ` <span class="af-rmse">RMSE ${stdCoeffTxt(f.rmse)}</span>` : '') +
    ` <span class="af-range">Range ${esc(fmtAuto(f.xMin))}–${esc(fmtAuto(f.xMax))} ${esc(std.concUnit)}</span>` +
    ` <span class="af-n">n = ${f.n} (${f.nStd} stds)</span>` +
    (f.warnings && f.warnings.length ? ` <span class="af-warn warnc">${esc(f.warnings.join(' '))}</span>` : '') + `</div>`;
}
const stdWarnsHtml = std => std && std.warnings && std.warnings.length ? `<ul class="assay-warns">${std.warnings.map(w => `<li class="warnc">${esc(w)}</li>`).join('')}</ul>` : '';
function assayStepRefOptions(sel){
  const curRef = String(sel || '').trim(), opts = [['', '(unlinked)'], ['lysis', 'Lysis (Clarified lysate)']];
  runs.forEach(r => {
    opts.push([r.id, shortRunName(r)]);
    if (prep.btw && prep.btw[r.id]) opts.push(['btw:' + r.id, `${ncObj(r).name} after ${shortRunName(r)}`]);
  });
  (prep.manual || []).forEach(m => opts.push(['man:' + m.id, String(m.name || '').trim() || manDefName(m) || m.id]));
  opts.push(['final', 'Final sample']);
  if (curRef && !opts.some(([v]) => v === curRef)) opts.push([curRef, curRef]);
  return opts.map(([v, l]) => `<option value="${esc(v)}"${v === curRef ? ' selected' : ''}>${esc(l)}</option>`).join('');
}
function applyStandardConcToSteps(a){
  if (!a || a.mode !== 'standard') return 0;
  const std = assayStandardCalc(a);
  if (!std || !std.fit) { toast('Fit a standard curve first'); return 0; }
  const toMgMl = assayConcUnitFactor(std.concUnit, 'mg/mL');
  if (toMgMl == null) { toast(`Cannot apply ${std.concUnit} as mg/mL (use a mass-concentration unit such as mg/mL or µg/mL)`); return 0; }
  const linked = std.samples.filter(s => !s.excluded && s.stepRef && s.conc != null && isFinite(s.conc) && s.conc > 0);
  if (!linked.length) { toast('Link at least one sample row to a purification step first'); return 0; }
  if (typeof pushUndo === 'function') { const snap = () => ({prep: JSON.stringify(prep), pools: runs.map(r => [r.id, Object.prototype.hasOwnProperty.call(r, 'poolConc'), r.poolConc]), assays: snapAssayState()}), restore = s => { Object.keys(prep).forEach(k => delete prep[k]); Object.assign(prep, JSON.parse(s.prep)); s.pools.forEach(([id, has, v]) => { const r = runs.find(x => x.id === id); if (!r) return; if (has) r.poolConc = v; else delete r.poolConc; }); applyAssaySnap(s.assays); syncControls(); renderList(); render(); if (PROJ) queueSave(); }, prev = snap(); pushUndo({label: 'apply standard concentrations', now: () => { const curS = snap(); return () => restore(curS); }, fn: () => restore(prev)}); }
  const applied = [];
  const normRef = ref => String(ref || '').trim().replace(/^run:/i, '');
  linked.forEach(s => {
    const mgMl = s.conc * toMgMl, mgMlSd = s.concSd != null && isFinite(s.concSd) ? s.concSd * toMgMl : null;
    const valNum = +mgMl.toPrecision(4), valStr = String(valNum), sdNum = mgMlSd != null ? +mgMlSd.toPrecision(3) : null;
    const ref = s.stepRef, nRef = normRef(ref);
    let label = '';
    if (ref === 'final') {
      prep.finConc = valStr; label = 'Final sample';
    } else if (ref === 'lysis') {
      prep.lysConc = valStr; if (sdNum != null) prep.lysConcSd = String(sdNum); else delete prep.lysConcSd;
      label = 'Lysis';
    } else if (/^(?:man:)?m\d+$/i.test(ref)) {
      const mid = ref.replace(/^man:/i, ''), m = (prep.manual || []).find(x => x && x.id === mid);
      if (m) { m.conc = valStr; label = String(m.name || '').trim() || manDefName(m) || m.id; }
    } else if (ref.startsWith('btw:') || ref.startsWith('nc:')) {
      const rid = ref.slice(ref.indexOf(':') + 1), r = runs.find(x => x.id === rid);
      if (r) { prep.btw = prep.btw || {}; prep.btw[rid] = Object.assign({how: 'conc'}, prep.btw[rid], {conc: valStr}); label = `${ncObj(r).name} after ${shortRunName(r)}`; }
    } else {
      const r = runs.find(x => x.id === nRef);
      if (r) {
        if (prep.btw && prep.btw[r.id]) prep.btw[r.id].conc = valStr;
        else r.poolConc = valStr;
        label = shortRunName(r);
      }
    }
    if (label) {
      applied.push(`${label} (${valStr} mg/mL)`);
      assays.forEach(other => {
        if (!other || other === a || (other.mode && other.mode !== 'steps')) return;
        (other.entries || []).forEach(ent => {
          if (!ent || ent.excluded || ent.protSource === 'none') return;
          if (normRef(ent.stepRef || ent.stepId || ent.runId) !== nRef) return;
          if (ent.protMgMl == null || ent.protMgMl === '' || ent.protSource === 'standard' || ent.protSource === 'bradford') {
            ent.protMgMl = valNum; if (sdNum != null) ent.protSd = sdNum; ent.protSource = 'standard';
          }
        });
      });
    }
  });
  if (!applied.length) { toast('No matching purification step found for the linked samples'); return 0; }
  syncControls(); renderList(); render(); if (PROJ) queueSave();
  toast(`Applied mg/mL to ${applied.length} step${applied.length === 1 ? '' : 's'}: ${applied.join(', ')}`);
  return applied.length;
}
function updateAssayLive(card, a, skipDerived){
  if (!skipDerived) syncAssayDerived();
  if (!card || !a) return;
  const c = assayCalc(a); if (!c) return;
  if (c.mode === 'standard') {
    const std = c.standard;
    const fb = card.querySelector('.assay-fit-wrap'); if (fb) fb.innerHTML = stdFitSummaryHtml(std);
    std.standards.forEach(r => {
      const tr = card.querySelector(`tr[data-entry-idx="${r.index}"]`); if (!tr) return;
      const nEl = tr.querySelector('.as-net'), sEl = tr.querySelector('.as-net-sd');
      if (nEl) nEl.textContent = r.netMean != null ? assayRateTxt(r.netMean) : 'n.d.';
      if (sEl) sEl.textContent = r.netSd != null ? assayRateTxt(r.netSd) : '';
    });
    std.samples.forEach(s => {
      const tr = card.querySelector(`tr[data-entry-idx="${s.index}"]`); if (!tr) return;
      const hasWarn = s.outOfRange || s.warnings.length > 0;
      tr.classList.toggle('warnc', !s.excluded && hasWarn);
      tr.title = s.warnings.join('; ');
      const nEl = tr.querySelector('.as-net'), cEl = tr.querySelector('.as-conc'), sdEl = tr.querySelector('.as-conc-sd'), stEl = tr.querySelector('.as-status');
      if (nEl) nEl.textContent = s.netMean != null ? assayRateTxt(s.netMean) : 'n.d.';
      if (cEl) { cEl.textContent = s.conc != null ? assayRateTxt(s.conc) : 'n.d.'; cEl.title = s.conc != null && s.concSd != null ? `${assayRateTxt(s.conc)} ± ${assayRateTxt(s.concSd)} ${std.concUnit}` : ''; }
      if (sdEl) sdEl.textContent = s.concSd != null ? assayRateTxt(s.concSd) : '';
      if (stEl) { stEl.textContent = s.rangeStatus || ''; stEl.classList.toggle('warnc', !!s.outOfRange); }
    });
    const wBox = card.querySelector('.assay-warns-wrap'); if (wBox) wBox.innerHTML = stdWarnsHtml(std);
    return;
  }
  if (c.mode === 'kinetics') {
    const fb = card.querySelector('.assay-fit-wrap'); if (fb) fb.innerHTML = fitSummaryHtml(c.fit, a, c.fits);
    c.entries.forEach(({rate: r}, i) => {
      const tr = card.querySelector(`tr[data-entry-idx="${i}"]`); if (!tr) return;
      const ws = (r && r.warnings) || [];
      tr.classList.toggle('warnc', ws.length > 0);
      tr.title = ws.join('; ');
      const vEl = tr.querySelector('.ar-val'), sEl = tr.querySelector('.ar-sd');
      if (vEl) vEl.textContent = r ? (r.uPerMl != null ? `${assayRateTxt(r.uPerMl)} U/mL` : `${assayRateTxt(r.rate)} ${r.rawUnit}`) : 'n.d.';
      if (sEl) sEl.textContent = r && (r.sdUPerMl ?? r.sdRate) != null ? assayRateTxt(r.sdUPerMl ?? r.sdRate) : '';
    });
    const wBox = card.querySelector('.assay-warns-wrap'); if (wBox) wBox.innerHTML = assayEntryWarnsHtml(a, c.mode, c.entries);
    return;
  }
  if (c.mode === 'fractions' || c.mode === 'profile') {
    const linkedRun = a.runId ? runs.find(r => r.id === a.runId) : null, badFracs = [];
    c.entries.forEach(({entry: e, rate: r}, i) => {
      const tr = card.querySelector(`tr[data-entry-idx="${i}"]`); if (!tr) return;
      tr.dataset.entryLabel = String(e.fracLabel ?? e.xLabel ?? '');
      const rowWarns = [];
      if (c.mode === 'fractions') {
        const fm = assayFracMatch(linkedRun, e), bad = !!(linkedRun && Array.isArray(linkedRun.fracs) && linkedRun.fracs.length && !fm.matched);
        if (bad) { rowWarns.push('Fraction label does not match run fractions'); badFracs.push(String(e.fracLabel || '').trim() || `row ${i + 1}`); }
      }
      if (r && r.warnings && r.warnings.length) rowWarns.push(...r.warnings);
      tr.classList.toggle('warnc', rowWarns.length > 0);
      tr.title = rowWarns.join('; ');
      const vEl = tr.querySelector('.ar-val'), sEl = tr.querySelector('.ar-sd');
      if (vEl) vEl.textContent = r ? (r.uPerMl != null ? `${assayRateTxt(r.uPerMl)} U/mL` : `${assayRateTxt(r.rate)} ${r.rawUnit}`) : 'n.d.';
      if (sEl) sEl.textContent = r && (r.sdUPerMl ?? r.sdRate) != null ? assayRateTxt(r.sdUPerMl ?? r.sdRate) : '';
    });
    if (c.mode === 'fractions') { const fw = card.querySelector('.assay-frac-warns'); if (fw) { fw.textContent = badFracs.length ? `Unmatched fraction labels: ${badFracs.join(', ')}` : ''; fw.hidden = !badFracs.length; } }
    const wBox = card.querySelector('.assay-warns-wrap'); if (wBox) wBox.innerHTML = assayEntryWarnsHtml(a, c.mode, c.entries);
    return;
  }
  const rows = c.steps || [];
  rows.forEach((r, i) => {
    const tr = card.querySelector(`tr[data-entry-idx="${i}"]`); if (!tr) return;
    tr.dataset.stepRef = r.stepRef;
    tr.classList.toggle('warnc', !!r.warn);
    tr.title = r.warnings.join('; ');
    const set = (sel, v, tip) => { const el = tr.querySelector(sel); if (el) { el.textContent = v; if (tip !== undefined) el.title = tip; } };
    set('.as-upml', r.uPerMl != null ? fmt(r.uPerMl, 2) : '', r.sdUPerMl != null ? `${fmt(r.uPerMl, 2)} ± ${assayRateTxt(r.sdUPerMl)} U/mL` : '');
    set('.as-upml-sd', r.sdUPerMl != null ? assayRateTxt(r.sdUPerMl) : '');
    set('.as-nkat', r.nkatPerMl != null ? fmt(r.nkatPerMl, 2) : '');
    set('.as-totu', r.totalU != null ? fmt(r.totalU, 2) : '', r.sdTotalU != null ? `${fmt(r.totalU, 2)} ± ${assayRateTxt(r.sdTotalU)} U` : '');
    set('.as-totu-sd', r.sdTotalU != null ? assayRateTxt(r.sdTotalU) : '');
    set('.as-sa', r.sa != null ? fmt(r.sa, 2) : '', r.sdSa != null ? `${fmt(r.sa, 2)} ± ${assayRateTxt(r.sdSa)} U/mg` : '');
    set('.as-sa-sd', r.sdSa != null ? assayRateTxt(r.sdSa) : '');
    set('.as-fold', r.unassayed ? '' : r.fold != null ? fmt(r.fold, 2) + '×' : 'n.d.', r.sdFold != null ? `${fmt(r.fold, 2)} ± ${assayRateTxt(r.sdFold)}×` : '');
    set('.as-fold-sd', r.sdFold != null ? assayRateTxt(r.sdFold) + '×' : '');
    const yEl = tr.querySelector('.as-yld');
    if (yEl) { yEl.dataset.rawYield = r.rawYieldPct != null ? fmt(r.rawYieldPct, 2) : ''; yEl.textContent = r.unassayed ? '' : r.yieldPct != null ? fmt(r.yieldPct, 2) + '%' : 'n.d.'; yEl.title = r.sdYieldPct != null ? `${fmt(r.yieldPct, 2)} ± ${assayRateTxt(r.sdYieldPct)}%` : ''; }
    set('.as-yld-sd', r.sdYieldPct != null ? assayRateTxt(r.sdYieldPct) + '%' : '');
    set('.as-stepy', r.stepYieldPct != null ? fmt(r.stepYieldPct, 2) + '%' : '', r.sdStepYieldPct != null ? `${fmt(r.stepYieldPct, 2)} ± ${assayRateTxt(r.sdStepYieldPct)}%` : '');
    /* kcat assumes pure enzyme, so only the final step shows it (#2241) */
    const isFinal = i === rows.length - 1 && !(rows.length === 1 && (r.stepRef === 'lysis' || /lysate|crude/i.test(r.label)));
    set('.as-kcat', isFinal && r.kcat != null ? fmt(r.kcat, 2) : '', isFinal && r.sdKcat != null ? `${fmt(r.kcat, 2)} ± ${assayRateTxt(r.sdKcat)} s⁻¹` : '');
  });
  const wBox = card.querySelector('.assay-warns-wrap');
  if (wBox) wBox.innerHTML = assayStepWarnsHtml(a, rows);
}
function refreshPaperFig(){
  const f = curFig(); if (f) cur = f.id;
  const {svg, geo} = buildFig(f, true); G = geo;
  if (svg) paper.innerHTML = svg;
  const figs = figures(), tabs = $('#figtabs');
  tabs.hidden = figs.length < 2;
  const tabName = x => { if (x.kind !== 'run') return x.name; if (!PROJ || !x.run.inWf) return shortRunName(x.run); const t = stepTitle(x.run), dup = runs.filter(r => r.inWf && stepTitle(r) === t).length > 1; return dup ? `${t} ${runs.filter(r => r.inWf && stepTitle(r) === t).indexOf(x.run) + 1}` : t; };
  const tabHtml = figs.map(x => `<button type="button" role="tab" class="figtab" data-fig="${x.id}" aria-selected="${x.id === cur}" tabindex="${x.id === cur ? 0 : -1}" title="${esc(x.name)}">${esc(tabName(x))}</button>`).join('');
  if (tabs._h !== tabHtml) { tabs._h = tabHtml; tabs.innerHTML = tabHtml; }
  const kind = f ? f.kind : 'none';
  $('#sumPanel').hidden = kind !== 'workflow' || (!runs.some(r => r.inWf && (poolRows(r) || ndForRun(r))) && !hasAssaySummaryData() && !hasFracYieldData());
  if (kind === 'workflow') renderSumTable();
  syncQcPassportData();
  const mt = $('#methodsText'); if (mt) { const t = methodsText(); if (mt.value !== t) mt.value = t; }
  if (PROJ && typeof renderSteps === 'function') renderSteps();
}
function renderAssays(){
  syncAssayDerived();
  const panel = $('#assayPanel'), box = $('#assayCalcList'); if (!panel || !box) return;
  panel.hidden = !assays.length || !!(PROJ && !curStep.startsWith('assay:'));
  if (!assays.length) { assayMoreCols.clear(); box.innerHTML = ''; return; }
  for (const k of assayMoreCols.keys()) if (!assays.some(a => a.id === k)) assayMoreCols.delete(k);
  if (!activeAssayId || !assays.some(a => a.id === activeAssayId)) activeAssayId = assays[assays.length - 1].id;
  box.innerHTML = assays.map(a => {
    const c = assayCalc(a); if (!c) return '';
    const p = a.protocol || {}, fCfg = a.fit || {}, disp = Object.assign({}, ASSAY_DISPLAY_DEF, a.display || {}), linkedRun = a.runId ? runs.find(r => r.id === a.runId) : null;
    const rawStr = arr => Array.isArray(arr) ? arr.join(', ') : '';
    const effPlace = ['track', 'overlay', 'panel'].includes(disp.placement) ? disp.placement : (c.mode === 'fractions' ? 'track' : 'panel');
    const secBusy = !!(linkedRun && runHasSecAxis(linkedRun));
    const dispHtml = `<div class="row assay-disp"><label class="chk"><input type="checkbox" data-ad="visible"${disp.visible !== false ? ' checked' : ''}>Show in figure</label>` +
      `<label class="f">Placement<select data-ad="placement" aria-label="Placement"><option value="track"${effPlace === 'track' ? ' selected' : ''}>Track</option><option value="overlay"${effPlace === 'overlay' ? ' selected' : ''}${secBusy && effPlace !== 'overlay' ? ' disabled title="Right axis is occupied by gradient or conductivity"' : ''}>Overlay</option><option value="panel"${effPlace === 'panel' ? ' selected' : ''}>Panel</option></select></label>` +
      (c.mode === 'standard' ? '' : `<label class="f">Y unit<select data-ad="yUnit" aria-label="Activity unit"><option value="U/mL"${disp.yUnit === 'U/mL' ? ' selected' : ''}>U/mL</option><option value="U/mg"${disp.yUnit === 'U/mg' ? ' selected' : ''}>U/mg</option><option value="nkat/mL"${disp.yUnit === 'nkat/mL' ? ' selected' : ''}>nkat/mL</option><option value="rel%"${disp.yUnit === 'rel%' ? ' selected' : ''}>rel%</option></select></label>`) +
      `<label class="f">Error<select data-ad="showErr" aria-label="Error display"><option value="sd"${disp.showErr === 'sd' ? ' selected' : ''}>± SD</option><option value="sem"${disp.showErr === 'sem' ? ' selected' : ''}>± SEM</option><option value="points"${disp.showErr === 'points' ? ' selected' : ''}>Points</option></select></label>` +
      `<label class="f">Color<input type="color" data-ad="color" value="${esc(safeAssayColor(disp.color, 0))}" aria-label="Activity color"></label>` +
      (c.mode === 'kinetics' ? `<label class="chk"><input type="checkbox" data-ad="logX"${disp.logX ? ' checked' : ''}>Log₁₀ [S]</label>` : '') +
      `<label class="chk" title="Flip negative signal/rates (e.g. NADH consumed) to positive"><input type="checkbox" data-ak="signalDecreases"${a.signalDecreases ? ' checked' : ''}>Signal decreases</label></div>`;
    const protoHtml = `<details class="cardtext assay-proto"${assayProtoOpen.has(a.id) ? ' open' : ''}><summary>STRENDA Assay Protocol</summary>` +
      `<div class="row"><label class="f">Substrate<input type="text" data-ap="substrate" value="${esc(p.substrate ?? '')}"></label><label class="f">Substrate conc.<input type="text" data-ap="substrateConc" value="${esc(p.substrateConc ?? '')}"></label></div>` +
      `<div class="row"><label class="f">Buffer<input type="text" data-ap="buffer" value="${esc(p.buffer ?? '')}"></label><label class="f">pH<input type="number" step="any" data-ap="pH" value="${esc(p.pH ?? '')}"></label><label class="f">Temp (°C)<input type="number" step="any" data-ap="tempC" value="${esc(p.tempC ?? '')}"></label></div>` +
      `<div class="row"><label class="f">Chromophore<select data-eps-preset="1" aria-label="Extinction coefficient preset"><option value="">Custom</option>${ASSAY_EPS_PRESETS.map(pr => `<option value="${pr.id}"${assayEpsPresetId(p) === pr.id ? ' selected' : ''}>${esc(pr.label)}</option>`).join('')}</select></label><label class="f">Wavelength (nm)<input type="number" step="any" data-ap="wavelengthNm" value="${esc(p.wavelengthNm ?? '')}"></label><label class="f">ε (mM⁻¹cm⁻¹)<input type="number" step="any" min="0" data-ap="eps_mM" value="${esc(p.eps_mM ?? '')}"></label><label class="f">Well geometry<select data-path-preset="1" aria-label="Path length preset"><option value="">Custom</option>${ASSAY_PATH_PRESETS.map(pr => `<option value="${pr.id}"${assayPathPresetId(p) === pr.id ? ' selected' : ''}>${esc(pr.label)}</option>`).join('')}</select></label><label class="f">Path (cm)<input type="number" step="any" min="0" data-ap="pathCm" value="${esc(p.pathCm ?? 1)}"></label></div>` +
      `<div class="row"><label class="f" title="Moles of chromophore produced or consumed per mole of reaction">Stoichiometry<input type="number" step="any" min="0" data-ap="stoichiometry" value="${esc(p.stoichiometry ?? (a.optics && a.optics.stoichiometry > 0 ? a.optics.stoichiometry : 1))}"></label><label class="f">Rxn vol (mL)<input type="number" step="any" min="0" data-ap="rxnVolMl" value="${esc(p.rxnVolMl ?? '')}"></label><label class="f">Enz vol (mL)<input type="number" step="any" min="0" data-ap="enzVolMl" value="${esc(p.enzVolMl ?? '')}"></label><label class="f" title="Optional relative uncertainty (CV %) of protein concentration when no per-step protein SD is given">Protein CV (%)<input type="number" step="any" min="0" data-ap="protCvPct" value="${esc(p.protCvPct ?? '')}" placeholder="0"></label><label class="f">Unit def.<input type="text" data-ap="unitDef" value="${esc(p.unitDef ?? '')}"></label></div>` +
      `</details>`;
    const blanksHtml = `<details class="cardtext assay-blanks"${assayBlankOpen.has(a.id) || (a.blanks && a.blanks.length) ? ' open' : ''}><summary>Blanks (${(a.blanks || []).length})</summary><div class="assay-blanks-body">` +
      (a.blanks || []).map((b, bi) => { const bv = b && typeof b === 'object' ? (b.val ?? '') : (b ?? ''), bn = b && typeof b === 'object' ? (b.note ?? '') : '';
        return `<div class="assay-blank-row" data-blank-idx="${bi}"><input type="number" step="any" data-bk="val" value="${esc(bv)}" placeholder="Blank reading" aria-label="Blank value"><input type="text" data-bk="note" value="${esc(bn)}" placeholder="Note" aria-label="Blank note"><button type="button" class="xbtn" data-blank-del="${bi}" aria-label="Remove blank">×</button></div>`; }).join('') +
      `<div class="btns" style="margin-top:4px"><button type="button" class="btn mini quiet" data-blank-add="${esc(a.id)}">+ Add blank</button></div></div></details>` +
      ((a.entries || []).some(e => e && !e.excluded && e.rateNote) ? `<p class="hint assay-tc-note">${esc((() => { const te = (a.entries || []).filter(e => e && !e.excluded && e.rateNote); return te.length === 1 ? `${te[0].name || te[0].fracLabel || (te[0].conc != null ? `[S] ${te[0].conc}` : 'Trace')}: ${te[0].rateNote}` : `Initial rates from A vs time (${te.length} traces; e.g. ${te[0].name || te[0].fracLabel || `[S] ${te[0].conc}`}: ${te[0].rateNote.replace(/^Initial rate from A vs time:\s*/, '')})`; })())}</p>` : '');
    const headHtml = `<div class="assay-head"><input type="text" class="assay-title" data-ak="name" value="${esc(a.name || '')}" placeholder="Assay name" aria-label="Assay name">` +
      `<select data-ak="mode" aria-label="Assay mode"><option value="steps"${c.mode === 'steps' ? ' selected' : ''}>Steps</option><option value="fractions"${c.mode === 'fractions' ? ' selected' : ''}>Fractions</option><option value="kinetics"${c.mode === 'kinetics' ? ' selected' : ''}>Kinetics</option><option value="profile"${c.mode === 'profile' ? ' selected' : ''}>Profile</option><option value="standard"${c.mode === 'standard' ? ' selected' : ''}>Standard curve</option></select>` +
      ((c.mode === 'fractions' || c.mode === 'steps') && runs.length ? `<select data-ak="runId" aria-label="Linked run"><option value="">No run</option>${runs.map(r => `<option value="${esc(r.id)}"${a.runId === r.id ? ' selected' : ''}>${esc(shortRunName(r))}</option>`).join('')}</select>` : `<span></span>`) +
      `<button type="button" class="btn mini quiet" data-assay-act="csv" data-assay-id="${esc(a.id)}">Export CSV</button>` +
      `<button type="button" class="btn mini quiet" data-assay-act="view" data-assay-id="${esc(a.id)}">${cur === 'assay:' + a.id ? 'Viewing plot' : 'View plot'}</button>` +
      `<button type="button" class="xbtn" data-assay-del="${esc(a.id)}" aria-label="Delete assay">×</button></div>`;
    const exclCell = e => `<td><input type="checkbox" data-ek="excluded"${e.excluded ? ' checked' : ''} title="Exclude row" aria-label="Exclude row"></td>`;
    if (c.mode === 'standard') {
      const std = c.standard, sCfg = Object.assign({}, ASSAY_STANDARD_DEF, a.standard || {});
      const uOpts0 = ['mg/mL', 'µg/mL', 'ng/mL', 'mM', 'µM', 'nM', 'µmol', 'nmol'], uOpts = uOpts0.includes(std.concUnit) ? uOpts0 : uOpts0.concat([std.concUnit]);
      const stdCtrl = `<div class="row"><label class="f">Fit model<select data-as="model" aria-label="Calibration model"><option value="linear"${std.model === 'linear' ? ' selected' : ''}>Linear</option><option value="quadratic"${std.model === 'quadratic' ? ' selected' : ''}>Quadratic</option></select></label>` +
        `<label class="f">Conc. unit<select data-as="concUnit" aria-label="Standard concentration unit">${uOpts.map(u => `<option value="${esc(u)}"${std.concUnit === u ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select></label>` +
        `<label class="f">Signal label<input type="text" data-as="signalLabel" value="${esc(sCfg.signalLabel ?? '')}" placeholder="Net absorbance (A595 / A562)"></label></div>`;
      const stdTbl = `<p class="hint" style="margin:2px 0 0;font-weight:600">Standards</p><div class="tablewrap"><table class="assay-tbl"><tr><th>Conc (${esc(std.concUnit)})</th><th>Replicates</th><th>Net signal</th><th>SD</th><th>Excl.</th><th></th></tr>` +
        std.standards.map(r => { const e = r.entry, cls = e.excluded ? ' class="excluded"' : '';
          return `<tr data-entry-idx="${r.index}" data-entry-role="standard"${cls}><td><input type="number" step="any" min="0" data-ek="conc" value="${esc(e.conc ?? '')}" aria-label="Standard concentration"></td><td><input type="text" data-ek="rawVals" value="${esc(rawStr(e.rawVals))}" aria-label="Standard replicates"></td><td class="as-net">${r.netMean != null ? assayRateTxt(r.netMean) : 'n.d.'}</td><td class="as-net-sd">${r.netSd != null ? assayRateTxt(r.netSd) : ''}</td>${exclCell(e)}<td><button type="button" class="xbtn" data-entry-del="${r.index}" aria-label="Remove standard">×</button></td></tr>`; }).join('') + `</table></div>` +
        `<div class="btns"><button type="button" class="btn mini quiet" data-entry-add="${esc(a.id)}" data-entry-role="standard">+ Add standard</button></div>`;
      const canApply = assayIsMassConcUnit(std.concUnit);
      const smpTbl = `<p class="hint" style="margin:4px 0 0;font-weight:600">Samples</p><div class="tablewrap"><table class="assay-tbl"><tr><th>Sample</th><th>Linked step</th><th>Replicates</th><th>DF</th><th>Net signal</th><th>Conc (${esc(std.concUnit)})</th><th>SD</th><th>Range</th><th>Excl.</th><th></th></tr>` +
        std.samples.map(s => { const e = s.entry, hasWarn = !e.excluded && (s.outOfRange || s.warnings.length > 0), cls = [hasWarn ? 'warnc' : '', e.excluded ? 'excluded' : ''].filter(Boolean).join(' ');
          return `<tr data-entry-idx="${s.index}" data-entry-role="sample" data-step-ref="${esc(s.stepRef)}"${cls ? ` class="${cls}"` : ''}${s.warnings.length ? ` title="${esc(s.warnings.join('; '))}"` : ''}><td><input type="text" data-ek="name" value="${esc(e.name ?? s.name)}" aria-label="Sample name"></td><td><select data-ek="stepRef" aria-label="Linked purification step">${assayStepRefOptions(s.stepRef)}</select></td><td><input type="text" data-ek="rawVals" value="${esc(rawStr(e.rawVals))}" aria-label="Sample replicates"></td><td><input type="number" step="any" min="0" data-ek="dil" value="${esc(e.dil ?? 1)}" aria-label="Dilution"></td><td class="as-net">${s.netMean != null ? assayRateTxt(s.netMean) : 'n.d.'}</td><td class="as-conc"${s.conc != null && s.concSd != null ? ` title="${esc(`${assayRateTxt(s.conc)} ± ${assayRateTxt(s.concSd)} ${std.concUnit}`)}"` : ''}>${s.conc != null ? assayRateTxt(s.conc) : 'n.d.'}</td><td class="as-conc-sd">${s.concSd != null ? assayRateTxt(s.concSd) : ''}</td><td class="as-status${s.outOfRange ? ' warnc' : ''}">${esc(s.rangeStatus || '')}</td>${exclCell(e)}<td><button type="button" class="xbtn" data-entry-del="${s.index}" aria-label="Remove sample">×</button></td></tr>`; }).join('') + `</table></div>` +
        `<div class="assay-warns-wrap">${stdWarnsHtml(std)}</div>` +
        `<div class="btns"><button type="button" class="btn mini quiet" data-entry-add="${esc(a.id)}" data-entry-role="sample">+ Add sample</button>${canApply ? `<button type="button" class="btn mini" data-assay-act="apply-conc" data-assay-id="${esc(a.id)}" title="Write interpolated concentrations (converted to mg/mL) into each linked purification step">Apply mg/mL to linked steps</button>` : ''}</div>`;
      return `<div class="assay-card" data-assay-id="${esc(a.id)}" data-assay-mode="standard">${headHtml}${dispHtml}${blanksHtml}${stdCtrl}<div class="assay-fit-wrap">${stdFitSummaryHtml(std)}</div>${stdTbl}${smpTbl}</div>`;
    }
    if (c.mode === 'kinetics') {
      const inhibFit = ['compInhib', 'noncompInhib', 'mixedInhib'].includes(fCfg.model), ic50Fit = fCfg.model === 'ic50';
      const fitCtrl = `<div class="row"><label class="f">Model<select data-af="model"><option value="mm"${fCfg.model === 'mm' ? ' selected' : ''}>Michaelis-Menten</option><option value="hill"${fCfg.model === 'hill' ? ' selected' : ''}>Hill</option><option value="subInhib"${fCfg.model === 'subInhib' ? ' selected' : ''}>Substrate inhibition</option><option value="compInhib"${fCfg.model === 'compInhib' ? ' selected' : ''}>Competitive inhibition</option><option value="noncompInhib"${fCfg.model === 'noncompInhib' ? ' selected' : ''}>Noncompetitive inhibition</option><option value="mixedInhib"${fCfg.model === 'mixedInhib' ? ' selected' : ''}>Mixed inhibition</option><option value="ic50"${ic50Fit ? ' selected' : ''}>IC50 (four-parameter)</option></select></label>` +
        `<label class="f">[S] unit<select data-sunit="1" aria-label="Substrate concentration unit">${['M', 'mM', 'µM', 'nM', 'pM'].map(u => `<option value="${u}"${assayNormConcUnit(assayConcUnit(a)) === assayNormConcUnit(u) ? ' selected' : ''}>${u}</option>`).join('')}</select></label>` +
        `<label class="f" title="Enzyme concentration in the assay (in the well or cuvette), not in the stock added">[E] in assay (µM)<input type="number" step="any" min="0" data-af="enzConc_uM" value="${esc(fCfg.enzConc_uM ?? '')}"></label><label class="f">Sites<input type="number" step="any" min="1" data-af="activeSitesPerMol" value="${esc(fCfg.activeSitesPerMol ?? 1)}"></label>` +
        `<label class="f">Weight<select data-af="weight"><option value="none"${fCfg.weight !== 'sd' ? ' selected' : ''}>Unweighted</option><option value="sd"${fCfg.weight === 'sd' ? ' selected' : ''}>1/SD²</option></select></label></div>`;
      const inhibCtrl = inhibFit ? `<div class="row"><label class="f">[I] unit<select data-af="inhibUnit">${['M', 'mM', 'µM', 'nM', 'pM'].map(u => `<option value="${u}"${assayNormConcUnit(fCfg.inhibUnit || assayConcUnit(a)) === assayNormConcUnit(u) ? ' selected' : ''}>${u}</option>`).join('')}</select></label><label class="f" title="One inhibitor concentration per data row, in row order">[I] concentrations<input type="text" data-af="inhibConcList" value="${esc(fCfg.inhibConcList ?? '')}" placeholder="0, 0, 1, 1, ..."></label></div>` : ic50Fit ? `<div class="row"><label class="f" title="Optional; with Km, reports Ki = IC50/(1 + [S]/Km)">[S] for Cheng-Prusoff<input type="number" step="any" min="0" data-af="cpSubstrate" value="${esc(fCfg.cpSubstrate ?? '')}"></label><label class="f" title="Optional; use the same concentration unit as [S]">Km for Cheng-Prusoff<input type="number" step="any" min="0" data-af="cpKm" value="${esc(fCfg.cpKm ?? '')}"></label></div>` : '';
      const tbl = `<div class="tablewrap"><table class="assay-tbl"><tr><th>[S] (${esc(concUnitTxt(assayConcUnit(a)))})</th><th>Replicates</th><th>Unit</th><th>DF</th><th>Series</th><th>Rate</th><th>SD</th><th>Excl.</th><th></th></tr>` +
        c.entries.map(({entry: e, rate: r}, ei) => { const ws = (r && r.warnings) || [], cls = [ws.length ? 'warnc' : '', e.excluded ? 'excluded' : ''].filter(Boolean).join(' ');
          return `<tr data-entry-idx="${ei}"${cls ? ` class="${cls}"` : ''}${ws.length ? ` title="${esc(ws.join('; '))}"` : ''}><td><input type="number" step="any" min="0" data-ek="conc" value="${esc(e.conc ?? '')}" aria-label="Substrate concentration"></td><td><input type="text" data-ek="rawVals" value="${esc(rawStr(e.rawVals))}" aria-label="Replicates"></td><td><input type="text" data-ek="rawUnit" value="${esc(e.rawUnit || 'dA/min')}" aria-label="Raw unit"></td><td><input type="number" step="any" min="0" data-ek="dil" value="${esc(e.dil ?? 1)}" aria-label="Dilution"></td><td><input type="text" data-ek="series" value="${esc(e.series || '')}" aria-label="Series"></td><td class="ar-val">${r ? (r.uPerMl != null ? `${assayRateTxt(r.uPerMl)} U/mL` : `${assayRateTxt(r.rate)} ${esc(r.rawUnit)}`) : 'n.d.'}</td><td class="ar-sd">${r && (r.sdUPerMl ?? r.sdRate) != null ? assayRateTxt(r.sdUPerMl ?? r.sdRate) : ''}</td>${exclCell(e)}<td><button type="button" class="xbtn" data-entry-del="${ei}" aria-label="Remove row">×</button></td></tr>`; }).join('') + `</table></div><div class="assay-warns-wrap">${assayEntryWarnsHtml(a, c.mode, c.entries)}</div>`;
      return `<div class="assay-card" data-assay-id="${esc(a.id)}" data-assay-mode="kinetics">${headHtml}${dispHtml}${protoHtml}${blanksHtml}${fitCtrl}${inhibCtrl}<div class="assay-fit-wrap">${fitSummaryHtml(c.fit, a, c.fits)}</div>${tbl}<div class="btns"><button type="button" class="btn mini quiet" data-entry-add="${esc(a.id)}">+ Add row</button></div></div>`;
    }
    if (c.mode === 'fractions') {
      const badFracs = [];
      const tbl = `<div class="tablewrap"><table class="assay-tbl"><tr><th>Fraction</th><th>Replicates</th><th>DF</th><th>Vol (mL)</th><th>Rate</th><th>SD</th><th>Excl.</th><th></th></tr>` +
        c.entries.map(({entry: e, rate: r}, ei) => { const fm = assayFracMatch(linkedRun, e), bad = !!(linkedRun && Array.isArray(linkedRun.fracs) && linkedRun.fracs.length && !fm.matched); if (bad) badFracs.push(String(e.fracLabel || '').trim() || `row ${ei + 1}`);
          const rowWarns = (bad ? ['Fraction label does not match run fractions'] : []).concat((r && r.warnings) || []);
          const cls = [rowWarns.length ? 'warnc' : '', e.excluded ? 'excluded' : ''].filter(Boolean).join(' ');
          return `<tr data-entry-idx="${ei}" data-entry-label="${esc(e.fracLabel ?? '')}"${cls ? ` class="${cls}"` : ''}${rowWarns.length ? ` title="${esc(rowWarns.join('; '))}"` : ''}><td><input type="text" data-ek="fracLabel" value="${esc(e.fracLabel ?? '')}" aria-label="Fraction label"></td><td><input type="text" data-ek="rawVals" value="${esc(rawStr(e.rawVals))}" aria-label="Replicates"></td><td><input type="number" step="any" min="0" data-ek="dil" value="${esc(e.dil ?? 1)}" aria-label="Dilution"></td><td><input type="number" step="any" min="0" data-ek="volMl" value="${esc(e.volMl ?? '')}" aria-label="Volume mL"></td><td class="ar-val">${r ? (r.uPerMl != null ? `${assayRateTxt(r.uPerMl)} U/mL` : `${assayRateTxt(r.rate)} ${esc(r.rawUnit)}`) : 'n.d.'}</td><td class="ar-sd">${r && (r.sdUPerMl ?? r.sdRate) != null ? assayRateTxt(r.sdUPerMl ?? r.sdRate) : ''}</td>${exclCell(e)}<td><button type="button" class="xbtn" data-entry-del="${ei}" aria-label="Remove row">×</button></td></tr>`; }).join('') + `</table></div>` +
        `<div class="assay-frac-warns warnc"${badFracs.length ? '' : ' hidden'}>${badFracs.length ? esc(`Unmatched fraction labels: ${badFracs.join(', ')}`) : ''}</div><div class="assay-warns-wrap">${assayEntryWarnsHtml(a, c.mode, c.entries)}</div>`;
      return `<div class="assay-card" data-assay-id="${esc(a.id)}" data-assay-mode="fractions">${headHtml}${dispHtml}${protoHtml}${blanksHtml}${tbl}<div class="btns"><button type="button" class="btn mini quiet" data-entry-add="${esc(a.id)}">+ Add fraction</button></div></div>`;
    }
    if (c.mode === 'profile') {
      const tbl = `<div class="tablewrap"><table class="assay-tbl"><tr><th>Group</th><th>Condition</th><th>Replicates</th><th>Rate</th><th>SD</th><th>Excl.</th><th></th></tr>` +
        c.entries.map(({entry: e, rate: r}, ei) => { const ws = (r && r.warnings) || [], cls = [ws.length ? 'warnc' : '', e.excluded ? 'excluded' : ''].filter(Boolean).join(' ');
          return `<tr data-entry-idx="${ei}" data-entry-label="${esc(e.xLabel ?? '')}"${cls ? ` class="${cls}"` : ''}${ws.length ? ` title="${esc(ws.join('; '))}"` : ''}><td><select data-ek="group"><option value="pH"${e.group === 'pH' ? ' selected' : ''}>pH</option><option value="temp"${e.group === 'temp' ? ' selected' : ''}>Temp</option><option value="substrate"${e.group === 'substrate' ? ' selected' : ''}>Substrate</option><option value="additive"${e.group === 'additive' ? ' selected' : ''}>Additive</option></select></td><td><input type="text" data-ek="xLabel" value="${esc(e.xLabel ?? '')}" aria-label="Condition"></td><td><input type="text" data-ek="rawVals" value="${esc(rawStr(e.rawVals))}" aria-label="Replicates"></td><td class="ar-val">${r ? (r.uPerMl != null ? `${assayRateTxt(r.uPerMl)} U/mL` : `${assayRateTxt(r.rate)} ${esc(r.rawUnit)}`) : 'n.d.'}</td><td class="ar-sd">${r && (r.sdUPerMl ?? r.sdRate) != null ? assayRateTxt(r.sdUPerMl ?? r.sdRate) : ''}</td>${exclCell(e)}<td><button type="button" class="xbtn" data-entry-del="${ei}" aria-label="Remove row">×</button></td></tr>`; }).join('') + `</table></div><div class="assay-warns-wrap">${assayEntryWarnsHtml(a, c.mode, c.entries)}</div>`;
      return `<div class="assay-card" data-assay-id="${esc(a.id)}" data-assay-mode="profile">${headHtml}${dispHtml}${protoHtml}${blanksHtml}${tbl}<div class="btns"><button type="button" class="btn mini quiet" data-entry-add="${esc(a.id)}">+ Add condition</button></div></div>`;
    }
    const rows = c.steps || [];
    const hasEntries = Array.isArray(a.entries) && a.entries.length > 0;
    const hasStepSd = (a.entries || []).some(e => e && ((e.volSd != null && e.volSd !== '') || (e.protSd != null && e.protSd !== ''))) || (!hasEntries && rows.some(r => r.volSd != null || r.protSd != null));
    const showMoreCols = assayMoreCols.has(a.id) ? assayMoreCols.get(a.id) : hasStepSd;
    const stepUnits = ['dA/min', 'dA/s', 'mAU/min', 'mAU/s', 'U/mL', 'mU/mL', 'nkat/mL', 'kat/L', 'uM/min', 'uM/s', 'nM/s', 'U', 'umol/min', 'nmol/min', 'U/mg'];
    const tbl = `<div class="tablewrap"><table class="assay-tbl"><tr><th>Step</th><th>Replicates</th><th>Unit</th><th>DF</th><th>Vol (mL)</th><th class="assay-detail">Vol SD</th><th>Prot (mg/mL)</th><th class="assay-detail">Prot SD</th><th>Activity (U/mL)</th><th>SD</th><th class="assay-detail">SI (nkat/mL)</th><th>Total (U)</th><th class="assay-detail">Total SD</th><th>SA (U/mg)</th><th class="assay-detail">SA SD</th><th>Fold</th><th class="assay-detail">Fold SD</th><th>Yield (%)</th><th class="assay-detail">Yield SD</th><th class="assay-detail">Step yield (%)</th><th title="Apparent turnover number per active site (SA × MW / 60, divided by the active sites per molecule set for this assay, 1 if none), assuming the protein is pure enzyme. Shown only for the final step.">app. kcat (s⁻¹)</th><th>Excl.</th><th></th></tr>` +
      rows.map((r, ei) => { const e = hasEntries ? a.entries[ei] : Object.assign(assayLegacyUpgrade(a), {name: r.label, stepRef: r.stepRef, volMl: r.volMl, volSd: r.volSd, protMgMl: r.protMgMl, protSd: r.protSd}), isFinal = ei === rows.length - 1 && !(rows.length === 1 && (r.stepRef === 'lysis' || /lysate|crude/i.test(r.label)));
        const curU = String(e.rawUnit || 'dA/min').trim() || 'dA/min', uOpts = stepUnits.includes(curU) ? stepUnits : stepUnits.concat([curU]);
        const cls = [r.warn ? 'warnc' : '', e.excluded ? 'excluded' : ''].filter(Boolean).join(' ');
        return `<tr data-entry-idx="${ei}" data-step-ref="${esc(r.stepRef)}"${cls ? ` class="${cls}"` : ''} title="${esc(r.warnings.join('; '))}"><td><input type="text" data-ek="name" value="${esc(e.name ?? r.label)}" aria-label="Step name"></td><td><input type="text" data-ek="rawVals" value="${esc(rawStr(e.rawVals))}" aria-label="Replicates"></td><td><select data-ek="rawUnit" aria-label="Raw unit">${uOpts.map(u => `<option value="${esc(u)}"${curU === u ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select></td><td><input type="number" step="any" min="0" data-ek="dil" value="${esc(e.dil ?? 1)}" aria-label="Dilution"></td><td><input type="number" step="any" min="0" data-ek="volMl" value="${esc(e.volMl ?? '')}" aria-label="Volume mL"></td><td class="assay-detail"><input type="number" step="any" min="0" data-ek="volSd" value="${esc(e.volSd ?? '')}" aria-label="Volume SD mL"></td><td><input type="number" step="any" min="0" data-ek="protMgMl" value="${esc(e.protMgMl ?? '')}" aria-label="Protein mg/mL"></td><td class="assay-detail"><input type="number" step="any" min="0" data-ek="protSd" value="${esc(e.protSd ?? '')}" aria-label="Protein SD mg/mL"></td><td class="as-upml"${r.sdUPerMl != null ? ` title="${esc(`${fmt(r.uPerMl, 2)} ± ${assayRateTxt(r.sdUPerMl)} U/mL`)}"` : ''}>${r.uPerMl != null ? fmt(r.uPerMl, 2) : ''}</td><td class="as-upml-sd">${r.sdUPerMl != null ? assayRateTxt(r.sdUPerMl) : ''}</td><td class="as-nkat assay-detail">${r.nkatPerMl != null ? fmt(r.nkatPerMl, 2) : ''}</td><td class="as-totu"${r.sdTotalU != null ? ` title="${esc(`${fmt(r.totalU, 2)} ± ${assayRateTxt(r.sdTotalU)} U`)}"` : ''}>${r.totalU != null ? fmt(r.totalU, 2) : ''}</td><td class="as-totu-sd assay-detail">${r.sdTotalU != null ? assayRateTxt(r.sdTotalU) : ''}</td><td class="as-sa"${r.sdSa != null ? ` title="${esc(`${fmt(r.sa, 2)} ± ${assayRateTxt(r.sdSa)} U/mg`)}"` : ''}>${r.sa != null ? fmt(r.sa, 2) : ''}</td><td class="as-sa-sd assay-detail">${r.sdSa != null ? assayRateTxt(r.sdSa) : ''}</td><td class="as-fold"${r.sdFold != null ? ` title="${esc(`${fmt(r.fold, 2)} ± ${assayRateTxt(r.sdFold)}×`)}"` : ''}>${r.unassayed ? '' : r.fold != null ? fmt(r.fold, 2) + '×' : 'n.d.'}</td><td class="as-fold-sd assay-detail">${r.sdFold != null ? assayRateTxt(r.sdFold) + '×' : ''}</td><td class="as-yld" data-raw-yield="${r.rawYieldPct != null ? fmt(r.rawYieldPct, 2) : ''}"${r.sdYieldPct != null ? ` title="${esc(`${fmt(r.yieldPct, 2)} ± ${assayRateTxt(r.sdYieldPct)}%`)}"` : ''}>${r.unassayed ? '' : r.yieldPct != null ? fmt(r.yieldPct, 2) + '%' : 'n.d.'}</td><td class="as-yld-sd assay-detail">${r.sdYieldPct != null ? assayRateTxt(r.sdYieldPct) + '%' : ''}</td><td class="as-stepy assay-detail"${r.sdStepYieldPct != null ? ` title="${esc(`${fmt(r.stepYieldPct, 2)} ± ${assayRateTxt(r.sdStepYieldPct)}%`)}"` : ''}>${r.stepYieldPct != null ? fmt(r.stepYieldPct, 2) + '%' : ''}</td><td class="as-kcat"${isFinal && r.sdKcat != null ? ` title="${esc(`${fmt(r.kcat, 2)} ± ${assayRateTxt(r.sdKcat)} s⁻¹`)}"` : ''}>${isFinal && r.kcat != null ? fmt(r.kcat, 2) : ''}</td>${exclCell(e)}<td><button type="button" class="xbtn" data-entry-del="${ei}" aria-label="Remove row">×</button></td></tr>`; }).join('') +
      `</table></div><div class="assay-warns-wrap">${assayStepWarnsHtml(a, rows)}</div>`;
    return `<div class="assay-card${showMoreCols ? ' assay-more-cols' : ''}" data-assay-id="${esc(a.id)}" data-assay-mode="steps">${headHtml}${dispHtml}${protoHtml}${blanksHtml}${tbl}<div class="btns"><button type="button" class="btn mini quiet" data-assay-act="more-cols" aria-expanded="${showMoreCols}">${showMoreCols ? 'Fewer columns' : 'More columns'}</button><button type="button" class="btn mini quiet" data-entry-add="${esc(a.id)}">+ Add step</button></div></div>`;
  }).join('');
}
function createNewAssay(opts){
  const r = curRun();
  const o = opts || {};
  const mode = o.mode || (r ? 'fractions' : 'steps');
  const a = makeAssay(Object.assign({
    name: `Assay ${assays.length + 1}`,
    mode,
    runId: mode === 'fractions' && r ? r.id : '',
    entries: []
  }, o));
  assays.push(a);
  activeAssayId = a.id;
  render();
  if (PROJ) queueSave();
  return a;
}
/* in a project an assay is a step of its own, in the Enzyme activity group: it belongs to no column unless one is linked on its card */
function openNewAssay(){ const a = createNewAssay(PROJ ? {mode: 'steps', runId: ''} : {}); if (PROJ) selectStep('assay:' + a.id);
  const el = $(`#assayPanel [data-assay-id="${a.id}"] input`); if (el) el.focus(); }
function applyImportedAssayText(text, fileName){
  let target = assays.find(x => x.id === activeAssayId) || assays[assays.length - 1];
  /* a short or header-less paste can make parseText() throw ('No numeric columns found'): say so instead of dying silently (#2234) */
  let parsed; try { parsed = parseAssayText(text, target && (target.entries.length || target._modeTouched) ? target.mode : ''); }
  catch (err) { toast(`Could not read the assay data: ${err && err.message || err}. Paste a header row and at least two rows of numbers.`); return false; }
  /* a file whose header says it is another mode (a kinetics table into a steps assay) becomes a new assay instead of rows forced into this one (#2235) */
  let split = false;
  if (target && target.entries.length) { let own = null; try { own = parseAssayText(text, ''); } catch (err) { /* it read in the active mode, so keep that */ } if (own && own.sure && own.mode !== target.mode && (own.entries.length || own.blanks.length)) { toast(`This file has ${own.mode} columns, so it went into a new ${own.mode} assay; the ${target.mode} assay is unchanged`); parsed = own; target = null; split = true; }
    else if (own && own.entries.length && own.mode === target.mode) {
      const rateUnits = es => [...new Set(es.map(e => assayNormUnit(e && e.rawUnit)).filter(Boolean))], hasConflict = (a, b) => a.length && b.length && a.some(x => b.some(y => x !== y));
      const concUnits = (es, a) => { const us = [...new Set(es.map(e => assayNormConcUnit(e && e.concUnit)).filter(Boolean))]; return us.length ? us : (a ? [assayNormConcUnit(assayConcUnit(a))].filter(Boolean) : []); };
      const stdConflict = target.mode === 'standard' && own.standard && own.standard.concUnit && assayConcUnitFactor((target.standard && target.standard.concUnit) || 'mg/mL', own.standard.concUnit) == null;
      const unitConflict = hasConflict(rateUnits(target.entries), rateUnits(own.entries)) || (target.mode === 'kinetics' && hasConflict(concUnits(target.entries, target), concUnits(own.entries))) || stdConflict;
      const headedSteps = target.mode === 'steps' && own.sure;
      if (unitConflict || headedSteps) { toast(unitConflict ? (stdConflict ? 'This file uses incompatible standard-curve units, so it went into a new assay; the current assay is unchanged' : 'This file uses different assay units, so it went into a new assay; the current assay is unchanged') : 'This headed Steps table went into a new assay; the current assay is unchanged'); parsed = own; target = null; split = true; }
    }
  }
  if (!parsed.entries.length && !parsed.blanks.length) { toast('No assay rows found'); return false; }
  let created = !target;
  if (!target) {
    target = makeAssay({name: fileName ? fileName.replace(/\.[^.]+$/, '') : `Assay ${assays.length + 1}`, mode: parsed.mode, runId: parsed.mode === 'fractions' && curRun() ? curRun().id : '', standard: parsed.standard || undefined});
    assays.push(target);
  } else if (!target.entries.length) {
    target.mode = parsed.mode;
    if (parsed.mode === 'kinetics' || parsed.mode === 'profile' || parsed.mode === 'standard') target.runId = '';
    if (parsed.standard) target.standard = Object.assign({}, ASSAY_STANDARD_DEF, target.standard || {}, parsed.standard);
    target.display = Object.assign({}, ASSAY_DISPLAY_DEF, target.display || {}, {placement: parsed.mode === 'fractions' ? 'track' : 'panel'});
  }
  if (parsed.plateWells) target._plateWells = parsed.plateWells;
  if (parsed.blanks.length) target.blanks = (target.blanks || []).concat(parsed.blanks);
  target.entries = (target.entries || []).concat(parsed.entries);
  activeAssayId = target.id;
  if (PROJ && (split || created || curStep !== 'assay:' + target.id)) selectStep('assay:' + target.id); else render(); /* in a project an assay is a step of its own: go to it (#2250) */
  if (PROJ) queueSave();
  /* say what came in and what was left out, so an OVRFLW or masked well is not lost without notice (#2251) */
  const sk = parsed.skipped || [], skCols = parsed.skippedCols || [], pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, kinds = [...new Set(sk)];
  toast(`Imported ${pl(parsed.entries.length, 'row')}${parsed.blanks.length ? `, ${pl(parsed.blanks.length, 'blank')}` : ''}` + (sk.length ? `; skipped ${pl(sk.length, 'cell')} (${kinds.slice(0, 4).join(', ')}${kinds.length > 4 ? ', …' : ''})` : '') + (skCols.length ? `; skipped ${pl(skCols.length, 'column')} (${skCols.slice(0, 6).join(', ')}${skCols.length > 6 ? ', …' : ''})` : ''));
}
$('#assayOpenBtn').addEventListener('click', openNewAssay);
$('#assayOpenImpBtn').addEventListener('click', () => $('#assayFile').click());
/* the Final sample step offers activity assays too, so a purified enzyme with plate-reader rates needs no chromatogram first (#2048); offer import alongside (#2250) */
$('#finAssayBtn').addEventListener('click', openNewAssay);
$('#finAssayImpBtn').addEventListener('click', () => $('#assayFile').click());
$('#assayAdd').addEventListener('click', openNewAssay);
$('#assayImportBtn').addEventListener('click', () => $('#assayFile').click());
$('#assayFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) applyImportedAssayText(decode(await f.arrayBuffer()), f.name); });
$('#assayPasteToggle').addEventListener('click', () => { const b = $('#assayPasteBox'); b.hidden = !b.hidden; if (!b.hidden) $('#assayPaste').focus(); });
$('#assayPasteGo').addEventListener('click', () => { const ta = $('#assayPaste'); if (!ta.value.trim()) return; if (applyImportedAssayText(ta.value, '') === false) return; ta.value = ''; $('#assayPasteBox').hidden = true; });
$('#assayCalcList').addEventListener('toggle', e => {
  const card = e.target.closest('.assay-card'); if (!card) return; const id = card.dataset.assayId;
  if (e.target.classList.contains('assay-proto')) { if (e.target.open) assayProtoOpen.add(id); else assayProtoOpen.delete(id); }
  if (e.target.classList.contains('assay-blanks')) { if (e.target.open) assayBlankOpen.add(id); else assayBlankOpen.delete(id); }
}, true);
$('#assayCalcList').addEventListener('focusin', e => { const card = e.target.closest('.assay-card'); if (card) activeAssayId = card.dataset.assayId; });
let assayRefreshTm = 0;
function flushAssayRefresh(){ if (!assayRefreshTm) return; clearTimeout(assayRefreshTm); assayRefreshTm = 0; syncAssayDerived(); refreshPaperFig(); }
function scheduleAssayRefresh(){ if (assayRefreshTm) clearTimeout(assayRefreshTm); assayRefreshTm = setTimeout(() => { assayRefreshTm = 0; syncAssayDerived(); refreshPaperFig(); }, 120); }
$('#assayCalcList').addEventListener('focusout', flushAssayRefresh);
$('#assayCalcList').addEventListener('input', e => {
  const t = e.target; if (t.tagName === 'SELECT' || t.type === 'checkbox') return;
  const card = t.closest('.assay-card'); if (!card) return;
  const a = assays.find(x => x.id === card.dataset.assayId); if (!a) return;
  activeAssayId = a.id;
  if (t.dataset.ak === 'name') { a.name = t.value; scheduleAssayRefresh(); if (PROJ) queueSave(); return; }
  if (t.dataset.ad === 'color') { a.display = Object.assign({}, ASSAY_DISPLAY_DEF, a.display || {}, {color: t.value}); scheduleAssayRefresh(); if (PROJ) queueSave(); return; }
  if (t.dataset.ap) {
    const k = t.dataset.ap;
    if (k === 'pathCm') a._pathTouched = true;
    a.protocol[k] = t.type === 'number' ? (t.value === '' ? null : +t.value) : t.value;
    updateAssayLive(card, a, true); scheduleAssayRefresh(); if (PROJ) queueSave(); return;
  }
  if (t.dataset.af) {
    const k = t.dataset.af;
    a.fit[k] = t.type === 'number' ? (t.value === '' ? null : +t.value) : t.value;
    updateAssayLive(card, a, true); scheduleAssayRefresh(); if (PROJ) queueSave(); return;
  }
  if (t.dataset.as) {
    a.standard = Object.assign({}, ASSAY_STANDARD_DEF, a.standard || {});
    a.standard[t.dataset.as] = t.value;
    updateAssayLive(card, a, true); scheduleAssayRefresh(); if (PROJ) queueSave(); return;
  }
  if (t.dataset.bk) {
    const row = t.closest('[data-blank-idx]'), bi = row ? +row.dataset.blankIdx : -1; if (bi < 0) return;
    if (!a.blanks[bi] || typeof a.blanks[bi] !== 'object') a.blanks[bi] = {val: a.blanks[bi] ?? null, note: ''};
    if (t.dataset.bk === 'val') a.blanks[bi].val = t.value === '' ? null : +t.value;
    else a.blanks[bi].note = t.value;
    updateAssayLive(card, a, true); scheduleAssayRefresh(); if (PROJ) queueSave(); return;
  }
  if (t.dataset.ek) {
    const row = t.closest('[data-entry-idx]'), ei = row ? +row.dataset.entryIdx : -1; if (ei < 0) return;
    if (!a.entries.length && Array.isArray(a.replicates) && a.replicates.length) assayLegacyUpgrade(a, true);
    const ent = a.entries[ei]; if (!ent) return;
    const k = t.dataset.ek;
    if (k === 'rawVals') ent.rawVals = parseRawValsInput(t.value);
    else if (t.type === 'number') ent[k] = t.value === '' ? null : +t.value;
    else { ent[k] = t.value; if (k === 'xLabel') ent.xNum = parseAssayCell(t.value, false); }
    updateAssayLive(card, a, true); scheduleAssayRefresh(); if (PROJ) queueSave();
  }
});
$('#assayCalcList').addEventListener('change', e => {
  const t = e.target; if (t.tagName !== 'SELECT' && t.type !== 'checkbox' && t.type !== 'color') return;
  const card = t.closest('.assay-card'); if (!card) return;
  const a = assays.find(x => x.id === card.dataset.assayId); if (!a) return;
  activeAssayId = a.id;
  if (t.dataset.epsPreset) {
    const pr = ASSAY_EPS_PRESETS.find(x => x.id === t.value); if (!pr) return;
    if (!a.protocol || typeof a.protocol !== 'object') a.protocol = Object.assign({}, ASSAY_PROTOCOL_DEF);
    a.protocol.wavelengthNm = pr.wl; a.protocol.eps_mM = pr.eps; assayProtoOpen.add(a.id);
    render(); if (PROJ) queueSave(); return;
  }
  if (t.dataset.pathPreset) {
    a._pathTouched = true;
    const pr = ASSAY_PATH_PRESETS.find(x => x.id === t.value);
    if (!pr) { updateAssayLive(card, a, true); return; }
    if (!a.protocol || typeof a.protocol !== 'object') a.protocol = Object.assign({}, ASSAY_PROTOCOL_DEF);
    a.protocol.pathCm = pr.path; assayProtoOpen.add(a.id);
    render(); if (PROJ) queueSave(); return;
  }
  if (t.dataset.ad) {
    a.display = Object.assign({}, ASSAY_DISPLAY_DEF, a.display || {});
    a.display[t.dataset.ad] = t.type === 'checkbox' ? t.checked : t.value;
  } else if (t.dataset.ak) {
    a[t.dataset.ak] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.ak === 'mode') { a._modeTouched = true; if (t.value !== 'fractions') a.runId = ''; a.display = Object.assign({}, ASSAY_DISPLAY_DEF, a.display || {}, {placement: t.value === 'fractions' ? 'track' : 'panel'}); }
  } else if (t.dataset.sunit) { (a.entries || []).forEach(en => { if (en) en.concUnit = t.value; }); if (a.kinetics) a.kinetics.unit = t.value; }
  else if (t.dataset.af) a.fit[t.dataset.af] = t.value;
  else if (t.dataset.as) { a.standard = Object.assign({}, ASSAY_STANDARD_DEF, a.standard || {}); a.standard[t.dataset.as] = t.value; if (t.dataset.as === 'concUnit') (a.entries || []).forEach(en => { if (en && en.role === 'standard') en.concUnit = t.value; }); }
  else if (t.dataset.ek) {
    const row = t.closest('[data-entry-idx]'), ei = row ? +row.dataset.entryIdx : -1;
    if (ei >= 0 && !a.entries.length && Array.isArray(a.replicates) && a.replicates.length) assayLegacyUpgrade(a, true);
    if (ei >= 0 && a.entries[ei]) a.entries[ei][t.dataset.ek] = t.type === 'checkbox' ? t.checked : t.value;
  }
  render(); if (PROJ) queueSave();
});
const snapAssayState = () => ({list: JSON.stringify(assays), act: activeAssayId, step: PROJ ? curStep : '', fig: cur, pOpen: [...assayProtoOpen], bOpen: [...assayBlankOpen], mOpen: [...assayMoreCols]});
const applyAssaySnap = s => {
  assays = JSON.parse(s.list).map(x => { const o = makeAssay(x); if (x && x._modeTouched) o._modeTouched = true; if (x && x._plateWells) o._plateWells = x._plateWells; if (x && x._pathTouched) o._pathTouched = true; return o; }).filter(Boolean);
  activeAssayId = s.act && assays.some(x => x.id === s.act) ? s.act : (assays[assays.length - 1] ? assays[assays.length - 1].id : '');
  assayProtoOpen.clear(); s.pOpen.forEach(x => { if (assays.some(a => a.id === x)) assayProtoOpen.add(x); });
  assayBlankOpen.clear(); s.bOpen.forEach(x => { if (assays.some(a => a.id === x)) assayBlankOpen.add(x); });
  assayMoreCols.clear(); (s.mOpen || []).forEach(([k, v]) => { if (assays.some(a => a.id === k)) assayMoreCols.set(k, v); });
  if (PROJ && s.step) { if (s.step.startsWith('assay:') && !assays.some(a => 'assay:' + a.id === s.step)) selectStep(assays.length ? 'assay:' + assays[assays.length - 1].id : 'final'); else selectStep(s.step); }
  else { if (s.fig) cur = s.fig; render(); }
  if (PROJ) queueSave();
};
const pushAssayUndo = label => { const prev = snapAssayState(); pushUndo({label, now: () => { const curS = snapAssayState(); return () => applyAssaySnap(curS); }, fn: () => applyAssaySnap(prev)}); };
$('#assayCalcList').addEventListener('click', e => {
  const moreCols = e.target.closest('[data-assay-act="more-cols"]');
  if (moreCols) { const card = moreCols.closest('.assay-card'); if (!card) return; const expanded = card.classList.toggle('assay-more-cols'); assayMoreCols.set(card.dataset.assayId, expanded); moreCols.textContent = expanded ? 'Fewer columns' : 'More columns'; moreCols.setAttribute('aria-expanded', String(expanded)); return; }
  const csvA = e.target.closest('[data-assay-act="csv"]');
  if (csvA) { const card = csvA.closest('.assay-card'), a = card && assays.find(x => x.id === card.dataset.assayId); if (!a) return; const csv = buildAssayCsvString([a]); if (!csv) return toast('No assay results to export yet'); saveFile(`assay_${safe(a.name || a.id)}.csv`, csv); return; }
  const applyA = e.target.closest('[data-assay-act="apply-conc"]');
  if (applyA) { const card = applyA.closest('.assay-card'), a = card && assays.find(x => x.id === card.dataset.assayId); if (a) applyStandardConcToSteps(a); return; }
  const vwA = e.target.closest('[data-assay-act="view"]');
  if (vwA) {
    const card = vwA.closest('.assay-card'), a = card && assays.find(x => x.id === card.dataset.assayId); if (!a) return;
    activeAssayId = a.id;
    if (a.display && a.display.visible === false) a.display.visible = true;
    const pl = (a.display && a.display.placement) || '';
    if (!(pl === 'panel' || a.mode === 'kinetics' || a.mode === 'profile' || a.mode === 'standard' || !a.runId)) a.display = Object.assign({}, ASSAY_DISPLAY_DEF, a.display || {}, {placement: 'panel'});
    if (PROJ) selectStep('assay:' + a.id); else selectFig('assay:' + a.id);
    if (PROJ) queueSave(); return;
  }
  const delA = e.target.closest('[data-assay-del]');
  if (delA) { const id = delA.dataset.assayDel; if (!assays.some(x => x.id === id)) return; pushAssayUndo('delete assay'); assays = assays.filter(x => x.id !== id); if (activeAssayId === id) activeAssayId = assays[assays.length - 1] ? assays[assays.length - 1].id : ''; assayProtoOpen.delete(id); assayBlankOpen.delete(id); assayMoreCols.delete(id); if (PROJ && curStep === 'assay:' + id) selectStep(assays.length ? 'assay:' + assays[assays.length - 1].id : 'final'); else render(); if (PROJ) queueSave(); return; }
  const addB = e.target.closest('[data-blank-add]');
  if (addB) { const a = assays.find(x => x.id === addB.dataset.blankAdd); if (!a) return; a.blanks.push({val: 0, note: ''}); assayBlankOpen.add(a.id); render(); if (PROJ) queueSave(); return; }
  const delB = e.target.closest('[data-blank-del]');
  if (delB) { const card = delB.closest('.assay-card'), a = card && assays.find(x => x.id === card.dataset.assayId); if (!a || !a.blanks[+delB.dataset.blankDel]) return; pushAssayUndo('delete blank'); a.blanks.splice(+delB.dataset.blankDel, 1); render(); if (PROJ) queueSave(); return; }
  const addE = e.target.closest('[data-entry-add]');
  if (addE) {
    const a = assays.find(x => x.id === addE.dataset.entryAdd); if (!a) return;
    const rawUnit = (a.entries[0] && a.entries[0].rawUnit) || 'dA/min';
    if (a.mode === 'standard') {
      const role = addE.dataset.entryRole === 'standard' ? 'standard' : 'sample';
      const cu = (a.standard && a.standard.concUnit) || 'mg/mL';
      if (role === 'standard') a.entries.push({role: 'standard', name: '', conc: null, concUnit: cu, rawVals: [], dil: 1, excluded: false});
      else a.entries.push({role: 'sample', name: `Sample ${(a.entries || []).filter(x => x && x.role === 'sample').length + 1}`, stepRef: '', rawVals: [], dil: 1, excluded: false});
    } else if (a.mode === 'kinetics') a.entries.push({conc: null, concUnit: assayConcUnit(a), rawVals: [], rawUnit, dil: 1, series: ''});
    else if (a.mode === 'fractions') a.entries.push({fracLabel: '', rawVals: [], rawUnit, dil: 1, volMl: null, excluded: false});
    else if (a.mode === 'profile') a.entries.push({group: 'pH', xLabel: '', xNum: null, series: '', rawVals: [], rawSd: null, rawUnit, dil: 1});
    else a.entries.push({stepRef: '', name: `Step ${a.entries.length + 1}`, rawVals: [], rawUnit, dil: 1, volMl: null, volSd: null, protMgMl: null, protSd: null, protSource: 'auto'});
    render(); if (PROJ) queueSave(); return;
  }
  const delE = e.target.closest('[data-entry-del]');
  if (delE) { const card = delE.closest('.assay-card'), a = card && assays.find(x => x.id === card.dataset.assayId); if (!a) return; if (!a.entries.length && Array.isArray(a.replicates) && a.replicates.length) assayLegacyUpgrade(a, true); if (!a.entries[+delE.dataset.entryDel]) return; pushAssayUndo('delete assay row'); a.entries.splice(+delE.dataset.entryDel, 1); render(); if (PROJ) queueSave(); }
});
const splitRow = (line, d) => { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i];
  if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === d) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map(v => v.trim()); };
const ND_HEAD = /(a?\s?260\s*\/\s*a?\s?280|\ba\s?2[68]0\b|\ba\s?205\b|mg\s*\/\s*ml|[nµu]g\s*\/\s*[µu]l|conc)/i, ND_NAME = /sample\s*(name|id)|^"?sample"?\s*$/i;
const ND_UNITS = /^(mg|[µu]g)\s*\/\s*ml$|^(ng|[µu]g)\s*\/\s*[µu]l$/i; /* the concentration units parseNanoDrop reads or converts to mg/mL (or keeps as ng/µL for nucleic acid). µg/µL equals mg/mL, read as is */
const isWl = h =>/^\d{3}([.,]\d+)?\s*(nm)?$/i.test(String(h).trim()); /* NanoDrop Eight writes comma-decimal wavelength headers (250,0) */
function ndHeader(lines){ for (let i = 0; i < Math.min(lines.length, 80); i++) { const l = lines[i]; const d = (l.match(/\t/g) || []).length >= 2 ? '\t' : (l.match(/;/g) || []).length > (l.match(/,/g) || []).length ? ';' : ','; const H = splitRow(l, d);
    if (/^\s*vendor|:\s*$/i.test(H[0] || '')) continue; /* metadata rows ("Vendor: Agilent", "Sample Name:") are not the table header */
    if (H.some(h => ND_NAME.test(h)) && H.some(h => ND_HEAD.test(h))) {
        for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
            const row = splitRow(lines[j], d);
            if (row.some(v => ndNum(v, d) != null)) return {i, d, H, rows: 'samples'};
        }
    }
    if (/^(wavelength|wl|nm)/i.test(H[0] || '') && H.length > 1) {
        for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
            const row = splitRow(lines[j], d);
            if (row.some(v => ndNum(v, d) != null)) return {i, d, H, rows: 'wavelengths'};
        }
    }
} return null; }
