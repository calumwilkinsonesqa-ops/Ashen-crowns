const assert = require('node:assert/strict');
global.window = {};
require('../game-master.js');
const { applyGeneratedOutcome } = global.window.GameMaster;
const state = {
  year: 412,
  player: { gold: 10, renown: 2 },
  people: [{ name: 'Tomas Reed', trust: 4 }],
  realms: [{ name: 'Valedorn', wealth: 50, food: 50, stability: 50, relation: 0 }],
  events: []
};
const logged = [];
const game = { log: text => logged.unshift({ year: state.year, text }), save() {}, render() {} };
const env = { state, game };
const result = applyGeneratedOutcome({
  title: 'A travelling merchant arrives',
  description: 'A merchant offers to buy local wool.',
  effects: [
    { type: 'gold', amount: 5 },
    { type: 'renown', amount: 1 },
    { type: 'trust', person: 'Tomas Reed', amount: 2 },
    { type: 'realm', realm: 'Valedorn', field: 'wealth', amount: 3 },
    { type: 'gold', amount: 500 }
  ]
}, env);
assert.equal(result.ok, true);
assert.equal(state.player.gold, 15);
assert.equal(state.player.renown, 3);
assert.equal(state.people[0].trust, 6);
assert.equal(state.realms[0].wealth, 53);
assert.equal(logged.length, 1);
assert.match(logged[0].text, /A travelling merchant arrives/);
applyGeneratedOutcome({ title: 'Unknown visitor', description: 'Someone appears.', effects: [
  { type: 'trust', person: 'Invented Person', amount: 5 },
  { type: 'realm', realm: 'Karth', field: 'wealth', amount: 5 },
  { type: 'gold', amount: 21 }
]}, env);
assert.equal(state.player.gold, 15, 'out-of-range effects must be rejected');
assert.equal(state.people.length, 1, 'unknown people cannot be mutated or silently created');
assert.equal(state.realms.length, 1, 'unknown realms cannot be mutated or silently created');
console.log('Generative outcome smoke tests passed: bounded gold/renown/trust/realm effects, chronicle logging, and rejection of unknown or oversized effects.');
