/* Run with: node tests/stage1-smoke.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const root = require('node:path').join(__dirname, '..');
const read = name => fs.readFileSync(nodePath(name), 'utf8');
const nodePath = name => require('node:path').join(root, name);
const store = Object.create(null);
const localStorage = {
  getItem: key => store[key] ?? null,
  setItem: (key, value) => { store[key] = String(value); },
  removeItem: key => { delete store[key]; }
};
const window = {};
const context = { window, localStorage, console, Math, JSON, Number, Array, Object, String, Set, Map };
vm.createContext(context);
vm.runInContext(read('trained-policy.js'), context);
vm.runInContext(read('neural-ai.js'), context);
vm.runInContext(read('campaign-system.js'), context);
vm.runInContext(read('simulation-systems.js'), context);
vm.runInContext(read('game-master.js'), context);

const learner = new window.NeuralTactics.TacticalLearner();
const weights = learner.net.export();
assert.equal(weights.w1.length, 32);
assert.equal(weights.w1.every(row => row.length === 22 && row.every(Number.isFinite)), true);
assert.equal(weights.w2.length, 9);
assert.equal(weights.w2.every(row => row.length === 32 && row.every(Number.isFinite)), true);
assert.equal(learner.net.forward(Array(22).fill(0.25)).q.length, 9);

const state = {
  year: 412, month: 0, tick: 0, location: 'Greyfen',
  situation: 'A border village hears rumours of war.',
  player: { name: 'Aren Vale', age: 19, role: 'Wanderer', gold: 24, health: 100, stamina: 80, relationships: 0 },
  realms: [
    { name: 'Valedorn', wealth: 70, food: 72, stability: 65, army: 6200 },
    { name: 'Karth', wealth: 44, food: 55, stability: 48, army: 8100 },
    { name: 'Eldwych', wealth: 58, food: 81, stability: 74, army: 3900 },
    { name: 'Merefall', wealth: 88, food: 66, stability: 60, army: 2700 },
    { name: 'Ashen March', wealth: 35, food: 42, stability: 39, army: 5400 }
  ],
  people: [
    { name: 'Tomas Reed', role: 'Veteran sellsword', trust: 10, skill: 75, place: 'Greyfen' },
    { name: 'Sister Elowen', role: 'Healer and scholar', trust: 5, skill: 62, place: 'Greyfen' },
    { name: 'Lord Caedmon', role: 'Disgraced noble', trust: -5, skill: 55, place: 'Valedorn' }
  ],
  events: []
};
window.CampaignWorld.init(state);
window.SimulationSystems.init(state);
let battle = null;
let advanced = 0;
const game = {
  getState: () => state, save() {}, render() {}, log() {},
  advance() { advanced++; state.month = (state.month + 1) % 4; },
  act(action) {
    if (action === 'travel') state.location = 'Valedorn';
    if (action === 'service' && state.location === 'Valedorn') state.player.role = 'Royal Scout';
    if (action === 'rest') state.player.stamina = 100;
  },
  startBattle() {
    battle = { phase: 0, done: false, attacker: 'Valedorn', defender: 'Karth', terrain: 'hills',
      a: [{ count: 100 }], e: [{ count: 90 }] };
  },
  advanceBattle() { battle.phase++; if (battle.phase >= 3) { battle.done = true; state.gameMaster.lastBattle = 'Valedorn wins.'; } },
  getBattle: () => battle
};
const env = { state, game, campaign: window.CampaignWorld };
const run = text => window.GameMaster.executeCommand(text, env);

assert.equal(run('show my status').intent, 'status');
assert.equal(run('travel to Valedorn').ok, true);
assert.equal(state.location, 'Valedorn');
run('advance three months');
assert.equal(advanced, 3);
assert.equal(run('attack Redwater').ok, true);
assert.equal(run('attack Greyfen').ok, false, 'friendly provinces must reject attack orders');
run('talk to Elowen');
assert.equal(state.people[1].trust, 8);
run('give Elowen a gift');
assert.equal(state.people[1].trust, 13);
assert.equal(state.player.gold, 19);
const trustBeforeUnknownGift = state.people[0].trust;
const goldBeforeUnknownGift = state.player.gold;
assert.match(run('give my wife a gift').reply, /Name the person/);
assert.equal(state.people[0].trust, trustBeforeUnknownGift, 'unknown recipients must not silently default to the first NPC');
assert.equal(state.player.gold, goldBeforeUnknownGift, 'unknown recipients must not spend gold');
assert.equal(run('build a castle in Greyfen').ok, true, 'construction should execute through the Stage 3 simulation');
assert.equal(state.provinces.find(p => p.name === 'Greyfen').construction[0].type, 'castle');
assert.match(run('how do I get married and have children').reply, /Stage 6/);
run('start a battle');
assert.ok(battle);
assert.match(run('battle report').reply, /Battle minute/);
run('run the battle');
assert.equal(battle.done, true);
const sequence = run('travel to Valedorn and seek royal service');
assert.equal(sequence.intent, 'compound');
assert.equal(state.player.role, 'Royal Scout');
const firstTrain = window.GameMaster.trainCommandModel();
const secondTrain = window.GameMaster.trainCommandModel();
assert.equal(firstTrain.epochs, 300);
assert.equal(secondTrain.epochs, 300, 'boot-time training must not repeatedly reset or overfit the command model');
console.log('Stage 1 smoke tests passed: trained policy integrity, status, travel, time, legal/illegal campaign orders, relationships, gifts, future-stage guardrails, battle reporting, compound instructions and model persistence.');
