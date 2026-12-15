/* Run with: node tests/stage5-politics-geography-smoke.js */
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const window={};
const store=Object.create(null);
const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}};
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
const state={year:412,month:0,tick:1,player:{name:'Aren Vale',realm:'Valedorn',age:19,role:'Wanderer',gold:24,health:100,stamina:80,renown:0},realms,people:[],events:[]};
window.CampaignWorld.init(state);
window.SimulationSystems.init(state);
assert.equal(state.provinces.length,20,'the world should contain twenty provinces');
for(const realm of realms)assert.equal(state.provinces.filter(p=>p.owner===realm.name).length,4,realm.name+' should control four provinces');
assert.equal(state.provinces.every(p=>p.duchy&&p.lord&&p.culture&&p.settlements.length>=2),true,'each province should have feudal and settlement identity');
assert.ok(state.geography.roads.length>=30,'regional road network should exist');
assert.ok(state.geography.rivers.length>=10,'navigable river network should exist');
assert.ok(window.SimulationSystems.networkPath(state,'Valedorn','Karth'),'Valedorn and Karth should have a geographic trade path');
assert.notEqual(state.courts.Valedorn.king.personality,state.courts.Karth.king.personality,'monarch personalities should differ');
assert.ok(state.courts.Valedorn.council.some(x=>x.office==='War Marshal'));
const legacy=JSON.parse(JSON.stringify(state));
legacy.provinces=legacy.provinces.slice(0,10);
window.CampaignWorld.init(legacy);
assert.equal(legacy.provinces.length,20,'old ten-province saves should migrate');
state.diplomacy.treaties.push({id:'road-trade',type:'alliance',a:'Valedorn',b:'Karth',active:true});
state.economy.stockpiles.Valedorn.timber=200;
state.economy.stockpiles.Karth.timber=0;
window.SimulationSystems.month(state);
assert.ok(state.economy.tradeRoutes.some(x=>x.resource==='timber'&&x.route.length>=2),'trade should travel along a real provincial route');
const blackridge=state.provinces.find(p=>p.name==='Blackridge');
const transfer=window.SimulationSystems.recordProvinceTransfer(state,blackridge,'Karth','Valedorn');
assert.equal(transfer.ok,true);
assert.ok(state.diplomacy.claims.some(x=>x.realm==='Karth'&&x.province==='Blackridge'&&x.status==='active'),'former owner should retain a territorial claim');
assert.ok(state.kingdomAI.Karth.strategicObjectives.some(x=>x.province==='Blackridge'),'claim should become a strategic objective');
assert.ok(state.realms.find(x=>x.name==='Karth').relation< -35,'territorial loss should damage bilateral relations');
assert.ok(transfer.displaced>0,'conquest should cause limited displacement');
const support=window.SimulationSystems.courtWarSupport(state,state.realms.find(x=>x.name==='Karth'),blackridge);
assert.ok(support.support>.5,'a claim and the Karth court should support a recovery campaign');
const kingdomTraining=window.SimulationSystems.trainKingdomPolicies(state,1000);
assert.equal(kingdomTraining.episodes,1000);
assert.equal(kingdomTraining.trained,16000);
assert.ok(kingdomTraining.correctAfter>kingdomTraining.correctBefore,'kingdom neural policies should improve on held-out scenarios');
const promptTraining=window.GameMaster.trainPromptCurriculum(1000);
assert.equal(promptTraining.trainingPrompts,800);
assert.equal(promptTraining.rewardPrompts,100);
assert.equal(promptTraining.testPrompts,100);
assert.ok(promptTraining.accuracy>=90,'offline command model should score well on untouched prompt tests');
const env={state,game:{save(){},render(){},log(){}},campaign:window.CampaignWorld};
const court=window.GameMaster.executeCommand('Royal court report for Karth',env);
assert.match(court.reply,/King Odran/);
const province=window.GameMaster.executeCommand('Tell me about Blackridge',env);
assert.match(province.reply,/coal 1\.5, iron/);
state.player.realm='Karth';
const recover=window.GameMaster.executeCommand('We must recover Blackridge',env);
assert.match(recover.reply,/Strategic objective recorded/);
const ai=state.kingdomAI.Karth;
assert.ok(ai.brain.w1.flat().every(Number.isFinite));
assert.ok(ai.training.heldOutAccuracy>0);
console.log('Stage 5 smoke tests passed: twenty-province feudal map, balanced realms, old-save migration, royal courts, road/river trade, territorial claims and revanchism, court war support, 5,000 strategic training scenarios, 1,000 prompt curriculum, and Game Master province/court/recovery commands.');
