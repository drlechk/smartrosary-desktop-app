const {test}=require('node:test');
const assert=require('node:assert/strict');
test('Pages selects complete published releases, with separate downloads and all screenshots',async()=>{
 const {releases,render,repo,suffixes,latestRelease}=await import('../site/build.mjs');
 const create=v=>({tag_name:'v'+v,published_at:'2026-12-27T18:00:00Z',assets:[...suffixes.map(end=>'SmartRosary-'+v+'-'+end),'SHA256SUMS.txt'].map(name=>({name,size:1,browser_download_url:repo+'/releases/download/v'+v+'/'+name}))});
 const history=releases([[create('0.1.9'),{...create('0.2.0'),draft:true}],[create('0.1.10'),{...create('0.2.1'),prerelease:true},{...create('0.1.11'),assets:[]}]]);
 assert.equal(history.length,3);
 assert.equal(latestRelease(history).tag,'v0.1.10');
 assert.equal(latestRelease([]),undefined);
 for(const lang of ['de','en','fr','es','pt','pl']){
  const html=render(lang,history,new Date());
  const base='https://drlechk.github.io/smartrosary-desktop-app/';
  assert.ok(html.includes('rel="canonical" href="'+base+lang+'.html"'));
  for(const other of ['de','en','fr','es','pt','pl']){
   assert.ok(html.includes('hreflang="'+other+'" href="'+base+other+'.html"'));
  }
  assert.ok(html.includes('hreflang="x-default" href="'+base+'"'));
  assert.equal(html.split('/download/v0.1.10/').length,6);
  assert.ok(html.includes('href="https://drlechk.github.io/smartrosary-howto/howto/dashboard-'+lang+'.html"'));
  assert.ok(html.includes('<option value="v0.1.10" selected>'));
  assert.ok(html.includes('<li id="v0.1.9" hidden>'));
  assert.ok(html.includes('<li id="v0.1.11" hidden>'));
  assert.equal((html.match(/<li id="v[^"]+">/g)||[]).length,1);
  assert.equal(html.split('/download/v0.1.9/').length,6);
  assert.ok(!html.includes('/download/v0.1.11/'));
  assert.doesNotMatch(html,/\/releases(?!\/download\/)/);
  assert.doesNotMatch(render(lang,[],new Date()),/\/releases/);
  assert.ok(!render(lang,[],new Date()).includes('/download/'));
  assert.equal(html.match(/<details>/g).length,3);
  assert.match(html,/chmod \+x SmartRosary-0\.1\.10-linux-x86_64.AppImage/);
  assert.equal(html.match(/class="shot"/g).length,6);
  assert.ok(html.indexOf('id="history"')>html.indexOf('id="screens"'));
  assert.ok(!html.includes('<nav>'));
  for(const name of ['windows','apple','linux'])assert.ok(html.includes('icons/'+name+'.svg'));
  if(lang==='de')assert.match(html,/Weitere Informationen.*Trotzdem ausführen/);
  for(const mode of ['light','dark'])for(const page of ['avg','installer','overview','intentions','settings','wp']){
    assert.ok(require('node:fs').statSync('site/screens/'+lang+'-'+mode+'-'+page+'.webp').size>1000);
  }
 }
});
