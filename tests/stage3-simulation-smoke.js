/* Run with: node tests/stage3-simulation-smoke.js */
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const window = {};
const store = Object.create(null);
const localStorage = { getItem: k => store[k] ?? null, setItem: (k,v) => { store[k] = String(v); } };
const context = { window, localStorage, console, Math, JSON, Number, Array, Object, String, Set, Map };
vm.createContext(context);
for (const file of ['simulation-systems.js','game-master.js']) vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
const state = {
 year:412, month:0, tick:1, location:'Greyfen',
 player:{name:'Aren Vale',role:'Wanderer',gold:24,health:100,stamina:80,renown:0},
 realms:[
  {name:'Valedorn',ruler:'Queen Maerwynn',wealth:70,stability:65,food:72,power:78,relation:10},
  {name:'Karth',ruler:'King Odran',wealth:44,stability:48,food:55,power:86,relation:-35},
  {name:'Eldwych',ruler:'High Thane Bryn',wealth:58,stability:74,food:81,power:61,relation:20}
 ],
 people:[], provinces:[
  {id:'p0',name:'Greyfen',owner:'Valedorn',fort:42,prosperity:55,food:70},
  {id:'p3',name:'Redwater',owner:'Karth',fort:52,prosperity:55,food:70}
 ], wars:[{id:'war-1',a:'Valedorn',b:'Karth',active:true}],events:[]
};
window.SimulationSystems.init(state);
const saves=[];
const game={save:()=>saves.push(JSON.stringify(state)),render(){},log(){}};
const env={state,game,campaign:{}};
const run=command=>window.GameMaster.executeCommand(command,env);
const farm=run('Build a farm in Greyfen');
assert.equal(farm.ok,true);
assert.equal(state.provinces[0].construction[0].type,'farm');
assert.equal(state.realms[0].wealth,65.8);
assert.equal(run('build a castle in Redwater').ok,false,'foreign province construction must be denied');
window.SimulationSystems.month(state);
assert.equal(state.provinces[0].construction[0].monthsRemaining,1);
window.SimulationSystems.month(state);
assert.equal(state.provinces[0].buildings[0].type,'farm','completed construction must persist');
assert.ok(state.provinces[0].food>70,'farm must improve food production');
const counter=run('Negotiate an alliance with Karth');
assert.equal(counter.ok,true);
assert.equal(state.diplomacy.offers[0].status,'counteroffer');
assert.equal(state.diplomacy.treaties.length,0,'war must prevent an immediate alliance');
state.wars[0].active=false;
state.realms[2].relation=50;
const alliance=run('Negotiate an alliance with Eldwych');
assert.equal(alliance.ok,true);
assert.equal(state.diplomacy.treaties.length,1);
assert.equal(state.diplomacy.treaties[0].type,'alliance');
assert.equal(state.diplomacy.treaties[0].active,true);
const relationBeforeAllianceTick=state.realms[2].relation;
const wealthBeforeAllianceTick=state.realms[2].wealth;
window.SimulationSystems.month(state);
assert.ok(state.realms[2].relation>relationBeforeAllianceTick,'alliance must improve relations over time');
assert.ok(state.realms[2].wealth>wealthBeforeAllianceTick,'preferential trade must have an economic effect');
assert.ok(saves.length>=3,'Game Master mutations must save the world');
const before=state.realms[2].relation;
state.player.gold=10;
assert.equal(run('Send envoys to improve relations with Eldwych').ok,true);
assert.equal(state.realms[2].relation,before+8,'envoy action should add eight relation points after the alliance tick');
assert.equal(state.player.gold,5);
console.log('Stage 3 smoke tests passed: construction costs/materials, monthly completion and production, foreign ownership rejection, wartime counteroffers, accepted persistent treaties, envoys and Game Master save integration.');
