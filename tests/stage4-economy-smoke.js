/* Run with: node tests/stage4-economy-smoke.js */
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const window={};
const localStore=Object.create(null);
const localStorage={getItem:k=>localStore[k]??null,setItem:(k,v)=>{localStore[k]=String(v)}};
const context={window,localStorage,console,Math,JSON,Number,Array,Object,String,Set,Map};
vm.createContext(context);
for(const file of ['campaign-system.js','simulation-systems.js','game-master.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
const realms=[
{name:'Valedorn',ruler:'Queen Maerwynn',power:78,wealth:70,stability:65,food:72,army:6200,relation:10,goal:'Secure the river crown'},
{name:'Karth',ruler:'King Odran',power:86,wealth:44,stability:48,food:55,army:8100,relation:-35,goal:'Expand southward'},
{name:'Eldwych',ruler:'High Thane Bryn',power:61,wealth:58,stability:74,food:81,army:3900,relation:20,goal:'Defend the high passes'},
{name:'Merefall',ruler:'Duchess Ilyra',power:54,wealth:88,stability:60,food:66,army:2700,relation:0,goal:'Control trade roads'},
{name:'Ashen March',ruler:'Marshal Vey',power:70,wealth:35,stability:39,food:42,army:5400,relation:-10,goal:'Survive the winter'}
];
const provinces=[
{id:'p0',name:'Greyfen',owner:'Valedorn',fort:42,prosperity:55,food:70,neighbours:['p1','p2']},
{id:'p1',name:'Kingsreach',owner:'Valedorn',fort:55,prosperity:55,food:70,neighbours:['p0','p2']},
{id:'p2',name:'Riverwatch',owner:'Valedorn',fort:48,prosperity:55,food:70,neighbours:['p0','p1','p3']},
{id:'p3',name:'Redwater',owner:'Karth',fort:52,prosperity:55,food:70,neighbours:['p2']},
{id:'p4',name:'Dunmarsh',owner:'Karth',fort:40,prosperity:55,food:70,neighbours:[]},
{id:'p5',name:'Blackridge',owner:'Karth',fort:45,prosperity:55,food:70,neighbours:[]},
{id:'p6',name:'Highpass',owner:'Eldwych',fort:50,prosperity:55,food:70,neighbours:[]},
{id:'p7',name:'Stonehame',owner:'Eldwych',fort:38,prosperity:55,food:70,neighbours:[]},
{id:'p8',name:'Mereport',owner:'Merefall',fort:54,prosperity:55,food:70,neighbours:[]},
{id:'p9',name:'Ashenford',owner:'Ashen March',fort:43,prosperity:55,food:70,neighbours:[]}
];
const state={year:412,month:0,tick:0,player:{name:'Aren Vale',age:19,role:'Wanderer',gold:24,health:100,stamina:80,renown:0},realms,provinces,armies:[],wars:[{id:'war-1',a:'Valedorn',b:'Karth',active:true}],events:[]};
window.SimulationSystems.init(state);
assert.notDeepEqual(state.provinces[0].deposits,state.provinces[3].deposits,'provinces must have distinct natural deposits');
assert.ok(state.provinces.find(p=>p.name==='Blackridge').deposits.coal>0);
assert.ok(state.provinces.find(p=>p.name==='Redwater').deposits.gold>0);
assert.ok(state.provinces.find(p=>p.name==='Kingsreach').fertility>state.provinces.find(p=>p.name==='Blackridge').fertility);
assert.equal(state.kingdomAI.Valedorn.brain.w1.length,8);
assert.notDeepEqual(state.kingdomAI.Valedorn.brain.w1,state.kingdomAI.Karth.brain.w1,'each kingdom must have its own neural network');
const env={state,game:{save(){},render(){},log(){}},campaign:{}};
assert.equal(window.GameMaster.classify('I want to make Greyfen the richest settlement in the northern kingdoms').intent,'economy');
const plan=window.GameMaster.executeCommand('I want to make Greyfen the richest settlement in the northern kingdoms',env);
assert.equal(plan.ok,true);
assert.equal(state.kingdomAI.Valedorn.plan.province,'Greyfen');
state.tick=2;
window.SimulationSystems.month(state);
assert.ok(state.provinces[0].construction.length>0,'economic plan should begin real construction');
for(let i=0;i<5;i++){state.tick+=2;window.SimulationSystems.month(state)}
assert.ok(state.kingdomAI.Valedorn.brain.decisions>=3);
assert.ok(state.kingdomAI.Karth.brain.decisions>=3);
assert.ok(state.economy.monthly.Valedorn.production.grain>0);
assert.ok(state.economy.prices.Valedorn.grain>0);
assert.ok(state.economy.ledger.length>0);
state.diplomacy.treaties.push({id:'trade-test',type:'alliance',a:'Valedorn',b:'Karth',active:true});
state.economy.stockpiles.Valedorn.timber=200;
state.economy.stockpiles.Karth.timber=0;
window.SimulationSystems.month(state);
assert.ok(state.economy.tradeRoutes.some(x=>x.resource==='timber'),'allied kingdoms should physically trade surplus resources');
const industrial=state.provinces.find(p=>p.name==='Riverwatch');
state.economy.stockpiles.Valedorn.timber=200;state.economy.stockpiles.Valedorn.stone=200;state.economy.stockpiles.Valedorn.iron=200;state.economy.stockpiles.Valedorn.coal=200;
const smelter=window.SimulationSystems.build(state,'smelter','Riverwatch');
assert.equal(smelter.ok,true);
for(let i=0;i<7;i++)window.SimulationSystems.month(state);
assert.ok(industrial.buildings.some(x=>x.type==='smelter'),'industrial construction should complete');
assert.ok(state.economy.stockpiles.Valedorn.steel>0,'smelter should convert coal and iron into steel');
const famine=state.provinces.find(p=>p.name==='Greyfen');
famine.population=500000;famine.fertility=0;famine.deposits={};famine.food=0;famine.buildings=[];state.economy.stockpiles.Valedorn.grain=0;
window.SimulationSystems.triggerShock(state,'drought',1,4,'Greyfen');
const before=famine.population;
window.SimulationSystems.month(state);
assert.ok(famine.population<before,'the simulation, not the narrator, should calculate famine deaths');
assert.ok(state.events.some(x=>x.text.includes('Food shortage in Greyfen')));
const report=window.SimulationSystems.economicReport(state,'Valedorn');
assert.equal(report.ok,true);
const discovery=window.GameMaster.applyGeneratedOutcome({title:'Prospectors report a find',description:'A new coal seam is found.',effects:[{type:'discovery',resource:'coal',province:'Greyfen',severity:.5}],},env);
assert.equal(discovery.ok,true);
assert.ok(famine.deposits.coal>=.5,'generative resource discoveries must become real deposits');
const blight=window.GameMaster.applyGeneratedOutcome({title:'Crop blight',description:'A blight spreads through the fields.',effects:[{type:'harvest',event:'blight',province:'Greyfen',severity:.8,duration:4}]},env);
assert.equal(blight.ok,true);
assert.ok(state.economy.shocks.some(x=>x.type==='blight'),'generative harvest events must enter the simulation queue');
const strategicWorld={year:412,month:0,tick:1,player:{realm:'Valedorn'},realms:JSON.parse(JSON.stringify(realms))};
window.CampaignWorld.init(strategicWorld);
window.SimulationSystems.init(strategicWorld);
window.CampaignWorld.month(strategicWorld);
assert.equal(strategicWorld.armies.find(a=>a.realm==='Valedorn').destination,'p3','Valedorn should target resource-rich Redwater');
assert.equal(strategicWorld.armies.find(a=>a.realm==='Karth').destination,'p2','Karth should target coal-and-iron-rich Riverwatch');
console.log('Stage 4 smoke tests passed: distinct provincial deposits, independent neural councils, economic plans, real construction, monthly production, commodity prices, physical trade, coal/iron processing, and simulated drought mortality.');
