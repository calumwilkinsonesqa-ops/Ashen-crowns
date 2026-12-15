const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
(async()=>{
 const server=http.createServer((req,res)=>{
  if(req.method==='POST'&&req.url==='/api/gm'){res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({offline:true,error:'Offline browser smoke test'}));return}
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/favicon.ico'){res.writeHead(204).end();return}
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
  const initial=await page.evaluate(()=>({provinces:AshenGame.getState().provinces.length,realms:AshenGame.getState().realms.length,experts:document.querySelectorAll('#networkContent .realm').length}));
  assert.equal(initial.provinces,30);
  assert.equal(initial.realms,5);
  await page.evaluate(()=>{Math.random=()=>0.99});
  const map=await page.locator('#map').evaluate(el=>({width:el.width,height:el.height,pixels:el.toDataURL().length}));
  assert.ok(map.width>0&&map.height>0&&map.pixels>100000,'geographical map should render actual terrain and province data');
  await page.locator('nav [data-tab="gamemaster"]').click();
  async function send(message){
   await page.locator('#gmInput').fill(message);
   await page.locator('#commandForm button[type=submit]').click();
   await page.waitForFunction(()=>document.querySelector('#gmStatus').innerText.includes('Processed'),null,{timeout:10000});
   assert.ok((await page.locator('#gmMessages').innerText()).includes(message),'chat should retain the player instruction');
  }
  for(let i=0;i<5;i++)await send('Court Sister Elowen');
  await send('Marry Sister Elowen');
  let family=await page.evaluate(()=>AshenGame.getState().family);
  assert.equal(family.spouse.name,'Sister Elowen','chat should execute marriage after sufficient courtship');
  await send('Try for a child');
  await page.locator('#gmInput').fill('This month: improve relations with Karth');
  await page.locator('#commandForm button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#monthOrders')?.innerText.includes('1'));
  let saved=JSON.parse(await page.evaluate(()=>localStorage.getItem('ashen-character-save')));
  assert.equal(saved.orders.pending.length,1,'queued monthly orders should persist to the local save');
  for(let i=0;i<3;i++)await send('Simulate one month');
  const outcome=await page.evaluate(()=>{const s=AshenGame.getState();return {tick:s.tick,pending:s.orders.pending.length,orderStatus:s.orders.history[0]?.status,children:s.family.children.length,heir:s.family.inheritance.heir}});
  assert.ok(outcome.tick>=3,'calendar should advance after queued orders execute');
  assert.equal(outcome.pending,0);
  assert.equal(outcome.orderStatus,'executed','queued orders must execute before the month simulation');
  assert.equal(outcome.children,1,'the household should produce a child after the family order and monthly turns');
  assert.ok(outcome.heir,'the first child should enter the household succession line');
  await page.setViewportSize({width:390,height:844});
  await page.locator('nav [data-tab="gamemaster"]').click();
  const mobile=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,chat:document.querySelector('#gmMessages').getBoundingClientRect().width}));
  assert.ok(mobile.scroll<=mobile.width,'chat-first mobile layout should not overflow horizontally');
  assert.ok(mobile.chat>0,'chat feed should remain visible on mobile');
  await page.locator('nav [data-tab="economy"]').click();
  assert.ok(await page.locator('#trainEconomy').isVisible());
  await page.locator('#trainEconomy').click();
  await page.waitForFunction(()=>AshenGame.getState().aiEconomy.training.episodes===1000,{timeout:10000});
  await page.locator('nav [data-tab="brain"]').click();
  assert.equal(await page.locator('#realmEconomyNetworks .realm').count(),5,'each kingdom should expose its own economic neural network');
  await page.locator('nav [data-tab="dynasty"]').click();
  assert.ok(await page.locator('#playerHousehold').count());
  assert.deepEqual(errors,[],'browser console and page should be free of errors');
  console.log('Browser playtest passed: 8-tab navigation, 30-province map rendering, chat-driven courtship/marriage/childbirth, queued orders processed before the monthly simulation, local-save persistence, economy controls, household display and zero browser errors.');
 }finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(e=>{console.error(e);process.exit(1)});
