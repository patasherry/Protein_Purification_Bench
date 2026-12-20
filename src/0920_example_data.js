/* ---------- example data ---------- */
function exampleTraces(){
  let seed = 11; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  const gen = (peaks, drift) => { const rows = [];
    for (let i=0;i<=1500;i++){ const t = i*0.01; let y = 1.5 + drift*t;
      for (const [c,h,sd] of peaks) { const s = t < c ? sd : sd*1.4; y += h*Math.exp(-0.5*((t-c)/s)**2); }
      y += (rnd()-0.5)*1.1; rows.push([+t.toFixed(2), +y.toFixed(3)]); }
    return {rows, cols: ['Time (min)', 'Signal (mAU)'], xc: 0, yc: 1}; };
  traces.push(makeTrace('Standard mix (example)', gen([[2.62,92,0.055],[4.87,58,0.065],[7.45,134,0.075],[9.91,22,0.09]], 0.22), true));
  traces.push(makeTrace('Reaction, 30 min (example)', gen([[2.62,31,0.055],[4.87,118,0.065],[7.45,44,0.075],[11.32,67,0.1]], 0.3), true));
  traces.forEach(detectPeaks);
}

/* #1933 example project: a whole example project to look round the app with: a construct, expression and lysis, three runs (IMAC, reverse IMAC after SUMO
   cleavage, SEC), one SDS-PAGE gel whose lanes are those runs' fractions, NanoDrop readings and the final sample. Every number is invented and
   generated here (the plasmid is the synthetic stand-in the tests use), and every file goes through the same loaders as a user's own files. */
const EX_GB = `LOCUS       pET28-SUMO-example       4331 bp    DNA     circular SYN 01-OCT-2026
DEFINITION  Example project: pET-28 style His6-SUMO fusion of an invented protein (synthetic).
FEATURES             Location/Qualifiers
     source          1..4331
                     /organism="synthetic construct"
     promoter        201..219
                     /label="T7 promoter"
     protein_bind    226..250
                     /label="lac operator"
     RBS             271..283
                     /label="RBS"
     CDS             290..1939
                     /label="His6-SUMO-standin"
                     /translation="MGSSHHHHHHGSGLVPRGSHMMSDSEVNQEAKPEVKPEVKPETHINLKVSDGSSEIFF
                     KIKKTTPLRRLMEAFAKRQGKEMDSLRFLYDGIRIQADQTPEDLDMEDNDIIEAHREQ
                     IGGSLYDETQGMFSQCDVWMMNYSWRDDKSDCLWRLPNARNGYESCHLFIPPSDGRPV
                     KFQVKQNPIFDGFIIASWGKLAFQVNYWMFTYCRVPPPPESPCHDHRGEMYCEAWFVE
                     NYADHYPFKNYNSEESRSSLDFEMKSGTAHTNFVATLDKTNGNIVVTMIYHIPIHTSN
                     AAKSKHYNRNNDIEISHMHSYYASNDEPHSGQMDPRPDGGFAFWRFYYSNFVVFAAET
                     FQHHAKHLTIWMKVQFCNRWTQTFVFTTARGYAFGFSYEVCMTTVSEVCIHKCETRVA
                     DRMYTYTHKRTVSTITKVHRFQEPRMDIQDHLEFNFKFRIEPSGIGQTPMQHNMDNAM
                     VRRAPMTYLTDEIEDKKCGKFQKPFVTWSMDKCGQDKADKDYIDKERAMVQKYFCTIE
                     GKCGHLLTHLRTGKNAKCAATVHTSIR"
     misc_feature    290..352
                     /label="6xHis"
     misc_feature    353..646
                     /label="SUMO"
     terminator      2000..2047
                     /label="T7 terminator"
     CDS             complement(2448..3242)
                     /label="KanR"
     rep_origin      3443..4031
                     /label="ori"
ORIGIN
        1 atttgccgcc tgacaagtca atgcgatccg taggggcagc gcagtatgcc aagactatag
       61 gcactgtcgc atcacaaacg attaactgat aaatgagccc tttatgacac gggcatatga
      121 ctggtttacg atagtatgtc caacggcgag ctttacattt gctgtgagag gtacagggat
      181 tagtgagaag ccgtgcgtat taatacgact cactataggc gccttggaat tgtgagcgga
      241 taacaattcc agccggtggc gaacagtatt aaggagatat accgacctga tgggcagcag
      301 ccatcatcat catcatcatg gcagcggcct ggtgccgcgt ggcagccata tgatgagcga
      361 tagcgaagtg aaccaggaag cgaaaccgga agtgaaaccg gaagtgaaac cggaaaccca
      421 tattaacctg aaagtgagcg atggcagcag cgaaattttt tttaaaatta aaaaaaccac
      481 cccgctgcgt cgtctgatgg aagcgtttgc gaaacgtcag ggcaaagaaa tggatagcct
      541 gcgttttctg tatgatggca ttcgtattca ggcggatcag accccggaag atctggatat
      601 ggaagataac gatattattg aagcgcatcg tgaacagatt ggcggcagcc tgtatgatga
      661 aacccagggc atgtttagcc agtgcgatgt gtggatgatg aactatagct ggcgtgatga
      721 taaaagcgat tgcctgtggc gtctgccgaa cgcgcgtaac ggctatgaaa gctgccatct
      781 gtttattccg ccgagcgatg gccgtccggt gaaatttcag gtgaaacaga acccgatttt
      841 tgatggcttt attattgcga gctggggcaa actggcgttt caggtgaact attggatgtt
      901 tacctattgc cgtgtgccgc cgccgccgga aagcccgtgc catgatcatc gtggcgaaat
      961 gtattgcgaa gcgtggtttg tggaaaacta tgcggatcat tatccgttta aaaactataa
     1021 cagcgaagaa agccgtagca gcctggattt tgaaatgaaa agcggcaccg cgcataccaa
     1081 ctttgtggcg accctggata aaaccaacgg caacattgtg gtgaccatga tttatcatat
     1141 tccgattcat accagcaacg cggcgaaaag caaacattat aaccgtaaca acgatattga
     1201 aattagccat atgcatagct attatgcgag caacgatgaa ccgcatagcg gccagatgga
     1261 tccgcgtccg gatggcggct ttgcgttttg gcgtttttat tatagcaact ttgtggtgtt
     1321 tgcggcggaa acctttcagc atcatgcgaa acatctgacc atttggatga aagtgcagtt
     1381 ttgcaaccgt tggacccaga cctttgtgtt taccaccgcg cgtggctatg cgtttggctt
     1441 tagctatgaa gtgtgcatga ccaccgtgag cgaagtgtgc attcataaat gcgaaacccg
     1501 tgtggcggat cgtatgtata cctataccca taaacgtacc gtgagcacca ttaccaaagt
     1561 gcatcgtttt caggaaccgc gtatggatat tcaggatcat ctggaattta actttaaatt
     1621 tcgtattgaa ccgagcggca ttggccagac cccgatgcag cataacatgg ataacgcgat
     1681 ggtgcgtcgt gcgccgatga cctatctgac cgatgaaatt gaagataaaa aatgcggcaa
     1741 atttcagaaa ccgtttgtga cctggagcat ggataaatgc ggccaggata aagcggataa
     1801 agattatatt gataaagaac gtgcgatggt gcagaaatat ttttgcacca ttgaaggcaa
     1861 atgcggccat ctgctgaccc atctgcgtac cggcaaaaac gcgaaatgcg cggcgaccgt
     1921 gcataccagc attcgttaag ccgatgctaa tattctgatt tggggttgat ttgcgcttca
     1981 ggcgctaaag tggttttgac tagcataacc ccttggggcc tctaaacggg tcttgagggg
     2041 ttttttgcaa ttcgtacctt gggggtcgtt accactctgt tcccacgagc ggcatttctg
     2101 gatggccagc ttttgacatt taatttcacc cataaaccag cgtaaagctg caagtggctc
     2161 catgaactta gctgctagtg tcagactcgc ctcggatcct tactacacta acttgaacgc
     2221 ctagtggtca aagagtactg gtaatcgtcg gtatctatat aagcagggga ggggaaacat
     2281 ttgttctcag ccggtgactc ctaatgctaa gacatttccc ttcagggggg gctcccccgc
     2341 gatgccataa atctgagcaa ccagctgaag caggcacgac agtgcgacat tatatcactg
     2401 tggtaggtta gcttcatcta atgtccaact agccggccaa ttcgcattta ctgcactttg
     2461 catttcattt cgcaaatttt ttcaatgcca cgatcacgct gcggcgccac gctgcacaga
     2521 tccagggtgc catactgggt ataggtatgc tgaaaatgca catacgcttc gcagccaatg
     2581 cccggcgcca cgcagcacgc gccaatgctg gtataacgcc aatagttcac gcacgctttc
     2641 ggtttaaaat cttcacgaaa aatcgcaaag ccgctatagt tatgaaacca cagccactga
     2701 atcacgttgg tttccaggtt ccacgcgcac gcgcaataaa tgctaaagca gttggtctgc
     2761 tgatacagaa aaatgcacgc catccacagt ttggtcaggc aatagccaat acgatccatg
     2821 ttaaaccagt tcggtttgtt cggcactttt tcccaggtca cacggttgca ggtttctttg
     2881 cccggcattt tgcccgggcc atggcagttc ataatggtat atttccaatg gctggtttta
     2941 aaacgtttat acatgccttt atagttatca atgcccaggc taaaatgttc ataatccgca
     3001 aacggggtgc aatcggtcat atcaaagcag caggtggtac gatcgttctg gttaaaatct
     3061 tccgggctgc cacgataacg aatacggcta tacgccgcgc cacgggtacg gttcggctga
     3121 atccacagct gcagcacacg atacggttcc atgcacacgc aatgaataaa ttcgttcggg
     3181 ccggtcgggc aatgccagcc gctatgatac ggataaatgc cataatccgg atagcacatc
     3241 atgtaacatg tccttttgac gggagcaggt cgcctcaaga taagagtaaa cctgcctacc
     3301 aaaactttaa gccggcagaa gcttaactat acccaccgat gtgtactctg ttacaccgtc
     3361 agtgagtgta atgctctggc tagagcccac gcttccggct tcgtcctcgt gctccaagta
     3421 cgataccgca aggcagacgc tgggcaacgc ccgctgcttt aatcgctacc aaaacgcaaa
     3481 caaaagcata cccaaaagta cacgggtgag ggaggtgata tagtacagct acgaagtatc
     3541 tggcgcctca ataggattat agcggtctct caggctgctt gccgtccggc ccggccgcga
     3601 cactccggtg caagcttaat tcgtacgtac ttcccattgg atctcgttta tcgattaagc
     3661 ccgatctagg ttcctagagg ttaaattgga cgtcttccca ctccgttgct gcgtgtctag
     3721 gcggtttagc gtaagcgaac aggaccctgc ctcagctcat aagtccttat tctctcacgt
     3781 tgtgttacga aagattcact cgaggtcgtg tgagggttgg gctagcggca attatgaaac
     3841 tatcacatca cataagcggg ctagatataa tttaatctta atccataaaa cactagctca
     3901 gcagttgaaa aaatggctag gttccagctt ttggggagac gtctttctga gggtcagccg
     3961 tgattccgat tcgattagac tggtccccac gggtccatga gtacgaggaa actcggtatc
     4021 gagcctaaaa gttataaggc atctcgccca ggaaagtaac gacgtatggg tagttctcca
     4081 tcaccagcta taatggctag cgcactctcg ttccagggcg tagttacact gagcgtgcca
     4141 tgtcagcatg ctagcgtatc gccccccaat gccccgcaat agggtaattc gccgacgagt
     4201 aagcgtagat tacacaccca ggaaacgatc tagacagatt gaaatcccct tcattatagg
     4261 tcgtgtagcg ctagacagtc acctttaaag gaagaatcag aggcaagatc tacgtggcag
     4321 tctcgtgttg a
//
`;
const EX_REV_FT = 150; /* mAU: the reverse IMAC flow-through plateau, set so the step recovers about 75% of the cleaved protein */
function exRuns(){
  let seed = 20261130; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647, gn = () => { let s = 0; for (let k = 0; k < 6; k++) s += rnd(); return s - 3; };
  const g = (x, c, s) => Math.exp(-0.5*((x - c)/s)**2), sig = (x, c, w) => 1/(1 + Math.exp(-(x - c)/w));
  const csv = (o) => { const N = Math.round(o.end/o.dx) + 1, fr = o.fr, log = o.log, rows = ['Chrom.1,,Chrom.1,,Chrom.1,,Chrom.1,,Chrom.1,,Chrom.1,', 'UV,,Conductivity,,Gradient Concentration,,Fraction,,Injection,,Run Log,', 'ml,mAU,ml,mS/cm,ml,%B,ml,Fraction,ml,Injection,ml,Logbook'];
    for (let j = 0; j < N; j++) { const x = j*o.dx, b = o.pB(x), c = [x.toFixed(3), (o.uv(x) + gn()*0.5).toFixed(3), x.toFixed(3), o.cond(x, b).toFixed(3), x.toFixed(3), b.toFixed(2)];
      c.push(...(j < fr.length ? [fr[j][0].toFixed(2), fr[j][1]] : ['', '']), ...(j === 0 ? [o.inj.toFixed(2), 'Inject'] : ['', '']), ...(j < log.length ? [log[j][0].toFixed(2), log[j][1]] : ['', '']));
      rows.push(c.join(',')); }
    return rows.join('\r\n') + '\r\n'; };
  const tubes = (pre, from, to, step, n0) => { const out = []; let k = n0 || 1; for (let v = from; v < to - 1e-9; v += step) out.push([v, pre + (k++)]); return out; };
  /* 1. IMAC, HisTrap FF crude 5 mL: load and wash at 4% B, 10% B wash, 10 to 100% B over 40 mL. The fusion elutes at 46.5 mL */
  const imacB = v => v < 25 ? 4 : v < 30 ? 10 : v < 70 ? 10 + 90*(v - 30)/40 : 100;
  const imac = csv({end: 90, dx: 0.05, inj: 0.5, pB: imacB, cond: (v, b) => 31 + b*0.04,
    uv: v => 12 + imacB(v)*0.12 + 1850*sig(v, 2, 0.35)*(1 - sig(v, 14, 0.9)) + 120*g(v, 27.2, 0.6) + 675*g(v, 46.5, 2.1) + 140*g(v, 58, 1.6),
    fr: [...tubes('FT', 2, 22, 4), [22, 'Waste'], ...tubes('A', 30, 54, 2), [54, 'Waste']],
    log: [[0, 'Method Run 11/24/2026 10:14:05 AM -08:00 Method: HisTrap_5mL_gradient Result: /DefaultHome/Example/IMAC_001'], [0, '"Base CV, 4.83 {ml}, HisTrap FF crude, 5 ml"'], [0, 'Phase Equilibration'],
      [0.5, 'Phase Sample Application'], [14, 'Phase Wash'], [25, 'Phase Wash 2 (10% B)'], [30, 'Phase Elution'], [70, 'Phase Hold'], [82, 'Phase Re-equilibration'], [90, 'End of method']]});
  /* 2. reverse IMAC after SUMO protease: the cleaved protein flows through (B2 to B6), the His-SUMO tag and the protease bind and elute */
  const revB = v => v < 30 ? 4 : v < 40 ? 4 + 96*(v - 30)/10 : 100;
  const rev = csv({end: 50, dx: 0.05, inj: 0.5, pB: revB, cond: (v, b) => 30 + b*0.04,
    uv: v => 10 + revB(v)*0.1 + EX_REV_FT*sig(v, 4, 0.5)*(1 - sig(v, 24, 0.8)) + 260*g(v, 35.5, 1.2) + 40*g(v, 37.5, 0.9),
    fr: [...tubes('B', 2, 26, 4), [26, 'Waste'], ...tubes('B', 30, 42, 2, 7), [42, 'Waste']],
    log: [[0, 'Method Run 11/25/2026 9:02:11 AM -08:00 Method: HisTrap_5mL_reverse Result: /DefaultHome/Example/Reverse_IMAC_001'], [0, '"Base CV, 4.83 {ml}, HisTrap FF crude, 5 ml"'], [0, 'Phase Equilibration'],
      [0.5, 'Phase Sample Application'], [26, 'Phase Wash'], [30, 'Phase Elution'], [40, 'Phase Hold'], [50, 'End of method']]});
  /* 3. SEC, Superdex 200 Increase 10/300 GL, isocratic: a small aggregate at the void, the protein at 13.3 mL, a little free tag at 17.4 mL */
  const sec = csv({end: 26, dx: 0.01, inj: 0, pB: () => 0, cond: () => 15.2,
    uv: v => 1.5 + 9*g(v, 8.6, 0.25) + 2550*g(v, 13.3, 0.42) + 14*g(v, 17.4, 0.4),
    fr: [...tubes('C', 8, 14, 0.5), ...tubes('D', 14, 20, 0.5), [20, 'Waste']],
    log: [[0, 'Method Run 11/26/2026 2:30:40 PM -08:00 Method: S200_Increase_10_300 Result: /DefaultHome/Example/SEC_S200_001'], [0, '"Base CV, 24.0 {ml}, Superdex 200 Increase 10/300 GL"'], [0, 'Phase Sample Application'], [0, 'Inject sample (loop), 0.5 ml'], [0.5, 'Phase Elution'], [26, 'End of method']]});
  return [['Example_IMAC_HisTrap_5mL_gradient_001.csv', imac], ['Example_Reverse_IMAC_HisTrap_5mL_001.csv', rev], ['Example_SEC_Superdex200_Increase_10_300_001.csv', sec]];
}
/* the example SDS-PAGE gel, drawn like a destained Coomassie gel photographed on a light box */
const EX_LANES = ['M', 'Lysate', 'FT2', 'A8', 'A9', 'A10', 'Cleaved', 'B3', 'B9', 'C11', 'C12', 'D2'];
function exGelBlob(){
  const W = 1100, H = 760, top = 92, bot = 712, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = '#e6e9f2'; x.fillRect(0, 0, W, H);
  const ymw = mw => top + 34 + (Math.log10(250) - Math.log10(mw))/(Math.log10(250) - Math.log10(10))*(bot - top - 60);
  const lw = 66, gap = 16, x0 = (W - EX_LANES.length*lw - (EX_LANES.length - 1)*gap)/2;
  const band = (i, mw, a, hgt) => { const X = x0 + i*(lw + gap), Y = ymw(mw), h = (hgt || 5) + 7*a, gr = x.createLinearGradient(0, Y - h, 0, Y + h);
    const col = al => `rgba(24,32,92,${(al*Math.min(1, a)).toFixed(3)})`; gr.addColorStop(0, col(0)); gr.addColorStop(0.5, col(0.92)); gr.addColorStop(1, col(0));
    x.fillStyle = gr; x.beginPath(); x.ellipse(X + lw/2, Y, lw/2 - 4, h, 0, 0, 2*Math.PI); x.fill(); };
  [[250, .5], [150, .55], [100, .6], [75, .85], [50, .65], [37, .7], [25, .6], [20, .55], [15, .5], [10, .45]].forEach(([m, a]) => band(0, m, a, 3));
  const crude = [[150, .3], [110, .28], [85, .42], [70, .45], [64.0, .4], [55, .32], [45, .5], [40, .4], [33, .45], [28, .32], [24, .36], [19, .3], [15, .26]];
  crude.forEach(([m, a]) => band(1, m, a, 4)); crude.forEach(([m, a]) => band(2, m, m === 64.0 ? 0.06 : a*0.95, 4));
  [[3, .55], [4, 1], [5, .6]].forEach(([i, a]) => { band(i, 64.0, a, 6); if (a === 1) band(i, 70, 0.12, 3); });
  band(6, 64.0, 0.12, 4); band(6, 50.4, 0.85, 6); band(6, 27, 0.25, 3); band(6, 13.5, 0.55, 4);
  band(7, 50.4, 0.9, 6); band(8, 13.5, 0.6, 4); band(8, 27, 0.3, 3); band(8, 64.0, 0.1, 3);
  [[9, .7], [10, 1], [11, .45]].forEach(([i, a]) => band(i, 50.4, a, 6));
  const d = x.getImageData(0, 0, W, H), p = d.data; let s = 7; const r = () => (s = (s*16807) % 2147483647)/2147483647;
  for (let k = 0; k < p.length; k += 4) { const n = (r() - 0.5)*7; p[k] += n; p[k + 1] += n; p[k + 2] += n; }
  x.putImageData(d, 0, 0);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
function exAgaroseDataUrl(){
  const W = 500, H = 320, top = 28, bot = 296, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = '#141720'; x.fillRect(0, 0, W, H);
  /* migration in mm: mig(bp) = 18 + (4 - log10(bp))*32, mapped linearly from well (y = top + 12) across 72 mm of gel */
  const yBp = bp => top + 12 + (18 + (4 - Math.log10(bp))*32)/72*(bot - top - 18);
  const nL = 5, lw = W/nL;
  for (let i = 0; i < nL; i++) { x.fillStyle = '#090b10'; x.strokeStyle = '#2c3242'; x.lineWidth = 1; x.fillRect(i*lw + lw*0.2, top, lw*0.6, 8); x.strokeRect(i*lw + lw*0.2, top, lw*0.6, 8); }
  const band = (i, bp, a, hh) => { const cx = (i + 0.5)*lw, cy = yBp(bp), h = hh || 4.2, gr = x.createRadialGradient(cx, cy, 1, cx, cy, lw*0.38);
    gr.addColorStop(0, `rgba(235,248,255,${Math.min(1, a).toFixed(3)})`); gr.addColorStop(0.7, `rgba(180,225,255,${(a*0.55).toFixed(3)})`); gr.addColorStop(1, 'rgba(180,225,255,0)');
    x.save(); x.translate(cx, cy); x.scale(1, h/(lw*0.36)); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, lw*0.36, 0, 2*Math.PI); x.fill(); x.restore(); };
  [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1200, 1000, 900, 800, 700, 600, 500, 400, 300, 200].forEach(bp => band(0, bp, (bp === 3000 || bp === 1000 || bp === 500) ? 0.95 : 0.58, 3.2));
  band(1, 180, 0.14, 3); /* PCR-1 failed attempt: faint primer-dimer trace only */
  band(2, 1333, 0.96, 5.2); /* PCR-2 successful 1,333 bp insert amplicon */
  band(3, 3038, 0.88, 4.8); /* Linearized 3,038 bp pET-28a-SUMO vector backbone */
  const d = x.getImageData(0, 0, W, H), p = d.data; let s = 19; const r = () => (s = (s*16807) % 2147483647)/2147483647;
  for (let k = 0; k < p.length; k += 4) { const n = (r() - 0.5)*8; p[k] = Math.max(0, Math.min(255, p[k] + n)); p[k + 1] = Math.max(0, Math.min(255, p[k + 1] + n)); p[k + 2] = Math.max(0, Math.min(255, p[k + 2] + n)); }
  x.putImageData(d, 0, 0);
  return c.toDataURL('image/png');
}
function exPopulateCloning(){
  clApply('pcr');
  const c = CL(), byK = k => c.stages.find(s => s.kind === k), insSeq = (prep.gb && prep.gb.seq ? prep.gb.seq.slice(646, 1939) : '').toUpperCase();
  const fill = (k, f, extra) => { const s = byK(k); if (!s || !s.at[0]) return null; const a = s.at[0]; a.st = 'done'; Object.assign(a.f, f); if (extra) extra(s, a); return a; };
  fill('design', {_d: '2026-11-16', _op: 'PS', construct: 'pET28-SUMO-example', target: 'Standin', insert: 'standin', organism: 'Synthetic construct (E. coli codon-optimized)',
    template: 'Synthetic gene fragment syn-standin-01', insertSeq: insSeq, vector: 'pET-28a-SUMO', method: 'Gibson Assembly', expLen: '4331',
    frame: 'In-frame C-terminal fusion to His6-SUMO (Ulp1 site IGG↓SLYD)', junctions: '5′ SUMO-insert: ...CAGATTGGCGGC|AGCCTGTATGAT...; 3′ insert-vector: ...AGCATTCGTTAA|GCCGATGCTAAT...'});
  const aPr = fill('primers', {_d: '2026-11-16', _op: 'PS', fName: 'oEX01_standin_F', fAdd: 'ATCGTGAACAGATTGGCGGC', fBind: 'AGCCTGTATGATGAAACCCAGG', fSeq: 'ATCGTGAACAGATTGGCGGCAGCCTGTATGATGAAACCCAGG',
    fTm: '64.2', fGC: '52.4', rName: 'oEX02_standin_R', rAdd: 'ATCAGAATATTAGCATCGGC', rBind: 'TTAACGAATGCTGGTATGCACG', rSeq: 'ATCAGAATATTAGCATCGGCTTAACGAATGCTGGTATGCACG',
    rTm: '63.5', rGC: '45.2', amplicon: '1333', qc: '20 bp Gibson overlaps; no hairpins > 42 °C; unique binding positions 647..668 and 1918..1939.'});
  const sPcr = byK('pcr_setup');
  if (sPcr && sPcr.at[0]) {
    Object.assign(sPcr.at[0], {st: 'fail', from: aPr ? aPr.id : ''});
    Object.assign(sPcr.at[0].f, {_d: '2026-11-17', _op: 'PS', pol: 'Q5 High-Fidelity 2X Master Mix', tplAmt: '1 ng', primerConc: '0.5', vol: '25', template: 'syn-standin-01',
      fPrimer: 'oEX01_standin_F', rPrimer: 'oEX02_standin_R', reps: '1', ntc: 'Water NTC (clean)', expSize: '1333', _n: 'Annealing at 68 °C produced no 1,333 bp band (lane PCR-1); repeated at 64 °C with 3% DMSO.'});
    sPcr.at.push({id: clNextId('a'), st: 'done', from: aPr ? aPr.id : '', ck: {}, f: {_d: '2026-11-18', _op: 'PS', pol: 'Q5 High-Fidelity 2X Master Mix', tplAmt: '2 ng', primerConc: '0.5', vol: '50',
      template: 'syn-standin-01', fPrimer: 'oEX01_standin_F', rPrimer: 'oEX02_standin_R', reps: '1', additives: '3% DMSO', pos: 'pET28 control amplicon', ntc: 'Water NTC (clean)', expSize: '1333',
      _n: 'Clean single 1,333 bp amplicon at 64 °C annealing (lane PCR-2).'}});
  }
  const aPcr2 = sPcr && sPcr.at[1] ? sPcr.at[1] : null, agUrl = exAgaroseDataUrl(), nb = AG_LADDERS.neb1kbplus;
  const aGel = fill('gel', {_d: '2026-11-18', _op: 'PS', gel: 'Example_Agarose_PCR.png', ladder: nb.name, pct: '1.0', expSize: '1333'}, (s, a) => {
    a.from = aPcr2 ? aPcr2.id : '';
    const lanes = [
      {label: 'M', type: 'DNA ladder', expected: ''},
      {label: 'PCR-1', type: 'Sample', expected: '1333 bp'},
      {label: 'PCR-2', type: 'Sample', expected: '1333 bp', migration: '46.0'},
      {label: 'Vector', type: 'Sample', expected: '3038 bp', migration: '34.56'},
      {label: 'NTC', type: 'No-template control', expected: ''}
    ];
    agEvenLanes(lanes);
    s.gel = {name: 'Example_Agarose_PCR.png', image: agUrl, imageId: '', origName: 'Example_Agarose_PCR.png', origImage: agUrl, origImageId: '', rawId: '', origRawId: '', replaced: false,
      figGenerated: true, date: '2026-11-18', operator: 'PS', experiment: 'standin insert PCR & pET-28a-SUMO backbone verification',
      ladderPreset: 'neb1kbplus', ladderProduct: nb.name, ladderManufacturer: nb.manufacturer, ladderCat: nb.catalog, ladderSizes: nb.sizes,
      calPoints: [{y: '18.0', bp: 10000}, {y: '34.73', bp: 3000}, {y: '44.37', bp: 1500}, {y: '50.0', bp: 1000}, {y: '59.63', bp: 500}],
      pct: '1.0', buffer: '1× TAE', stain: 'SYBR Safe', voltage: '110 V', duration: '40 min', orientation: 'top-to-bottom', bottomToTop: false, showMigration: false,
      instrument: 'Bio-Rad GelDoc Go', exposure: '420 ms (auto)', brightness: '', contrast: '', adjustments: {}, adj: null, adjImage: null,
      adjBrightnessContrast: false, lanesCroppedRearranged: false, notes: 'PCR-1 (68 °C) negative; PCR-2 (64 °C + 3% DMSO) clean 1,333 bp product excised for assembly.',
      deviations: '', annotations: [], lanes, bands: [
        canonAgBand({lane: 2, sampleId: 'PCR-2', migration: '46.0', expected: '1333 bp', observed: '', category: 'Expected product', intensity: 'High', selected: true, confidence: 'Confirmed', notes: 'Excised for gel extraction'}),
        canonAgBand({lane: 3, sampleId: 'Vector', migration: '34.56', expected: '3038 bp', observed: '', category: 'Linear plasmid', intensity: 'High', selected: true, confidence: 'Confirmed', notes: 'DpnI-treated pET-28a-SUMO backbone'})
      ], publicationView: false, results: {}};
    agSyncBandSizes(s.gel); agSyncLaneBands(s.gel);
  });
  const aCln = fill('cleanup', {_d: '2026-11-18', _op: 'PS', method: 'Gel extraction', kit: 'Monarch DNA Gel Extraction Kit (NEB T1020), lot 10194412', eluBuf: '10 mM Tris-HCl pH 8.5', eluVol: '20', recovery: '42 ng/µL (A260/A280 1.86), 840 ng'}, (_, a) => { a.from = aGel ? aGel.id : ''; });
  fill('vector_prep', {_d: '2026-11-18', _op: 'PS', source: 'pET-28a-SUMO stock', how: 'Inverse PCR + DpnI digest', enz: 'Q5 inverse PCR + DpnI (37 °C, 1 h)', expSize: '3038', dephos: 'No', cleanup: 'Gel extraction', conc: '55', gel: 'Example_Agarose_PCR.png'});
  const aAsm = fill('assembly', {_d: '2026-11-19', _op: 'PS', method: 'Gibson Assembly', vector: 'Linearized pET-28a-SUMO (3,038 bp, 55 ng)', inserts: 'standin amplicon PCR-2 (1,333 bp, 48 ng)', conc: 'Vector 55 ng/µL; insert 42 ng/µL',
    ratio: '2:1 insert:vector', total: '20', kit: 'NEBuilder HiFi DNA Assembly Master Mix (NEB E2621)', inc: '50 °C, 15 min', controls: 'Vector-only control (2 colonies)', outcome: 'Assembled pET28-SUMO-example (4,331 bp)'}, (_, a) => { a.from = aCln ? aCln.id : ''; });
  const aTr = fill('transform', {_d: '2026-11-19', _op: 'PS', dna: '2', host: 'NEB 5-alpha', cells: 'NEB 5-alpha C2987H, lot 10214835, aliquot #4', method: 'Heat shock', recovery: '950 µL SOC, 37 °C, 60 min',
    antibiotic: 'Kanamycin (50 µg/mL)', plate: 'LB-Kan-20261119-A', plated: '100 µL neat + remainder', inc: '37 °C, 16 h', colonies: '148', ctrl: 'Vector-only: 2 colonies'}, (_, a) => { a.from = aAsm ? aAsm.id : ''; });
  const aScr = fill('screen', {_d: '2026-11-20', _op: 'PS', ids: 'Colony 1, Colony 2, Colony 3, Colony 4', plate: 'LB-Kan-20261119-A', method: 'Colony PCR', primers: 'T7_fwd / T7_term_rev',
    expected: '1,847 bp cassette', observed: 'Colonies 1, 3, 4: 1.85 kb; Colony 2: 0.55 kb (empty vector)', result: 'Positive', kept: 'Colony 1, Colony 3', stock: 'Box 1, A1 & A3 (−80 °C)'}, (_, a) => { a.from = aTr ? aTr.id : ''; });
  const aMp = fill('miniprep', {_d: '2026-11-21', _op: 'PS', colony: 'Colony 3 (5 mL LB + Kan)', cultVol: '5', spin: '6,800 × g, 3 min; 17,900 × g, 10 min', p1: '250', p2: '250', n3: '350',
    washes: '500 µL PB, 750 µL PE + 1 min dry spin', elu: '10 mM Tris-HCl pH 8.5', eluVol: '50', conc: '186', r280: '1.88', r230: '2.15', sampleId: 'MP-pET28-SUMO-ex-c3',
    loc: '−20 °C plasmid box 2, C4', seqSub: '10 µL at 30 ng/µL to Plasmidsaurus'}, (_, a) => { a.from = aScr ? aScr.id : ''; for (let k = 0; k < 11; k++) a.ck[k] = 1; });
  const aSeq = fill('seq', {_d: '2026-11-22', _op: 'PS', provider: 'Plasmidsaurus', method: 'Whole-plasmid sequencing (nanopore)', primers: 'Primer-free nanopore consensus', order: 'PS-2026-88412',
    file: 'MP-pET28-SUMO-ex-c3.gbk', aln: '4,331 / 4,331 bp exact match (100% identity across T7 promoter, His6-SUMO, Ulp1 site and standin ORF)', coverage: '410× mean depth',
    expMut: 'Not applicable', unexpected: 'None', reviewer: 'PS', reviewed: '2026-11-22'}, (_, a) => { a.from = aMp ? aMp.id : ''; });
  const aSel = fill('select', {_d: '2026-11-22', _op: 'PS', clone: 'Colony 3', plasmid: 'pET28-SUMO-example', stock: 'Box 1, A3 (−80 °C)', ver: 'Sequence verified'}, (_, a) => { a.from = aSeq ? aSeq.id : ''; });
  fill('transfer', {_d: '2026-11-23', _op: 'PS', plasmid: 'pET28-SUMO-example', clone: 'Colony 3', host: 'E. coli BL21(DE3)', marker: 'Kanamycin, 50 µg/mL', _sync: 1}, (_, a) => { a.from = aSel ? aSel.id : ''; });
}
function exNanoDropTsv(){
  const wls = []; for (let w = 220; w <= 350; w += 5) wls.push(w);
  const g = (w, c, s) => Math.exp(-0.5*((w - c)/s)**2);
  /* realistic aromatic Trp/Tyr UV band peaking at 280 nm with peptide rise below 240 nm, normalized so A(280) = a280 and A(260)/A(280) = r260 */
  const shape = (w, kPep) => 0.86*g(w, 280, 11.2) + 0.22*g(w, 289, 5.2) + kPep*Math.exp(-(w - 220)/9.2) + 0.0005;
  const row = (nm, a280, r260) => {
    const s280Base = shape(280, 0), e280 = Math.exp(-(280 - 220)/9.2), s260Base = shape(260, 0), e260 = Math.exp(-(260 - 220)/9.2);
    const kPep = Math.max(0.2, (r260*s280Base - s260Base)/(e260 - r260*e280)), norm = a280/shape(280, kPep);
    const abs = wls.map(w => (w >= 335 ? 0.002 : Math.max(0, shape(w, kPep)*norm)).toFixed(3));
    return [nm, 'Protein A280', a280.toFixed(2), (a280*r260).toFixed(2), r260.toFixed(2), '2.08', ...abs].join('\t');
  };
  return [['Sample Name', 'Sample Type', 'A280', 'A260', 'A260/A280', 'A260/A230', ...wls].join('\t'),
    row('IMAC pool A8-A10', 2.43, 0.58), row('Reverse IMAC pool B2-B6', 0.67, 0.57),
    row('SEC pool C11-D1 #1', 6.76, 0.56), row('SEC pool C11-D1 #2', 6.84, 0.56)].join('\n') + '\n';
}
function exPdbText(seq){
  const to3 = {}; Object.entries(AA3).slice(0, 20).forEach(([a3, a1]) => { to3[a1] = a3; });
  const L = ['TITLE     SYNTHETIC ALPHA-BETA ROSSMANN-LIKE MODEL OF CLEAVED STANDIN MONOMER',
    'COMPND    MOL_ID: 1;', 'COMPND   2 MOLECULE: STANDIN;', 'COMPND   3 CHAIN: A;'];
  /* 8-stranded curved central beta-sheet flanked by alpha-helices on both faces (~3.8 A Ca-Ca spacing) */
  let x = -18, y = -10, z = -12;
  for (let i = 0; i < seq.length; i++) {
    const blk = Math.floor(i / 27), k = i % 27, sgn = blk % 2 ? -1 : 1;
    if (k < 8) { /* beta-strand */
      const bx = (blk - 3.5)*4.6;
      x = bx + 0.35*Math.sin(blk*0.7); y = sgn*(-11 + k*3.1) + ((k % 2) ? 0.45 : -0.45); z = -2.2 + 2.8*Math.cos((blk - 3.5)*0.32) + ((k % 2) ? 0.55 : -0.55);
    } else if (k < 12) { /* beta-alpha loop */
      const t = (k - 7)/5, hx0 = (blk - 3.2)*4.8, hz0 = (blk % 2 ? 1 : -1)*9.5;
      x = x*(1 - t) + hx0*t; y = y*(1 - t) + (sgn*12.5)*t; z = z*(1 - t) + hz0*t;
    } else if (k < 24) { /* alpha-helix: 3.6 res/turn, 1.5 A rise/res, 2.3 A radius */
      const hj = k - 12, ang = hj*(2*Math.PI/3.6), face = blk % 2 ? 1 : -1;
      x = (blk - 3.2)*4.8 + 2.3*Math.cos(ang); y = sgn*(11.5 - hj*1.5); z = face*9.5 + 2.3*Math.sin(ang);
    } else { /* alpha-beta turn */
      const t = (k - 23)/4, nx = (blk + 1 - 3.5)*4.6;
      x = x*(1 - t) + nx*t; y = y*(1 - t) + (-sgn*-11)*t; z = z*(1 - t) + (-2.2)*t;
    }
    const r3 = to3[seq[i]] || 'ALA', sn = String(i + 1).padStart(5), rn = String(i + 1).padStart(4);
    L.push(`ATOM  ${sn}  CA  ${r3} A${rn}    ${x.toFixed(3).padStart(8)}${y.toFixed(3).padStart(8)}${z.toFixed(3).padStart(8)}  1.00 88.50           C`);
  }
  L.push('TER', 'END');
  return L.join('\n') + '\n';
}
function exMutantPrepSnapshot(baseOpt){
  const mp = JSON.parse(JSON.stringify(PREP_DEF)); mp.on = true; mp.includeCloning = true;
  Object.assign(mp, {name: 'pET28-SUMO-standin-K142A', backbone: 'pET-28a-SUMO', parentConstructId: 'pET28-SUMO-example',
    trPlasmid: 'pET28-SUMO-standin-K142A', trMethod: 'Heat shock', trSel: 'Kanamycin, 50 µg/mL', strain: 'E. coli BL21(DE3)'});
  canonCloning(mp); mp.cloning.type = 'cloning'; mp.cloning.tpl = 'ath';
  const stgs = [['s1', 'design_mut', '', 'done', {_d: '2026-11-27', _op: 'PS', parent: 'pET28-SUMO-example', mutType: 'Substitution', pos: 'K142A (active-site lysine)', codonFrom: 'AAA', codonTo: 'GCG', expLen: '4331'}],
    ['s2', 'primers', '', 'done', {_d: '2026-11-27', _op: 'PS', fName: 'oEX05_K142A_F', fSeq: 'GCGAACATTGTGGTGACCATGATTTATC', fTm: '63.8', rName: 'oEX06_K142A_R', rSeq: 'GGTTTTATCCAGGGTCGCCACAAAG', rTm: '64.1', amplicon: '4331'}],
    ['s3', 'pcr_setup', '', 'done', {_d: '2026-11-28', _op: 'PS', pol: 'Q5 High-Fidelity 2X Master Mix', tplAmt: '0.5 ng', primerConc: '0.5', vol: '25', template: 'pET28-SUMO-example', expSize: '4331'}],
    ['s4', 'kld', '', 'todo', {}], ['s5', 'transform', '', 'todo', {}], ['s6', 'miniprep', '', 'todo', {}], ['s7', 'seq', '', 'todo', {}], ['s8', 'select', '', 'todo', {}], ['s9', 'transfer', '', 'todo', {}]];
  mp.cloning.stages = stgs.map(([id, kind, name, st, f], i) => ({id, kind, name, skip: false, at: [{id: 'a' + (i + 1), st, from: i === 2 ? 'a2' : '', f, ck: {}}]}));
  const o = plain(baseOpt); o.targetName = 'Standin K142A';
  return {schemaVersion: SCHEMA_VERSION, runs: [], traces: [], gels: [], struct: null, ndSamples: [], assays: [], rawFiles: [], srcDiag: {}, prep: mp, curStep: 'clone:s4', cur: 'step:clone:s4', opt: o};
}
/* onNew, when given, is called with the new project's id the moment it exists (#2560): the tutorial's bridges remember it
   so a later click reopens this project instead of making another. It is called early on purpose, because the rest of this
   function takes a second or two, and by the time it returns the student may have left and PROJ may be null again. */
async function openExampleProject(onNew){
  await newProject('Example project: His-SUMO protein purification', 'Standin', 'cloning');
  if (PROJ && PROJ.id && typeof onNew === 'function') onNew(PROJ.id);
  loadGenBankText(EX_GB, 'pET28-SUMO-example.gb');
  exPopulateCloning();
  Object.assign(prep, {name: 'pET28-SUMO-example', backbone: 'pET-28a-SUMO', cMethod: 'overlap', cOverlap: '20', cDetails: {digest: {}, overlap: {overlapBp: '20'}, recomb: {}},
    derivedConstructIds: ['pET28-SUMO-standin-K142A'],
    trPlasmid: 'pET28-SUMO-example', trMethod: 'Heat shock', trSel: 'Kanamycin, 50 µg/mL', trCol: 'Single colony (Colony 3)', trStock: 'Box 1, A3 (−80 °C)',
    clones: [{id: 'cl1', name: 'Colony 1', status: 'verified', stock: 'Box 1, A1 (−80 °C)'}, {id: 'cl2', name: 'Colony 2', status: 'failed', stock: ''}, {id: 'cl3', name: 'Colony 3', status: 'verified', stock: 'Box 1, A3 (−80 °C)'}],
    selectedCloneId: 'cl3',
    strain: 'E. coli BL21(DE3)', medium: 'LB, 50 µg/mL kanamycin', cultureL: '2', od: '0.6', indKind: 'IPTG', inducer: '0.5 mM', temp: '18 °C', time: '16 h', pellet: '9.4 g',
    exStarter: '25 mL LB with 50 µg/mL kanamycin, 37 °C overnight', exHarvest: '4,500 × g, 20 min, 4 °C',
    growth: [
      {id: 'gr1', timestamp: '2026-11-23 09:00', elapsed: 0, cultureId: 'E. coli BL21(DE3) culture', rawOd: 0.052, dilution: 1, blank: '0.000', instrument: 'Cary 60 UV-Vis', operator: 'PS', marker: 'inoculation', notes: '1:100 from overnight starter'},
      {id: 'gr2', timestamp: '2026-11-23 10:30', elapsed: 1.5, cultureId: 'E. coli BL21(DE3) culture', rawOd: 0.184, dilution: 1, blank: '0.000', instrument: 'Cary 60 UV-Vis', operator: 'PS', marker: '', notes: ''},
      {id: 'gr3', timestamp: '2026-11-23 11:30', elapsed: 2.5, cultureId: 'E. coli BL21(DE3) culture', rawOd: 0.392, dilution: 1, blank: '0.000', instrument: 'Cary 60 UV-Vis', operator: 'PS', marker: '', notes: ''},
      {id: 'gr4', timestamp: '2026-11-23 12:10', elapsed: 3.17, cultureId: 'E. coli BL21(DE3) culture', rawOd: 0.604, dilution: 1, blank: '0.000', instrument: 'Cary 60 UV-Vis', operator: 'PS', marker: 'induction', notes: '0.5 mM IPTG added; shifted 37 °C → 18 °C'},
      {id: 'gr5', timestamp: '2026-11-23 15:00', elapsed: 6.0, cultureId: 'E. coli BL21(DE3) culture', rawOd: 0.296, dilution: 5, blank: '0.000', instrument: 'Cary 60 UV-Vis', operator: 'PS', marker: 'sampling', notes: '1:5 dilution in LB'},
      {id: 'gr6', timestamp: '2026-11-23 21:00', elapsed: 12.0, cultureId: 'E. coli BL21(DE3) culture', rawOd: 0.314, dilution: 10, blank: '0.000', instrument: 'Cary 60 UV-Vis', operator: 'PS', marker: '', notes: '1:10 dilution in LB'},
      {id: 'gr7', timestamp: '2026-11-24 04:10', elapsed: 19.17, cultureId: 'E. coli BL21(DE3) culture', rawOd: 0.418, dilution: 10, blank: '0.000', instrument: 'Cary 60 UV-Vis', operator: 'PS', marker: 'harvest', notes: '9.4 g wet cell pellet from 2 L'}
    ],
    lysMethod: 'Sonication', lysBuffer: '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 20 mM imidazole, 1 mM TCEP', lysAdd: '10 µg/mL DNase I, 2 mM MgCl₂, EDTA-free protease inhibitor',
    lysSet: '40% amplitude, 5 s on / 10 s off, 6 min total on ice', clarify: '30,000 × g, 45 min, 4 °C', lysVol: '40 mL',
    cleave: true, protease: 'His6-SUMO protease (Ulp1)', ratio: '1:100', clvTemp: '4 °C', clvTime: 'Overnight', dialBuffer: '50 mM Tris-HCl pH 8.0, 300 mM NaCl', mwco: '10 kDa',
    finVol: '1.5 mL', finBuffer: '20 mM HEPES pH 7.5, 150 mM NaCl, 1 mM TCEP', store: 'Flash-frozen in liquid nitrogen, −80 °C',
    qcMass: '50,412 Da by intact LC-ESI-MS (expected 50,412 Da)'});
  canonClones(prep); canonGrowth(prep);
  const before = runs.length;
  await loadFiles(exRuns().map(([n, t]) => new File([t], n, {type: 'text/csv'})));
  const R = runs.slice(before);
  const imA = '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 20 mM imidazole', imB = '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 500 mM imidazole', run = {mInst: 'ÄKTA pure 25', path: '2', mTemp: '4 °C'};
  const set = [Object.assign({stepName: 'IMAC', shade: 'A8-A10', mBufA: imA, mBufB: imB, bufB: '500 mM imidazole', mFlow: '5', mFrac: '2', note: 'SUMO protease, 4 °C overnight'}, run),
    Object.assign({stepName: 'Reverse IMAC', shade: 'B2-B6', poolCap: 'Flow-through', mBufA: imA, mBufB: imB, bufB: '500 mM imidazole', mFlow: '5', mFrac: '4'}, run),
    Object.assign({stepName: 'Size exclusion', shade: 'C11-D1', mBufA: '20 mM HEPES pH 7.5, 150 mM NaCl, 1 mM TCEP', mFlow: '0.5', mFrac: '0.5'}, run)];
  R.forEach((r, i) => { if (set[i]) Object.assign(r, set[i]); });
  if (R[0]) { prep.cleaveAfter = R[0].id; gelTarget = R[0].id; }
  if (R[2]) {
    const exCal = Object.assign({}, ENTITY_CODECS.SecCal.def, {id: 'sc-example', ex: true, name: 'Superdex 200 Increase 10/300 GL', col: 's200i', unit: 'mL', set: 'cyLMW', v0: 8.2, vt: 24, v0est: false,
      stds: [{name: 'Conalbumin', kda: 75, ve: 12.28, off: false}, {name: 'Ovalbumin', kda: 44, ve: 13.74, off: false}, {name: 'Carbonic anhydrase', kda: 29, ve: 14.88, off: false},
        {name: 'Ribonuclease A', kda: 13.7, ve: 16.94, off: false}, {name: 'Aprotinin', kda: 6.5, ve: 18.99, off: false}]});
    opt.secCals = secCals().filter(c => c.id !== 'sc-example').concat([exCal]);
    opt.secStds = true; R[2].secCal = exCal.id;
  }
  await addGelFiles([new File([await exGelBlob()], 'Example_SDS-PAGE.png', {type: 'image/png'})]);
  const G = gels[gels.length - 1];
  if (G && R.length === 3) { G.nLanes = EX_LANES.length; G.labels = EX_LANES.join(', '); G.name = 'SDS-PAGE, all steps';
    G.assign = ['marker', R[0].id, R[0].id, R[0].id, R[0].id, R[0].id, 'cleave', R[1].id, R[1].id, R[2].id, R[2].id, R[2].id]; G.stain = 'coomassie_g250'; processGel(G); }
  addNanoDrop(parseNanoDrop(exNanoDropTsv(), 'Example_NanoDrop.tsv'), 'Example_NanoDrop.tsv');
  if (R[2]) {
    const kPts = [[0.025, [0.0325, 0.0338, 0.0331]], [0.05, [0.0568, 0.0584, 0.0575]], [0.1, [0.0938, 0.0956, 0.0942]],
      [0.2, [0.1372, 0.1401, 0.1385]], [0.5, [0.1918, 0.1952, 0.1934]], [1.0, [0.2215, 0.2248, 0.2230]], [2.0, [0.2398, 0.2435, 0.2414]]];
    assays.push(makeAssay({name: 'Steady-state kinetics (SEC pool)', mode: 'kinetics', stepId: R[2].id, runId: R[2].id, stage: 'pool',
      blanks: [0.0012, 0.0010, 0.0011], fit: {model: 'mm', enzConc_uM: 0.05, activeSitesPerMol: 1, weight: 'none'},
      display: {visible: true, placement: 'track', color: '#D55E00', showErr: 'sd', yUnit: 'U/mL', logX: false},
      protocol: {substrate: 'substrate S', substrateConc: '0.025–2.0 mM', buffer: '50 mM HEPES, 100 mM NaCl, 5 mM MgCl₂, 0.25 mM NADH', pH: 7.5, pHTemp: 25, tempC: 25,
        wavelengthNm: 340, eps_mM: 6.22, pathCm: 1, rxnVolMl: 0.2, enzVolMl: 0.01, unitDef: '1 µmol of product formed per min at 25 °C', readoutKind: 'abs'},
      entries: kPts.map(([conc, rawVals]) => ({conc, concUnit: 'mM', rawVals, rawUnit: 'dA/min', subtractBlank: true}))}));
  }
  { const cm = constructModel(); if (cm && cm.protSeq) setStruct(parseStructure(exPdbText(cm.protSeq), 'Standin-model.pdb', 'file'), true); }
  prep.stepMeta = Object.assign({}, prep.stepMeta, {construct: {date: '2026-11-22', notes: 'Sequence-verified Colony 3 plasmid pET28-SUMO-example.'},
    transform: {date: '2026-11-23', notes: 'Heat-shocked into BL21(DE3); single colony picked for 25 mL overnight starter.'},
    expr: {date: '2026-11-23', notes: 'Induced at OD600 = 0.60 with 0.5 mM IPTG, expressed 16 h at 18 °C.'},
    lysis: {date: '2026-11-24', notes: 'Sonicated on ice and clarified at 30,000 × g for 45 min.'},
    ...(R[0] ? {['run:' + R[0].id]: {date: '2026-11-24', notes: 'Pooled peak fractions A8–A10 (6.0 mL) for overnight Ulp1 cleavage.'}} : {}),
    cleave: {date: '2026-11-24', notes: 'Dialyzed overnight at 4 °C with His6-SUMO protease (1:100 w/w).'},
    ...(R[1] ? {['run:' + R[1].id]: {date: '2026-11-25', notes: 'Collected cleaved untagged Standin in flow-through fractions B2–B6.'}} : {}),
    ...(R[2] ? {['run:' + R[2].id]: {date: '2026-11-26', notes: 'Monodisperse monomer peak at 13.3 mL; pooled C11–D1.'}} : {}),
    final: {date: '2026-11-26', notes: 'Aliquoted in storage buffer, flash-frozen in LN₂ and stored at −80 °C.'}});
  if (PROJ && PROJ.directory) {
    const now = Date.now(), p0 = PROJ.directory.preparations[0], fid = 'f-ex-cloning', gbF = new File([EX_GB], 'pET28-SUMO-example.gb', {type: 'text/plain'});
    if (p0) { p0.name = 'WT His-SUMO (2 L)'; p0.updated = now; }
    PROJ.directory.folders.push({id: fid, name: 'Cloning & maps', parentId: 'root', created: now, updated: now, archived: false});
    PROJ.directory.files.push({id: 'file-ex-gb', name: gbF.name, size: gbF.size, type: gbF.type, mod: now, time: now, created: now, updated: now, folderId: fid, archived: false, localOnly: false, _f: gbF, _dataUrl: 'data:text/plain;base64,' + btoa(EX_GB)});
    PROJ.directory.preparations.push({id: 'prep-ex-k142a', name: 'K142A mutant (ATH)', folderId: 'root', created: now, updated: now, archived: false, data: exMutantPrepSnapshot(opt)});
    renderProjDirBar();
  }
  renderList(); syncControls(); render(); selectStep('figure'); await flushSave(true);
  { const tb = $('#toast'); if (tb) tb.replaceChildren(); }
  if (innerWidth < 700) { const pp = $('#paper'); if (pp) pp.scrollIntoView({block: 'start'}); }
  toast('Example project opened. Every value is invented, so change anything or delete it from All projects.');
}

if (location.hash === '#selftest') window.__PPB = window.__HFB = {DET, opt, gels, gelBands, detectBands, laneProfile, autoLadder, autoCrop, applyAutoCrop, laneTrack, gridTrack, fracIdx, shadeSet, laneTarget, suggestPool, runs: () => runs, calib, getG: () => G, tags: g => g.tags, tagOf, processGel, autoContrast, render, curGel: () => curGel(), LADDERS, NKAT_PER_U, assays: () => assays, assayResolveProtein, assayCalcRate, assayCalcSpecific, assayCalcTable, fitKineticsLM, assayComputeAll, peakMass, peakMasses, estimatePeakMass, estimatePeakMasses};
exampleTraces();
syncControls();
renderList();
render();
if (location.hash === '#trainer' || location.hash === '#trainer-demo') showPractice(location.hash === '#trainer-demo' ? 'demo' : '');
else if (location.hash === '#tutorial') showTutorial();
else if (!/quick|selftest/.test(location.hash)) showHome();
else { MODE = 'quick'; applyProjUI(); }
storeInit();
