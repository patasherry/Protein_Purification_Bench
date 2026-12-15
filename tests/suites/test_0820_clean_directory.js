// quick: ^projects: directory, folders, preparations, explorer and file attachments$
// Normalize malformed directory entries, missing/duplicate IDs, blank names, dangling folderIds, and folder parentId cycles in cleanDirectory (#2445).
const {open, H, suite, fs} = require('../lib/harness');

(async () => {
  const T = suite('test_0820_clean_directory');

  await T.t('malformed-entries-dangling-refs-and-folder-cycles', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(8000);
    try {
      const malformed = {
        app: 'HPLC Figure Bench',
        version: 1,
        name: 'Malformed Directory Project',
        directory: {
          folders: [{id: 'f1', parentId: 'f2'}, {id: 'f2', parentId: 'f1'}],
          preparations: [{id: 'p1', folderId: 'root'}, {id: 'p2', folderId: 'missing'}],
          files: [{folderId: 'root'}, {folderId: 'missing-folder'}],
          currentFolderId: 'nonexistent'
        }
      };

      await p.setInputFiles('#projFile', {
        name: 'malformed_dir.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(malformed))
      });
      await h.wait(1200);

      const crumbsText = await p.locator('#projDirCrumbs').innerText();
      T.check('crumbs-no-undefined', !/undefined/.test(crumbsText) && /Untitled Prep/.test(crumbsText), crumbsText);

      await p.click('#openDirBtn');
      await h.wait(300);

      const modalOpen = await p.$eval('#projExplorerModal', m => !!m.open);
      T.check('explorer-opens-cleanly', modalOpen === true && errs.length === 0, JSON.stringify({modalOpen, errs}));

      if (!modalOpen) {
        T.check('cycle-broken-and-defaults-applied', false, 'projExplorerModal did not open');
        return;
      }

      const rootItems = await p.$$eval('#dirContent [data-dir-id]', els => els.map(e => ({
        type: e.getAttribute('data-dir-type'),
        id: e.getAttribute('data-dir-id'),
        name: e.getAttribute('data-dir-name')
      })));
      const hasRootFolder = rootItems.some(x => x.type === 'folder' && x.id === 'f1' && x.name === 'Untitled Folder');
      const hasBothPrepsInRoot = rootItems.some(x => x.type === 'prep' && x.id === 'p1' && x.name === 'Untitled Prep') &&
        rootItems.some(x => x.type === 'prep' && x.id === 'p2' && x.name === 'Untitled Prep');
      const rootFiles = rootItems.filter(x => x.type === 'file' && !!x.id && x.name === 'Untitled File');
      const hasBothFilesInRoot = rootFiles.length === 2 && rootFiles[0].id !== rootFiles[1].id;

      // Open f1 to confirm f2 remains nested under f1 after breaking f1 -> root
      const f1Open = p.locator('#dirContent [data-dir-id="f1"] [data-dir-open]');
      let hasChildF2 = false;
      if (await f1Open.isVisible()) {
        await f1Open.click();
        await h.wait(250);
        hasChildF2 = await p.locator('#dirContent [data-dir-type="folder"][data-dir-id="f2"][data-dir-name="Untitled Folder"]').isVisible();
      }

      // Search across normalized items without throwing
      await p.fill('#dirSearch', 'untitled');
      await h.wait(200);
      const searchCount = await p.locator('#dirContent [data-dir-id]').count();

      T.check(
        'cycle-broken-and-defaults-applied',
        hasRootFolder && hasBothPrepsInRoot && hasBothFilesInRoot && hasChildF2 && searchCount === 6 && errs.length === 0,
        JSON.stringify({rootItems, hasChildF2, searchCount, errs})
      );
    } finally {
      await close();
    }
  });

  await T.t('duplicate-ids-deduped-and-valid-hierarchy-preserved', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(8000);
    try {
      const dupProj = {
        app: 'HPLC Figure Bench',
        version: 1,
        name: 'Dedup Directory Project',
        runs: [{
          id: 'r1',
          name: 'IMAC Step',
          inWf: true,
          uvs: [{name: 'UV 280', yu: 'mAU', xs: [0, 1, 2], ys: [0, 50, 0]}]
        }],
        directory: {
          folders: [
            {id: '   ', name: '   ', parentId: 'self'},
            {id: 'dup-id', name: '  Construct Alpha  ', parentId: 'root'},
            {id: 'dup-id', name: '', parentId: 'dup-id'},
            {id: 'sub-valid', name: 'Subfolder Beta', parentId: 'dup-id'}
          ],
          preparations: [
            {id: '', name: '   ', folderId: 'dup-id'},
            {id: 'dup-id', name: '  Prep Beta  ', folderId: 'sub-valid', data: {
              runs: [{id: 'r2', name: 'SEC Step', uvs: [{name: 'UV 280', yu: 'mAU', xs: [0, 1, 2], ys: [1, 30, 1]}]}],
              prep: {name: 'Beta Construct'}
            }}
          ],
          files: [
            {id: '', name: '', folderId: 'sub-valid', size: 128, dataUrl: 'data:text/plain;base64,aGVsbG8='},
            {id: 'dup-id', name: '  notes.txt  ', folderId: 'missing', size: 5, dataUrl: 'data:text/plain;base64,aGVsbG8='}
          ],
          activePrepId: '',
          currentFolderId: 'sub-valid'
        }
      };

      await p.setInputFiles('#projFile', {
        name: 'dedup_dir.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(dupProj))
      });
      await h.wait(1200);

      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 8000}),
        p.click('#projSave')
      ]);
      const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      const d = exported.directory;
      const userFolders = d.folders.filter(f => f.id !== 'root');
      const allIds = [...d.folders.map(f => f.id), ...d.preparations.map(x => x.id), ...d.files.map(f => f.id)];
      const uniqueNonEmptyIds = allIds.every(id => typeof id === 'string' && id.trim().length > 0) && new Set(allIds).size === allIds.length;
      const folderIds = new Set(['root', ...userFolders.map(f => f.id)]);
      const refsValid = userFolders.every(f => folderIds.has(f.parentId) && f.parentId !== f.id) &&
        d.preparations.every(x => folderIds.has(x.folderId)) &&
        d.files.every(f => folderIds.has(f.folderId));
      const alpha = userFolders.find(f => f.name === 'Construct Alpha');
      const beta = userFolders.find(f => f.name === 'Subfolder Beta');
      const prepBeta = d.preparations.find(x => x.name === 'Prep Beta');
      const validPreserved = !!alpha && alpha.id === 'dup-id' && alpha.parentId === 'root' &&
        !!beta && beta.id === 'sub-valid' && beta.parentId === 'dup-id' &&
        !!prepBeta && prepBeta.folderId === 'sub-valid' &&
        prepBeta.data && Array.isArray(prepBeta.data.runs) && prepBeta.data.runs.length === 1 &&
        d.currentFolderId === 'sub-valid';
      const defaultsTrimmed = userFolders.filter(f => f.name === 'Untitled Folder').length === 2 &&
        d.preparations.some(x => x.name === 'Untitled Prep') &&
        d.files.some(f => f.name === 'Untitled File') &&
        d.files.some(f => f.name === 'notes.txt' && f.folderId === 'root');

      T.check(
        'unique-ids-and-valid-hierarchy-preserved',
        uniqueNonEmptyIds && refsValid && validPreserved && defaultsTrimmed && errs.length === 0,
        JSON.stringify({allIds, userFolders, preps: d.preparations.map(x => ({id: x.id, name: x.name, folderId: x.folderId})), files: d.files.map(f => ({id: f.id, name: f.name, folderId: f.folderId})), currentFolderId: d.currentFolderId, errs})
      );
    } finally {
      await close();
    }
  });

  T.done();
})();
