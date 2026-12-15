# Ashen Crowns — character-led world simulation

A standalone game at the repository root, separate from the original Age of Kingdoms campaign.

## Play
Open `index.html` in a modern desktop or mobile browser. No build step or external service is required. Progress and learned weights are stored locally in browser localStorage.

## What is implemented
- A player character with skills, stamina, health, wealth, relationships, reputation, age, role and location.
- Five autonomous realms with rulers, military strength, treasury, food, stability, diplomacy and strategic goals.
- A persistent world clock; kingdom economies, recruitment, instability and diplomatic pressure evolve as time advances.
- Character actions including training, study, work, scouting, travel, service and rest.
- A tactical skirmish with unit strength, morale, cohesion, battlefield phases and an AI-selected command each minute.
- A genuine neural-network tactical policy: fully connected 22-32-9 network, tanh hidden layer, Q-value output, epsilon-greedy action selection, temporal-difference targets, replay memory and gradient back-propagation. The network trains through simulated self-play episodes and persists its learned weights locally.

## Neural network caveats
This is a compact reinforcement-learning prototype, not a pretrained foundation model. The checked-in baseline has been trained and evaluated within the simplified simulator, but that does not guarantee expert tactics or strong play against humans. The current battle model is an abstract tactical skirmish rather than a full animated formation-level battlefield. The world simulation is a playable first slice, not yet hundreds of provinces or a fully persistent multiplayer server.

## Next engineering milestones
1. Generate a larger geographic world with coastlines, rivers, mountains and selectable provinces.
2. Expand construction, resource production, taxation, trade and labour.
3. Expand treaties, diplomacy, court politics, espionage and AI-led negotiations.
4. Add courtship, marriage, children, education, inheritance and succession.
5. Expand independent characters, quests, dynasties and long-term historical simulation.


## Unit-level battlefield AI (latest)

- Six independently simulated units per army, each with its own position, troop strength, morale, cohesion, supply, quality, formation, target and standing order.
- Shared 22-input / 32-hidden / 9-action neural Q-network chooses tactical actions for each unit.
- Actions include advance, hold, left/right flank, focus fire, rally, withdraw, guard flank and reform.
- Player can select friendly units, assign persistent standing orders, click enemy units to set targets, and change formations.
- The AI laboratory trains 2,000 simulated unit-level battles per run, uses replay and TD learning, evaluates the candidate policy against a retained opponent, and stores up to five elite policies.
- Policy weights and training metadata persist in browser local storage. This is a compact reinforcement-learning prototype, not a large language model or a claim of expert human-level tactics. Evaluation is currently against the game's simplified simulator and should not be interpreted as proof of general battlefield competence.

## Spatial battlefield simulation (latest update)

- Units move across a 900 × 440 tactical field and path towards targets; movement speed and combat modifiers vary by terrain zones (open ground, hills, forest and river crossings).
- Formations use moving army-centre anchors and unit slots. Units that drift away lose cohesion; reform orders pull them back into formation. Formation links are drawn on the battlefield.
- Nearby friendly units provide coordination bonuses and reduce morale shock when allies take losses.
- Morale can collapse into a rout. Routing units withdraw from the field, suffer desertion near the map edge, and are prioritised by cavalry for pursuit.
- Flanking manoeuvres reposition units laterally and gain a combat bonus when they reach an enemy's side. Archers have a longer engagement range.
- Reinforcement-learning rewards now include movement progress, damage, cohesion and nearby support, so the network learns manoeuvre decisions before units reach attack range.
- The live battlefield and self-play training use the same spatial phase-resolution engine. Manual player orders and target assignments are respected by the unit simulator.

Latest corrected training run: 5,000 simulated battles against varied fresh baseline opponents, 160,000 gradient updates, and a held-out evaluation over 200 battles across plains, hills, forest and river terrain. The candidate won 67% of those held-out simulations (rates by evaluation block: 72%, 96%, 62%, 38%). This is evidence of improvement within the simplified simulator only, not proof of expert or general tactical competence.


## Living campaign integration (new)

- Ten provincial territories have persistent ownership, fortifications, prosperity and devastation.
- Each realm fields a persistent army made from six unit categories; unit headcounts, experience and morale are retained between engagements.
- Named generals have command ratings, personalities, traits, loyalty and experience. Their abilities influence campaign army power and battlefield unit quality/morale.
- Army wages, food consumption, treasury, supply and readiness are updated each campaign month. Shortages cause morale loss, sickness/desertion; healthy, funded armies recruit replacements.
- Valedorn and Karth begin in an active war. Every two campaign months the AI evaluates both armies, resolves a campaign engagement, records casualties and prisoners, grants veteran experience, and can transfer provincial ownership without player involvement.
- A player-started battlefield uses the current campaign armies and generals; when it ends, surviving field units, casualties, prisoners, veterans, supply, readiness, general experience, war score and province ownership are written back into the campaign.

The autonomous war layer currently resolves a strategic engagement using army power rather than launching a full visible tactical battle for every AI war. Provincial control is represented by ten named provinces on the existing abstract map. Siege/pathfinding, detailed recruitment queues, diplomatic peace negotiations and individual prisoner characters remain future work. The training skirmish is now a campaign engagement, not a disposable sandbox battle.


Campaign-map note: the ten provinces are now drawn as individually labelled map markers coloured by their current owner. A player battle is opened between the active war's actual realm armies and named generals, and the winner's captured prisoners are credited to the victorious field army.


## Campaign geography and military operations (new)

- The ten provinces now form a connected adjacency network with roads and terrain (plains, hills, river, marsh, mountains and forest). Marching armies move province by province along legal routes; enemy territory cannot be used as a free transit route.
- Each army has a home province, current position, destination, route, stance, siege target and independent general decision. Generals choose reachable enemy objectives using fortification strength, prosperity, recruitment value and distance, then advance autonomously.
- Army markers and coloured march routes are drawn on the campaign map. The campaign panel shows each general's current objective, route, location, stance and siege progress.
- Supply lines are checked against a connected chain of friendly provinces from the army's home base. Besiegers can receive supply from an adjacent friendly staging province; losing the home base or cutting the chain causes supply loss, readiness decline and desertion.
- Fortified provinces have garrisons and siege progress. Armies must reach the walls and reduce the garrison before ownership transfers. Enemy field armies contest a siege and trigger a field engagement before the siege can proceed.
- Recruitment centres replenish local garrisons and allow field armies in friendly provinces to recruit from manpower, treasury and food reserves. Roads improve supply recovery; forts and terrain influence siege operations.
- Existing version-1 campaign saves are migrated in place to the new geography fields; existing army headcounts, province ownership, generals and war records are preserved.

This is a first operational layer on a ten-province abstract geography, not yet a large realistic map. The route planner uses a small graph rather than full terrain pathfinding, sieges use a simplified progress/garrison model, and autonomous field engagements remain strategic rather than full visible tactical battles. Manual player-issued march orders, multi-army coordination, naval transport, and detailed siege engines remain future work.


## Player-directed campaign command

The World tab now supports direct command of campaign field armies. Select armies from their command cards or by clicking their map markers, then issue orders to one or several selected armies:

- **March** to a friendly province using the legal province route.
- **Attack province / Begin siege** to select an enemy province as the objective; the army advances through friendly territory and begins a siege on arrival.
- **Defend position** to move to and hold a friendly province.
- **Hold position** to stop the army and cancel its current route.
- **Return to AI control** to let its general resume autonomous strategic decisions.
- **Assign general** to change the commander, subject to realm ownership and one-army-per-general assignment.

Orders are stored on the army and processed during campaign months. Enemy armies remain autonomous and can intercept player-directed forces; sieges still use campaign supply, garrison and fortification rules. Multiple selected armies can receive the same group order. The current world starts with one field army per realm, so multi-army coordination is supported by the command interface but larger same-realm formations require future army-splitting and reinforcement systems.

This is campaign-level command, not a replacement for the separate tactical battlefield interface. Defensive orders currently hold a province rather than constructing fortifications or choosing a detailed battle deployment.


## Stage 1 — Game Master foundation

The original character, campaign, tactical battle and spatial neural-policy systems are retained. The Stage 1 Game Master adds a local natural-language command interpreter, validated action execution, persistent event memory, world/battle status answers, campaign army orders, character/social interactions and clear explanations when a requested system is not implemented yet. It does not pretend unsupported actions happened.

The offline language layer remains an on-device intent model, now including a diplomacy intent. Stage 2 adds an optional server-backed generative Game Master using the OpenAI Responses API. The generative model interprets broad instructions, plans supported actions, creates emergent chronicle events and can use web search for explicit real-world research. The local model remains as an automatic fallback.

Family progression, marriage, children, construction/economy expansion, full diplomacy and expanded geography remain scheduled for their roadmap stages. Stage 1 exposes guidance and safe social interactions without falsely claiming those later systems are already complete.

## Run and test

Open `index.html` in a modern browser. Saves and learned command weights use browser localStorage; the pretrained tactical baseline is checked into `trained-policy.js`. No build step is required. The test harness in `tests/stage1-smoke.js` checks command interpretation and action validation with a mocked character/UI layer and the real campaign/neural engines; it is not a substitute for a full browser playthrough.

The offline command model has 1,551 parameters and is trained for 300 epochs over 49 labelled example phrases on first initialisation. The trained tactical baseline in `trained-policy.js` completed 5,000 simulated training battles and 160,000 gradient updates; it won 67% of 200 held-out simulations against fresh random-initialised baselines across four terrain types. These results apply only to the simplified game simulator.


## Tactical-network correction

A gradient-indexing defect in the original back-propagation code could propagate undefined gradients into part of the hidden layer. The update now uses the selected output neuron's full hidden-weight row, validates every saved weight for shape and finite values, and uses versioned local storage. The repository includes a finite trained baseline in `trained-policy.js`, loaded before the learner initialises. Older invalid local weights are ignored.


Stage 1 smoke test command: `node tests/stage1-smoke.js`.


## Stage 2 — Generative Game Master and emergent events

The Game Master can now optionally use a hosted generative model through a local Node.js server. The server calls the OpenAI Responses API, keeps the API key on the server (never in browser JavaScript), sends a compact save snapshot and recent Game Master memory, and requests a structured plan containing narrative, executable action proposals and emergent events. Explicit real-world research requests enable the Responses API web_search tool and return source links.

The generative model can invent chronicle events and propose small, bounded effects to player gold, renown, named-character trust, and realm wealth, food, stability or relations. These outcomes are checked against the actual save and recorded in the chronicle. This lets the Game Master create new complications and opportunities rather than only repeating fixed responses. Actions still pass through the existing game systems; unsupported construction, full diplomacy, marriage and children are not falsely claimed to have been implemented.

### Enable online generative mode

1. Install Node.js 18.17 or newer.
2. In the repository folder, copy `.env.example` to `.env`.
3. Add your own API key to `OPENAI_API_KEY` and optionally choose `OPENAI_MODEL`.
4. Run `npm start` (or `node server.js`).
5. Open `http://localhost:4173`.

The API key is server-side and `.env` is ignored by Git. An API key and API usage billing are separate from a ChatGPT subscription. Do not publish your key or commit the `.env` file. If the server or provider is unavailable, the game falls back to its local Game Master. The static `index.html` opened directly from disk cannot use online mode; launch the local server instead.

This is generative inference, not training a new foundation model from scratch. The local tactical reinforcement-learning network is separate from the language model. Online model output is treated as a proposal: the game applies only the explicitly supported bounded effects and valid game actions.


## Stage 3 — Game Master connected to live simulation systems

The Game Master now calls the same persistent construction and diplomacy rules used by the campaign save. It does not apply free-form model-generated building or treaty effects.

### Construction and economy
- Available projects: farms, markets, mines, sawmills, forts and castles.
- Every project has a treasury cost, material requirements and a construction duration. The game checks the province, ruling realm, available treasury and stockpiles before accepting it.
- Construction is saved on the province and advances monthly. Completion creates a persistent building and applies its effects.
- Farms improve food production; markets improve prosperity; mines and sawmills add iron and timber to realm stockpiles; forts and castles increase provincial fortification.
- Foreign-province construction is rejected without authority. A rejected order does not spend resources.

### Diplomacy
- The Game Master can negotiate alliances with named realms or send envoys to improve relations.
- The negotiation evaluates actual realm relations, stability, wealth and power. An active war between the parties blocks an immediate alliance and creates a recorded counteroffer.
- Accepted alliances are stored as persistent treaties with mutual-defence and preferential-trade terms. Active alliances gradually improve relations and provide a small monthly prosperity benefit to both realms. Rejections and counteroffers are recorded in diplomatic history and the chronicle.
- Envoys consume player gold and improve the target realm's relation score.

The first economy layer uses a compact realm stockpile and a simple prosperity/production model. It is not yet a complete labour market, supply-chain, taxation or trade simulation. Alliance treaties are stored and influence the diplomatic record, but automatic treaty enforcement, joint wars and detailed trade flows are future expansions.

### Stage 3 tests

Run `node tests/stage3-simulation-smoke.js` and `node tests/stage1-smoke.js`. These cover project validation and completion, monthly production, diplomatic counteroffers and acceptance, treaty persistence, and natural-language Game Master integration. They are automated logic tests, not a full browser end-to-end test.
