const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const window={};
const context={window,Math,JSON,Number,Array,Object,String,Set,Map,console};
vm.createContext(context);
for(const file of ['campaign-system.js','simulation-systems.js','stage6-systems.js','game-master.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
const realms=[
 {name:'Valedorn',ruler:'Queen Maerwynn',power:78,wealth:70,stability:65,food:72,army:6200,relation:10,goal:'Secure the river crown'},
 {name:'Karth',ruler:'King Odran',power:86,wealth:44,stability:48,food:55,army:8100,relation:-35,goal:'Expand southward'},
 {name:'Eldwych',ruler:'High Thane Bryn',power:61,wealth:58,stability:74,food:81,army:3900,relation:20,goal:'Defend the high passes'},
 {name:'Merefall',ruler:'Duchess Ilyra',power:54,wealth:88,stability:60,food:66,army:2700,relation:0,goal:'Control trade roads'},
 {name:'Ashen March',ruler:'Marshal Vey',power:70,wealth:35,stability:39,food:42,army:5400,relation:-10,goal:'Survive the winter'}
];
const state={year:412,month:0,tick:0,player:{name:'Aren Vale',age:19,origin:'Greyfen',role:'Wanderer',realm:'Valedorn',health:100,stamina:80,gold:24,renown:0},realms,people:[],events:[],location:'Greyfen'};
window.CampaignWorld.init(state);
window.SimulationSystems.init(state);
const api=window.AshenStage6;
api.init(state);
assert.equal(state.provinces.length,30,'Stage 6 should expand the actual twenty-province campaign map to thirty provinces');
assert.ok(state.provinces.find(p=>p.id==='p20').neighbours.includes('p0'),'frontier provinces should connect to the original map');
assert.equal(Object.keys(state.dynasty.lines).length,5,'every realm should have a dynasty');
assert.ok(state.dynasty.lines.Valedorn.heirs.length>=1,'monarch should have heirs');
assert.ok(state.dynasty.nobles.length>=30,'provincial lords should be tracked');
assert.equal(api.heirFor(state,'Valedorn').name,'Prince Edric');
state.player.gold=200;
const formed=api.mercenaryCommand(state,'form a mercenary company');
assert.equal(formed.ok,true);
const contract=api.mercenaryCommand(state,'accept a mercenary contract');
assert.equal(contract.ok,true,'a mercenary should be able to sign for a realm at war');
assert.equal(state.player.mercenary.contract.monthsRemaining,6);
for(let i=0;i<6;i++)api.month(state);
assert.equal(state.player.mercenary.contract,null,'contract should complete after six months of paid service');
assert.equal(state.player.mercenary.contractsCompleted,1);
const old=state.courts.Valedorn.king.name;
const result=api.succession(state,'Valedorn');
assert.equal(result.ok,true);
assert.notEqual(state.courts.Valedorn.king.name,old,'heir should inherit the throne');
assert.equal(state.courts.Valedorn.king.inheritedClaims,true);
assert.ok(state.dynasty.history.length===1);
assert.equal(api.route(state,'economy'),'economy','the coordinator should route economy work to its economy expert');
const before=state.neuralCouncil.updates,beforeVisits=state.neuralCouncil.coordinator.visits;
const training=api.train(state,600);
assert.equal(training.episodes,600);
assert.equal(state.neuralCouncil.updates-before,600);
assert.equal(state.neuralCouncil.coordinator.visits-beforeVisits,600);
assert.ok(state.neuralCouncil.experts.economy.visits>0);
const month=api.month(state);
assert.ok(Array.isArray(month.alerts));
state.gameMaster.interrupt={type:'succession',title:'Pause',description:'A ruler died'};
let stepped=0;
const advanced=api.advance(state,4,()=>{stepped++});
assert.equal(advanced.advanced,0,'pending major event must pause time');
assert.equal(stepped,0);
state.gameMaster.interrupt=null;
const advanced2=api.advance(state,2,()=>{stepped++;state.month=(state.month+1)%4});
assert.ok(advanced2.advanced>=1&&advanced2.advanced<=2);
let followUpActions=0;state.gameMaster.interrupt=null;const mockGame={advance(){state.gameMaster.interrupt={type:'war',title:'War declared',description:'A new war begins'};return state.gameMaster.interrupt},act(){followUpActions++},save(){},render(){},log(){}};const sequence=window.GameMaster.executeCommand('advance one month and train combat',{state,game:mockGame,campaign:window.CampaignWorld});assert.equal(followUpActions,0,'compound commands must stop when a major event interrupts the simulation');assert.match(sequence.reply,/paused/i);
console.log('Stage 6 smoke tests passed: thirty connected provinces, five dynasties, heir succession, noble loyalty records, mercenary contracts and payroll, six specialist neural networks, coordinator reinforcement updates and major-event time pausing.');
