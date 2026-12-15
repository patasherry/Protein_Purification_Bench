/* ---------- cloning workflow: stages, attempts and lineage ---------- */
/* One engine draws every cloning stage (Patrick's request on #222, issue #1402). A stage kind is data: a title, the stage
   kinds an attempt may come from, a checklist, reference lines and fields written 'key:Label:type:extra' (t text, n a
   number with its unit, d date, a long text, q sequence, s a select with a/b/c options, g a gel of this project, b a
   competent-cell batch, c a tick box). A template is a list of stage kinds. Nothing here calculates or fills in a value:
   every entry is typed by the user and kept as typed, and a rule only ever flags a record. A failed attempt stays. */
const CL_ST = {todo: 'Not started', doing: 'In progress', done: 'Completed', dev: 'Completed with deviation', fail: 'Failed', rep: 'Repeated', skip: 'Skipped', review: 'Requires review'}, CL_OK = s => s === 'done' || s === 'dev';
const CL_KIND = {
  design: {t: 'Construct design', what: 'Target gene, insert, vector backbone, cloning method and expected junctions.',
    q: [{n: 'pET28a, Gibson', src: 'Standard expression cloning', set: {vector: 'pET28a(+)', method: 'Gibson Assembly'}},
      {n: 'pET28a, HiFi', src: 'Standard expression cloning', set: {vector: 'pET28a(+)', method: 'NEBuilder HiFi or other homology-based assembly'}},
      {n: 'Restriction / ligation', src: 'Standard cloning', set: {method: 'Restriction digest and ligation'}}],
    f: 'construct:Construct name and ID;target:Project or protein target;insert:Gene or insert name;organism:Source organism;template:Template type and ID;insertSeq:Insert sequence:q;vector:Vector name and backbone ID;vectorSeq:Vector sequence:q;method:Cloning method:s:Restriction digest and ligation/Gibson Assembly/NEBuilder HiFi or other homology-based assembly/Golden Gate assembly/TA or blunt-end PCR cloning/Gateway cloning/Site-directed mutagenesis/Synthetic gene or fragment insertion/Custom;expLen:Expected final construct length:n:bp;frame:Expected insert orientation and reading frame;junctions:Expected junctions:a'},
  design_mut: {t: 'Construct and mutation design', what: 'Parent plasmid, mutation type, position and codon change.',
    q: [{n: 'Point mutation (substitution)', src: 'Around-the-Horn mutagenesis', set: {mutType: 'Substitution'}},
      {n: 'Insertion', src: 'Mutagenesis', set: {mutType: 'Insertion'}},
      {n: 'Deletion', src: 'Mutagenesis', set: {mutType: 'Deletion'}}],
    f: 'parent:Parent plasmid;parentSeq:Parent plasmid sequence:q;mutType:Mutation type:s:Substitution/Insertion/Deletion/Other;pos:Mutation position;codonFrom:Original codon;codonTo:Replacement codon;expLen:Expected plasmid length:n:bp'},
  design_hifi: {t: 'gBlock and final-construct design', what: 'gBlock sequence, destination vector, overlaps and expected final length.',
    q: [{n: 'pDEST, 20 bp overlaps', src: 'HiFi assembly', set: {vector: 'pDEST', overlaps: '20 bp 5′ and 3′ homology arms'}}],
    f: 'gblock:gBlock name;gblockSeq:gBlock sequence:q;gblockLen:gBlock length:n:bp;vector:pDEST vector;vectorSeq:Vector sequence:q;finalSeq:Expected final sequence:q;finalLen:Expected final length:n:bp;overlaps:Assembly overlaps:a'},
  primers: {t: 'Forward and reverse primer design', what: 'Primer sequences, binding regions, Tm, GC% and expected amplicon.',
    q: [{n: 'Tm 65 °C each (Q5)', src: 'Q5 primer design', set: {fTm: '65', rTm: '65'}},
      {n: 'Tm 60 °C each', src: 'Standard PCR primer design', set: {fTm: '60', rTm: '60'}}],
    f: 'fName:Forward primer name;fSeq:Forward primer, full sequence:q;fBind:Forward, template-binding part:q;fAdd:Forward, added 5′ sequence:q;fTm:Forward melting temperature:n:°C;fGC:Forward GC content:n:%;rName:Reverse primer name;rSeq:Reverse primer, full sequence:q;rBind:Reverse, template-binding part:q;rAdd:Reverse, added 5′ sequence:q;rTm:Reverse melting temperature:n:°C;rGC:Reverse GC content:n:%;amplicon:Expected amplicon length:n:bp;qc:Quality checks (hairpins, dimers, specificity):a'},
  primer_prep: {t: 'Primer ordering, resuspension and working stocks', what: 'Vendor, order number, resuspension buffer, 100 µM stock and 10 µM working dilutions.',
    q: [{n: '100 µM stock, 10 µM working (IDTE)', src: 'IDT standard resuspension', set: {grade: 'Desalted', resusp: 'IDTE pH 8.0', stock: '100', working: '10'}},
      {n: '100 µM stock, 10 µM working (water)', src: 'Standard resuspension', set: {grade: 'Desalted', resusp: 'Nuclease-free water', stock: '100', working: '10'}}],
    from: ['primers'], f: 'vendor:Vendor;order:Order number;grade:Purification grade:s:Desalted/Cartridge/HPLC/PAGE/Other;received:Date received:d;resusp:Resuspension buffer and volume;stock:Stock concentration:n:µM;working:Working concentration:n:µM;loc:Storage location'},
  pcr_setup: {t: 'Q5 PCR setup', what: 'Polymerase, template amount, primer concentration, reaction volume and controls.',
    q: [{n: 'Q5, 25 µL, 0.5 µM primers', src: 'NEB Q5 2X Master Mix protocol', set: {pol: 'Q5 High-Fidelity 2X Master Mix', tplAmt: '1 ng', primerConc: '0.5', vol: '25'}},
      {n: 'Q5, 50 µL, 0.5 µM primers', src: 'NEB Q5 2X Master Mix protocol', set: {pol: 'Q5 High-Fidelity 2X Master Mix', tplAmt: '10 ng', primerConc: '0.5', vol: '50'}},
      {n: 'Q5 + 3% DMSO, 25 µL', src: 'GC-rich template', set: {pol: 'Q5 High-Fidelity 2X Master Mix', tplAmt: '1 ng', primerConc: '0.5', vol: '25', additives: '3% DMSO'}}],
    from: ['primers', 'primer_prep', 'design', 'design_mut', 'design_hifi'], f: 'pol:Polymerase or master mix;tplAmt:Template amount;primerConc:Primer concentration:n:µM;vol:Reaction volume:n:µL;template:Template identity;fPrimer:Forward primer;rPrimer:Reverse primer;reps:Number of replicates:n;additives:Additives;pos:Positive control;ntc:No-template control;expSize:Expected amplicon size:n:bp'},
  cycler: {t: 'Thermocycler program', what: 'Denaturation, annealing temperature, extension time and cycle count.',
    q: [{n: 'Q5 standard, 30 cycles, 68 °C', src: 'NEB Q5 cycling', set: {initDen: '98 °C, 30 s', cycles: '30', den: '98 °C, 10 s', anneal: '68', annealT: '20 s', ext: '72 °C, 30 s/kb', finalExt: '72 °C, 2 min', hold: '4 °C'}},
      {n: 'Q5, 25 cycles, 62 °C', src: 'NEB Q5 cycling', set: {initDen: '98 °C, 30 s', cycles: '25', den: '98 °C, 10 s', anneal: '62', annealT: '20 s', ext: '72 °C, 30 s/kb', finalExt: '72 °C, 2 min', hold: '4 °C'}}],
    from: ['pcr_setup'], f: 'initDen:Initial denaturation (temperature and time);cycles:Cycle count:n;den:Denaturation (temperature and time);anneal:Annealing temperature:n:°C;annealT:Annealing time;ext:Extension (temperature and time);finalExt:Final extension;hold:Hold temperature'},
  gradient: {t: 'Gradient PCR', what: 'Annealing temperature range across wells, cycle count and extension.',
    q: [{n: '55–72 °C gradient, 30 cycles', src: 'Gradient PCR optimization', set: {low: '55', high: '72', cycles: '30', ext: '72 °C, 30 s/kb'}}],
    from: ['pcr_setup'], f: 'low:Lowest annealing temperature:n:°C;high:Highest annealing temperature:n:°C;wells:Annealing temperature of each tube:a;cycles:Cycle count:n;ext:Extension (temperature and time)'},
  gel: {t: 'Agarose-gel verification', what: 'Agarose %, ladder, expected vs observed band size and linked gel image.',
    q: [{n: '1% agarose, 1 kb Plus', src: 'Standard DNA gel', set: {pct: '1', ladder: '1 kb Plus'}},
      {n: '2% agarose, 100 bp ladder', src: 'Small amplicon gel', set: {pct: '2', ladder: '100 bp'}}],
    from: ['pcr_setup', 'cycler', 'gradient', 'screen'], f: 'gel:Gel image:g;lanes:Lane assignment:a;ladder:Ladder;pct:Agarose:n:%;expSize:Expected band size:n:bp;obsSize:Observed band size:n:bp;band:Band:s:Present/Absent;bands:Band pattern:s:Single band/Multiple bands;yield:Approximate yield or concentration'},
  pick: {t: 'Selection of successful PCR product', what: 'Which gel lane or reaction was selected or pooled to carry forward.', from: ['gel'], fromMsg: 'A selected product must come from a gel record', need: [['lane', 'A selected product must name its gel lane']], f: 'lane:Gel lane of the selected product;product:Selected reaction or product ID;pooled:Reactions pooled together;pooledId:Pooled product ID;reason:Why this product'},
  dpni: {t: 'DpnI treatment (optional)', what: 'DpnI enzyme volume, incubation temperature and time to digest template.',
    q: [{n: '1 µL DpnI, 37 °C 1 h', src: 'Template digestion', set: {vol: '1', inc: '37 °C, 1 h (80 °C 20 min heat-inact.)'}}],
    from: ['pick'], f: 'input:PCR product treated;vol:DpnI volume:n:µL;inc:Incubation (temperature and time);lot:Lot number'},
  cleanup: {t: 'PCR cleanup', what: 'Cleanup method, kit, elution buffer and eluted volume.',
    q: [{n: 'Spin column, 30 µL water', src: 'Standard PCR cleanup', set: {method: 'Spin column', eluBuf: 'Nuclease-free water', eluVol: '30'}},
      {n: 'Gel extraction, 20 µL elution', src: 'Standard gel extraction', set: {method: 'Gel extraction', eluBuf: 'Elution buffer (10 mM Tris pH 8.5)', eluVol: '20'}}],
    from: ['pick', 'dpni', 'gel'], f: 'method:Cleanup method:s:Spin column/Gel extraction/Magnetic beads/Other;kit:Kit and lot;eluBuf:Elution solution;eluVol:Elution volume:n:µL;recovery:Recovery'},
  dnaq: {t: 'DNA concentration and purity', what: 'Concentration (ng/µL) and A260/A280, A260/A230 purity ratios.',
    q: [{n: 'NanoDrop', src: 'Spectrophotometer', set: {instrument: 'NanoDrop'}}],
    from: ['cleanup', 'pick', 'miniprep'], f: 'sample:Sample measured;conc:DNA concentration:n:ng/µL;r280:A260/A280:n;r230:A260/A230:n;instrument:Instrument'},
  vector_prep: {t: 'Vector preparation', what: 'Linearization method, enzymes or primers, dephosphorylation and concentration.',
    q: [{n: 'Restriction digest + rSAP', src: 'Vector linearization', set: {how: 'Restriction digest', dephos: 'Yes', cleanup: 'Gel extraction'}}],
    f: 'source:Vector source;how:Linearization method;enz:Restriction enzymes or PCR primers;expSize:Expected linearized size:n:bp;dephos:Dephosphorylated:s:Yes/No;cleanup:Cleanup method;conc:Final concentration:n:ng/µL;gel:Gel evidence:g'},
  kld: {t: 'KLD treatment', what: 'PCR product, KLD buffer and enzyme volumes, and incubation.',
    q: [{n: 'NEB KLD, 10 µL, 5 min RT', src: 'NEB KLD Enzyme Mix', set: {inVol: '1', buffer: '5', enz: '1', total: '10', inc: 'Room temperature, 5 min'}}],
    from: ['pick'], fromMsg: 'A KLD reaction must name the PCR product it used', f: 'inVol:PCR product volume:n:µL;buffer:KLD reaction buffer volume:n:µL;enz:KLD enzyme mix volume:n:µL;total:Total reaction volume:n:µL;inc:Incubation (temperature and time);lot:Kit lot number'},
  hifi: {t: 'HiFi assembly', what: 'Backbone and insert masses/volumes, molar ratio, master mix and incubation.',
    q: [{n: 'NEBuilder HiFi, 2:1 ratio, 50 °C 15 min', src: 'NEBuilder HiFi protocol', set: {ratio: '2:1', mix: 'NEBuilder HiFi DNA Assembly Master Mix', total: '20', inc: '50 °C, 15 min'}}],
    from: ['dnaq', 'cleanup', 'pick'], fromMsg: 'A HiFi assembly must name its input DNA', f: 'backbone:Backbone fragment;bbLen:Backbone length:n:bp;bbConc:Backbone concentration:n:ng/µL;bbMass:Backbone mass used:n:ng;bbVol:Backbone volume:n:µL;insert:Insert fragment;insLen:Insert length:n:bp;insConc:Insert concentration:n:ng/µL;insMass:Insert mass used:n:ng;insVol:Insert volume:n:µL;ratio:Insert to vector molar ratio;mix:Master mix and lot;total:Total reaction volume:n:µL;inc:Incubation (temperature and time);controls:Controls'},
  assembly: {t: 'DNA assembly or ligation', what: 'Assembly method, vector/insert ratios, kit and incubation program.',
    q: [{n: 'T4 DNA Ligase, 3:1, 16 °C O/N', src: 'Standard ligation', set: {method: 'Restriction ligation', ratio: '3:1', kit: 'T4 DNA Ligase', total: '20', inc: '16 °C overnight'}}],
    from: ['cleanup', 'pick', 'vector_prep', 'dnaq'], fromMsg: 'An assembly must name its input DNA', f: 'method:Assembly method;vector:Vector input;inserts:Insert inputs, with lengths:a;conc:Input concentrations:a;ratio:Molar ratios;total:Reaction volume:n:µL;kit:Reagent or kit, and lot;inc:Incubation program;controls:Controls;outcome:Outcome'},
  transform: {t: 'Cloning transformation', what: 'Host strain, competent-cell batch, recovery, antibiotic plate and colony count.',
    q: [{n: 'NEB 5-alpha, SOC 1 h, Kan', src: 'Cloning transformation', set: {host: 'NEB 5-alpha', method: 'Heat shock', recovery: 'SOC, 37 °C, 1 h', antibiotic: 'Kanamycin (50 µg/mL)', inc: '37 °C, overnight'}},
      {n: 'DH5α, SOC 1 h, Carb/Amp', src: 'Cloning transformation', set: {host: 'DH5α', method: 'Heat shock', recovery: 'SOC, 37 °C, 1 h', antibiotic: 'Carbenicillin (100 µg/mL)', inc: '37 °C, overnight'}}],
    from: ['kld', 'hifi', 'assembly', 'miniprep'], fromMsg: 'A transformation must name the reaction it used', need: [['cells', 'A transformation must name the competent-cell batch and aliquot used']], f: 'dna:DNA volume used:n:µL;host:Host strain;cells:Competent-cell batch and aliquot:b;method:Transformation method:s:Heat shock/Electroporation/Other;recovery:Recovery medium and time;antibiotic:Selection antibiotic;plate:Plate ID;plated:Dilution and volume plated;inc:Incubation conditions;colonies:Colony count:n;ctrl:Control-plate result'},
  colony: {t: 'Colony selection', what: 'Source plate, picked colony IDs and count.', from: ['transform'], fromMsg: 'A colony must name its transformation', need: [['plate', 'A colony must name its plate']], f: 'plate:Source plate;ids:Colony IDs picked:a;where:Colony locations;n:Number picked:n'},
  screen: {t: 'Colony screening', what: 'Colony PCR or restriction digest screening results and retained clones.',
    q: [{n: 'Colony PCR', src: 'Colony screening', set: {method: 'Colony PCR'}}],
    from: ['transform', 'colony'], fromMsg: 'A screened colony must name its transformation', f: 'ids:Colony or clone IDs:a;plate:Source plate;method:Screening method:s:Colony PCR/Restriction digest/Other;primers:Colony-PCR primers;expected:Expected result;observed:Observed band sizes;digest:Restriction-digest result;gel:Screening gel:g;result:Result:s:Positive/Negative/Inconclusive;kept:Colonies retained;stock:Linked culture or glycerol stock'},
  culture: {t: 'Overnight culture', what: 'Colony ID, medium, antibiotic, volume, temperature and duration.',
    q: [{n: '5 mL LB + Kan, 37 °C O/N', src: 'Miniprep starter', set: {medium: 'LB', antibiotic: 'Kanamycin (50 µg/mL)', vol: '5', temp: '37', time: '16 h'}}],
    from: ['colony', 'screen'], f: 'colony:Colony ID;medium:Medium;antibiotic:Antibiotic;vol:Culture volume:n:mL;temp:Temperature:n:°C;time:Duration;id:Culture ID'},
  glycerol: {t: 'Glycerol-stock creation', what: 'Glycerol stock ID, final glycerol % and freezer location.',
    q: [{n: '25% glycerol, −80 °C', src: 'Standard glycerol stock', set: {pct: '25'}}],
    from: ['culture'], f: 'id:Glycerol stock ID;pct:Final glycerol:n:%;loc:Freezer and box location'},
  miniprep: {t: 'Miniprep', what: 'Source culture, P1/P2/N3 volumes, elution, DNA concentration and storage.',
    q: [{n: 'P1/P2/N3 kit, 50 µL water', src: 'Qiagen-style miniprep', set: {p1: '250', p2: '250', n3: '350', elu: 'Nuclease-free water', eluVol: '50'}}],
    from: ['culture', 'colony', 'screen'], fromMsg: 'A miniprep must name its source culture or colony',
    ck: ['Culture selection and pelleting', 'Resuspension with P1', 'Alkaline lysis with P2', 'Neutralization with N3', 'Lysate clarification', 'Column binding', 'Column washing', 'Column drying', 'DNA elution', 'DNA concentration and purity measurement', 'Plasmid storage or sequencing submission'],
    ref: ['P1: 50 mM Tris, pH 8.0; 10 mM EDTA; 100 µg/mL RNase A; 43 µg/mL thymolphthalein', 'P2: 200 mM NaOH; 1% SDS', 'N3: 4.2 M guanidinium hydrochloride; 0.9 M potassium acetate, pH 4.8. Requires review: the source recipe had an incomplete entry.'],
    f: 'colony:Source colony and culture;cultVol:Culture volume:n:mL;spin:Centrifugation conditions;p1:P1 volume:n:µL;p2:P2 volume:n:µL;n3:N3 volume:n:µL;washes:Wash steps and volumes;elu:Elution solution;eluVol:Elution volume:n:µL;conc:Final DNA concentration:n:ng/µL;r280:A260/A280:n;r230:A260/A230:n;sampleId:Final sample ID;loc:Storage location;seqSub:Sequencing submission'},
  seq: {t: 'Sequencing and alignment', what: 'Sequencing provider, method, alignment result and unexpected mutations.',
    q: [{n: 'Plasmidsaurus, whole-plasmid', src: 'Whole-plasmid sequencing', set: {provider: 'Plasmidsaurus', method: 'Whole-plasmid sequencing (nanopore)'}},
      {n: 'Sanger, Azenta/Genewiz', src: 'Sanger sequencing', set: {provider: 'Azenta / Genewiz', method: 'Sanger (insert / junctions)'}}],
    from: ['miniprep'], fromMsg: 'A sequencing record must name the plasmid prep it used', f: 'provider:Sequencing provider;method:Sequencing method:s:Whole-plasmid sequencing (nanopore)|Sanger (insert / junctions)|Other;primers:Sequencing primers;order:Order number;file:Sequencing file names:a;aln:Alignment result:a;coverage:Coverage;expMut:Expected mutation:s:Present/Absent/Not applicable;unexpected:Unexpected mutations:a;reviewer:Reviewer;reviewed:Verification date:d'},
  select: {t: 'Selection of a sequence-verified clone', what: 'Verified clone ID, plasmid name, stock location and verification status.',
    from: ['seq'], fromMsg: 'A verified clone must name its sequencing record', f: 'clone:Clone ID;plasmid:Plasmid name;stock:Plasmid or glycerol-stock location;ver:Verification status:s:Sequence verified/Failed verification',
    rule: (a, c) => CL_OK(a.st) && !c.stages.some(x => x.kind === 'seq' && !x.skip && x.at.some(y => CL_OK(y.st))) ? 'A verified clone needs a completed Sequencing record. Colony PCR, growth or a digest is not sequence verification.' : ''},
  transfer: {t: 'Transfer to expression', what: 'Plasmid, verified clone ID, expression host and selection antibiotic.',
    q: [{n: 'BL21(DE3), Kanamycin', src: 'Standard expression host', set: {host: 'BL21(DE3)', marker: 'Kanamycin (50 µg/mL)'}}],
    from: ['select', 'miniprep'], f: 'plasmid:Plasmid used;clone:Clone ID;host:Expression host;marker:Selection marker and antibiotic;bypass:Proceeding without sequence verification:c',
    rule: (a, c) => CL_OK(a.st) && !a.f.bypass && !c.stages.some(x => x.kind === 'select' && !x.skip && !clFlags(x).length && x.at.some(y => CL_OK(y.st) && y.f.ver === 'Sequence verified')) ? 'No sequence-verified clone is recorded. Tick "Proceeding without sequence verification" to record that it was bypassed.' : ''},
  cc_starter: {t: 'Competent cells: starter culture', what: 'Parent DH5α stock, starter-culture ID and medium.', f: 'parent:Parent DH5α stock;id:Starter-culture ID;medium:Medium and volume', ref: ['Source procedure: DH5α cells in 5 mL sterile LB without antibiotics.']},
  cc_sob: {t: 'Competent cells: SOB medium', what: 'SOB batch ID, recipe masses/volumes, pH and sterilization.', f: 'batch:SOB batch ID;tryptone:Bacto tryptone:n:g;yeast:Yeast extract:n:g;naclHow:NaCl added as:s:Mass/Stock volume;nacl:NaCl amount, with unit;kclHow:KCl added as:s:Mass/Stock volume;kcl:KCl amount, with unit;mgcl:1 M MgCl₂:n:mL;mgso:1 M MgSO₄:n:mL;vol:Final volume:n:mL;ph:Final pH:n;sterile:Filter-sterilization record;storage:Storage',
    ref: ['Source recipe for 200 mL: 4 g Bacto tryptone; 1 g yeast extract; 0.116 g NaCl or the same amount from a recorded stock; 0.038 g KCl or the same amount from a recorded stock; 2 mL of 1 M MgCl₂; 2 mL of 1 M MgSO₄; water to 200 mL; final pH between 6.0 and 7.0; filter sterilize.']},
  cc_growth: {t: 'Competent cells: growth and harvest', what: 'SOB batch, OD600 log (target 0.4–0.6), harvest volume and spin.', from: ['cc_starter'],
    ck: ['Pre-cool the centrifuge to 4 °C', 'Prepare the sterile culture flask and add SOB', 'Inoculate 200 mL SOB with 2 mL starter culture', 'Grow at 37 °C and record OD600 over time', 'Continue only when OD600 is between 0.4 and 0.6', 'Cool the culture for 10 minutes', 'Divide the culture among four 50 mL tubes', 'Centrifuge at 3,500 × g for 10 minutes'],
    ref: ['Source note, requires safety and SOP review: the source includes an informal flask treatment using a microwave. It is not a validated sterilization method.'],
    f: 'sob:SOB batch used;start:Growth start time;end:Growth end time;odLog:OD600 measurements over time:a;od:OD600 at harvest:n;harvVol:Harvest volume:n:mL;spin:Centrifuge settings',
    rule: a => hasTxt(a.f.od) && isFinite(+a.f.od) && (+a.f.od < 0.4 || +a.f.od > 0.6) ? 'OD600 at harvest is outside 0.4 to 0.6' : ''},
  cc_buffers: {t: 'Competent cells: wash and competent-cell buffers', what: 'Kit, reagent lots, buffer preparation date and batch IDs.', f: 'kit:Kit name;reagents:Reagent names;lots:Lot numbers;vols:Preparation volumes;made:Preparation date:d;temp:Temperature;expiry:Expiration date:d;storage:Storage condition;washId:Wash-buffer batch ID;compId:Competent-buffer batch ID',
    ref: ['Wash buffer (source): 10 mL of 2X wash buffer + 10 mL of 2X dilution buffer = 20 mL working wash buffer.', 'Competent-cell buffer (source): 10 mL of 2X competent buffer + 10 mL of dilution buffer = 20 mL working competent-cell buffer.', 'Keep both working buffers and the cells cold throughout.']},
  cc_aliquot: {t: 'Competent cells: wash, resuspend and aliquot', what: 'Buffer batches, resuspension volume, aliquot volume and count.', from: ['cc_growth'],
    ck: ['Resuspend each pellet gently in wash buffer', 'Repeat centrifugation', 'Resuspend each pellet gently in competent-cell buffer', 'Dispense 200 µL aliquots into labeled tubes', 'Store aliquots at −80 °C'],
    ref: ['The source expects about 90 to 110 aliquots from this preparation.'],
    f: 'washId:Wash-buffer batch;compId:Competent-buffer batch;resVol:Resuspension volume:n:mL;aliVol:Aliquot volume:n:µL;count:Number of aliquots produced:n;storeT:Storage temperature;loc:Freezer and box location'},
  cc_batch: {t: 'Competent-cell batch', what: 'Batch ID, qualification state, competency test and aliquots left.', from: ['cc_aliquot'], fromMsg: 'A competent-cell batch must name its preparation', need: [['id', 'A batch needs a batch ID']], f: 'id:Batch ID;state:Batch state:s:Planned/In progress/Prepared/Testing pending/Qualified/Failed qualification/Contaminated/Depleted/Archived;contam:Contamination check;competency:Competency-test result;left:Aliquots remaining:n',
    rule: a => a.f.state === 'Qualified' && !hasTxt(a.f.competency) ? 'A Qualified batch needs a recorded competency or transformation test. Producing aliquots is not enough.' : ''}
};
const CL_TPL = {
  ath: {t: 'Around-the-Horn mutagenesis', s: ['design_mut', 'primers', 'primer_prep', 'pcr_setup', 'cycler', 'gel', 'pick', 'kld', 'transform', 'colony', 'culture', 'miniprep', 'seq', 'select', 'transfer']},
  hifi: {t: 'gBlock-to-pDEST HiFi assembly', s: ['design_hifi', ['pcr_setup', 'pDEST backbone PCR'], 'gradient', ['gel', 'Agarose-gel analysis'], ['pick', 'Selection and pooling of successful PCR reactions'], 'dpni', 'cleanup', 'dnaq', 'hifi', 'transform', 'colony', 'culture', 'glycerol', 'miniprep', ['seq', 'Whole-plasmid sequencing'], 'select', 'transfer']},
  pcr: {t: 'PCR-based plasmid cloning', s: ['design', ['primers', 'Primer design'], ['pcr_setup', 'PCR amplification'], ['gel', 'PCR product analysis'], ['cleanup', 'DNA cleanup or gel extraction'], 'vector_prep', 'assembly', ['transform', 'Transformation of a cloning strain'], 'screen', ['miniprep', 'Plasmid preparation'], ['seq', 'Sequence verification'], 'select', 'transfer']},
  custom: {t: 'Custom cloning workflow', s: []}
};
const CL_CC = ['cc_starter', 'cc_sob', 'cc_growth', 'cc_buffers', 'cc_aliquot', 'cc_batch'], clHas = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const AG_BAND_CATEGORIES = ['Expected product', 'Nonspecific product', 'Primer dimer', 'Uncut plasmid', 'Linear plasmid', 'Open-circular plasmid', 'Supercoiled plasmid', 'Unknown'];
const AG_PLASMID_CATEGORIES = ['Uncut plasmid', 'Linear plasmid', 'Open-circular plasmid', 'Supercoiled plasmid'];
function agParseBp(v){
  if (v == null || v === '') return null;
  const m = String(v).trim().match(/^([-+]?\d+(?:\.\d+)?)\s*(kb|bp)?$/i);
  if (!m) return null;
  const n = parseFloat(m[1]), u = (m[2] || 'bp').toLowerCase();
  return isFinite(n) ? (u === 'kb' ? Math.round(n * 1000) : Math.round(n)) : null;
}
function agDiffBp(obs, exp){
  const o = agParseBp(obs), e = agParseBp(exp);
  if (o == null || e == null) return '';
  const d = o - e;
  return `${d > 0 ? '+' : ''}${d} bp`;
}
function canonAgBand(b){
  if (!b || typeof b !== 'object') return null;
  const lane = b.lane != null ? +b.lane : (b.laneIdx != null ? +b.laneIdx : 0);
  const obs = (b.observed != null && b.observed !== '') ? String(b.observed) : ((b.obsSize != null && b.obsSize !== '') ? String(b.obsSize) : (b.size != null ? String(b.size) : ''));
  const exp = (b.expected != null && b.expected !== '') ? String(b.expected) : (b.expSize != null ? String(b.expSize) : '');
  return {
    lane: isFinite(lane) ? lane : 0,
    laneIdx: isFinite(lane) ? lane : 0,
    sampleId: b.sampleId != null ? String(b.sampleId) : (b.sample != null ? String(b.sample) : ''),
    migration: b.migration != null ? String(b.migration) : '',
    observed: obs,
    expected: exp,
    diff: (b.diff != null && b.diff !== '') ? String(b.diff) : agDiffBp(obs, exp),
    category: (b.category != null && b.category !== '') ? String(b.category) : 'Expected product',
    intensity: b.intensity != null ? String(b.intensity) : '',
    selected: !!(b.selected || b.selectedForExtraction || b.extract),
    notes: b.notes != null ? String(b.notes) : '',
    confidence: (b.confidence != null && b.confidence !== '') ? String(b.confidence) : (b.status != null ? String(b.status) : 'Confirmed'),
    _userSetObs: typeof b._userSetObs === 'boolean' ? b._userSetObs : !!obs
  };
}
function canonCloning(pr){ const c = pr.cloning && typeof pr.cloning === 'object' && !Array.isArray(pr.cloning) ? pr.cloning : {}, str = v => v == null ? '' : String(v), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, ids = new Set(), uq = v => { const s = str(v); return s && !ids.has(s) && ids.add(s) ? s : ''; };
  c.type = c.type === 'cloning' || c.type === 'expression' ? c.type : ''; c.tpl = clHas(CL_TPL, c.tpl) ? c.tpl : '';
  c.stages = (Array.isArray(c.stages) ? c.stages : []).filter(s => s && typeof s === 'object' && clHas(CL_KIND, s.kind)).map(s => {
    const stg = {id: uq(s.id), kind: s.kind, name: str(s.name), skip: !!s.skip,
      at: (Array.isArray(s.at) ? s.at : []).filter(a => a && typeof a === 'object').map(a => ({id: uq(a.id), st: clHas(CL_ST, a.st) ? a.st : 'todo', from: str(a.from), f: obj(a.f), ck: obj(a.ck)})).filter(a => a.id)};
    if (s.gel && typeof s.gel === 'object') {
      stg.gel = {
        name: str(s.gel.name),
        image: str(s.gel.image),
        imageId: str(s.gel.imageId),
        origName: str(s.gel.origName || s.gel.name),
        origImage: str(s.gel.origImage || s.gel.image),
        origImageId: str(s.gel.origImageId),
        rawId: str(s.gel.rawId),
        origRawId: str(s.gel.origRawId),
        replaced: !!s.gel.replaced,
        figGenerated: !!s.gel.figGenerated,
        date: str(s.gel.date),
        operator: str(s.gel.operator),
        experiment: str(s.gel.experiment || s.gel.runName),
        ladderPreset: str(s.gel.ladderPreset),
        ladderManufacturer: str(s.gel.ladderManufacturer),
        calPoints: Array.isArray(s.gel.calPoints) ? s.gel.calPoints : [],
        ladderProduct: str(s.gel.ladderProduct || s.gel.ladder),
        ladderCat: s.gel.ladderCat !== undefined ? str(s.gel.ladderCat) : undefined,
        ladderSizes: str(s.gel.ladderSizes),
        pct: str(s.gel.pct != null ? s.gel.pct : ''),
        buffer: str(s.gel.buffer),
        stain: str(s.gel.stain),
        voltage: str(s.gel.voltage),
        duration: str(s.gel.duration),
        orientation: str(s.gel.orientation),
        bottomToTop: !!s.gel.bottomToTop,
        showMigration: !!s.gel.showMigration,
        instrument: str(s.gel.instrument || s.gel.imager),
        exposure: str(s.gel.exposure),
        brightness: str(s.gel.brightness),
        contrast: str(s.gel.contrast),
        adjustments: obj(s.gel.adjustments),
        adj: s.gel.adj && typeof s.gel.adj === 'object' ? agAdj(s.gel) : null,
        adjImage: s.gel.adjImage || null,
        adjBrightnessContrast: !!(s.gel.adjBrightnessContrast || (s.gel.adjustments && (s.gel.adjustments.brightness || s.gel.adjustments.contrast)) || (s.gel.brightness && s.gel.brightness !== '100' && s.gel.brightness !== '0')),
        lanesCroppedRearranged: !!s.gel.lanesCroppedRearranged,
        notes: str(s.gel.notes || s.gel.deviations),
        deviations: str(s.gel.deviations || s.gel.notes),
        annotations: Array.isArray(s.gel.annotations) ? s.gel.annotations : [],
        lanes: Array.isArray(s.gel.lanes) ? s.gel.lanes.map(l => (l && typeof l === 'object') ? Object.assign({}, l, {label: str(l.label), type: str(l.type), expected: str(l.expected), bands: Array.isArray(l.bands) ? l.bands.map(canonAgBand).filter(Boolean) : []}) : l) : [],
        bands: Array.isArray(s.gel.bands) && s.gel.bands.length ? s.gel.bands.map(canonAgBand).filter(Boolean) : (Array.isArray(s.gel.lanes) ? s.gel.lanes.flatMap((l, idx) => (l && Array.isArray(l.bands) ? l.bands : []).map(b => canonAgBand(Object.assign({}, b, {lane: idx, laneIdx: idx}))).filter(Boolean)) : []),
        publicationView: !!s.gel.publicationView,
        results: obj(s.gel.results)
      };
    }
    return stg;
  }).filter(s => s.id);
  const e = obj(c.ext); c.ext = {src: str(e.src), ver: e.ver === 'yes' || e.ver === 'no' ? e.ver : '', note: str(e.note)};
  pr.cloning = c; return pr; }
/* includeCloning (#1433) is the project's one on/off switch for cloning, saved with prep. A project saved before it existed
   gets it from what it holds: on if it was a cloning project or has any cloning stage, off otherwise. cloning.type is kept
   in step with it, so older copies of the app read the same choice. */
const CL = () => { const c = (prep.cloning && Array.isArray(prep.cloning.stages) && prep.cloning.ext ? prep : canonCloning(prep)).cloning;
  if (typeof prep.includeCloning !== 'boolean') prep.includeCloning = c.type === 'cloning' || c.stages.length > 0;
  const t = prep.includeCloning ? 'cloning' : 'expression'; if (c.type !== t) c.type = t; clTrSync(c); return c; };
/* #1439: the plasmid is entered once. The transfer to expression is recorded at the Transformation step, and its plasmid, host
   and marker are that step's Plasmid, Strain and Selection. An attempt saved before this kept its own values: the first time it
   is read they fill any of those fields that are empty. A value that differs from what the field already holds is kept in the
   attempt's notes, so nothing is lost. From then on the attempt reads them from those fields. */
const CL_TRSYNC = {plasmid: 'trPlasmid', host: 'strain', marker: 'trSel'};
function clTrSync(c){ const ts = c.stages.find(x => x.kind === 'transfer'); if (!ts || !ts.at.length) return; const a = ts.at[ts.at.length - 1];
  if (!a.f._sync) { const kept = [];
    Object.entries(CL_TRSYNC).forEach(([k, pk]) => { const v = String(a.f[k] == null ? '' : a.f[k]).trim(); if (!v) return;
      if (!hasTxt(prep[pk])) prep[pk] = v; else if (String(prep[pk]).trim() !== v) kept.push(`${clFields(CL_KIND.transfer).find(f => f.k === k).l}: ${v}`); });
    if (kept.length) a.f._n = (hasTxt(a.f._n) ? a.f._n.trim() + '\n' : '') + 'Recorded on this attempt before the Transformation fields were used: ' + kept.join('; ') + '.';
    a.f._sync = 1; }
  Object.entries(CL_TRSYNC).forEach(([k, pk]) => { a.f[k] = String(prep[pk] || ''); }); }
/* the construct and plasmid named in the cloning steps fill the Construct name and the Transformation plasmid, unless the user
   typed something else there. clAuto remembers what was filled in, so a later verified clone can replace it. */
function clAutoFill(){ const c = CL(); if (c.type !== 'cloning') return false; const au = prep.clAuto = prep.clAuto && typeof prep.clAuto === 'object' ? prep.clAuto : {};
  const last = (kind, ok) => { const st = c.stages.filter(x => x.kind === kind && !x.skip); for (let i = st.length - 1; i >= 0; i--) { const a = st[i].at.slice().reverse().find(ok); if (a) return a; } return null; };
  const ver = last('select', a => CL_OK(a.st) && a.f.ver === 'Sequence verified'), des = last('design', a => hasTxt(a.f.construct));
  const plas = ver && hasTxt(ver.f.plasmid) ? ver.f.plasmid.trim() : '', con = des ? des.f.construct.trim() : plas;
  let ch = false; [['trPlasmid', plas], ['name', con]].forEach(([k, v]) => { if (v && prep[k] !== v && (!hasTxt(prep[k]) || prep[k] === au[k])) { prep[k] = v; au[k] = v; ch = true; } });
  return ch; }
const clFields = d => String(d.f || '').split(';').filter(Boolean).map(x => { const p = x.split(':'); return {k: p[0], l: p[1], ty: p[2] || 't', x: p[3] || ''}; });
const clTitle = s => hasTxt(s.name) ? s.name.trim() : CL_KIND[s.kind].t;
const clNextId = p => { let n = 0; CL().stages.forEach(s => { [s.id].concat(s.at.map(a => a.id)).forEach(v => { const m = /^[sa](\d+)$/.exec(v); if (m) n = Math.max(n, +m[1]); }); }); return p + (n + 1); };
function clAddStage(kind, name, afterId){ const c = CL(), s = {id: clNextId('s'), kind, name: name || '', skip: false, at: []}; const i = afterId ? c.stages.findIndex(x => x.id === afterId) : -1;
  if (i >= 0) c.stages.splice(i + 1, 0, s); else c.stages.push(s); s.at.push({id: clNextId('a'), st: 'todo', from: '', f: {}, ck: {}}); return s; }
/* a template only ever adds the stages a project lacks: choosing another one never removes a record */
function clApply(tpl){ const c = CL(); if (!clHas(CL_TPL, tpl)) return; c.tpl = tpl;
  CL_TPL[tpl].s.forEach(x => { const k = Array.isArray(x) ? x[0] : x, nm = Array.isArray(x) ? x[1] : ''; if (!c.stages.some(s => s.kind === k)) clAddStage(k, nm); }); }
/* every attempt of the stage kinds this kind may come from, for the Comes from list */
function clSources(d){ const out = []; if (!d.from) return out; CL().stages.forEach(s => { if (d.from.includes(s.kind)) s.at.forEach((a, i) => out.push({a, lab: `${clTitle(s)}${s.at.length > 1 ? `, attempt ${i + 1}` : ''} (${CL_ST[a.st]})`})); }); return out; }
function clFlags(s){ const d = CL_KIND[s.kind], c = CL(), out = [], all = c.stages.flatMap(x => x.at);
  s.at.forEach((a, i) => { const lab = s.at.length > 1 ? `Attempt ${i + 1}: ` : '', src = all.find(x => x.id === a.from);
    if (CL_OK(a.st) && d.fromMsg && !src) out.push(lab + d.fromMsg);
    if (CL_OK(a.st) && src && src.st === 'fail') out.push(lab + 'It comes from a failed attempt');
    if (CL_OK(a.st)) (d.need || []).forEach(([k, msg]) => { if (!hasTxt(a.f[k])) out.push(lab + msg); });
    if (d.rule && a.st !== 'fail' && a.st !== 'skip') { const m = d.rule(a, c); if (m) out.push(lab + m); } });
  return out; }
function clSummary(s){ const n = s.at.length, ok = s.at.filter(a => CL_OK(a.st)).length, bad = s.at.filter(a => a.st === 'fail').length;
  return s.skip ? 'Skipped' : n > 1 ? `${n} attempts: ${ok} completed, ${bad} failed` : n ? CL_ST[s.at[0].st] : 'No attempt yet'; }
function clSteps(){ const c = CL(); if (c.type !== 'cloning') return [];
  const done = c.stages.filter(s => !s.skip && s.at.some(a => CL_OK(a.st))).length, live = c.stages.filter(s => !s.skip).length;
  const L = [{k: 'clone:setup', g: 'Cloning', t: c.tpl ? CL_TPL[c.tpl].t : 'Cloning workflow', done: live > 0 && done === live, s: c.stages.length ? `${done} of ${live} stages completed` : 'Choose a cloning workflow'}];
  /* Transfer to expression is recorded at the Transformation step (#1439), so it is not a row of its own */
  c.stages.forEach(s => { if (s.kind === 'transfer') return; const fl = s.skip ? [] : clFlags(s); L.push({k: 'clone:' + s.id, t: clTitle(s), sub: true, done: !s.skip && !fl.length && s.at.some(a => CL_OK(a.st)), warn: fl[0] || '', s: fl[0] || clSummary(s)}); });
  return L; }
/* the lineage as text: what happened at each stage, with failed attempts named as failed */
function clLineage(){ const c = CL(), all = c.stages.flatMap(s => s.at.map((a, i) => ({a, s, i}))), L = [`Cloning lineage${PROJ ? ': ' + PROJ.name : ''}`, `Workflow: ${c.tpl ? CL_TPL[c.tpl].t : 'not chosen'}`];
  c.stages.forEach((s, n) => { if (s.skip) { L.push(`${n + 1}. ${clTitle(s)}: skipped`); return; }
    s.at.forEach((a, i) => { const src = all.find(x => x.a.id === a.from), id = ['id', 'clone', 'product', 'sampleId', 'plate', 'construct', 'parent', 'gblock'].map(k => a.f[k]).find(hasTxt);
      L.push(`${n + 1}. ${clTitle(s)}${s.at.length > 1 ? `, attempt ${i + 1}` : ''}: ${CL_ST[a.st].toLowerCase()}${hasTxt(a.f._d) ? ` on ${a.f._d}` : ''}${id ? ` (${String(id).trim()})` : ''}${src ? `, from ${clTitle(src.s)}${src.s.at.length > 1 ? ` attempt ${src.i + 1}` : ''}` : ''}`); }); });
  const v = c.stages.some(s => s.kind === 'select' && !s.skip && !clFlags(s).length && s.at.some(a => CL_OK(a.st) && a.f.ver === 'Sequence verified'));
  L.push(v ? 'Cloning → Sequence-verified clone → Expression → Purification' : 'No sequence-verified clone is recorded yet.'); return L.join('\n'); }
const CL_SHORT = {
  design: 'Design', design_mut: 'Design', design_hifi: 'Design',
  primers: 'Primers', primer_prep: 'Stocks', pcr_setup: 'PCR',
  cycler: 'Cycler', gradient: 'Gradient', gel: 'Gel', pick: 'Pick PCR',
  dpni: 'DpnI', cleanup: 'Cleanup', dnaq: 'DNA QC', vector_prep: 'Vector',
  kld: 'KLD', hifi: 'HiFi', assembly: 'Assembly', transform: 'Transform',
  colony: 'Colonies', screen: 'Screen', culture: 'Culture', glycerol: 'Glycerol',
  miniprep: 'Miniprep', seq: 'Seq', select: 'Verify', transfer: 'Transfer',
  cc_starter: 'Starter', cc_sob: 'SOB', cc_growth: 'Growth',
  cc_buffers: 'Buffers', cc_aliquot: 'Aliquot', cc_batch: 'Batch'
};
function clShortLabel(stg){
  const nm = hasTxt(stg.name) ? stg.name.trim() : '';
  if (nm && !Object.values(CL_TPL).some(t => t.s.some(x => Array.isArray(x) && x[0] === stg.kind && x[1] === nm))) {
    return nm.length > 10 ? nm.slice(0, 9) + '…' : nm;
  }
  return CL_SHORT[stg.kind] || (clTitle(stg).length > 10 ? clTitle(stg).slice(0, 9) + '…' : clTitle(stg));
}
