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
    rule: (a, c) => CL_OK(a.st) && !c.stages.some(x => x.kind === 'seq' && x.at.some(y => CL_OK(y.st))) ? 'A verified clone needs a completed Sequencing record. Colony PCR, growth or a digest is not sequence verification.' : ''},
  transfer: {t: 'Transfer to expression', what: 'Plasmid, verified clone ID, expression host and selection antibiotic.',
    q: [{n: 'BL21(DE3), Kanamycin', src: 'Standard expression host', set: {host: 'BL21(DE3)', marker: 'Kanamycin (50 µg/mL)'}}],
    from: ['select', 'miniprep'], f: 'plasmid:Plasmid used;clone:Clone ID;host:Expression host;marker:Selection marker and antibiotic;bypass:Proceeding without sequence verification:c',
    rule: (a, c) => CL_OK(a.st) && !a.f.bypass && !c.stages.some(x => x.kind === 'select' && x.at.some(y => CL_OK(y.st) && y.f.ver === 'Sequence verified')) ? 'No sequence-verified clone is recorded. Tick "Proceeding without sequence verification" to record that it was bypassed.' : ''},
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
    _userSetObs: !!(b._userSetObs || obs)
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
    if (d.rule) { const m = d.rule(a, c); if (m) out.push(lab + m); } });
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
/* Agarose ladder sizes are stored in bp, including values typed in kb. Sources: NEB 100 bp DNA Ladder N3231S, NEB 1 kb Plus DNA Ladder N3200S (19 bands), NEB 1 kb DNA Ladder N3232S (10 bands), and Thermo Scientific GeneRuler 1 kb Plus DNA Ladder SM1331 (MAN0013047 Rev. D.00, 15 bands). */
const AG_LADDERS = {
  neb100:{name:'NEB 100 bp DNA Ladder', manufacturer:'New England Biolabs', catalog:'N3231S', sizes:'100 bp, 200 bp, 300 bp, 400 bp, 500 bp, 517 bp, 600 bp, 700 bp, 800 bp, 900 bp, 1000 bp, 1200 bp, 1517 bp'},
  neb1kbplus:{name:'NEB 1 kb Plus DNA Ladder', manufacturer:'New England Biolabs', catalog:'N3200S', sizes:'100 bp, 200 bp, 300 bp, 400 bp, 500 bp, 600 bp, 700 bp, 800 bp, 900 bp, 1000 bp, 1200 bp, 1500 bp, 2000 bp, 3000 bp, 4000 bp, 5000 bp, 6000 bp, 8000 bp, 10000 bp'},
  neb1kb:{name:'NEB 1 kb DNA Ladder', manufacturer:'New England Biolabs', catalog:'N3232S', sizes:'500 bp, 1000 bp, 1500 bp, 2000 bp, 3000 bp, 4000 bp, 5000 bp, 6000 bp, 8000 bp, 10000 bp'},
  thermo1kbplus:{name:'Thermo Scientific GeneRuler 1 kb Plus DNA Ladder', manufacturer:'Thermo Scientific', catalog:'SM1331', sizes:'75 bp, 200 bp, 300 bp, 400 bp, 500 bp, 700 bp, 1000 bp, 1500 bp, 2000 bp, 3000 bp, 4000 bp, 5000 bp, 7000 bp, 10000 bp, 20000 bp'},
  custom:{name:'Custom ladder', manufacturer:'', catalog:'', sizes:''}
};
function agSizes(v){ const out = []; String(v || '').replace(/(\d+(?:\.\d+)?)\s*(kb|bp)?/gi, (_, n, u) => { const z = +n*(String(u || 'bp').toLowerCase() === 'kb' ? 1000 : 1); if (isFinite(z) && z > 0 && !out.some(x => Math.abs(x - z) < 1e-6)) out.push(z); return _; }); return out.sort((a, b) => b - a); }
function agLadderKnown(g){ return !!(g && hasTxt(g.ladderProduct) && agSizes(g.ladderSizes).length); }
function agCalibration(g){ const p = (g && Array.isArray(g.calPoints) ? g.calPoints : []).filter(q => q && hasTxt(q.y) && hasTxt(q.bp)).map(q => ({y:+q.y, bp:+q.bp})).filter(q => isFinite(q.y) && q.y >= 0 && isFinite(q.bp) && q.bp > 0); if (p.length < 2) return null;
  const xm = p.reduce((s, q) => s + Math.log10(q.bp), 0)/p.length, ym = p.reduce((s, q) => s + q.y, 0)/p.length;
  let xx = 0, xy = 0; p.forEach(q => { const x = Math.log10(q.bp) - xm, y = q.y - ym; xx += x*x; xy += x*y; }); if (!(xx > 0)) return null;
  const slope = xy/xx; if (!isFinite(slope) || Math.abs(slope) < 1e-12) return null; return {slope, intercept: ym - slope*xm, n:p.length};
}
function agEstimate(fit, y){ const bp = Math.pow(10, ((+y) - fit.intercept)/fit.slope); return isFinite(bp) && bp > 0 ? bp : null; }
function agBpText(bp){ return `${Math.round(bp)} bp`; }
function agCalibrationHtml(s){ const g = s.gel || {}, lanes = g.lanes || [], ladder = lanes.find(l => l.type === 'DNA ladder'); if (!ladder) return '';
  const sizes = agSizes(g.ladderSizes), points = Array.isArray(g.calPoints) ? g.calPoints : [], known = agLadderKnown(g), fit = known ? agCalibration(g) : null;
  const status = !known ? 'Band sizes cannot be estimated: identify the ladder and enter its fragment sizes.' : !fit ? 'Band sizes cannot be estimated: match at least two ladder bands.' : `Migration = ${fmt(fit.slope, 3)} × log10(bp) + ${fmt(fit.intercept, 3)} (${fit.n} matched bands).`;
  return `<div class="cl-wide cl-ag-section" id="ag-calibration"><h4 style="margin:6px 0;font-size:13px;font-weight:600">Ladder calibration</h4>
    <p class="hint">Click a visible ladder band, then enter its migration distance from the well and confirm or correct its known size. Use one distance unit consistently (mm or image pixels).</p>
    <div class="btns" id="ag-visible-bands">${sizes.map(bp => `<button type="button" class="btn quiet" data-cl="ag-pick-band" data-size="${bp}">${esc(agBpText(bp))}</button>`).join('') || '<span class="hint">Enter fragment sizes to match visible bands.</span>'}</div>
    <div id="ag-cal-points">${points.map((q, i) => `<div class="row" style="display:flex;gap:6px;align-items:center;margin-top:5px"><label class="f" style="flex:1">Migration distance<input type="number" id="ag-cal-y-${i}" data-ag-cal="y" data-cal-idx="${i}" value="${esc(q.y == null ? '' : q.y)}" min="0" step="any"></label><label class="f" style="flex:1">Known size<select id="ag-cal-size-${i}" data-ag-cal="bp" data-cal-idx="${i}">${sizes.map(bp => `<option value="${esc(bp)}"${+q.bp === bp ? ' selected' : ''}>${esc(agBpText(bp))}</option>`).join('')}</select></label><button type="button" class="icon" data-cl="ag-remove-cal" data-cal-idx="${i}" aria-label="Remove matched ladder band">✕</button></div>`).join('')}</div>
    <button type="button" class="btn quiet" id="ag-add-cal-point" data-cl="ag-add-cal">+ Match ladder band</button>
    <p class="hint" id="ag-cal-status">${esc(status)}</p>
    <div id="ag-sample-migrations" style="display:grid;gap:6px;margin-top:6px">${lanes.map((l, idx) => l.type === 'DNA ladder' ? '' : `<div class="row" style="display:flex;gap:8px;align-items:center"><span style="font-size:12px;font-weight:600;min-width:64px">${esc(l.label || ('Lane ' + (idx + 1)))}</span><label class="f" style="flex:1">Migration<input type="number" id="ag-lane-migration-${idx}" data-lane-idx="${idx}" data-lane-k="migration" value="${esc(l.migration || '')}" min="0" step="any" aria-label="Lane ${idx + 1} observed band migration"></label><span class="hint" id="ag-estimate-${idx}" style="min-width:92px">${fit && hasTxt(l.migration) && agEstimate(fit, +l.migration) ? `Estimated: ${esc(agBpText(agEstimate(fit, +l.migration)))}` : ''}</span></div>`).join('')}</div>
  </div>`;
}
function agSyncLaneBands(g){
  if (!g) return;
  g.bands = Array.isArray(g.bands) ? g.bands : [];
  if (!g.bands.length && Array.isArray(g.lanes) && g.lanes.some(l => l && Array.isArray(l.bands) && l.bands.length)) {
    g.bands = g.lanes.flatMap((l, idx) => (l && Array.isArray(l.bands) ? l.bands : []).map(b => canonAgBand(Object.assign({}, b, {lane: idx, laneIdx: idx}))).filter(Boolean));
  }
  if (Array.isArray(g.lanes)) {
    g.lanes.forEach((l, idx) => {
      l.bands = g.bands.filter(b => (+b.lane === idx || +b.laneIdx === idx));
    });
  }
}
function agSyncBandSizes(g){
  if (!g || !Array.isArray(g.bands)) return;
  const known = agLadderKnown(g), fit = known ? agCalibration(g) : null;
  const byLane = {};
  g.bands.forEach(b => {
    const l = b.lane != null ? +b.lane : (b.laneIdx != null ? +b.laneIdx : 0);
    (byLane[l] = byLane[l] || []).push(b);
  });
  Object.entries(byLane).forEach(([lKey, laneBands]) => {
    const lane = Array.isArray(g.lanes) ? g.lanes[+lKey] : null;
    const plasmidBands = laneBands.filter(b => AG_PLASMID_CATEGORIES.includes(b.category));
    const multiplePlasmid = plasmidBands.length > 1;
    laneBands.forEach(b => {
      const isPlasmid = AG_PLASMID_CATEGORIES.includes(b.category);
      const mig = hasTxt(b.migration) ? b.migration : (lane && hasTxt(lane.migration) ? lane.migration : '');
      if (multiplePlasmid && isPlasmid) {
        if (!b._userSetObs) b.observed = '';
      } else if (fit && hasTxt(mig) && !b._userSetObs) {
        const est = agEstimate(fit, +mig);
        if (est != null) b.observed = agBpText(est);
      }
      b.diff = agDiffBp(b.observed, b.expected);
    });
  });
}
function agBandsHtml(s){
  const g = s.gel = s.gel || {};
  agSyncLaneBands(g);
  agSyncBandSizes(g);
  const bands = Array.isArray(g.bands) ? g.bands : [];
  const lanes = Array.isArray(g.lanes) ? g.lanes : [];
  const defLane = Math.max(0, lanes.findIndex(l => l && l.type !== 'DNA ladder'));
  return `<div class="cl-wide cl-ag-section" id="ag-bands-section">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
      <h4 style="margin:0;font-size:13px;font-weight:600">Band Records &amp; Results</h4>
      <button type="button" class="btn quiet" id="ag-add-band" data-cl="add-ag-band" data-lane-idx="${defLane}">+ Add band</button>
    </div>
    <p class="hint">Record observed and expected band sizes, plasmid topology, extraction targets, and review status.</p>
    <div id="ag-band-list" style="display:grid;gap:8px">
      ${bands.map((b, i) => `
        <div class="ag-band-row" data-band-idx="${i}" style="border:1px solid var(--line);border-radius:var(--r-s);padding:8px;background:var(--field-bg, rgba(0,0,0,.02))">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <span style="font-size:12px;font-weight:600;min-width:54px">Band #${i + 1}</span>
            <label class="f" style="flex:1;min-width:110px">Lane
              <select id="ag-band-lane-${i}" class="ag-band-lane" data-band-idx="${i}" data-band-k="lane" aria-label="Band ${i + 1} lane">
                ${lanes.map((l, lIdx) => `<option value="${esc(lIdx)}"${(+b.lane === lIdx || +b.laneIdx === lIdx) ? ' selected' : ''}>#${lIdx + 1}: ${esc(l.label || l.type || ('Lane ' + (lIdx + 1)))}</option>`).join('')}
              </select>
            </label>
            <label class="f" style="flex:1.2;min-width:120px">Sample / Reaction ID
              <input type="text" id="ag-band-sample-${i}" class="ag-band-sample" data-band-idx="${i}" data-band-k="sampleId" value="${esc(b.sampleId || '')}" placeholder="e.g. PCR-1" aria-label="Band ${i + 1} sample ID">
            </label>
            <label class="f" style="flex:1.5;min-width:150px">Category
              <select id="ag-band-cat-${i}" class="ag-band-cat" data-band-idx="${i}" data-band-k="category" aria-label="Band ${i + 1} category">
                ${AG_BAND_CATEGORIES.map(cat => `<option value="${esc(cat)}"${b.category === cat ? ' selected' : ''}>${esc(cat)}</option>`).join('')}
              </select>
            </label>
            <label class="f" style="flex:1;min-width:100px">Expected size
              <input type="text" id="ag-band-exp-${i}" class="ag-band-exp" data-band-idx="${i}" data-band-k="expected" value="${esc(b.expected || '')}" placeholder="e.g. 5000 bp" aria-label="Band ${i + 1} expected size">
            </label>
            <label class="f" style="flex:1;min-width:100px">Observed size
              <input type="text" id="ag-band-obs-${i}" class="ag-band-obs" data-band-idx="${i}" data-band-k="observed" value="${esc(b.observed || '')}" placeholder="e.g. 4800 bp" aria-label="Band ${i + 1} observed size">
            </label>
            <div class="f" style="min-width:85px;display:flex;flex-direction:column;justify-content:center">
              <span style="font-size:11px;color:var(--muted);margin-bottom:2px">Difference</span>
              <span id="ag-band-diff-${i}" class="ag-band-diff" style="font-size:12.5px;font-weight:600;min-height:20px;display:inline-block">${esc(b.diff || agDiffBp(b.observed, b.expected) || '—')}</span>
            </div>
            <button type="button" class="icon" data-cl="rm-ag-band" data-band-idx="${i}" aria-label="Remove band ${i + 1}" title="Remove band">✕</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">
            <label class="f" style="flex:1;min-width:90px">Intensity
              <input type="text" id="ag-band-intensity-${i}" class="ag-band-intensity" data-band-idx="${i}" data-band-k="intensity" value="${esc(b.intensity || '')}" placeholder="e.g. 1500" aria-label="Band ${i + 1} intensity">
            </label>
            <label class="f" style="flex:1.2;min-width:120px">Confidence / status
              <select id="ag-band-status-${i}" class="ag-band-status" data-band-idx="${i}" data-band-k="confidence" aria-label="Band ${i + 1} confidence or status">
                <option value="Confirmed"${b.confidence === 'Confirmed' ? ' selected' : ''}>Confirmed</option>
                <option value="Tentative"${b.confidence === 'Tentative' ? ' selected' : ''}>Tentative</option>
                <option value="Needs review"${b.confidence === 'Needs review' ? ' selected' : ''}>Needs review</option>
                <option value="Uncertain"${b.confidence === 'Uncertain' ? ' selected' : ''}>Uncertain</option>
              </select>
            </label>
            <label class="f" style="flex:2;min-width:180px">Notes
              <input type="text" id="ag-band-notes-${i}" class="ag-band-notes" data-band-idx="${i}" data-band-k="notes" value="${esc(b.notes || '')}" placeholder="User notes..." aria-label="Band ${i + 1} notes">
            </label>
            <label class="check" style="margin-left:4px;margin-top:14px;white-space:nowrap">
              <input type="checkbox" id="ag-band-extract-${i}" class="ag-band-extract" data-band-idx="${i}" data-band-k="selected"${b.selected ? ' checked' : ''} aria-label="Band ${i + 1} selected for extraction"> Selected for extraction
            </label>
          </div>
        </div>
      `).join('')}
      ${(!bands.length) ? '<p class="hint" id="ag-no-bands">No bands recorded yet. Click "+ Add band" to record a band.</p>' : ''}
    </div>
  </div>`;
}
function buildAgaroseGelSVG(stg){
  const g = stg.gel = stg.gel || {};
  const a0 = stg.at && stg.at[0] ? stg.at[0] : null;
  const f0 = a0 ? a0.f : {};
  const fs = fontSize(), okabe = PAL.okabe;
  const pad = 16;

  const lanes = (g.lanes && g.lanes.length) ? g.lanes : [
    {label: 'M', type: 'DNA ladder', expected: ''},
    {label: 'PCR-1', type: 'Sample', expected: f0.expSize || '1200 bp'},
    {label: 'NTC', type: 'No-template control', expected: ''}
  ];
  const nLanes = Math.max(1, lanes.length);

  const pct = hasTxt(g.pct) ? String(g.pct) : (hasTxt(f0.pct) ? String(f0.pct) : '1');
  const buffer = hasTxt(g.buffer) ? String(g.buffer) : 'TAE 1x';
  const stain = hasTxt(g.stain) ? String(g.stain) : 'SYBR Safe';
  const voltage = hasTxt(g.voltage) ? String(g.voltage) : '100 V';
  const duration = hasTxt(g.duration) ? String(g.duration) : '45 min';
  const ladderProd = hasTxt(g.ladderProduct) ? String(g.ladderProduct) : (hasTxt(f0.ladder) ? String(f0.ladder) : '1 kb ladder');
  const ladderCat = g.ladderCat !== undefined ? String(g.ladderCat) : 'N3232S';
  const ladderSizesStr = hasTxt(g.ladderSizes) ? String(g.ladderSizes) : '100, 200, 300, 400, 500, 600, 700, 800, 900, 1000';
  const ladderSizes = agSizes(ladderSizesStr);
  if (!ladderSizes.length) {
    ladderSizes.push(100, 200, 300, 400, 500, 600, 700, 800, 900, 1000);
  }
  ladderSizes.sort((a, b) => b - a);

  const laneDetails = lanes.map((l, idx) => `Lane ${idx + 1}: ${l.label || (l.type === 'DNA ladder' ? 'M' : 'Unassigned')} (${l.type || 'Unassigned'}${l.expected ? `, expected: ${l.expected}` : ''})`).join('; ');
  const ladderDesc = `${ladderProd}${ladderCat ? ` (Cat. #${ladderCat})` : ''}; fragments: ${ladderSizes.join(', ')} bp`;
  const condDesc = `${pct.replace(/%$/, '')}% agarose, ${buffer}, ${stain}, ${voltage}, ${duration}`;

  const a = agAdj(g);
  const disclosures = [];
  const brightAdj = !!(g.adjBrightnessContrast || (a && (a.bright !== 100 || a.contrast !== 100)) || (g.adjustments && ((g.adjustments.brightness != null && g.adjustments.brightness !== '100' && g.adjustments.brightness !== '') || (g.adjustments.contrast != null && g.adjustments.contrast !== '100' && g.adjustments.contrast !== ''))) || (g.brightness && g.brightness !== '100' && g.brightness !== '0'));
  const lanesAdj = !!(g.lanesCroppedRearranged || (a && a.crop));
  if (brightAdj) disclosures.push('Brightness or contrast adjusted');
  if (lanesAdj) disclosures.push('Lanes cropped or rearranged');
  if (a && a.rot && !disclosures.length) disclosures.push('Image rotated');
  const discDesc = disclosures.join('; ');

  const ladderW = 48;
  const gelX = pad + ladderW;
  const gelW = Math.max(160, nLanes * 52);
  const laneW = gelW / nLanes;
  const rightSpace = 150 + ((g.bottomToTop || g.showMigration) ? 36 : 0);
  const W = Math.max(numOr(opt.w, 3.5) * 72, gelX + gelW + rightSpace + pad);

  const laneLabelH = fs * 2;
  const gelTop = pad + laneLabelH + 6;
  const gelH = Math.max(180, ladderSizes.length * fs * 1.45 + 32);
  const wellH = 8;

  const minSize = Math.min(100, ...ladderSizes);
  const maxSize = Math.max(1500, ...ladderSizes);
  const logMin = Math.log10(minSize);
  const logMax = Math.log10(maxSize * 1.1);

  const bandY = bp => {
    const l = Math.log10(Math.max(minSize * 0.9, Math.min(maxSize * 1.1, bp)));
    const frac = (logMax - l) / (logMax - logMin);
    return gelTop + wellH + 14 + frac * (gelH - wellH - 26);
  };

  let ladderLaneIdx = lanes.findIndex(l => /ladder|marker|^m$/i.test(l.type) || /^m$/i.test(l.label));
  if (ladderLaneIdx < 0) ladderLaneIdx = 0;

  const s = [];
  s.push(svgHead(W, 300).replace('<svg ', '<svg data-dpi="600" '));
  s.push('<defs>');
  s.push(`<marker id="ag-arr" viewBox="0 0 10 10" refX="7" refY="3.5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><polygon points="0 0, 10 3.5, 0 7" fill="${okabe[0]}"/></marker>`);
  s.push(`<marker id="ag-arr-mig" viewBox="0 0 10 10" refX="7" refY="3.5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><polygon points="0 0, 10 3.5, 0 7" fill="${okabe[3]}"/></marker>`);
  s.push('</defs>');
  if (opt.bg) s.push(`<rect width="${r2(W)}" height="100%" fill="#ffffff"/>`);

  const gelImgHref = g.adjImage || g.image;
  if (gelImgHref) {
    s.push(`<image href="${esc(gelImgHref)}" x="${r2(gelX)}" y="${r2(gelTop)}" width="${r2(gelW)}" height="${r2(gelH)}" preserveAspectRatio="none"/>`);
    s.push(`<rect x="${r2(gelX)}" y="${r2(gelTop)}" width="${r2(gelW)}" height="${r2(gelH)}" fill="none" stroke="#222222" stroke-width="0.75"/>`);
  } else {
    s.push(`<rect x="${r2(gelX)}" y="${r2(gelTop)}" width="${r2(gelW)}" height="${r2(gelH)}" fill="#16181e" rx="3" stroke="#222222" stroke-width="0.75"/>`);
  }

  lanes.forEach((_, i) => {
    const lx = gelX + i * laneW;
    const wx = lx + laneW * 0.2;
    const ww = laneW * 0.6;
    s.push(`<rect x="${r2(wx)}" y="${r2(gelTop + 2)}" width="${r2(ww)}" height="${r2(wellH)}" fill="#0c0d11" stroke="#333745" stroke-width="0.6" rx="1"/>`);
  });

  lanes.forEach((l, i) => {
    const cx = gelX + (i + 0.5) * laneW;
    const lbl = l.label || (l.type === 'DNA ladder' ? 'M' : 'Lane ' + (i + 1));
    const lfs = Math.max(fs * 0.72, Math.min(fs * 1.05, (laneW - 5) / Math.max(1, lbl.length * 0.62)));
    s.push(`<text x="${r2(cx)}" y="${r2(gelTop - 6)}" text-anchor="middle" font-size="${r2(lfs)}" font-weight="bold" fill="#000000">${esc(lbl)}</text>`);
  });

  const lLaneX = gelX + ladderLaneIdx * laneW;
  const minDy = fs * 1.18;
  let prevLy = -Infinity;
  s.push(`<text x="${r2(gelX - 10)}" y="${r2(gelTop + 4)}" text-anchor="end" font-size="${r2(fs * 0.75)}" font-weight="bold" fill="#555555">bp</text>`);
  prevLy = gelTop + 4;
  ladderSizes.forEach(sz => {
    const y = bandY(sz);
    const ly = Math.max(y, prevLy + minDy);
    prevLy = ly;
    if (!g.image) {
      const bx = lLaneX + laneW * 0.15;
      const bw = laneW * 0.7;
      const intens = (sz === 1000 || sz === 500) ? 0.95 : 0.65;
      s.push(`<rect x="${r2(bx)}" y="${r2(y - 1.2)}" width="${r2(bw)}" height="2.4" fill="#e4ebf5" opacity="${intens}" rx="1"/>`);
    }
    s.push(`<polyline points="${r2(gelX - 8)},${r2(ly)} ${r2(gelX - 4)},${r2(y)} ${r2(gelX - 1)},${r2(y)}" fill="none" stroke="#666666" stroke-width="0.75"/>`);
    s.push(`<text x="${r2(gelX - 10)}" y="${r2(ly + 2.5)}" text-anchor="end" font-size="${r2(fs * 0.82)}" fill="#333333">${sz}</text>`);
  });

  const agFit = agLadderKnown(g) ? agCalibration(g) : null;
  const calloutMap = new Map(), callouts = [];
  lanes.forEach((l, i) => {
    if (i === ladderLaneIdx) return;
    const expStr = l.expected ? String(l.expected).trim() : '';
    let bpVal = agFit && hasTxt(l.migration) ? agEstimate(agFit, +l.migration) : 0;
    const m = expStr.match(/(\d+(?:\.\d+)?)/);
    if (!bpVal && m) {
      const v = parseFloat(m[1]);
      bpVal = /kb/i.test(expStr) ? Math.round(v * 1000) : Math.round(v);
    }
    if (!(bpVal > 0)) return;

    const y = bandY(bpVal);
    const lx = gelX + i * laneW;

    if (!g.image) {
      const bx = lx + laneW * 0.15;
      const bw = laneW * 0.7;
      s.push(`<rect x="${r2(bx)}" y="${r2(y - 1.5)}" width="${r2(bw)}" height="3" fill="#ffffff" rx="1"/>`);
    }

    let szLabel = `${Math.round(bpVal)} bp`;
    if (!agFit && bpVal >= 1000) {
      const kb = (bpVal / 1000).toFixed(1);
      szLabel = `${kb} kb`;
    }
    const fullArrowLabel = agFit && hasTxt(l.migration) ? `Estimated size: ${szLabel}` : `Expected product: ${szLabel}`;
    const arrowTipX = lx + laneW * 0.85;
    const key = `${fullArrowLabel}\0${Math.round(y)}`;
    const prev = calloutMap.get(key);
    if (prev) {
      prev.tipX = Math.max(prev.tipX, arrowTipX);
    } else {
      const item = {fullArrowLabel, y, ly: y, tipX: arrowTipX, bpVal};
      calloutMap.set(key, item);
      callouts.push(item);
    }
  });

  callouts.sort((a, b) => (a.y - b.y) || (b.bpVal - a.bpVal));
  const dMin = fs * 1.2, cyLo = gelTop + fs * 0.8, cyHi = Math.max(gelTop + gelH - 2, cyLo + Math.max(0, callouts.length - 1) * dMin);
  callouts.forEach(it => { it.ly = Math.max(cyLo, Math.min(cyHi, it.y)); });
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < callouts.length; i++) {
      if (callouts[i].ly < callouts[i - 1].ly + dMin) callouts[i].ly = callouts[i - 1].ly + dMin;
    }
    if (callouts.length && callouts[callouts.length - 1].ly > cyHi) callouts[callouts.length - 1].ly = cyHi;
    for (let i = callouts.length - 2; i >= 0; i--) {
      if (callouts[i].ly > callouts[i + 1].ly - dMin) callouts[i].ly = callouts[i + 1].ly - dMin;
    }
    if (callouts.length && callouts[0].ly < cyLo) callouts[0].ly = cyLo;
  }
  let maxCalloutLy = -Infinity;
  const x1 = gelX + gelW + 3, xElbow = gelX + gelW + 10, xText = gelX + gelW + 16;
  callouts.forEach(it => {
    if (it.ly > maxCalloutLy) maxCalloutLy = it.ly;
    if (Math.abs(it.ly - it.y) <= 0.5) {
      s.push(`<line x1="${r2(xText - 3)}" y1="${r2(it.y)}" x2="${r2(it.tipX)}" y2="${r2(it.y)}" stroke="${okabe[0]}" stroke-width="1.1" marker-end="url(#ag-arr)"/>`);
    } else {
      s.push(`<polyline points="${r2(xText - 3)},${r2(it.ly)} ${r2(xElbow)},${r2(it.ly)} ${r2(x1)},${r2(it.y)} ${r2(it.tipX)},${r2(it.y)}" fill="none" stroke="${okabe[0]}" stroke-width="0.95" stroke-linejoin="round" marker-end="url(#ag-arr)"/>`);
    }
    s.push(`<text x="${r2(xText)}" y="${r2(it.ly + fs * 0.3)}" font-size="${r2(fs * 0.86)}" font-weight="bold" fill="${okabe[0]}">${esc(it.fullArrowLabel)}</text>`);
  });

  if (g.bottomToTop || g.showMigration) {
    const ax = W - pad - 14;
    const topY = gelTop + 14;
    const botY = gelTop + gelH - 14;
    if (g.bottomToTop) {
      s.push(`<line x1="${r2(ax)}" y1="${r2(botY)}" x2="${r2(ax)}" y2="${r2(topY)}" stroke="${okabe[3]}" stroke-width="1.5" marker-end="url(#ag-arr-mig)"/>`);
      s.push(`<text x="${r2(ax + 9)}" y="${r2((topY + botY) / 2 + 3)}" font-size="${r2(fs * 0.75)}" font-weight="bold" fill="${okabe[3]}" transform="rotate(-90 ${r2(ax + 9)} ${r2((topY + botY) / 2 + 3)})" text-anchor="middle">Migration</text>`);
    } else {
      s.push(`<line x1="${r2(ax)}" y1="${r2(topY)}" x2="${r2(ax)}" y2="${r2(botY)}" stroke="${okabe[3]}" stroke-width="1.5" marker-end="url(#ag-arr-mig)"/>`);
      s.push(`<text x="${r2(ax + 9)}" y="${r2((topY + botY) / 2 + 3)}" font-size="${r2(fs * 0.75)}" font-weight="bold" fill="${okabe[3]}" transform="rotate(90 ${r2(ax + 9)} ${r2((topY + botY) / 2 + 3)})" text-anchor="middle">Migration</text>`);
    }
  }

  const legY0 = Math.max(gelTop + gelH, prevLy + 6, maxCalloutLy + 6) + 16;
  const legX = pad;
  const legW = W - pad * 2;
  const legFs = fs * 0.86;
  const maxChars = Math.max(28, Math.floor(legW / (legFs * 0.58)));
  s.push(`<line x1="${r2(legX)}" y1="${r2(legY0)}" x2="${r2(legX + legW)}" y2="${r2(legY0)}" stroke="#d8dce6" stroke-width="0.8"/>`);

  const legTitleY = legY0 + fs * 1.5;
  s.push(`<text x="${r2(legX)}" y="${r2(legTitleY)}" font-size="${r2(fs * 1.05)}" font-weight="bold" fill="#000000">Figure Legend</text>`);

  let lastY = legTitleY + fs * 1.45 - fs * 1.28;
  const emitBlock = (head, body, gap) => {
    const full = `${head}${body}`, lines = wrapWords(full, maxChars);
    lines.forEach((ln, idx) => {
      lastY += idx === 0 ? gap : fs * 1.28;
      if (idx === 0 && ln.startsWith(head)) {
        s.push(`<text x="${r2(legX)}" y="${r2(lastY)}" font-size="${r2(legFs)}" fill="#222222"><tspan font-weight="bold">${esc(head)}</tspan>${esc(ln.slice(head.length))}</text>`);
      } else {
        s.push(`<text x="${r2(legX)}" y="${r2(lastY)}" font-size="${r2(legFs)}" fill="#222222">${esc(ln)}</text>`);
      }
    });
  };
  emitBlock('Lane contents: ', laneDetails, fs * 1.28);
  const combLC = `Ladder: ${ladderDesc} · Conditions: ${condDesc}`;
  if (combLC.length <= maxChars) {
    lastY += fs * 1.38;
    s.push(`<text x="${r2(legX)}" y="${r2(lastY)}" font-size="${r2(legFs)}" fill="#222222"><tspan font-weight="bold">Ladder: </tspan>${esc(ladderDesc)} · <tspan font-weight="bold">Conditions: </tspan>${esc(condDesc)}</text>`);
  } else {
    emitBlock('Ladder: ', ladderDesc, fs * 1.38);
    emitBlock('Conditions: ', condDesc, fs * 1.28);
  }
  if (disclosures.length) emitBlock('Disclosures: ', discDesc, fs * 1.38);

  const H = lastY + pad + 8;
  s[0] = svgHead(W, H).replace('<svg ', '<svg data-dpi="600" ');
  s.push('</svg>');

  return {svg: s.join(''), geo: {W, H, dpi: 600, font: 'Arial'}};
}
function buildCloneTrackerSVG(k){
  const c = CL(), fs = fontSize(), lw = Math.max(0.1, numOr(opt.lw, 0.75)), aw = Math.max(0.5, Math.min(lw, 1.5 * fs / 8)), okabe = PAL.okabe;
  const nStages = c.stages.length, pad = Math.max(14, fs * 2.1), lf = fs * 0.72, markR = Math.max(3.5, fs * 0.52);
  const slotW = Math.max(fs * 3.1, 24);
  const tplTitle = c.tpl && CL_TPL[c.tpl] ? CL_TPL[c.tpl].t : (PROJ ? PROJ.name + ' — Cloning' : 'Cloning');
  const nDone = c.stages.filter(stg => !stg.skip && stg.at.some(a => CL_OK(a.st))).length;
  const nLive = c.stages.filter(stg => !stg.skip).length;
  const sumTxt = nStages ? `${nDone} of ${nLive} done` : 'No workflow chosen';
  const headMinW = pad * 2 + (tplTitle.length + sumTxt.length + 3) * fs * 0.58;
  const stripMinW = pad * 2 + Math.max(1, nStages) * slotW;
  const W = Math.max(numOr(opt.w, 3.5) * 72, headMinW, stripMinW);
  const headH = fs * 2.2, aboveH = nStages > 1 ? lf * 1.8 : fs * 0.5, stripH = markR * 2 + fs * 0.9, belowH = nStages ? lf * 1.9 : fs * 1.6;
  const H = pad * 0.7 + headH + aboveH + stripH + belowH + pad * 0.5;
  const s = [svgHead(W, H)];
  if (opt.bg) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);

  const yTop = pad * 0.7, headY = yTop + fs * 1.1, yRule = yTop + headH - fs * 0.4;
  s.push(`<text x="${r2(pad)}" y="${r2(headY)}" font-size="${r2(fs)}" font-weight="bold" fill="#000000">${esc(tplTitle)}</text>`);
  s.push(`<text x="${r2(W - pad)}" y="${r2(headY)}" text-anchor="end" font-size="${r2(fs * 0.85)}" fill="#555555">${esc(sumTxt)}</text>`);
  s.push(`<line x1="${r2(pad)}" y1="${r2(yRule)}" x2="${r2(W - pad)}" y2="${r2(yRule)}" stroke="#d8dce6" stroke-width="${r2(Math.max(0.6, aw * 0.8))}"/>`);

  if (!nStages) {
    s.push(`<text x="${r2(pad)}" y="${r2(yRule + fs * 1.6)}" font-size="${r2(fs * 0.9)}" fill="#888888">Choose a cloning workflow</text>`);
  } else {
    const x0 = pad + slotW / 2, xSpan = W - pad * 2 - slotW, stepX = nStages > 1 ? xSpan / (nStages - 1) : 0;
    const cxOf = i => nStages > 1 ? x0 + i * stepX : W / 2;
    const cy = yTop + headH + aboveH + stripH / 2;
    if (nStages > 1) s.push(`<line x1="${r2(cxOf(0))}" y1="${r2(cy)}" x2="${r2(cxOf(nStages - 1))}" y2="${r2(cy)}" stroke="#c8cdd8" stroke-width="${r2(Math.max(0.8, aw))}"/>`);
    c.stages.forEach((stg, i) => {
      const cx = cxOf(i), last = stg.at.length ? stg.at[stg.at.length - 1] : null;
      const state = stg.skip ? 'skip' : (last && last.st === 'fail') ? 'fail' : stg.at.some(a => CL_OK(a.st)) ? 'done' : 'todo';
      const isCur = ('clone:' + stg.id) === curStep || ('clone:' + stg.id) === k;
      if (isCur) {
        s.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR + fs * 0.4)}" fill="${lerpHex(okabe[2], '#ffffff', 0.86)}" stroke="${okabe[2]}" stroke-width="${r2(Math.max(0.7, aw))}"/>`);
      }
      s.push(`<g data-stage="${esc(stg.id)}" data-state="${state}">`);
      if (state === 'done') {
        s.push(`<circle data-mark="done" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="${okabe[3]}" stroke="${okabe[3]}" stroke-width="${r2(aw)}"/>`);
      } else if (state === 'fail') {
        s.push(`<circle data-mark="fail" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="#ffffff" stroke="#c93b2b" stroke-width="${r2(Math.max(1.2, aw * 1.6))}"/>`);
      } else if (state === 'skip') {
        const cr = markR * 0.52;
        s.push(`<circle data-mark="skip" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="#ffffff" stroke="#8f96a8" stroke-width="${r2(aw)}"/>`);
        s.push(`<path d="M${r2(cx - cr)} ${r2(cy - cr)}L${r2(cx + cr)} ${r2(cy + cr)}M${r2(cx + cr)} ${r2(cy - cr)}L${r2(cx - cr)} ${r2(cy + cr)}" stroke="#8f96a8" stroke-width="${r2(aw)}" stroke-linecap="round"/>`);
      } else {
        s.push(`<circle data-mark="todo" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="#ffffff" stroke="#5a6177" stroke-width="${r2(aw)}"/>`);
      }
      s.push('</g>');
      const up = i % 2 === 1, ly = up ? cy - markR - fs * 0.65 : cy + markR + fs * 0.65 + lf * 0.85;
      s.push(`<text x="${r2(cx)}" y="${r2(ly)}" text-anchor="middle" font-size="${r2(lf)}"${isCur ? ' font-weight="bold" fill="#000000"' : ' fill="#444444"'}>${esc(clShortLabel(stg))}</text>`);
    });
  }

  s.push('</svg>');
  const geo = {W, H, L: pad, R: W - pad, T: pad * 0.7, B: H - pad * 0.5, step: k};
  return {svg: s.join(''), geo};
}
let clOpen = '', clArm = '', clHtml = '', clPickTpl = false;
function clField(a, fd){ const v = a.f[fd.k] == null ? '' : a.f[fd.k], at = `data-cf="${esc(fd.k)}" data-at="${esc(a.id)}"`, lab = esc(fd.l) + (fd.ty === 'n' && fd.x ? ` (${esc(fd.x)})` : '');
  if (fd.ty === 'c') return `<label class="check cl-wide"><input type="checkbox" ${at}${v ? ' checked' : ''}> ${lab}</label>`;
  if (fd.ty === 'a' || fd.ty === 'q') return `<label class="f cl-wide">${lab}<textarea rows="2" ${at}${fd.ty === 'q' ? ' class="cl-seq" spellcheck="false"' : ''}>${esc(v)}</textarea></label>`;
  if (fd.ty === 's' || fd.ty === 'g') { const stg = (clAt(a.id) || {}).s, os = fd.ty === 'g' ? gels.map(g => g.name) : fd.x.includes('|') ? fd.x.split('|') : fd.x.split('/');
    if (fd.ty === 'g' && stg && stg.gel && stg.gel.name && !os.includes(stg.gel.name)) os.unshift(stg.gel.name);
    const all = os.includes(v) || !hasTxt(v) ? os : os.concat([v]);
    return `<label class="f">${lab}<select ${at}><option value="">${fd.ty === 'g' ? ((gels.length || (stg && stg.gel && stg.gel.name)) ? 'No gel linked' : 'No gel image in this project yet') : 'Not recorded'}</option>${all.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`; }
  if (fd.ty === 'b') { const bs = CL().stages.filter(s => s.kind === 'cc_batch').flatMap(s => s.at).map(x => x.f.id).filter(hasTxt);
    return `<label class="f cl-wide">${lab}<input type="text" list="clBatches" ${at} value="${esc(v)}" placeholder="${bs.length ? 'Choose a batch made in this project, or type one' : 'Batch ID and aliquot'}"><datalist id="clBatches">${bs.map(b => `<option value="${esc(b)}">`).join('')}</datalist></label>`; }
  return `<label class="f">${lab}<input type="${fd.ty === 'd' ? 'date' : 'text'}"${fd.ty === 'n' ? ' inputmode="decimal"' : ''} ${at} value="${esc(v)}"></label>`; }
function clAttemptHtml(s, a, i, hide){ const d = CL_KIND[s.kind], src = clSources(d), open = clOpen === a.id || (!s.at.some(x => x.id === clOpen) && i === s.at.length - 1);
  return `<details class="cl-at" data-atbox="${esc(a.id)}"${open ? ' open' : ''}><summary><b>Attempt ${i + 1}</b><span class="cl-badge cl-${a.st}">${esc(CL_ST[a.st])}</span></summary><div class="cl-grid">
    <label class="f">Status<select data-cst="${esc(a.id)}">${Object.keys(CL_ST).map(k => `<option value="${esc(k)}"${k === a.st ? ' selected' : ''}>${esc(CL_ST[k])}</option>`).join('')}</select></label>
    ${clField(a, {k: '_d', l: 'Date', ty: 'd'})}${clField(a, {k: '_op', l: 'Operator', ty: 't'})}
    ${d.from ? `<label class="f cl-wide">Comes from<select data-cfrom="${esc(a.id)}"><option value="">${src.length ? 'Not linked' : 'Nothing to link to yet'}</option>${src.map(x => `<option value="${esc(x.a.id)}"${x.a.id === a.from ? ' selected' : ''}>${esc(x.lab)}</option>`).join('')}</select></label>` : ''}
    ${(d.ck || []).length ? `<div class="cl-wide cl-ck">${d.ck.map((t, j) => `<label class="check"><input type="checkbox" data-cck="${j}" data-at="${esc(a.id)}"${a.ck[j] ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</div>` : ''}
    ${clFields(d).filter(fd => !(hide && hide[fd.k])).map(fd => clField(a, fd)).join('')}${clField(a, {k: '_dev', l: 'Deviations', ty: 'a'})}${clField(a, {k: '_n', l: 'Result and notes', ty: 'a'})}
    <div class="cl-wide cl-acts"><button type="button" class="btn quiet" data-cl="dup" data-v="${esc(a.id)}">Duplicate this attempt</button>${s.at.length > 1 ? `<button type="button" class="btn danger${clArm === 'at:' + a.id ? ' armed' : ''}" data-cl="rmat" data-v="${esc(a.id)}">${clArm === 'at:' + a.id ? 'Remove? Click again' : 'Remove attempt'}</button>` : ''}</div></div></details>`; }
function clMethodsText(){
  const c = CL(); if (!c) return '';
  const cm = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null;
  const lc = t => !t ? t : /^[A-Z][A-Z0-9]|^[A-Z][a-z]+[A-Z]/.test(t) ? t : t.replace(/^./, x => x.toLowerCase());
  const art = t => /^[aeiouäÄ]/i.test(t) || /^[FHLMNRSX][A-Z0-9]/.test(t) ? 'an' : 'a';
  if (c.type === 'expression') {
    if (!c.ext || (!hasTxt(c.ext.src) && !(c.ext.ver === 'yes' && hasTxt(c.ext.note)))) return '';
    const src = hasTxt(c.ext.src) ? c.ext.src.trim().replace(/\.$/, '') : '';
    const ver = c.ext.ver === 'yes' && hasTxt(c.ext.note);
    const pl = (hasTxt(prep.name) ? prep.name.trim() : (cm && cm.name) || (hasTxt(prep.trPlasmid) ? prep.trPlasmid.trim() : '')) || '';
    const pIntro = pl ? `Plasmid ${pl}` : 'The plasmid';
    if (src) return `${pIntro} was obtained from ${src}${ver ? `, and was sequence verified (${c.ext.note.trim().replace(/\.$/, '')})` : ''}.`;
    return `${pIntro} was sequence verified (${c.ext.note.trim().replace(/\.$/, '')}).`;
  }
  if (c.type !== 'cloning') return '';
  const okAttempts = s => (s && !s.skip && Array.isArray(s.at) ? s.at.filter(a => CL_OK(a.st)) : []);
  const lastOkAt = kind => {
    const stgs = c.stages.filter(s => s.kind === kind && !s.skip);
    for (let i = stgs.length - 1; i >= 0; i--) {
      const at = stgs[i].at.slice().reverse().find(a => CL_OK(a.st));
      if (at) return at;
    }
    return null;
  };
  const ts = c.stages.find(s => s.kind === 'transfer');
  const ta = ts && !ts.skip ? ts.at.slice().reverse().find(a => CL_OK(a.st)) : null;
  if (c.stages.some(s => s.kind === 'transfer') && !ta) return '';
  if (!c.stages.some(s => okAttempts(s).length)) return '';

  const wfName = c.tpl && CL_TPL[c.tpl] ? CL_TPL[c.tpl].t : '';
  const pl = (ta && hasTxt(ta.f.plasmid) ? ta.f.plasmid.trim() : '') ||
             (lastOkAt('select') && hasTxt(lastOkAt('select').f.plasmid) ? lastOkAt('select').f.plasmid.trim() : '') ||
             (lastOkAt('design_mut') && hasTxt(lastOkAt('design_mut').f.parent) ? lastOkAt('design_mut').f.parent.trim() : '') ||
             (lastOkAt('design') && hasTxt(lastOkAt('design').f.construct) ? lastOkAt('design').f.construct.trim() : '') ||
             (hasTxt(prep.name) ? prep.name.trim() : '') ||
             (hasTxt(prep.trPlasmid) ? prep.trPlasmid.trim() : '');

  const dma = lastOkAt('design_mut');
  let mutStr = '';
  if (dma) {
    const parts = [];
    if (hasTxt(dma.f.mutType)) parts.push(`${art(dma.f.mutType)} ${dma.f.mutType.toLowerCase()}`);
    if (hasTxt(dma.f.pos)) parts.push(`at position ${dma.f.pos.trim()}`);
    if (hasTxt(dma.f.codonFrom) && hasTxt(dma.f.codonTo)) parts.push(`(${dma.f.codonFrom.trim()} to ${dma.f.codonTo.trim()})`);
    else if (hasTxt(dma.f.codonTo)) parts.push(`(to ${dma.f.codonTo.trim()})`);
    if (hasTxt(dma.f.expLen)) parts.push(`(${dma.f.expLen.trim()} bp)`);
    mutStr = parts.join(' ');
  }
  const da = lastOkAt('design');
  let constrStr = '';
  if (da) {
    const parts = [];
    if (hasTxt(da.f.insert)) parts.push(`insert ${da.f.insert.trim()}`);
    if (hasTxt(da.f.vector)) parts.push(`vector ${da.f.vector.trim()}`);
    if (hasTxt(da.f.target)) parts.push(`for ${da.f.target.trim()}`);
    if (hasTxt(da.f.method)) parts.push(`by ${da.f.method.trim()}`);
    if (hasTxt(da.f.expLen)) parts.push(`(${da.f.expLen.trim()} bp)`);
    constrStr = parts.join(' ');
  }
  const dha = lastOkAt('design_hifi');
  let hifiStr = '';
  if (dha) {
    const parts = [];
    if (hasTxt(dha.f.gblock)) parts.push(`gBlock ${dha.f.gblock.trim()}`);
    if (hasTxt(dha.f.vector)) parts.push(`vector ${dha.f.vector.trim()}`);
    if (hasTxt(dha.f.finalLen)) parts.push(`(${dha.f.finalLen.trim()} bp)`);
    hifiStr = parts.join(' ');
  }

  let intro = '';
  if (pl) {
    intro = `Plasmid ${pl} was generated${wfName ? ` by ${wfName}` : ''}`;
    if (dma && hasTxt(dma.f.parent)) intro += ` from ${dma.f.parent.trim()}`;
    if (mutStr) intro += `, introducing ${mutStr}`;
    else if (constrStr) intro += ` (${constrStr})`;
    else if (hifiStr) intro += ` (${hifiStr})`;
    intro += '.';
  } else if (wfName) {
    intro = `${wfName} was performed`;
    if (dma && hasTxt(dma.f.parent)) intro += ` on ${dma.f.parent.trim()}`;
    if (mutStr) intro += ` to introduce ${mutStr}`;
    else if (constrStr) intro += ` (${constrStr})`;
    else if (hifiStr) intro += ` (${hifiStr})`;
    intro += '.';
  } else if (mutStr || constrStr || hifiStr) {
    intro = `Cloning was performed${mutStr ? ` to introduce ${mutStr}` : constrStr ? ` (${constrStr})` : ` (${hifiStr})`}.`;
  }

  const pcrAt = lastOkAt('pcr_setup');
  let pcrSent = '';
  if (pcrAt && hasTxt(pcrAt.f.pol)) {
    pcrSent = `PCR amplification was performed with ${pcrAt.f.pol.trim()}${hasTxt(pcrAt.f.expSize) ? ` (expected amplicon ${pcrAt.f.expSize.trim()} bp)` : ''}.`;
  }

  const kldAt = lastOkAt('kld'), hifiAt = lastOkAt('hifi'), asmAt = lastOkAt('assembly');
  let asmSent = '';
  if (kldAt) {
    asmSent = `PCR products were treated by KLD treatment${hasTxt(kldAt.f.inc) ? ` (${kldAt.f.inc.trim()})` : ''}.`;
  } else if (hifiAt) {
    asmSent = `HiFi assembly was performed${hasTxt(hifiAt.f.mix) ? ` with ${hifiAt.f.mix.trim()}` : ''}${hasTxt(hifiAt.f.inc) ? ` (${hifiAt.f.inc.trim()})` : ''}.`;
  } else if (asmAt) {
    asmSent = `Assembly was performed by ${hasTxt(asmAt.f.method) ? asmAt.f.method.trim() : 'DNA assembly'}${hasTxt(asmAt.f.kit) ? ` using ${asmAt.f.kit.trim()}` : ''}.`;
  }

  const trAt = lastOkAt('transform');
  const trHost = trAt && hasTxt(trAt.f.host) ? trAt.f.host.trim() : '';
  const tfHost = ta && hasTxt(ta.f.host) ? ta.f.host.trim() : '';
  let hostSent = '';
  if (trHost && tfHost) {
    hostSent = `Reaction products were transformed into ${trHost}${trAt && hasTxt(trAt.f.method) ? ` by ${lc(trAt.f.method.trim())}` : ''}, and transferred to ${tfHost} for expression.`;
  } else if (trHost) {
    hostSent = `Reaction products were transformed into ${trHost}${trAt && hasTxt(trAt.f.method) ? ` by ${lc(trAt.f.method.trim())}` : ''}.`;
  } else if (tfHost) {
    hostSent = `The construct was transferred to ${tfHost} for expression.`;
  }

  const seqAt = lastOkAt('seq'), selAt = lastOkAt('select');
  const prov = seqAt && hasTxt(seqAt.f.provider) ? seqAt.f.provider.trim() : '';
  const seqM = seqAt && hasTxt(seqAt.f.method) ? seqAt.f.method.trim() : '';
  const verified = c.stages.some(s => s.kind === 'select' && !s.skip && s.at.some(a => CL_OK(a.st) && a.f.ver === 'Sequence verified'));
  const bypassed = !!(ta && ta.f.bypass), seqScope = /sanger/i.test(seqM) ? 'the insert and cloning junctions' : /whole-plasmid|nanopore|\bont\b/i.test(seqM) ? 'the whole-plasmid sequence' : 'the sequence';
  let seqSent = '';
  if (prov) {
    if (bypassed) {
      seqSent = `Sequencing was performed by ${prov}${seqM ? ` (${seqM})` : ''}; verification was not recorded (bypassed).`;
    } else if (verified) {
      seqSent = `Sequencing by ${prov}${seqM ? ` (${seqM})` : ''} confirmed ${seqScope}.`;
    } else if (selAt && selAt.f.ver === 'Failed verification') {
      seqSent = `Sequencing by ${prov}${seqM ? ` (${seqM})` : ''} failed verification.`;
    } else {
      seqSent = `Sequencing was performed by ${prov}${seqM ? ` (${seqM})` : ''}.`;
    }
  } else {
    if (bypassed) {
      seqSent = `Sequence verification was not recorded (bypassed).`;
    } else if (verified) {
      seqSent = seqM ? `${seqM} confirmed ${seqScope}.` : `A sequence-verified clone was confirmed.`;
    }
  }

  const sents = [intro, pcrSent, asmSent, hostSent, seqSent].filter(Boolean);
  return sents.join(' ');
}
const clTypeSel = () => `<div class="cl-type"><button type="button" class="tgl" role="switch" data-ctype="1" aria-checked="${prep.includeCloning ? 'true' : 'false'}"><span class="tgl-t" aria-hidden="true"></span>Cloning</button></div>`;
function agEvenLanes(L){ const n = Math.max(1, L.length), gap = Math.min(.02, .45 / n); L.forEach((l, i) => { l.x = i / n + gap / 2; l.w = 1 / n - gap; }); }
function agNormalizeLanes(g){ const L = g.lanes || (g.lanes = []); if (!L.length) return L;
  if (!L.every(l => isFinite(+l.x) && isFinite(+l.w) && +l.w > 0)) { agEvenLanes(L); return L; }
  L.forEach(l => { l.x = Math.max(0, Math.min(.98, +l.x)); l.w = Math.max(.025, Math.min(1 - l.x, +l.w)); });
  L.sort((a, b) => a.x - b.x); return L;
}
function agLaneStyle(l){ return `left:${r2(100 * l.x)}%;width:${r2(100 * l.w)}%`; }
function agPaintLanes(g){ agNormalizeLanes(g); document.querySelectorAll('#ag-lane-editor [data-ag-lane]').forEach(el => { const l = g.lanes[+el.dataset.agLane]; if (l) el.style.cssText = agLaneStyle(l); }); }
async function agAutoDetectLanes(s){ const g = s.gel = s.gel || {}, old = (g.lanes || []).length || 3; let n = old;
  if (g.image) try { const im = await new Promise((res, rej) => { const x = new Image(); x.onload = () => res(x); x.onerror = rej; x.src = g.image; });
    const c = document.createElement('canvas'), W = Math.min(900, im.naturalWidth), H = Math.max(1, Math.round(im.naturalHeight * W / im.naturalWidth)); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, a = [];
    for (let ix = 0; ix < W; ix++) { let v = 0; for (let iy = Math.floor(H*.08); iy < Math.ceil(H*.94); iy += Math.max(1, Math.floor(H/160))) { const j = 4 * (iy * W + ix); v += Math.abs((d[j] + d[j+1] + d[j+2]) / 3 - 128); } a.push(v); }
    const lo = Math.min(...a), hi = Math.max(...a), cut = lo + (hi - lo) * .35; let groups = 0, inRun = false;
    a.forEach(v => { if (v > cut && !inRun) { groups++; inRun = true; } else if (v <= cut) inRun = false; }); if (groups) n = groups;
  } catch(e) {}
  n = Math.max(3, Math.min(12, n)); g.lanes = Array.from({length:n}, () => ({label:'', type:'', expected:''})); agEvenLanes(g.lanes); return g.lanes;
}
function clAgaroseHtml(s){
  if (!s || s.kind !== 'gel') return '';
  const noGel = !s.gel, g = s.gel = s.gel || {};
  const hasImg = !!(g && g.image);
  const canRestore = !!(g && g.origImage && (g.image !== g.origImage || g.name !== g.origName || g.replaced));
  const a0 = s.at && s.at[0] ? s.at[0] : null;
  const f0 = a0 ? a0.f : {};
  if (noGel && hasTxt(f0.expSize)) Object.defineProperty(g, '_legacyExp', {value: String(f0.expSize), configurable: true});

  if (!g.lanes || !g.lanes.length) {
    g.lanes = [
      {label: 'M', type: 'DNA ladder', expected: ''},
      {label: 'PCR-1', type: 'Sample', expected: f0.expSize || '1200 bp'},
      {label: 'NTC', type: 'No-template control', expected: ''}
    ];
  }
  const pct = hasTxt(g.pct) ? String(g.pct) : (hasTxt(f0.pct) ? String(f0.pct) : '1');
  const buffer = hasTxt(g.buffer) ? String(g.buffer) : 'TAE 1x';
  const stain = hasTxt(g.stain) ? String(g.stain) : 'SYBR Safe';
  const voltage = hasTxt(g.voltage) ? String(g.voltage) : '100 V';
  const duration = hasTxt(g.duration) ? String(g.duration) : '45 min';
  const ladderProd = hasTxt(g.ladderProduct) ? String(g.ladderProduct) : (hasTxt(f0.ladder) ? String(f0.ladder) : '1 kb ladder');
  const ladderCat = g.ladderCat !== undefined ? String(g.ladderCat) : 'N3232S';
  const ladderSizes = hasTxt(g.ladderSizes) ? String(g.ladderSizes) : '100, 200, 300, 400, 500, 600, 700, 800, 900, 1000';
  const date = hasTxt(g.date) ? String(g.date) : (f0._d || '');
  const operator = hasTxt(g.operator) ? String(g.operator) : (f0._op || '');
  const exp = hasTxt(g.experiment) ? String(g.experiment) : (g.runName || '');
  const orient = g.orientation || (g.bottomToTop ? 'bottom-to-top' : '');
  const imager = g.instrument || g.imager || '';
  const exposure = g.exposure != null ? String(g.exposure) : '';
  const brightness = g.brightness || (g.adjustments && g.adjustments.brightness) || '';
  const hasBrightnessAdj = g.adjBrightnessContrast != null ? !!g.adjBrightnessContrast : !!((g.adjustments && ((g.adjustments.brightness != null && g.adjustments.brightness !== '100' && g.adjustments.brightness !== '') || (g.adjustments.contrast != null && g.adjustments.contrast !== '100' && g.adjustments.contrast !== ''))) || (g.brightness && g.brightness !== '100' && g.brightness !== '0'));
  const lanesAdj = !!g.lanesCroppedRearranged;
  const notes = hasTxt(g.notes) ? String(g.notes) : (g.deviations || f0._n || f0._dev || '');

  return `<div class="cl-wide cl-gel-box">
    <div class="cl-gel-upload${hasImg ? ' has-img' : ''}" data-cl-drop="gel" data-stg="${esc(s.id)}" tabindex="0" role="region" aria-label="Agarose gel image upload">
      <input type="file" class="cl-gel-file" data-cl-file="${esc(s.id)}" accept="image/png,image/jpeg,image/tiff,.png,.jpg,.jpeg,.tif,.tiff" hidden>
      ${hasImg ? ((adj => `
        <div class="cl-ag-tools" role="toolbar" aria-label="Gel image adjustments">
          <button type="button" class="btn quiet${agCropMode ? ' on' : ''}" id="ag-crop" data-cl="ag-crop" aria-pressed="${agCropMode ? 'true' : 'false'}" title="Drag a rectangle on the image">${agCropMode ? 'Cancel crop' : 'Crop'}</button>
          ${adj.crop ? `<button type="button" class="btn quiet" data-cl="ag-uncrop">Clear crop</button>` : ''}
          <label>Rotation<input type="range" id="ag-rot" data-ag-tool="rot" min="-180" max="180" step="0.5" value="${esc(adj.rot)}"></label>
          <button type="button" class="btn quiet" id="ag-rot-dn" data-cl="ag-rot-dn" title="Rotate 1° anticlockwise" aria-label="Rotate minus 1 degree">−1°</button>
          <input type="number" id="ag-rot-n" data-ag-tool="rotN" min="-180" max="180" step="0.1" value="${esc(adj.rot)}" aria-label="Rotation in degrees">
          <button type="button" class="btn quiet" id="ag-rot-up" data-cl="ag-rot-up" title="Rotate 1° clockwise" aria-label="Rotate plus 1 degree">+1°</button>
          <label>Brightness<input type="range" id="ag-bright" data-ag-tool="bright" min="0" max="200" step="1" value="${esc(adj.bright)}"><span id="ag-bright-v">${adj.bright}%</span></label>
          <label>Contrast<input type="range" id="ag-contrast" data-ag-tool="contrast" min="0" max="200" step="1" value="${esc(adj.contrast)}"><span id="ag-contrast-v">${adj.contrast}%</span></label>
          <button type="button" class="btn quiet" id="ag-reset" data-cl="ag-reset">Reset adjustments</button>
        </div>
        <div class="cl-gel-preview">
          <canvas class="cl-gel-canvas${agCropMode ? ' cropping' : ''}" id="ag-canvas" role="img" aria-label="${esc(g.name || 'Agarose gel')}, adjusted view"></canvas>
          <img class="cl-gel-img" src="${esc(g.image)}" alt="${esc(g.name || 'Agarose gel')}" hidden>
          <div class="cl-gel-info"><span class="cl-gel-name">${esc(g.name || 'Gel image')}</span></div>
        </div>`)(agAdj(g))) + `
        <div class="cl-gel-acts">
          <button type="button" class="btn quiet" data-cl="gel-pick" data-stg="${esc(s.id)}">Replace image</button>
          ${canRestore ? `<button type="button" class="btn quiet" data-cl="gel-restore" data-stg="${esc(s.id)}">Restore original</button>` : ''}
        </div>
      ` : `
        <div class="cl-gel-empty">
          <p class="hint">Drop agarose gel image here (PNG, JPEG, TIFF), or choose a file</p>
          <button type="button" class="btn" data-cl="gel-pick" data-stg="${esc(s.id)}">Choose gel image</button>
        </div>
      `}
    </div>

    <div class="cl-ag-section cl-ag-meta">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:8px">
        <h4 style="margin:0;font-size:13px;font-weight:600">Gel Metadata &amp; Publication Figure</h4>
        <button type="button" class="btn primary" id="cl-gen-ag-fig" data-cl="gen-ag-fig">Generate figure</button>
      </div>

      ${(agNormalizeLanes(g), hasImg ? `<div class="ag-lane-editor${g.publicationView ? ' pub' : ''}" id="ag-lane-editor" aria-label="Agarose gel lane editor">
        <img src="${esc(g.image)}" alt="${esc(g.name || 'Agarose gel')} lane editor image">
        <div class="ag-lane-overlay">
          ${g.lanes.map((l, idx) => `<div class="ag-lane-shade" data-ag-lane="${idx}" style="${agLaneStyle(l)}"></div>`).join('')}
          ${g.lanes.map((l, idx) => `<div class="ag-lane-zone" data-ag-lane="${idx}" style="${agLaneStyle(l)}" aria-label="Lane ${idx + 1}; drag to move or drag an edge to resize"></div>`).join('')}
          ${g.lanes.map((l, idx) => `<div class="ag-lane-label" data-ag-lane="${idx}" style="${agLaneStyle(l)}">${esc(l.label || (l.type === 'DNA ladder' ? 'M' : 'Lane ' + (idx + 1)))}</div>`).join('')}
        </div>
      </div>
      <div class="cl-gel-acts"><button type="button" class="btn" id="ag-auto-lanes" data-cl="ag-auto-lanes">Auto-detect lanes</button><button type="button" class="btn quiet" id="ag-publication-view" data-cl="ag-publication" aria-pressed="${g.publicationView ? 'true' : 'false'}">${g.publicationView ? 'Edit lane overlays' : 'Publication view'}</button></div>
      <p class="ag-lane-help">Drag inside a lane to move it; drag either edge to resize. Alternating shade and boundaries are editing aids only and are hidden in publication view.</p>` : '')}
      <h4 style="margin:12px 0 6px;font-size:13px;font-weight:600">Lanes Setup</h4>
      <div class="cl-ag-lanes" id="ag-lane-list" style="display:grid;gap:6px">
        ${g.lanes.map((l, idx) => `
          <div class="row" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center" data-lane-row="${idx}">
            <span style="font-size:12px;font-weight:600;min-width:24px">#${idx + 1}</span>
            <input type="text" id="ag-lane-label-${idx}" class="ag-lane-label" data-lane-idx="${idx}" data-lane-k="label" value="${esc(l.label)}" placeholder="Label (e.g. M, PCR-1, NTC)" style="flex:1;min-width:72px" aria-label="Lane ${idx + 1} label">
            <select id="ag-lane-type-${idx}" class="ag-lane-type" data-lane-idx="${idx}" data-lane-k="type" style="flex:1.4;min-width:110px" aria-label="Lane ${idx + 1} type">
              <option value=""${!l.type ? ' selected' : ''}>Unassigned</option>
              <option value="DNA ladder"${l.type === 'DNA ladder' ? ' selected' : ''}>DNA ladder</option>
              <option value="Sample"${l.type === 'Sample' ? ' selected' : ''}>Sample</option>
              <option value="Positive control"${l.type === 'Positive control' ? ' selected' : ''}>Positive control</option>
              <option value="Negative control"${l.type === 'Negative control' ? ' selected' : ''}>Negative control</option>
              <option value="No-template control"${l.type === 'No-template control' ? ' selected' : ''}>No-template control</option>
              <option value="Empty"${l.type === 'Empty' ? ' selected' : ''}>Empty</option>
            </select>
            <input type="text" id="ag-lane-exp-${idx}" class="ag-lane-exp" data-lane-idx="${idx}" data-lane-k="expected" value="${esc(l.expected || '')}" placeholder="Expected size (e.g. 1200 bp)" style="flex:1.2;min-width:96px" aria-label="Lane ${idx + 1} expected size">
            <button type="button" class="mini" id="ag-add-band-${idx}" data-cl="add-ag-band" data-lane-idx="${idx}" title="Add band to lane ${idx + 1}">+ Band</button>
            <button type="button" class="mini" data-cl="split-ag-lane" data-lane-idx="${idx}" title="Split lane ${idx + 1}">Split</button>
            ${idx < g.lanes.length - 1 ? `<button type="button" class="mini" data-cl="merge-ag-lane" data-lane-idx="${idx}" title="Merge lane ${idx + 1} with lane ${idx + 2}">Merge</button>` : ''}
            <button type="button" class="icon" data-cl="rm-ag-lane" data-lane-idx="${idx}" title="Remove lane" aria-label="Remove lane ${idx + 1}">✕</button>
          </div>
        `).join('')}
      </div>
      <div style="margin-top:6px">
        <button type="button" class="btn quiet" id="ag-add-lane" data-cl="add-ag-lane">+ Add lane</button>
      </div>

      <div class="cl-grid cl-ag-section">
        <label class="f cl-wide">Saved ladder<select id="ag-ladder-preset" data-ag="ladderPreset">${Object.entries(AG_LADDERS).map(([k, v]) => `<option value="${esc(k)}"${g.ladderPreset === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
        <label class="f cl-wide">Selected ladder fragment sizes (bp or kb)<input type="text" id="ag-ladder-sizes" data-ag="ladderSizes" value="${esc(ladderSizes)}" placeholder="e.g. 100 bp, 0.2 kb, 300 bp"></label>
        ${agCalibrationHtml(s)}
      </div>

      ${agBandsHtml(s)}

      <div class="cl-grid cl-ag-section">
        <p class="cl-ag-subhead">Electrophoresis conditions</p>
        <label class="f">Agarose %<input type="text" inputmode="decimal" id="ag-pct" data-ag="pct" value="${esc(pct)}" placeholder="e.g. 1.5"></label>
        <label class="f">Running buffer &amp; conc.<input type="text" id="ag-buffer" data-ag="buffer" value="${esc(buffer)}" placeholder="e.g. TAE 1x"></label>
        <label class="f">DNA stain<input type="text" id="ag-stain" data-ag="stain" value="${esc(stain)}" placeholder="e.g. SYBR Safe"></label>
        <label class="f">Voltage<input type="text" id="ag-voltage" data-ag="voltage" value="${esc(voltage)}" placeholder="e.g. 120 V"></label>
        <label class="f">Run duration<input type="text" id="ag-duration" data-ag="duration" value="${esc(duration)}" placeholder="e.g. 45 min"></label>
        <label class="f">Gel orientation<select id="ag-orientation" data-ag="orientation">
          <option value="">Not specified</option>
          <option value="top-to-bottom"${orient === 'top-to-bottom' ? ' selected' : ''}>Top-to-bottom (standard)</option>
          <option value="bottom-to-top"${orient === 'bottom-to-top' ? ' selected' : ''}>Bottom-to-top</option>
          <option value="horizontal-left"${orient === 'horizontal-left' ? ' selected' : ''}>Horizontal (left to right)</option>
          <option value="horizontal-right"${orient === 'horizontal-right' ? ' selected' : ''}>Horizontal (right to left)</option>
        </select></label>
        <p class="cl-ag-subhead">Provenance &amp; ladder catalog</p>
        <label class="f">Gel date<input type="date" id="ag-date" data-ag="date" value="${esc(date)}"></label>
        <label class="f">Operator<input type="text" id="ag-operator" data-ag="operator" value="${esc(operator)}" placeholder="Operator name or initials"></label>
        <label class="f cl-wide">Experiment or PCR run<input type="text" id="ag-experiment" data-ag="experiment" value="${esc(exp)}" placeholder="Experiment or PCR run name"></label>
        <label class="f">Ladder product<input type="text" id="ag-ladder-product" data-ag="ladderProduct" value="${esc(ladderProd)}" placeholder="e.g. 1 kb DNA ladder"></label>
        <label class="f">Manufacturer<input type="text" id="ag-ladder-manufacturer" data-ag="ladderManufacturer" value="${esc(hasTxt(g.ladderManufacturer) ? String(g.ladderManufacturer) : '')}" placeholder="e.g. New England Biolabs"></label>
        <label class="f">Ladder catalog #<input type="text" id="ag-ladder-cat" data-ag="ladderCat" value="${esc(ladderCat)}" placeholder="e.g. N3232S"></label>
        <p class="cl-ag-subhead">Imaging &amp; figure disclosures</p>
        <label class="f">Imaging instrument<input type="text" id="ag-instrument" data-ag="instrument" value="${esc(imager)}" placeholder="e.g. GelDoc, transilluminator"></label>
        <label class="f">Exposure / acquisition<input type="text" id="ag-exposure" data-ag="exposure" value="${esc(exposure)}" placeholder="e.g. 500 ms, auto"></label>
        <label class="f">Brightness adjustment<input type="number" id="ag-brightness" data-ag="brightness" data-ag-adj="brightness" value="${esc(brightness)}" placeholder="e.g. 100 or 120"></label>
        <label class="check cl-wide"><input type="checkbox" id="ag-bottom-to-top" data-ag="bottomToTop"${g.bottomToTop ? ' checked' : ''}> Run bottom-to-top (shows migration-direction arrow)</label>
        <label class="check cl-wide"><input type="checkbox" id="ag-show-migration" data-ag="showMigration"${g.showMigration ? ' checked' : ''}> Show migration-direction arrow</label>
        <label class="check cl-wide"><input type="checkbox" id="ag-adj-brightness" data-ag="adjBrightnessContrast"${hasBrightnessAdj ? ' checked' : ''}> Brightness or contrast adjusted</label>
        <label class="check cl-wide"><input type="checkbox" id="ag-lanes-adjusted" data-ag="lanesCroppedRearranged"${lanesAdj ? ' checked' : ''}> Lanes cropped or rearranged</label>
        <label class="f cl-wide">Notes and deviations<textarea id="ag-notes" data-ag="notes" rows="2" placeholder="Notes, deviations or observations (e.g. slight smearing in lane 3)">${esc(notes)}</textarea></label>
      </div>
    </div>
  </div>`;
}
/* agarose gel image adjustments (#1482): crop, rotation, brightness and contrast are kept as parameters in gel.adj and
   applied only when the view is drawn, so the stored image is never changed and Reset brings back the original pixels.
   Order: rotate the whole image, crop a rectangle of the rotated image (fractions), then brightness and contrast (CSS filter math). */
let agCropMode = false, agDrag = null, agImgC = null;
function agAdj(g){ const a = g && g.adj && typeof g.adj === 'object' ? g.adj : {}, n = (v, d, lo, hi) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const c = a.crop && typeof a.crop === 'object' ? a.crop : null, x = c ? n(c.x, 0, 0, 1) : 0, y = c ? n(c.y, 0, 0, 1) : 0, w = c ? Math.min(n(c.w, 1, 0, 1), 1 - x) : 0, h = c ? Math.min(n(c.h, 1, 0, 1), 1 - y) : 0;
  return {rot: n(a.rot, 0, -180, 180), bright: n(a.bright, 100, 0, 200), contrast: n(a.contrast, 100, 0, 200), crop: c && w > 0.01 && h > 0.01 ? {x, y, w, h} : null}; }
const agStage = () => CL().stages.find(x => 'clone:' + x.id === curStep && x.kind === 'gel');
function agPaint(){ const cv = $('#ag-canvas'); if (!cv) return; const s = agStage(), g = s && s.gel; if (!g || !g.image) return;
  if (!agImgC || agImgC.src !== g.image) { const img = new Image(), c = agImgC = {src: g.image, img, ok: false}; img.onload = () => { c.ok = true; if (agImgC === c) agPaint(); }; img.src = g.image; return; }
  if (!agImgC.ok) return;
  const img = agImgC.img, a = agAdj(g), W = img.naturalWidth, H = img.naturalHeight; let src = img, SW = W, SH = H;
  if (a.rot) { const r = a.rot * Math.PI / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)), rc = document.createElement('canvas'); SW = rc.width = Math.max(1, Math.round(W * cs + H * sn)); SH = rc.height = Math.max(1, Math.round(W * sn + H * cs));
    const rx = rc.getContext('2d'); rx.translate(SW / 2, SH / 2); rx.rotate(r); rx.drawImage(img, -W / 2, -H / 2); src = rc; }
  const cr = !agCropMode && a.crop ? a.crop : null, sx = cr ? Math.round(cr.x * SW) : 0, sy = cr ? Math.round(cr.y * SH) : 0, sw = cr ? Math.max(1, Math.min(SW - sx, Math.round(cr.w * SW))) : SW, sh = cr ? Math.max(1, Math.min(SH - sy, Math.round(cr.h * SH))) : SH;
  cv.width = sw; cv.height = sh; const x = cv.getContext('2d'); x.clearRect(0, 0, sw, sh); x.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  if (a.bright !== 100 || a.contrast !== 100) { const d = x.getImageData(0, 0, sw, sh), p = d.data, b = a.bright / 100, k = a.contrast / 100, lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = Math.round((v * b - 127.5) * k + 127.5);
    for (let i = 0; i < p.length; i += 4) { p[i] = lut[p[i]]; p[i + 1] = lut[p[i + 1]]; p[i + 2] = lut[p[i + 2]]; }
    x.putImageData(d, 0, 0); }
  if (!agCropMode) { const hasEdits = !!(a.rot || a.crop || a.bright !== 100 || a.contrast !== 100); try { g.adjImage = hasEdits ? cv.toDataURL('image/png') : null; } catch (e) {} }
  if (agCropMode) { const q = agDrag || a.crop; if (q) { const rx = q.x * sw, ry = q.y * sh, rw = q.w * sw, rh = q.h * sh, lw = Math.max(1, sw / 200);
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, sw, ry); x.fillRect(0, ry + rh, sw, sh - ry - rh); x.fillRect(0, ry, rx, rh); x.fillRect(rx + rw, ry, sw - rx - rw, rh);
    x.strokeStyle = '#fff'; x.lineWidth = lw; x.setLineDash([4 * lw, 3 * lw]); x.strokeRect(rx, ry, rw, rh); } } }
async function agEnsureAdjImage(target){
  const stages = target ? (target.kind === 'gel' ? [target] : (target.gel ? [{gel: target.gel}] : [{gel: target}])) : ((prep && prep.cloning && prep.cloning.stages) || []);
  for (const s of stages) {
    const g = s && s.gel; if (!g || !g.image) continue;
    const a = agAdj(g), hasEdits = !!(a.rot || a.crop || a.bright !== 100 || a.contrast !== 100);
    if (!hasEdits) { g.adjImage = null; continue; }
    if (g.adjImage) continue;
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = g.image; });
      const W = img.naturalWidth, H = img.naturalHeight; let src = img, SW = W, SH = H;
      if (a.rot) { const r = a.rot * Math.PI / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)), rc = document.createElement('canvas'); SW = rc.width = Math.max(1, Math.round(W * cs + H * sn)); SH = rc.height = Math.max(1, Math.round(W * sn + H * cs));
        const rx = rc.getContext('2d'); rx.translate(SW / 2, SH / 2); rx.rotate(r); rx.drawImage(img, -W / 2, -H / 2); src = rc; }
      const cr = a.crop ? a.crop : null, sx = cr ? Math.round(cr.x * SW) : 0, sy = cr ? Math.round(cr.y * SH) : 0, sw = cr ? Math.max(1, Math.min(SW - sx, Math.round(cr.w * SW))) : SW, sh = cr ? Math.max(1, Math.min(SH - sy, Math.round(cr.h * SH))) : SH;
      const cv = document.createElement('canvas'); cv.width = sw; cv.height = sh; const x = cv.getContext('2d'); x.clearRect(0, 0, sw, sh); x.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
      if (a.bright !== 100 || a.contrast !== 100) { const d = x.getImageData(0, 0, sw, sh), p = d.data, b = a.bright / 100, k = a.contrast / 100, lut = new Uint8ClampedArray(256);
        for (let v = 0; v < 256; v++) lut[v] = Math.round((v * b - 127.5) * k + 127.5);
        for (let i = 0; i < p.length; i += 4) { p[i] = lut[p[i]]; p[i + 1] = lut[p[i + 1]]; p[i + 2] = lut[p[i + 2]]; }
        x.putImageData(d, 0, 0); }
      g.adjImage = cv.toDataURL('image/png');
    } catch (e) {}
  }
}
function agSetAdj(s, k, v){ const a = agAdj(s.gel); if (k === 'crop') a.crop = v; else a[k] = Number(v); s.gel.adj = agAdj({adj: a}); if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1; }
const agFrac = (cv, e) => { const r = cv.getBoundingClientRect(); return {x: Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1))), y: Math.min(1, Math.max(0, (e.clientY - r.top) / (r.height || 1)))}; };
async function handleAgaroseGelUpload(file, s){
  if (!file || !s) return;
  try {
    const canvas = await imageToCanvas(file);
    const dataUrl = canvas.toDataURL('image/png');
    keepRaw([file]);
    const rf = rawFiles.find(r => r.name === file.name && r.size === file.size);
    const rawId = rf ? rf.id : '';
    const prevName = s.gel ? s.gel.name : '';
    if (!s.gel || !s.gel.origImage) {
      s.gel = Object.assign({}, s.gel, {
        name: file.name,
        image: dataUrl,
        imageId: '',
        origName: file.name,
        origImage: dataUrl,
        origImageId: '',
        rawId,
        origRawId: rawId,
        replaced: false,
        annotations: (s.gel && s.gel.annotations) || [],
        lanes: (s.gel && s.gel.lanes) || [],
        bands: (s.gel && s.gel.bands) || [],
        results: (s.gel && s.gel.results) || {}
      });
    } else {
      s.gel.image = dataUrl;
      s.gel.imageId = '';
      s.gel.name = file.name;
      s.gel.rawId = rawId;
      s.gel.replaced = true;
    }
    s.gel.adj = null; agCropMode = false; agDrag = null;
    if (s.at && s.at.length) {
      s.at.forEach(a => { if (a.f && (!a.f.gel || a.f.gel === prevName || a.f.gel === s.gel.origName)) a.f.gel = s.gel.name; });
    }
    if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
    clChanged(true);
    toast(s.gel.replaced ? `Replaced gel image with "${file.name}"` : `Uploaded gel image "${file.name}"`);
  } catch (err) {
    toast(err && err.lzwOffline ? `Could not open LZW-compressed TIFF ${file.name} while offline. Connect to the internet once or re-save as uncompressed TIFF or PNG.` : `Could not open ${file.name}. Try exporting the gel as PNG or JPEG.`);
  }
}
function clPanelHtml(){ const c = CL(), onC = curStep === 'transform', id = curStep.startsWith('clone:') ? curStep.slice(6) : '', s = c.stages.find(x => x.id === id);
  if (onC) {
    if (c.type === 'cloning') {
      const ts = c.stages.find(x => x.kind === 'transfer');
      const ta = ts && !ts.skip ? ts.at.slice().reverse().find(a => CL_OK(a.st)) : null;
      if (!ts) return '';
      /* the transfer to expression is recorded here (#1439): its plasmid, host and marker are this step's own Plasmid, Strain and Selection */
      const fl = ts.skip ? [] : clFlags(ts), rec = `<h3 class="cl-sub">Transfer to expression</h3><p class="hint">Plasmid, strain and selection are the Transformation fields. Record here which clone went into expression and whether it was sequence verified.</p>${fl.map(f => `<p class="cl-flag">${esc(f)}</p>`).join('')}`
        + (ts.skip ? '<p class="hint">Skipped. Its records are kept.</p>' : ts.at.map((a, j) => clAttemptHtml(ts, a, j, CL_TRSYNC)).join(''));
      if (!ta) return `<h2>Cloning record</h2>${rec}${clTypeSel()}`;
      const pl = (ta.f.plasmid || '').trim(), clId = (ta.f.clone || '').trim();
      const verified = c.stages.some(s => s.kind === 'select' && !s.skip && s.at.some(a => CL_OK(a.st) && a.f.ver === 'Sequence verified'));
      const verStr = ta.f.bypass ? 'verification was not recorded (bypassed)' : (verified ? 'sequence-verified clone recorded' : 'verification was not recorded');
      const parts = [];
      if (pl) parts.push(`plasmid ${pl}`);
      if (clId) parts.push(`clone ${clId}`);
      parts.push(verStr);
      return `<h2>Cloning record</h2><p class="hint cl-ro" id="clTrLine">${esc(parts.join(', ').replace(/^./, x => x.toUpperCase()))}.</p>${rec}${clTypeSel()}`;
    }
    const bad = c.ext.ver === 'yes' && !hasTxt(c.ext.note);
    return `<h2>Where the plasmid came from</h2><p class="hint">Cloning was done outside this workflow, or was not documented here.</p><div class="cl-grid"><label class="f cl-wide">Source of the plasmid or construct<input type="text" data-cext="src" value="${esc(c.ext.src)}"></label>
      <label class="f">Sequence verification<select data-cext="ver"><option value="">Not recorded</option><option value="yes"${c.ext.ver === 'yes' ? ' selected' : ''}>Sequence verified</option><option value="no"${c.ext.ver === 'no' ? ' selected' : ''}>Not verified</option></select></label>
      <label class="f">How it was verified<input type="text" list="clVerOpts" data-cext="note" value="${esc(c.ext.note)}"><datalist id="clVerOpts"><option value="Whole-plasmid sequencing (nanopore)"><option value="Sanger (insert / junctions)"></datalist></label></div>${bad ? '<p class="cl-flag">Say how it was verified. Without that it is not recorded as sequence verified.</p>' : ''}${clTypeSel()}`; }
  const addSel = `<label class="f">Add a stage<select data-cadd="1"><option value="">Choose a stage to add</option><optgroup label="Cloning">${Object.keys(CL_KIND).filter(k => !CL_CC.includes(k)).map(k => `<option value="${esc(k)}">${esc(CL_KIND[k].t)}</option>`).join('')}</optgroup><optgroup label="Mix and Go competent cells"><option value="cc:all">All competent-cell stages</option>${CL_CC.map(k => `<option value="${esc(k)}">${esc(CL_KIND[k].t)}</option>`).join('')}</optgroup></select></label>`;
  if (!s) { const tp = c.tpl && CL_TPL[c.tpl] && !clPickTpl ? `<p class="hint cl-wf">Workflow: <b>${esc(CL_TPL[c.tpl].t)}</b> · <button type="button" class="linkbtn" data-cl="chgwf">Change workflow</button></p>` : `<div class="cl-tpls">${Object.keys(CL_TPL).map(k => `<button type="button" class="btn${c.tpl === k ? ' primary' : ''}" data-cl="tpl" data-v="${k}"${c.tpl === k ? ' aria-pressed="true"' : ''}>${esc(CL_TPL[k].t)}</button>`).join('')}</div>${c.tpl && clPickTpl ? `<p class="hint cl-wf"><button type="button" class="linkbtn" data-cl="chgwf-cancel">Keep ${esc(CL_TPL[c.tpl].t)}</button></p>` : ''}`;
    return `<h2>Cloning workflow</h2>${!c.tpl && !c.stages.length ? '<p class="hint">Choose a workflow. Its stages appear in the step list, every one can be skipped or repeated, and choosing another workflow later only adds stages.</p>' : ''}
      ${tp}${addSel}${c.stages.length ? `<pre class="cl-lin" id="clLineage">${esc(clLineage())}</pre><div class="cl-acts"><button type="button" class="btn" data-cl="copy">Copy the lineage report</button></div>` : ''}${clTypeSel()}`; }
  const d = CL_KIND[s.kind], fl = s.skip ? [] : clFlags(s), i = c.stages.indexOf(s), src = d.from ? clSources(d) : [], agHtml = clAgaroseHtml(s);
  const body = (() => {
    if (s.skip) return '<p class="hint">Skipped. Its records are kept.</p>';
    if (s.at.length === 1) {
      const a = s.at[0], hasMore = hasTxt(a.f._d) || hasTxt(a.f._op) || hasTxt(a.f._dev) || hasTxt(a.f._n), g0 = s.gel;
      const hasLeg = ['lanes', 'obsSize', 'band', 'bands', 'yield'].some(k => hasTxt(a.f[k]));
      const fds = s.kind === 'gel' ? clFields(d).filter(fd => hasTxt(a.f[fd.k]) && !(g0 && (
        (fd.k === 'gel' && (hasTxt(g0.image) || hasTxt(g0.imageId) || a.f.gel === g0.name || a.f.gel === g0.origName)) ||
        (fd.k === 'pct' && hasTxt(g0.pct) && String(a.f.pct) === String(g0.pct)) ||
        (fd.k === 'ladder' && (hasTxt(g0.ladderProduct) || hasTxt(g0.ladderPreset)) && (!hasLeg || String(a.f.ladder) === String(g0.ladderProduct))) ||
        (fd.k === 'expSize' && !hasLeg && g0._legacyExp !== String(a.f.expSize))
      ))) : clFields(d);
      const ck = (d.ck || []).length ? `<div class="cl-wide cl-ck">${d.ck.map((t, j) => `<label class="check"><input type="checkbox" data-cck="${j}" data-at="${esc(a.id)}"${a.ck[j] ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</div>` : '';
      return `<div class="cl-single"><div class="cl-top"><label class="f">Status<select data-cst="${esc(a.id)}">${Object.keys(CL_ST).map(k => `<option value="${esc(k)}"${k === a.st ? ' selected' : ''}>${esc(CL_ST[k])}</option>`).join('')}</select></label>
        ${d.from ? `<label class="f">Comes from<select data-cfrom="${esc(a.id)}"><option value="">${src.length ? 'Not linked' : 'Nothing to link to yet'}</option>${src.map(x => `<option value="${esc(x.a.id)}"${x.a.id === a.from ? ' selected' : ''}>${esc(x.lab)}</option>`).join('')}</select></label>` : ''}</div>
        ${(d.ref || []).map(r => `<p class="hint cl-ref">${esc(r)}</p>`).join('')}${fl.map(f => `<p class="cl-flag">${esc(f)}</p>`).join('')}${agHtml}
        ${ck || fds.length ? `<div class="cl-grid">${ck}${fds.map(fd => clField(a, fd)).join('')}</div>` : ''}
        <details class="more"${hasMore ? ' open' : ''}><summary>Date, operator and notes</summary><div class="morebody">${clField(a, {k: '_d', l: 'Date', ty: 'd'})}${clField(a, {k: '_op', l: 'Operator', ty: 't'})}${clField(a, {k: '_dev', l: 'Deviations', ty: 'a'})}${clField(a, {k: '_n', l: 'Result and notes', ty: 'a'})}</div></details></div>`;
    }
    return `${(d.ref || []).map(r => `<p class="hint cl-ref">${esc(r)}</p>`).join('')}${fl.map(f => `<p class="cl-flag">${esc(f)}</p>`).join('')}${agHtml}${s.at.map((a, j) => clAttemptHtml(s, a, j)).join('')}`;
  })();
  return `${body}
    <div class="cl-acts">${s.skip ? '' : `<button type="button" class="btn" data-cl="addat">Record another attempt</button>`}<button type="button" class="btn quiet" data-cl="dupst">Duplicate this stage</button><button type="button" class="btn quiet" data-cl="skip">${s.skip ? 'Include this stage' : 'Skip this stage'}</button>
      <button type="button" class="btn" data-cl="up"${i > 0 ? '' : ' disabled'}>Move up</button><button type="button" class="btn" data-cl="down"${i < c.stages.length - 1 ? '' : ' disabled'}>Move down</button><span class="sp"></span>
      <button type="button" class="btn danger${clArm === 'st:' + s.id ? ' armed' : ''}" data-cl="rmst">${clArm === 'st:' + s.id ? 'Remove? Click again' : 'Remove this stage'}</button></div>
    <div class="cl-grid"><label class="f">Stage name<input type="text" data-cname="1" value="${esc(s.name)}" placeholder="${esc(d.t)}"></label>${addSel}</div>`; }
/* redrawn only when its content changed, and never under the cursor: typing in a field must not lose the focus */
function renderClone(force){ const el = $('#clonePanel'); if (!el || !PROJ || !(curStep === 'transform' || curStep.startsWith('clone:'))) return; const h = clPanelHtml(), ae = document.activeElement, inside = el.contains(ae);
  if (h === clHtml && !force) return; if (!force && inside && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;
  const key = inside ? ['cf', 'at', 'cst', 'cfrom', 'cext', 'cck', 'cadd', 'cname', 'cl', 'v', 'ag', 'agAdj', 'agTool', 'laneK', 'laneIdx', 'bandK', 'bandIdx'].filter(k => ae.dataset[k] != null).map(k => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${ae.dataset[k]}"]`).join('') : '';
  clHtml = h; el.innerHTML = h; if (key) { const n = el.querySelector(key); if (n) n.focus(); } agPaint(); }
function clChanged(redraw){ syncCloneType(); if (clAutoFill()) renderPrep(); renderSteps(); if (redraw) renderClone(true); if (PROJ && curStep.startsWith('clone:')) { const f = curFig(); if (f) { cur = f.id; const r = buildFig(f, true); G = r.geo; if (r.svg) paper.innerHTML = r.svg; } } queueSave(); }
const clAt = id => { for (const s of CL().stages) { const a = s.at.find(x => x.id === id); if (a) return {s, a}; } return null; };
function onCloneField(e){ const t = e.target, c = CL();
  if (t.classList.contains('cl-gel-file')) {
    if (t.files && t.files.length) {
      const s = c.stages.find(x => 'clone:' + x.id === curStep);
      if (s) handleAgaroseGelUpload(t.files[0], s);
    }
    return;
  }
  if (t.dataset.agTool) {
    const s = agStage();
    if (s && s.gel && t.value !== '') {
      const k = t.dataset.agTool === 'rotN' ? 'rot' : t.dataset.agTool; agSetAdj(s, k, t.value);
      const a = agAdj(s.gel), sync = (sel, v) => { const n = $(sel); if (n && n !== t) n.value = v; };
      if (k === 'rot') { sync('#ag-rot', a.rot); sync('#ag-rot-n', a.rot); }
      else { const o = $(`#ag-${k}-v`); if (o) o.textContent = a[k] + '%'; }
      agPaint(); clChanged(e.type === 'change');
    }
    return;
  }
  if (t.dataset.ag || t.dataset.agAdj) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep);
    if (s) {
      s.gel = s.gel || {};
      const k = t.dataset.ag || t.dataset.agAdj;
      s.gel[k] = (t.type === 'checkbox') ? t.checked : t.value;
      if (k === 'brightness' || k === 'contrast') {
        s.gel.adjustments = s.gel.adjustments || {};
        s.gel.adjustments[k] = t.value;
        if (t.value && t.value !== '100' && t.value !== '0') {
          s.gel.adjBrightnessContrast = true;
          const chk = document.querySelector('#ag-adj-brightness');
          if (chk) chk.checked = true;
        }
      }
      if (k === 'orientation') {
        s.gel.bottomToTop = (t.value === 'bottom-to-top');
      }
      if (k === 'bottomToTop') {
        s.gel.orientation = t.checked ? 'bottom-to-top' : (s.gel.orientation === 'bottom-to-top' ? 'top-to-bottom' : (s.gel.orientation || ''));
      }
      if (k === 'pct' && s.at && s.at[0]) s.at[0].f.pct = t.value;
      if (k === 'ladderPreset') {
        if (t.value === 'custom') {
          s.gel.ladderCat = '';
          const elCat = $('#ag-ladder-cat'); if (elCat) elCat.value = '';
        } else if (AG_LADDERS[t.value]) {
          const p = AG_LADDERS[t.value]; s.gel.ladderProduct = p.name; s.gel.ladderManufacturer = p.manufacturer; s.gel.ladderCat = p.catalog; s.gel.ladderSizes = p.sizes;
          const elProd = $('#ag-ladder-product'); if (elProd) elProd.value = p.name;
          const elMfr = $('#ag-ladder-manufacturer'); if (elMfr) elMfr.value = p.manufacturer;
          const elCat = $('#ag-ladder-cat'); if (elCat) elCat.value = p.catalog;
          const elSizes = $('#ag-ladder-sizes'); if (elSizes) elSizes.value = p.sizes;
        }
      }
      if (k === 'ladderProduct' && s.at && s.at[0]) s.at[0].f.ladder = t.value;
      if (k === 'notes') {
        s.gel.deviations = t.value;
        if (s.at && s.at[0] && !s.at[0].f._n) s.at[0].f._n = t.value;
      }
      if (k === 'date' && s.at && s.at[0] && !s.at[0].f._d) s.at[0].f._d = t.value;
      if (k === 'operator' && s.at && s.at[0] && !s.at[0].f._op) s.at[0].f._op = t.value;
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(t.tagName === 'SELECT' || t.type === 'checkbox' || e.type === 'change');
    }
    return;
  }
  if (t.dataset.laneK) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep);
    if (s && s.gel && s.gel.lanes) {
      const idx = +t.dataset.laneIdx;
      if (s.gel.lanes[idx]) {
        s.gel.lanes[idx][t.dataset.laneK] = t.value;
        if (idx === 1 && t.dataset.laneK === 'expected' && s.at && s.at[0]) s.at[0].f.expSize = t.value;
        agSyncBandSizes(s.gel);
        agSyncLaneBands(s.gel);
        clChanged(e.type === 'change');
      }
    }
    return;
  }
  if (t.dataset.agCal) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep), i = +t.dataset.calIdx;
    if (s && s.gel && Array.isArray(s.gel.calPoints) && s.gel.calPoints[i]) {
      s.gel.calPoints[i][t.dataset.agCal] = t.value;
      agSyncBandSizes(s.gel);
      clChanged(e.type === 'change');
    }
    return;
  }
  if (t.dataset.bandK) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep);
    if (s && s.gel && Array.isArray(s.gel.bands)) {
      const idx = +t.dataset.bandIdx;
      const b = s.gel.bands[idx];
      if (b) {
        const k = t.dataset.bandK;
        if (t.type === 'checkbox') {
          b[k] = t.checked;
        } else {
          b[k] = t.value;
          if (k === 'observed') b._userSetObs = hasTxt(t.value);
        }
        if (k === 'lane') {
          b.lane = +t.value;
          b.laneIdx = +t.value;
          const l = s.gel.lanes && s.gel.lanes[b.lane];
          if (l && !hasTxt(b.sampleId)) b.sampleId = l.label || '';
        }
        if (k === 'expected' || k === 'observed') {
          b.diff = agDiffBp(b.observed, b.expected);
          const diffEl = document.querySelector(`#ag-band-diff-${idx}`);
          if (diffEl) diffEl.textContent = b.diff || '—';
        }
        if (k === 'category') {
          agSyncBandSizes(s.gel);
        }
        agSyncLaneBands(s.gel);
        if (s.gel.results) s.gel.results.bands = s.gel.bands;
        if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
        clChanged(e.type === 'change' || t.tagName === 'SELECT' || t.type === 'checkbox');
      }
    }
    return;
  }
  if (t.dataset.cname) { const s = c.stages.find(x => 'clone:' + x.id === curStep); if (s) { s.name = t.value; const h2 = $('#ssTitle'); if (h2) h2.textContent = clTitle(s); clHtml = clPanelHtml(); clChanged(false); } return; }
  if (t.dataset.cext) { c.ext[t.dataset.cext] = t.value; clChanged(t.tagName === 'SELECT' || e.type === 'change'); return; }
  if (t.dataset.cadd) { const v = t.value, cur = c.stages.find(x => 'clone:' + x.id === curStep); if (!v) return; let s = null;
    if (v === 'cc:all') CL_CC.forEach(k => { const x = c.stages.find(q => q.kind === k) || clAddStage(k); s = s || x; }); else if (clHas(CL_KIND, v)) s = clAddStage(v, '', cur && cur.id); if (!s) return;
    selectStep('clone:' + s.id); queueSave(); return; }
  if (t.dataset.cst) { const r = clAt(t.dataset.cst); if (r) { r.a.st = clHas(CL_ST, t.value) ? t.value : 'todo'; clOpen = r.a.id; clChanged(true); } return; }
  if (t.dataset.cfrom) { const r = clAt(t.dataset.cfrom); if (r) { r.a.from = t.value; clOpen = r.a.id; clChanged(true); } return; }
  const r = t.dataset.at ? clAt(t.dataset.at) : null; if (!r) return; clOpen = r.a.id;
  if (t.dataset.cck) { if (t.checked) r.a.ck[t.dataset.cck] = 1; else delete r.a.ck[t.dataset.cck]; clChanged(false); return; }
  if (t.dataset.cf) { const k = t.dataset.cf; if (t.type === 'checkbox') { if (t.checked) r.a.f[k] = true; else delete r.a.f[k]; } else if (t.value === '') delete r.a.f[k]; else r.a.f[k] = t.value;
    if (r.s && r.s.kind === 'gel' && r.s.gel) { if (k === 'pct') r.s.gel.pct = t.value; if (k === 'ladder') r.s.gel.ladderProduct = t.value; }
    clChanged(t.tagName === 'SELECT' || t.type === 'checkbox' || e.type === 'change'); } }
function onCloneClick(e){ const sw = e.target.closest('[data-ctype]'); if (sw) { setCloning(sw.getAttribute('aria-checked') !== 'true'); return; }
  const b = e.target.closest('[data-cl]'); if (!b) return; const c = CL(), w = b.dataset.cl, v = b.dataset.v || '', s = c.stages.find(x => 'clone:' + x.id === curStep), i = s ? c.stages.indexOf(s) : -1;
  const arm = k => { if (clArm === k) { clArm = ''; return true; } clArm = k; renderClone(true); return false; };
  if (w !== 'rmat' && w !== 'rmst') clArm = '';
  if (w === 'ag-pick-band' && s && s.kind === 'gel') {
    s.gel = s.gel || {}; s.gel.calPoints = Array.isArray(s.gel.calPoints) ? s.gel.calPoints : [];
    s.gel.calPoints.push({y:'', bp:+b.dataset.size}); clChanged(true); return;
  }
  if (w === 'ag-add-cal' && s && s.kind === 'gel') {
    const sizes = agSizes(s.gel && s.gel.ladderSizes); s.gel = s.gel || {}; s.gel.calPoints = Array.isArray(s.gel.calPoints) ? s.gel.calPoints : [];
    s.gel.calPoints.push({y:'', bp:sizes[0] || ''}); clChanged(true); return;
  }
  if (w === 'ag-remove-cal' && s && s.kind === 'gel' && s.gel && Array.isArray(s.gel.calPoints)) {
    s.gel.calPoints.splice(+b.dataset.calIdx, 1); clChanged(true); return;
  }
  if (w === 'add-ag-band') {
    if (s && s.kind === 'gel') {
      s.gel = s.gel || {};
      s.gel.bands = Array.isArray(s.gel.bands) ? s.gel.bands : [];
      const rawIdx = b.dataset.laneIdx != null ? +b.dataset.laneIdx : 1;
      const laneIdx = s.gel.lanes && s.gel.lanes.length ? Math.max(0, Math.min(rawIdx, s.gel.lanes.length - 1)) : 0;
      const lane = (s.gel.lanes && s.gel.lanes[laneIdx]) || {};
      const newBand = {
        lane: laneIdx,
        laneIdx: laneIdx,
        sampleId: lane.label || (lane.type === 'DNA ladder' ? 'Ladder' : ('Sample ' + (laneIdx + 1))),
        migration: lane.migration != null ? String(lane.migration) : '',
        observed: '',
        expected: lane.expected || '',
        diff: '',
        category: 'Expected product',
        intensity: '',
        selected: false,
        notes: '',
        confidence: 'Confirmed',
        _userSetObs: false
      };
      s.gel.bands.push(newBand);
      agSyncLaneBands(s.gel);
      agSyncBandSizes(s.gel);
      if (s.gel.results) s.gel.results.bands = s.gel.bands;
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(true);
    }
    return;
  }
  if (w === 'rm-ag-band') {
    if (s && s.kind === 'gel' && s.gel && Array.isArray(s.gel.bands)) {
      const idx = +b.dataset.bandIdx;
      s.gel.bands.splice(idx, 1);
      agSyncLaneBands(s.gel);
      agSyncBandSizes(s.gel);
      if (s.gel.results) s.gel.results.bands = s.gel.bands;
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(true);
    }
    return;
  }
  if (w === 'gen-ag-fig') {
    if (s && s.kind === 'gel') {
      s.gel = s.gel || {};
      s.gel.figGenerated = true;
      selectStep('clone:' + s.id);
      render();
      toast('Agarose gel figure generated');
    }
    return;
  }
  if (w === 'ag-auto-lanes') {
    if (s && s.kind === 'gel') agAutoDetectLanes(s).then(() => { clChanged(true); toast(`${s.gel.lanes.length} lanes detected`); });
    return;
  }
  if (w === 'ag-publication') {
    if (s && s.kind === 'gel') { s.gel = s.gel || {}; s.gel.publicationView = !s.gel.publicationView; clChanged(true); }
    return;
  }
  if (w === 'add-ag-lane') {
    if (s && s.kind === 'gel') {
      s.gel = s.gel || {};
      s.gel.lanes = s.gel.lanes || [];
      s.gel.lanes.push({label: '', type: '', expected: ''}); agEvenLanes(s.gel.lanes);
      clChanged(true);
    }
    return;
  }
  if (w === 'rm-ag-lane') {
    if (s && s.kind === 'gel' && s.gel && s.gel.lanes) {
      const idx = +b.dataset.laneIdx;
      if (s.gel.lanes.length > 1) {
        s.gel.lanes.splice(idx, 1); agEvenLanes(s.gel.lanes);
        if (Array.isArray(s.gel.bands)) {
          s.gel.bands.forEach(bd => { const bl = bd.lane != null ? +bd.lane : +bd.laneIdx; if (bl > idx) bd.lane = bd.laneIdx = bl - 1; else if (bl === idx) bd.lane = bd.laneIdx = Math.min(idx, s.gel.lanes.length - 1); });
          agSyncLaneBands(s.gel); agSyncBandSizes(s.gel);
        }
        clChanged(true);
      }
    }
    return;
  }
  if (w === 'split-ag-lane') {
    if (s && s.kind === 'gel' && s.gel && s.gel.lanes) {
      const idx = +b.dataset.laneIdx, l = s.gel.lanes[idx];
      if (l) {
        agNormalizeLanes(s.gel); const half = l.w / 2; l.w = half;
        s.gel.lanes.splice(idx + 1, 0, {label:'', type:'', expected:'', x:l.x + half, w:half});
        if (Array.isArray(s.gel.bands)) {
          s.gel.bands.forEach(bd => { const bl = bd.lane != null ? +bd.lane : +bd.laneIdx; if (bl > idx) bd.lane = bd.laneIdx = bl + 1; });
          agSyncLaneBands(s.gel); agSyncBandSizes(s.gel);
        }
        clChanged(true);
      }
    }
    return;
  }
  if (w === 'merge-ag-lane') {
    if (s && s.kind === 'gel' && s.gel && s.gel.lanes) {
      const idx = +b.dataset.laneIdx; agNormalizeLanes(s.gel); const l = s.gel.lanes[idx], n = s.gel.lanes[idx + 1];
      if (l && n) {
        l.w = n.x + n.w - l.x; s.gel.lanes.splice(idx + 1, 1);
        if (Array.isArray(s.gel.bands)) {
          s.gel.bands.forEach(bd => { const bl = bd.lane != null ? +bd.lane : +bd.laneIdx; if (bl > idx) bd.lane = bd.laneIdx = bl - 1; });
          agSyncLaneBands(s.gel); agSyncBandSizes(s.gel);
        }
        clChanged(true);
      }
    }
    return;
  }
  if (w === 'gel-pick') { const box = b.closest('.cl-gel-upload') || $('#clonePanel'), inp = box.querySelector('.cl-gel-file'); if (inp) inp.click(); return; }
  if (w === 'gel-restore') {
    if (s && s.gel && s.gel.origImage) {
      s.gel.image = s.gel.origImage; s.gel.imageId = s.gel.origImageId || ''; s.gel.name = s.gel.origName;
      if (s.gel.origRawId) s.gel.rawId = s.gel.origRawId;
      s.gel.replaced = false;
      if (s.at && s.at.length) s.at.forEach(a => { if (a.f && a.f.gel) a.f.gel = s.gel.name; });
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(true); toast('Restored original gel image');
    }
    return;
  }
  if (w === 'ag-crop' || w === 'ag-uncrop' || w === 'ag-rot-dn' || w === 'ag-rot-up' || w === 'ag-reset') {
    if (s && s.kind === 'gel' && s.gel) {
      agDrag = null;
      if (w === 'ag-crop') agCropMode = !agCropMode;
      else if (w === 'ag-uncrop') { agCropMode = false; agSetAdj(s, 'crop', null); }
      else if (w === 'ag-reset') { agCropMode = false; s.gel.adj = null; if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1; }
      else agSetAdj(s, 'rot', Math.round((agAdj(s.gel).rot + (w === 'ag-rot-up' ? 1 : -1)) * 10) / 10);
      clChanged(true);
    }
    return;
  }
  const upZone = e.target.closest('[data-cl-drop="gel"]');
  if (upZone && !upZone.classList.contains('has-img') && !e.target.closest('button, input')) {
    const inp = upZone.querySelector('.cl-gel-file'); if (inp) inp.click(); return;
  }
  if (w === 'chgwf') { clPickTpl = true; renderClone(true); return; }
  if (w === 'chgwf-cancel') { clPickTpl = false; renderClone(true); return; }
  if (w === 'tpl') { clPickTpl = false; clApply(v); clChanged(true); return; }
  if (w === 'copy') { const t = clLineage(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Lineage report copied'), () => toast('Could not copy. Select the text above instead.')); return; }
  if (w === 'dup' || w === 'rmat') { const r = clAt(v); if (!r) return;
    if (w === 'dup') { const n = {id: clNextId('a'), st: 'todo', from: r.a.from, f: JSON.parse(JSON.stringify(r.a.f)), ck: {}}; delete n.f._d; delete n.f._n; delete n.f._dev; r.s.at.push(n); clOpen = n.id; }
    else { if (!arm('at:' + v)) return; r.s.at = r.s.at.filter(x => x !== r.a); }
    clChanged(true); return; }
  if (!s) return;
  if (w === 'addat') { const n = {id: clNextId('a'), st: 'todo', from: '', f: {}, ck: {}}; s.at.push(n); clOpen = n.id; }
  else if (w === 'dupst') { const last = s.at[s.at.length - 1], ns = clAddStage(s.kind, '', s.id), na = ns.at[0];
    if (last) { na.from = last.from; na.f = JSON.parse(JSON.stringify(last.f)); delete na.f._d; delete na.f._n; delete na.f._dev; }
    clOpen = na.id; selectStep('clone:' + ns.id); queueSave(); return; }
  else if (w === 'skip') s.skip = !s.skip;
  else if (w === 'up' && i > 0) c.stages.splice(i - 1, 0, c.stages.splice(i, 1)[0]);
  else if (w === 'down' && i < c.stages.length - 1) c.stages.splice(i + 1, 0, c.stages.splice(i, 1)[0]);
  else if (w === 'rmst') { if (!arm('st:' + s.id)) return; c.stages = c.stages.filter(x => x !== s); clChanged(false); selectStep('clone:setup'); return; }
  clChanged(true); }
/* Include Cloning (#1433). Switching it off never deletes a record: the cloning steps, their validation and the cloning
   lines in the Methods are only hidden until it is switched on again. */
function setCloning(on){ on = !!on; if (on === !!prep.includeCloning) { syncCloneType(); return; }
  const kept = CL().stages.length; prep.includeCloning = on; CL(); syncCloneType(); tlHtml = ''; clHtml = ''; clPickTpl = false; if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  const modal = $('#cloneArchiveModal');
  if (on) { if (modal && modal.open) modal.close(); if (clAutoFill()) renderPrep(); selectStep('clone:setup'); }
  else { if (curStep.startsWith('clone:')) selectStep('construct'); else { renderSteps(); renderClone(true); render(); }
    if (kept) { if (modal && typeof modal.show === 'function' && !modal.open) modal.show(); }
    else if (modal && modal.open) modal.close(); }
  queueSave(); }
function syncCloneType(){ const el = $('#projType'); if (el) el.setAttribute('aria-checked', prep.includeCloning ? 'true' : 'false'); const rs = $('#projCloneRestore'); if (rs) rs.hidden = !!(prep.includeCloning || !CL().stages.length); }
$('#clonePanel').addEventListener('input', onCloneField);
$('#clonePanel').addEventListener('change', onCloneField);
$('#clonePanel').addEventListener('click', onCloneClick);
$('#clonePanel').addEventListener('pointerdown', e => { const hit = e.target.closest('#ag-canvas, .cl-gel-preview'), cv = $('#ag-canvas'); if (!hit || !cv || !agCropMode) return; e.preventDefault(); const f = agFrac(cv, e); agDrag = {x0: f.x, y0: f.y, x: f.x, y: f.y, w: 0, h: 0}; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
window.addEventListener('pointermove', e => { const cv = $('#ag-canvas'); if (!cv || !agCropMode || !agDrag) return; const f = agFrac(cv, e);
  agDrag.x = Math.min(agDrag.x0, f.x); agDrag.y = Math.min(agDrag.y0, f.y); agDrag.w = Math.abs(f.x - agDrag.x0); agDrag.h = Math.abs(f.y - agDrag.y0); agPaint(); });
window.addEventListener('pointerup', e => { const cv = $('#ag-canvas'), d = agDrag; if (!cv || !agCropMode || !d) return; agDrag = null; const s = agStage(); if (!s || !s.gel) return;
  if (d.w > 0.01 && d.h > 0.01) { agSetAdj(s, 'crop', {x: d.x, y: d.y, w: d.w, h: d.h}); agCropMode = false; clChanged(true); } else agPaint(); });
$('#clonePanel').addEventListener('dragover', e => {
  const dropZone = e.target.closest('[data-cl-drop="gel"]');
  if (dropZone) { e.preventDefault(); e.stopPropagation(); dropZone.classList.add('over'); }
});
$('#clonePanel').addEventListener('dragleave', e => {
  const dropZone = e.target.closest('[data-cl-drop="gel"]');
  if (dropZone && !dropZone.contains(e.relatedTarget)) dropZone.classList.remove('over');
});
$('#clonePanel').addEventListener('drop', async e => {
  const dropZone = e.target.closest('[data-cl-drop="gel"]');
  if (dropZone) {
    e.preventDefault(); e.stopPropagation(); dropZone.classList.remove('over');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      const c = CL(), s = c.stages.find(x => 'clone:' + x.id === curStep);
      if (s) await handleAgaroseGelUpload(e.dataTransfer.files[0], s);
    }
  }
});
$('#projType').addEventListener('click', () => setCloning(!prep.includeCloning));
$('#projCloneRestore').addEventListener('click', () => setCloning(true));
$('#cloneArchiveCancel').addEventListener('click', () => { const m = $('#cloneArchiveModal'); if (m && m.open) m.close(); setCloning(true); });
$('#cloneArchiveConfirm').addEventListener('click', () => { const m = $('#cloneArchiveModal'); if (m && m.open) m.close(); });
$('#cloneArchiveModal').addEventListener('cancel', e => { e.preventDefault(); const m = $('#cloneArchiveModal'); if (m && m.open) m.close(); setCloning(true); });
window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const m = $('#cloneArchiveModal'); if (m && m.open) { e.preventDefault(); m.close(); setCloning(true); } });
let agLaneDrag = null;
$('#clonePanel').addEventListener('pointerdown', e => { const z = e.target.closest('#ag-lane-editor .ag-lane-zone'); if (!z || !curStep.startsWith('clone:')) return; const s = CL().stages.find(x => 'clone:' + x.id === curStep); if (!s || !s.gel) return;
  const r = z.parentNode.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, i = +z.dataset.agLane, l = agNormalizeLanes(s.gel)[i], edge = Math.min(.035, 9 / r.width);
  agLaneDrag = {s, i, x, l:l.x, w:l.w, mode:x - l.x < edge ? 'left' : l.x + l.w - x < edge ? 'right' : 'move'}; e.preventDefault(); });
window.addEventListener('pointermove', e => { if (!agLaneDrag) return; const d = agLaneDrag, g = d.s.gel, L = agNormalizeLanes(g), l = L[d.i], ed = document.querySelector('#ag-lane-editor .ag-lane-overlay'); if (!l || !ed) return; const r = ed.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), dx = x - d.x, left = d.i ? L[d.i - 1].x + L[d.i - 1].w + .005 : 0, right = d.i < L.length - 1 ? L[d.i + 1].x - .005 : 1;
  if (d.mode === 'move') l.x = Math.max(left, Math.min(right - d.w, d.l + dx)); else if (d.mode === 'left') { const nx = Math.max(left, Math.min(d.l + d.w - .025, d.l + dx)); l.w = d.w + d.l - nx; l.x = nx; } else l.w = Math.max(.025, Math.min(right - d.l, d.w + dx)); agPaintLanes(g); });
window.addEventListener('pointerup', () => { if (!agLaneDrag) return; const d = agLaneDrag; agLaneDrag = null; agNormalizeLanes(d.s.gel); clChanged(true); });
