/* ---------- trainer: scenarios ---------- */
// Construct labels and nominal masses from the synthetic tutorial in 0910.
// Volumes, budget, normalized quantities and cost schedule are exercise assumptions.
const standinCase = {
  name:'His6-SUMO-Standin', host:'BL21(DE3)', site:'Ulp1',
  masses:{fusion:64, target:50.4, tag:13.5, enzyme:27},
  reference:[
    {part:'fusion', name:'His6-SUMO-Standin', decimals:1, tag:'His6'},
    {part:'target', name:'Standin', decimals:1, tag:'None'},
    {part:'tag', name:'His6-SUMO', decimals:1, tag:'His6'},
    {part:'enzyme', name:'His6-Ulp1 (protease)', decimals:0, tag:'His6'}
  ],
  goal:'Compare two attempts and explain where the target went using gel evidence.',
  minutes:480,
  costs:{column:{minutes:45,volume:0}, cleave:{minutes:60,volume:0}, A280:{minutes:2,volume:2}, gel:{minutes:120,volume:20}, activity:{minutes:60,volume:50}},
  measurements:{A280:'A280', gel:'SDS-PAGE', activity:'Activity'},
  // Normalized teaching weights in collection order, not resin measurements.
  fractions:['Flow-through','Wash','Pool','Strip'],
  volumeFactors:[0.5,0.5,0.5,0.5],
  profiles:{bound:[0,0.03,0.92,0.05], free:[0.97,0.03,0,0], background:[0.3,0.4,0.2,0.1]},
  start:{
    sampleId:'root', name:'Capture eluate', buffer:'Capture buffer', volume:6000,
    parts:{fusion:100, background:15}
  }
};

// Authored lane templates keyed by the visible component set of this exercise.
function practiceLane(sample){
  const {fusion,target,tag,enzyme} = sample.parts;
  if (target && fusion && tag && enzyme) return 'Cleaved';
  if (target && !fusion && !tag && !enzyme) return 'B3';
  if (fusion && tag && enzyme && !target) return 'B9';
  if (fusion && !target && !tag && !enzyme) return 'A10';
  if (target && enzyme && !fusion && !tag) return 'target_enzyme';
  if (enzyme && !fusion && !target && !tag) return 'enzyme';
  if (!fusion && !target && !tag && !enzyme) return 'blank';
  return null;
}
