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
async function openExampleProject(){
  await newProject('Example project: His-SUMO protein purification', 'standin');
  loadGenBankText(EX_GB, 'pET28-SUMO-example.gb');
  Object.assign(prep, {trPlasmid: 'pET28-SUMO-example', trMethod: 'Heat shock', trSel: 'Kanamycin, 50 µg/mL', trCol: 'Single colony', trStock: 'Glycerol stock, −80 °C',
    strain: 'E. coli BL21(DE3)', medium: 'LB, 50 µg/mL kanamycin', cultureL: '2', od: '0.6', indKind: 'IPTG', inducer: '0.5 mM', temp: '18 °C', time: '16 h', pellet: '9.4 g',
    lysMethod: 'Sonication', lysBuffer: '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 20 mM imidazole, 1 mM TCEP', clarify: '30,000 × g, 45 min, 4 °C', lysVol: '40 mL',
    cleave: true, protease: 'His6-SUMO protease (Ulp1)', ratio: '1:100', clvTemp: '4 °C', clvTime: 'Overnight', dialBuffer: '50 mM Tris-HCl pH 8.0, 300 mM NaCl', mwco: '10 kDa',
    finVol: '1.5 mL', finBuffer: '20 mM HEPES pH 7.5, 150 mM NaCl, 1 mM TCEP', store: 'Flash-frozen in liquid nitrogen, −80 °C'});
  const before = runs.length;
  await loadFiles(exRuns().map(([n, t]) => new File([t], n, {type: 'text/csv'})));
  const R = runs.slice(before);
  const imA = '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 20 mM imidazole', imB = '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 500 mM imidazole', run = {mInst: 'ÄKTA pure 25', path: '2', mTemp: '4 °C'};
  const set = [Object.assign({stepName: 'IMAC', shade: 'A8-A10', mBufA: imA, mBufB: imB, bufB: '500 mM imidazole', mFlow: '5', mFrac: '2', note: 'SUMO protease, 4 °C overnight'}, run),
    Object.assign({stepName: 'Reverse IMAC', shade: 'B2-B6', poolCap: 'Flow-through', mBufA: imA, mBufB: imB, bufB: '500 mM imidazole', mFlow: '5', mFrac: '4'}, run),
    Object.assign({stepName: 'Size exclusion', shade: 'C11-D1', mBufA: '20 mM HEPES pH 7.5, 150 mM NaCl, 1 mM TCEP', mFlow: '0.5', mFrac: '0.5'}, run)];
  R.forEach((r, i) => { if (set[i]) Object.assign(r, set[i]); });
  if (R[0]) prep.cleaveAfter = R[0].id;
  if (R[0]) gelTarget = R[0].id;
  await addGelFiles([new File([await exGelBlob()], 'Example_SDS-PAGE.png', {type: 'image/png'})]);
  const G = gels[gels.length - 1];
  if (G && R.length === 3) { G.nLanes = EX_LANES.length; G.labels = EX_LANES.join(', '); G.name = 'SDS-PAGE, all steps';
    G.assign = ['marker', R[0].id, R[0].id, R[0].id, R[0].id, R[0].id, 'cleave', R[1].id, R[1].id, R[2].id, R[2].id, R[2].id]; G.stain = 'coomassie_g250'; processGel(G); }
  addNanoDrop(parseNanoDrop('Sample Name\tA280\tA260/A280\nIMAC pool A8-A10\t2.43\t0.58\nReverse IMAC pool B2-B6\t0.67\t0.57\nSEC pool C11-D1\t6.80\t0.56\n'), 'Example_NanoDrop.tsv');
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
if (!/quick|selftest/.test(location.hash)) showHome(); else { MODE = 'quick'; applyProjUI(); }
storeInit();
