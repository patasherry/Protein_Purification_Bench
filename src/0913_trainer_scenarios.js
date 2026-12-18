/* ---------- trainer: scenarios ---------- */
// Construct labels and nominal masses from the synthetic tutorial in 0910.
// Volumes, budget, normalized quantities and cost schedule are exercise assumptions.
const standinCase = {
  name:'His6-SUMO-Standin', host:'BL21(DE3)', site:'Ulp1',
  masses:{fusion:64, target:50.4, tag:13.5, enzyme:27},
  goal:'Compare two attempts and explain where the target went using gel evidence.',
  minutes:480,
  costs:{},
  start:{
    sampleId:'root', name:'Capture eluate', buffer:'Capture buffer', volume:6000,
    parts:{fusion:100, background:15}
  }
};
