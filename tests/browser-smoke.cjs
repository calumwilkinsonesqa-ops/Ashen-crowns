const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end('Not found');return}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(data)});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 try{
  const response=await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'networkidle'});
  assert.equal(response.status(),200);
  assert.match(await page.title(),/ASHEN CROWNS/);
  assert.equal(await page.locator('nav [data-tab]').count(),8);
  for(const tab of ['life','world','economy','dynasty','battle','chronicle','brain','gamemaster']){
   await page.locator('nav [data-tab="'+tab+'"]').click();
   assert.match(await page.locator('#'+tab).getAttribute('class'),/active/,tab+' tab should become active');
  }
  const map=await page.locator('#map').evaluate(el=>({width:el.width,height:el.height}));
  assert.ok(map.width>0&&map.height>0,'geographical map canvas should have dimensions');
  const before=await page.locator('#gmMessages .gm-message').count();
  await page.locator('#gmInput').fill('show my status');
  await page.locator('#commandForm button[type=submit]').click();
  await page.waitForFunction(n=>document.querySelectorAll('#gmMessages .gm-message').length>n,before);
  assert.ok(await page.locator('#gmMessages .gm-message').count()>before,'chat should append a Game Master response');
  await page.locator('#gmInput').fill('This month: improve relations with Karth');
  await page.locator('#commandForm button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#monthOrders')?.innerText.includes('1'));
  const queued=JSON.parse(await page.evaluate(()=>localStorage.getItem('ashen-character-save')));
  assert.equal(queued.orders.pending.length,1,'chat should persist queued monthly orders');
  await page.locator('nav [data-tab="economy"]').click();
  assert.ok(await page.locator('#trainEconomy').isVisible());
  await page.locator('nav [data-tab="dynasty"]').click();
  assert.ok(await page.locator('#dynastyContent').count());
  assert.deepEqual(errors,[],'browser console and page should be free of errors');
  console.log('Browser playtest passed: 8-tab navigation, map canvas, local Game Master chat response, queued monthly order persistence, economy controls, dynasty panel; no browser console errors.');
 }finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(e=>{console.error(e);process.exit(1)});
