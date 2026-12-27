const {test}=require('node:test');
const assert=require('node:assert/strict');
const {checkUpdate}=require('../src/update.cjs');
const check=value=>checkUpdate('1.9.9',async()=>Response.json({version:value}));
test('Only a strictly newer stable desktop release can show the banner',async()=>{
 for(const value of ['2.0.0','1.10.0','1.9.10'])assert.equal(await check(value),value);
 for(const value of ['0.11.20','1.8.20','1.9.9','2.0.0-beta.1','2.1','01.0.0','2.0.0/foo','https://invalid','2.3.4\n',null,[],{}])
  assert.equal(await check(value),null);
});
test('One fixed public request, offline and bad data silently leave the splash alone',async()=>{
 let options;
 const result=await checkUpdate('1.0.0',async(url,init)=>{
  options={url,...init};
  return Response.json({version:'1.0.1',url:'https://invalid'});
 });
 assert.equal(result,'1.0.1');
 assert.equal(options.url,'https://drlechk.github.io/smartrosary-desktop-app/latest.json');
 assert.equal(options.credentials,'omit');
 assert.equal(options.redirect,'error');
 assert.ok(options.signal instanceof AbortSignal);
 for(const request of [async()=>{throw Error('offline')},async()=>new Response('bad'),async()=>Response.json({version:'2.0.0'},{status:503})])
   assert.equal(await checkUpdate('1.0.0',request),null);
});
