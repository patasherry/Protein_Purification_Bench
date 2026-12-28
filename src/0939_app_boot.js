/* ---------- app boot ---------- */
exampleTraces();
syncControls();
renderList();
render();
if (location.hash === '#trainer' || location.hash === '#trainer-demo') showPractice();
else if (location.hash === '#instrument') showInstrument();
else if (location.hash === '#tutorial') showTutorial();
else if (!/quick|selftest/.test(location.hash)) showHome();
else { MODE = 'quick'; applyProjUI(); }
storeInit();
