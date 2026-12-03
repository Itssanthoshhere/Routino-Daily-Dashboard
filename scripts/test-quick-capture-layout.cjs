const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const cache={};function load(file){if(cache[file])return cache[file].exports;const m={exports:{}};cache[file]=m;new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(name=>name.startsWith('@/')?load(name.slice(2)+'.ts'):require(name),m,m.exports);return m.exports;}
const {defaultQuickCapture,validQuickCapturePreference,quickCapturePreference,visibleQuickCaptureActions,reorderQuickCapture,guestQuickCaptureRecords}=load('lib/quickCapturePreferences.ts');
const {validWorkspacePreference}=load('lib/workspacePreferences.ts');
const {workspaceValidationError}=load('lib/workspaceValidation.ts');
const before=JSON.stringify(defaultQuickCapture);
assert(validQuickCapturePreference(defaultQuickCapture));assert(validWorkspacePreference(defaultQuickCapture));
assert.equal(workspaceValidationError({workspacePreferences:[defaultQuickCapture]}),null);
const order=reorderQuickCapture(defaultQuickCapture.order,'note',-1);
assert.deepEqual(order,['note','task','scratchpad','focus','link']);assert.equal(JSON.stringify(defaultQuickCapture),before);
const chosen={id:'quick-capture',order,hidden:['task','scratchpad']};
assert.deepEqual(visibleQuickCaptureActions(chosen),['note','focus','link']);
assert.strictEqual(quickCapturePreference([{id:'display'},chosen]),chosen);
assert.strictEqual(quickCapturePreference([]),defaultQuickCapture);
assert.strictEqual(quickCapturePreference([{id:'quick-capture',order:['bad'],hidden:[]}]),defaultQuickCapture);
for(const value of [{...chosen,hidden:['task','note','scratchpad','focus','link']},{...chosen,order:['note','note','task','focus']},{...chosen,order:['note']},{...chosen,hidden:['unknown']},{...chosen,hidden:['task','task']},{...chosen,order:'task'},null])assert(!validQuickCapturePreference(value));
assert.strictEqual(reorderQuickCapture(order,'note',-1),order);assert.strictEqual(reorderQuickCapture(order,'link',1),order);
assert(validQuickCapturePreference({...chosen,hidden:['task','note','scratchpad']}),'focus-only layout is supported');
assert.deepEqual(guestQuickCaptureRecords(JSON.stringify([{id:'display',textSize:'large'}, {...chosen, extra:'discard'}])),[chosen]);
assert.deepEqual(guestQuickCaptureRecords('bad'),[]);
assert.deepEqual(guestQuickCaptureRecords('{}'),[]);
console.log('Passed: layout defaults, immutable ordering, visibility, at-least-one action, duplicate/unknown rejection and shared workspace-sync validation.');

const legacy={id:'quick-capture',order:['note','task','focus','scratchpad'],hidden:['scratchpad']};
assert(validQuickCapturePreference(legacy));
assert.deepEqual(quickCapturePreference([legacy]),{...legacy,order:[...legacy.order,'link']});
assert.deepEqual(legacy.order,['note','task','focus','scratchpad']);
const {savedLinkUrl,savedLinkKey,duplicateSavedLink}=load('lib/savedLinks.ts');
assert.equal(savedLinkUrl('javascript:alert(1)'),null);
assert.equal(savedLinkUrl('https://user:password@example.test'),null);
assert.equal(savedLinkKey('https://www.instagram.com/reel/example/?igsh=abc&utm_source=share'),'https://www.instagram.com/reel/example');
assert(duplicateSavedLink([{id:'keep',url:'https://www.instagram.com/reel/example/'}],'https://www.instagram.com/reel/example/?igsh=xyz'));
console.log('Passed: legacy layout preserves ordering/visibility, safe URLs and shared-link duplicate detection.');

const {savedLinkPlatform}=load('lib/savedLinks.ts');
for (const [url,platform] of [['https://m.youtube.com/shorts/demo','YouTube'],['https://youtu.be/demo','YouTube'],['https://www.instagram.com/reel/demo','Instagram'],['https://www.linkedin.com/posts/demo','LinkedIn'],['https://lnkd.in/demo','LinkedIn'],['https://github.com/example/repo','GitHub'],['https://gist.github.com/example/demo','GitHub'],['https://github.com.evil.test/repo','Other links'],['https://example.test/youtube.com','Other links'],['javascript:alert(1)','Other links']]) assert.equal(savedLinkPlatform(url),platform);
console.log('Passed: platform hostnames, subdomains, short links and lookalike rejection.');
const {searchWorkspace}=load('lib/workspaceSearch.ts');
const searchable={id:'saved-search',title:'Recipe idea',subtitle:'Try this weekend',url:'https://instagram.com/reel/example',available:true,iconName:'link',readLater:true,readingTags:['cooking']};
for(const query of ['recipe','weekend','cooking','instagram.com'])assert.equal(searchWorkspace(query,[],[],[],undefined,[searchable])[0].id,searchable.id);
assert.equal(searchWorkspace('recipe',[],[],[],undefined,[{...searchable,available:false}]).length,0);
console.log('Passed: saved-link global title, note, tag and URL search.');

const {previewSavedLinkImport}=load('lib/savedLinks.ts');
const imported=previewSavedLinkImport('Message: https://instagram.com/reel/new/?igsh=a https://instagram.com/reel/new/?igsh=b https://example.test/a. javascript:alert(1)',[]);
assert.equal(imported.length,3);assert.equal(imported[1].duplicate,true);assert.equal(imported[2].url,'https://example.test/a');
assert.equal(previewSavedLinkImport('https://example.test/a',[{url:'https://example.test/a'}])[0].duplicate,true);
assert.equal(previewSavedLinkImport(Array(110).fill('https://example.test').join(' '),[]).length,100);
console.log('Passed: bulk import extraction, repeated and existing duplicate detection, and bounded preview.');

const {compareSavedLinks}=load('lib/savedLinks.ts');
const dated=[{id:'legacy'},{id:'old',savedAt:10},{id:'new',savedAt:20},{id:'pin',pinned:true,savedAt:1}];
assert.deepEqual([...dated].sort((a,b)=>compareSavedLinks(a,b,'newest')).map(x=>x.id),['pin','new','old','legacy']);
assert.deepEqual([...dated].sort((a,b)=>compareSavedLinks(a,b,'oldest')).map(x=>x.id),['pin','old','new','legacy']);
assert.equal(dated[0].savedAt,undefined);
console.log('Passed: date sorting, pinned priority and undated legacy preservation.');
