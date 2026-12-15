const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const window={},store={};
const context={window,localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=String(v)},Math,JSON,Number,Array,Object,String,Set,Map,console};
vm.createContext(context);
for(const file of ['campaign-system.js','simulation-systems.js','stage6-systems.js','stage7-systems.js','game-master.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
const realms=[
 {name:'Valedorn',ruler:'Queen Maerwynn',power:100,wealth:90,stability:75,food:75,army:6200,relation:0,goal:'Secure the river crown'},
 {name:'Karth',ruler:'King Odran',power:70,wealth:80,stability:72,food:70,army:8100,relation:-85,goal:'Expand southward'},
 {name:'Eldwych',ruler:'High Thane Bryn',power:61,wealth:80,stability:74,food:81,army:3900,relation:20,goal:'Defend the high passes'},
 {name:'Merefall',ruler:'Duchess Ilyra',power:54,wealth:88,stability:60,food:66,army:2700,relation:0,goal:'Control trade roads'},
 {name:'Ashen March',ruler:'Marshal Vey',power:70,wealth:75,stability:69,food:62,army:5400,relation:-10,goal:'Survive the winter'}
];
const state={year:412,month:0,tick:10,player:{name:'Aren Vale',age:19,origin:'Greyfen',role:'Wanderer',realm:'Valedorn',health:100,stamina:80,gold:100,renown:12},realms,people:[{name:'Tomas Reed',role:'Veteran sellsword',skill:75,trust:10,place:'Greyfen',age:34},{name:'Sister Elowen',role:'Healer and scholar',skill:62,trust:5,place:'Greyfen',age:22},{name:'Lord Caedmon',role:'Disgraced noble',skill:55,trust:12,place:'Valedorn',age:31}],events:[],location:'Greyfen'};
window.CampaignWorld.init(state);
window.SimulationSystems.init(state);
state.economy.stockpiles.Valedorn.timber=100;state.economy.stockpiles.Valedorn.stone=100;state.economy.stockpiles.Valedorn.grain=100;
window.AshenStage6.init(state);
window.AshenStage7.init(state);
const gm=window.GameMaster;
const env={state,game:{getState:()=>state,save:()=>{},render:()=>{},log:()=>{},advance:()=>null},campaign:window.CampaignWorld};
const queued=gm.executeCommand('This month: build a farm in Greyfen and send envoys to Karth',env);
assert.equal(queued.intent,'queue');
assert.equal(queued.count,2);
assert.equal(state.orders.pending.length,2);
const processed=window.AshenStage7.processQueuedOrders(state,command=>gm.executeCommand(command,{...env,isQueued:true}));
assert.equal(processed.processed,2);
assert.equal(state.orders.pending.length,0);
assert.equal(state.orders.history.filter(x=>x.status==='executed').length,2);
assert.ok(state.provinces.find(p=>p.name==='Greyfen').construction.length>0,'queued construction should execute before the month simulation');
state.tick++;
window.CampaignWorld.month(state);
window.SimulationSystems.month(state);
window.AshenStage6.month(state);
const monthly=window.AshenStage7.month(state);
state.month=(state.month+1)%4;
assert.ok(monthly.economy.length===5,'each kingdom should make a monthly economic decision');
assert.ok(state.realms.every(r=>state.aiEconomy.brains[r.name].visits>0),'each kingdom economic network should learn from monthly outcomes');
const training=window.AshenStage7.trainEconomy(state,200);
assert.equal(training.episodes,200);
assert.equal(training.updates,4000,'five kingdoms should each receive 800 economic network weight updates');
assert.ok(state.realms.every(r=>state.aiEconomy.brains[r.name].visits>=1));
assert.ok(Number.isFinite(training.after));
const family=window.AshenStage7.familyCommand;
for(let i=0;i<5;i++)family(state,'court Sister Elowen');
const marriage=family(state,'marry Sister Elowen');
assert.equal(marriage.ok,true,marriage.reply);
assert.equal(state.family.spouse.name,'Sister Elowen');
const childStart=family(state,'try for a child');
assert.equal(childStart.ok,true);
for(let i=0;i<3;i++){state.tick++;window.AshenStage7.month(state);state.month=(state.month+1)%4}
assert.equal(state.family.children.length,1,'a child should be born after the household starts a family');
assert.equal(state.family.inheritance.heir,state.family.children[0].name);
const line=state.dynasty.lines.Eldwych;
line.dispute={current:line.heirs[0].name,challenger:line.heirs[1].name,status:'open'};
const claimant=line.dispute.challenger;
const nobleLoyaltyBefore=state.dynasty.nobles.filter(n=>n.realm==='Eldwych').reduce((sum,n)=>sum+n.loyalty,0);
const dispute=window.AshenStage7.resolveDispute(state,'Eldwych',claimant);
assert.equal(dispute.ok,true);
assert.equal(state.courts.Eldwych.king.name,claimant);
assert.equal(line.dispute,null);
assert.ok(state.dynasty.nobles.filter(n=>n.realm==='Eldwych').reduce((sum,n)=>sum+n.loyalty,0)<nobleLoyaltyBefore,'a contested succession should have real consequences for noble loyalty');
const highPair='Eldwych::Merefall';
state.diplomacy.treaties=state.diplomacy.treaties.filter(t=>!([t.a,t.b].includes('Eldwych')&&[t.a,t.b].includes('Merefall')));
state.diplomacy.relations[highPair]=78;
state.tick=30;
window.AshenStage7.month(state);
assert.ok(state.diplomacy.treaties.some(t=>t.type==='non-aggression'&&[t.a,t.b].includes('Eldwych')&&[t.a,t.b].includes('Merefall')),'friendly independent kingdoms should negotiate non-aggression pacts');
const adjacent=state.provinces.find(p=>p.owner==='Valedorn'&&(p.neighbours||[]).some(id=>state.provinces.some(q=>q.id===id&&q.owner==='Karth')));
if(adjacent){
 state.wars=[];state.diplomacy.claims.push({realm:'Valedorn',targetRealm:'Karth',province:'Karth borderlands',provinceId:state.provinces.find(p=>p.owner==='Karth'&&(p.neighbours||[]).includes(adjacent.id))?.id,strength:80,grievance:85,status:'active'});
 state.realms.find(r=>r.name==='Karth').relation=-85;
 state.aiDiplomacy.lastPairs['Karth::Valedorn']=0;
 state.tick=60;
 window.AshenStage7.month(state);
 assert.ok(state.wars.some(x=>x.active&&[x.a,x.b].includes('Valedorn')&&[x.a,x.b].includes('Karth')),'AI should be capable of declaring a conditional border war');
 assert.equal(state.gameMaster.interrupt.type,'war','a new AI war should pause the campaign for player response');
 const newWar=state.wars.find(x=>x.active&&[x.a,x.b].includes('Valedorn')&&[x.a,x.b].includes('Karth'));
 const mobilised=state.armies.find(a=>a.realm===newWar.a);
 assert.equal(mobilised.orderType,'attack','the war council should issue a real campaign attack order');
}
const rejectedTimeOrder=window.AshenStage7.queueOrder(state,'simulate one month');
assert.equal(rejectedTimeOrder.ok,false,'monthly time advancement must not recursively queue itself');
const royalSuccession=window.AshenStage6.succession(state,'Merefall','integration test');
assert.equal(royalSuccession.ok,true);
window.AshenStage7.month(state);
assert.ok(state.dynasty.lines.Merefall.heirs.filter(h=>h.alive!==false).length>=2,'a new generation of heirs should be generated after succession');
assert.ok(state.aiDiplomacy.decisions.length>0);
console.log('Stage 7 integration tests passed: queued player orders execute before monthly simulation; family courtship, marriage, children and household succession; royal succession disputes; five independent economic neural policies with training and live reward updates; independent diplomacy and conditional AI warfare.');
