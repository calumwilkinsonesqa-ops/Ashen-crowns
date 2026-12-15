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
1. Expand the twenty-province map into a much larger world with coastlines, mountain ranges and regional geography.
2. Add deeper provincial government, population migration, settlement growth and economic supply chains.
3. Add succession, changing monarchs, dynastic rivalries, marriages and inheritance.
4. Expand treaty enforcement, joint wars, naval transport and more advanced strategic learning.
5. Add independent characters, quests and a long-term historical chronicle.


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

- Twenty provincial territories have persistent ownership, fortifications, prosperity and devastation.
- Each realm fields a persistent army made from six unit categories; unit headcounts, experience and morale are retained between engagements.
- Named generals have command ratings, personalities, traits, loyalty and experience. Their abilities influence campaign army power and battlefield unit quality/morale.
- Army wages, food consumption, treasury, supply and readiness are updated each campaign month. Shortages cause morale loss, sickness/desertion; healthy, funded armies recruit replacements.
- Valedorn and Karth begin in an active war. Every two campaign months the AI evaluates both armies, resolves a campaign engagement, records casualties and prisoners, grants veteran experience, and can transfer provincial ownership without player involvement.
- A player-started battlefield uses the current campaign armies and generals; when it ends, surviving field units, casualties, prisoners, veterans, supply, readiness, general experience, war score and province ownership are written back into the campaign.

The autonomous war layer currently resolves a strategic engagement using army power rather than launching a full visible tactical battle for every AI war. Provincial control is represented by twenty named provinces on the existing strategic map. Siege/pathfinding, detailed recruitment queues, diplomatic peace negotiations and individual prisoner characters remain future work. The training skirmish is now a campaign engagement, not a disposable sandbox battle.


Campaign-map note: the twenty provinces are now drawn as individually labelled map markers coloured by their current owner. A player battle is opened between the active war's actual realm armies and named generals, and the winner's captured prisoners are credited to the victorious field army.


## Campaign geography and military operations (new)

- The twenty provinces now form a connected adjacency network with roads and terrain (plains, hills, river, marsh, mountains and forest). Marching armies move province by province along legal routes; enemy territory cannot be used as a free transit route.
- Each army has a home province, current position, destination, route, stance, siege target and independent general decision. Generals choose reachable enemy objectives using fortification strength, prosperity, recruitment value and distance, then advance autonomously.
- Army markers and coloured march routes are drawn on the campaign map. The campaign panel shows each general's current objective, route, location, stance and siege progress.
- Supply lines are checked against a connected chain of friendly provinces from the army's home base. Besiegers can receive supply from an adjacent friendly staging province; losing the home base or cutting the chain causes supply loss, readiness decline and desertion.
- Fortified provinces have garrisons and siege progress. Armies must reach the walls and reduce the garrison before ownership transfers. Enemy field armies contest a siege and trigger a field engagement before the siege can proceed.
- Recruitment centres replenish local garrisons and allow field armies in friendly provinces to recruit from manpower, treasury and food reserves. Roads improve supply recovery; forts and terrain influence siege operations.
- Existing version-1 campaign saves are migrated in place to the new geography fields; existing army headcounts, province ownership, generals and war records are preserved.

This is a first operational layer on a twenty-province strategic geography, not yet a large realistic map. The route planner uses a small graph rather than full terrain pathfinding, sieges use a simplified progress/garrison model, and autonomous field engagements remain strategic rather than full visible tactical battles. Manual player-issued march orders, multi-army coordination, naval transport, and detailed siege engines remain future work.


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

Family progression, marriage, children, succession and full diplomatic enforcement remain future stages. Provincial construction, the first resource economy and independent kingdom neural councils are now implemented.

## Run and test

Open `index.html` in a modern browser. Saves and learned command weights use browser localStorage; the pretrained tactical baseline is checked into `trained-policy.js`. No build step is required. The test harness in `tests/stage1-smoke.js` checks command interpretation and action validation with a mocked character/UI layer and the real campaign/neural engines; it is not a substitute for a full browser playthrough.

The offline command model has 1,576 parameters and is trained for 300 epochs over 63 labelled example phrases on first initialisation. The trained tactical baseline in `trained-policy.js` completed 5,000 simulated training battles and 160,000 gradient updates; it won 67% of 200 held-out simulations against fresh random-initialised baselines across four terrain types. These results apply only to the simplified game simulator.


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

The Stage 3 economy was a compact prototype; Stage 4 expands it into a province-level resource, population, labour, commodity and trade simulation. Automatic treaty enforcement, joint military operations and detailed trade-route logistics remain future expansions.

### Stage 3 tests

Run `node tests/stage3-simulation-smoke.js` and `node tests/stage1-smoke.js`. These cover project validation and completion, monthly production, diplomatic counteroffers and acceptance, treaty persistence, and natural-language Game Master integration. They are automated logic tests, not a full browser end-to-end test.


## Stage 4 — Provincial economy and independent kingdom intelligence

### Provincial resource geography
Every province has persistent natural deposits and economic characteristics. The starting world has distinct specialisations:
- **Greyfen:** fertile grain land, timber and a small wool resource.
- **Kingsreach:** the strongest agricultural land and building stone.
- **Riverwatch:** iron and coal alongside river agriculture.
- **Redwater:** gold and silver deposits.
- **Dunmarsh:** grain, timber and salt.
- **Blackridge:** major coal and iron deposits — a natural heavy-industry centre.
- **Highpass:** silver, stone and iron.
- **Stonehame:** strong iron and stone deposits.
- **Mereport:** fish and salt, suited to port and trade development.
- **Ashenford:** timber, grain and smaller iron deposits.

Each province also tracks population, workforce, fertility, market access, production, consumption, employment, unemployment, prosperity, buildings, construction and recent economic history. Deposits are part of the save and can be expanded by validated discovery events.

### Monthly economic simulation
The deterministic economy engine calculates:
- Resource extraction from local deposits and completed buildings.
- Seasonal grain production and harvest modifiers.
- Building inputs and outputs: ironworks consume coal and iron to produce steel; workshops consume timber and iron to produce tools; textile mills process wool into textiles.
- National stockpiles, population food consumption, commodity prices, treasury tax income and market access.
- Labour demand, jobs, employment and unemployment based on provincial buildings.
- Food shortages and population loss when available food is insufficient. The engine records actual deaths; the generative narrator cannot choose a casualty number.
- Inter-kingdom trade follows a connected road-and-river route when diplomatic relations or treaties permit it. Goods move between national stockpiles and the importer pays the exporter.

Available specialist construction includes farms, granaries, markets, coal/iron/gold/silver mines, quarries, sawmills, ports, universities, smelters, workshops, textile mills, forts and castles. Construction requires the relevant local deposit where applicable, treasury and materials, and progresses monthly.

### Kingdom neural councils
Each of the five kingdoms receives its own persistent feed-forward neural policy network (14 state inputs, 8 hidden neurons and 6 action outputs), court, monarch ambition, strategic objectives, research levels and decision history. The network observes treasury, food, stability, prosperity, stockpiles, hostile neighbours, army strength, territorial holdings, timber/stone and precious-metal reserves, unemployment, research progress and whether it has an active development plan.

At regular campaign intervals each council chooses between:
1. Economic construction and investment.
2. Research in agriculture, mining, industry, commerce or military affairs.
3. Diplomatic approaches and alliance negotiations.
4. Recruitment when the treasury can support it.
5. War declarations when strategic and military conditions permit.
6. Preserving reserves and internal stability.

Kingdom policy is no longer assigned a permanent national aggression label. Each ruler has an individual personality and ambition, and each court has a chancellor, war marshal, steward and diplomat whose traits and influence affect decisions. Their bilateral relations are tracked separately, and the campaign objective scorer values resource-rich enemy provinces more highly when the attacking kingdom has a shortage of those resources. Each network receives incremental reward-based weight updates after its chosen action. This is a compact independent policy learner, not a large-scale trained strategic model; its learning and competence are limited to the game's own simplified simulation.

### Player-directed economic plans
Tell the Game Master a strategic objective, for example:
- "I want to make Greyfen the richest settlement in the northern kingdoms."
- "Develop Riverwatch into an industrial capital."
- "Show me an economic report for Valedorn."

An economic plan is stored against the province's ruling kingdom and executed gradually. It prioritises food and workforce security, then builds around local deposits, processing industry, markets and research. It spends real treasury and materials and uses the normal construction queue. If the province changes hands, the plan becomes blocked rather than continuing to spend the former ruler's resources.

### Generative events and simulation authority
The generative Game Master can propose bounded drought, crop-blight or war-disruption events. It can also propose a resource discovery in an existing province. These are validated and inserted into the save; the monthly economy engine then calculates production loss, price changes, food shortages, deaths and recovery. The model must not invent the numerical consequences or directly rewrite population, resources, buildings or borders.

### Interface and tests
The Economy tab displays province deposits, population, fertility, workforce, jobs, unemployment, production, buildings, commodity prices, stockpiles, research and each kingdom's latest neural decision.

Run:
- `node tests/stage1-smoke.js`
- `node tests/stage3-simulation-smoke.js`
- `node tests/stage4-economy-smoke.js`

Stage 4 tests cover distinct deposits, independent kingdom networks, economic plans, actual building investment, production, prices, trade, steel processing and simulated famine mortality. These are automated logic tests; a full browser playthrough and live generative API call still need separate verification.


## Stage 5 — Feudal realms, royal courts, territorial claims and logistics

### Twenty provinces and five balanced kingdoms
The strategic map now contains twenty provinces, with four provinces in each realm. Existing ten-province saves are migrated automatically without deleting their existing provinces, ownership, armies or generals.

Each province now has:
- A duchy, county, march or other feudal jurisdiction.
- A named local lord and cultural identity.
- A distinct economic specialisation and resource deposits.
- A population split between a principal settlement and surrounding villages.
- Fertility, terrain, workforce, market access, buildings and construction.
- Road and river connections to neighbouring provinces.

The expanded regional specialisations include:
- **Valedorn:** fertile Kingsreach, grain-and-wool Northmere, timber-rich Greyfen and industrial river province Riverwatch.
- **Karth:** gold-and-silver Redwater, agricultural Dunmarsh, coal-and-iron Blackridge and industrial Ironvale.
- **Eldwych:** mountain strongholds Highpass and Frostholm, plus the mining provinces Stonehame and Deepdelve.
- **Merefall:** trading port Mereport, salt-and-fish Saltmere, fertile Greenhaven and timber-rich Westreach.
- **Ashen March:** frontier Ashenford, salt-and-gold Eastwatch, mining Cinderwatch and agricultural Thornfield.

### Royal courts and war councils
Kingdom behaviour is now driven by the current ruler and court rather than a permanent national aggression setting. Each kingdom has:
- A monarch with a personality, ambition, legitimacy and age.
- A chancellor, war marshal, steward and diplomat, each with distinct traits and influence.
- A strategic neural policy network that considers the realm's economy, military strength, diplomatic relationships, research, territorial claims and development plans.
- A persistent decision history and independent policy weights.

War decisions are checked against readiness, treasury, food, stability, border access, diplomatic relations, territorial justification and the war council's support. A forceful monarch may still be restrained by a cautious marshal or a depleted treasury.

### Historic claims and revanchism
When a province changes hands through conquest, the simulation records its former ruler, period of possession, strategic value and reason for the claim. The former kingdom receives a persistent territorial claim and a recovery objective. The conquest also damages bilateral relations and can displace a small share of the population into friendly neighbouring provinces.

Claims accumulate grievance while unresolved. They influence neural decision inputs, royal war-council support and the campaign target scorer. A resource-rich province such as Blackridge can therefore become both an industrial loss and a long-term political objective. If it is recovered, the claim is resolved.

### Geographic roads, rivers, trade and army supply
The map now draws shaded provincial territories, current ownership, settlement-size markers, roads, rivers, army routes and selectable province details. Road and river links form a geographic network:
- Army routes use terrain-aware path costs, with roads and navigable rivers reducing movement costs.
- Inter-kingdom trade requires a connected route and records the provinces used and transport type.
- Field armies consume national grain reserves when they have a connected supply line; roads and river access improve supply recovery.
- Capturing a resource-producing province changes which kingdom receives its future output. An industrial realm that loses coal or iron can experience shortages, higher prices and reduced processing output.

This is still a strategic map made from province territories and connected routes, not a fully realistic hand-drawn continental map with detailed coastlines, rivers at sub-province resolution or hundreds of tiles.

### Population and settlement growth
Provincial populations now change monthly in response to fertility, prosperity, food availability and market access. Population is distributed between the principal settlement and villages, so settlement sizes change as the province grows or suffers famine, displacement and war. Conquest records occupation, local unrest and limited refugee movement.

### AI training and evaluation
The AI laboratory now offers three separate training activities:
1. **Kingdom policy curriculum:** 1,000 generated strategic scenarios for each of the five kingdoms (5,000 scenarios total). The live persistent kingdom networks receive supervised scenario updates with a held-out evaluation. The current synthetic curriculum improved average held-out action accuracy from about 27.5% to 64.9% in the local benchmark run.
2. **Game Master command curriculum:** 1,000 generated natural-language command prompts, split into 800 training examples, 100 reward/penalty examples and 100 untouched evaluation prompts. The local intent classifier receives positive updates for correct classifications and stronger corrective updates for mistakes. Its last isolated benchmark scored 100% on the 100 held-out synthetic prompts.
3. **Battlefield policy:** the existing tactical reinforcement-learning trainer continues to run 2,000 unit-level self-play battles per training session, with replay, evaluation and elite policy retention.

These scores are limited to the generated benchmark scenarios. They do not demonstrate human-level strategy or general language understanding. The remote generative model's underlying weights cannot be trained from this browser or by sending prompts to the API; the game instead supplies it with a richer world snapshot and stricter simulation tools. Live API response quality has not been benchmarked without a configured API key.

### Stage 5 tests and downloadable build
Run all tests with:
- `node tests/stage1-smoke.js`
- `node tests/stage3-simulation-smoke.js`
- `node tests/stage4-economy-smoke.js`
- `node tests/stage5-politics-geography-smoke.js`

GitHub Actions runs syntax checks and all four smoke-test suites on pushes and pull requests. On pushes to `main`, it also packages the playable game into an `Ashen-Crowns-Stage5` ZIP artifact. The package excludes private `.env` files and includes the game, server setup template, README and tests.


## Stage 6 — The Living Realm

The interface now opens on the Game Master and uses a responsive chat-first layout with clearer navigation for the character, world, economy, dynasty, battlefield, chronicle and neural laboratory. The Game Master accepts a month-simulation instruction and advances the actual campaign systems, stopping when a major succession event or a newly declared war requires attention. Reply **"continue"** to acknowledge the event and resume the calendar.

### Expanded world and dynasties
- The map grows from twenty to thirty connected provinces, adding ten frontier regions with their own terrain, population, settlements, deposits, lords and road links.
- Every realm has a persistent dynastic house and heirs with age, legitimacy, traits and ambitions.
- Monarchs age and may die; an eligible heir inherits the throne, the predecessor's ambition and active territorial claims. Succession weakens noble loyalty and can create a regency if no heir remains.
- Provincial nobles have persistent loyalty and grievance. Prolonged instability, occupation or food shortages can make them disloyal or cause them to defect to a neighbouring realm.
- The player can form **The Grey Wolves** mercenary company, accept a six-month war contract, receive monthly wages and a completion bonus, and suffer desertions if the company cannot meet payroll.

### Hierarchical neural council
The new coordinating network routes tasks to six specialist networks: Game Master, battlefield, kingdom, economy, dynasty and logistics. The existing tactical Q-learning policy, local command classifier and kingdom policy learners remain separate specialist systems rather than being replaced by one generic network. The coordinator and the economy, kingdom, dynasty and logistics experts receive reward updates from monthly simulation outcomes; Game Master commands provide additional success/failure feedback. The neural laboratory shows expert update counts and rolling rewards. "Train the neural council" runs a 1,200-episode coordinator/expert training curriculum plus a 250-scenario kingdom policy session.

This is a small hierarchical collection of neural policies with reinforcement-style feedback, not one giant end-to-end neural model. Its learning is limited to the game's compact state features and reward signals; it does not acquire general intelligence or automatically fine-tune the hosted generative model.

### Stage 6 tests
Run `node tests/stage6-dynasty-neural-smoke.js` alongside the Stage 1, 3, 4 and 5 suites. The Stage 6 tests cover frontier expansion, dynasty creation, heir succession, inherited claims, noble records, mercenary company formation/contracts, expert-network training and major-event time pausing. Automated tests do not replace a full browser playthrough or live API test.


## Stage 7 — Living World, Family and Orders

- **Chat-first monthly planning:** write "This month: build a farm in Greyfen and send envoys to Karth". The Game Master queues each instruction. On the next monthly turn, queued orders execute in sequence *before* campaign movement, economic production, kingdom AI and the calendar advance. Failed orders are recorded with their result; pending orders are saved with the campaign.
- **Playable family life:** named adult characters can be courted, marriage proposals require trust and courtship progress, and spouses can start a family. Children are persistent, age yearly and form a household succession line. Players with a title/estate can face an inheritance dispute and name an heir.
- **Royal succession disputes:** after a close royal succession, a rival heir may challenge the new monarch. The Dynasty panel lets the player support either claimant. The settlement changes the ruler, legitimacy and kingdom stability.
- **Independent diplomacy and warfare:** realms assess relations, border contact, claims, grievance, food, treasury and military strength. Friendly courts can sign time-limited non-aggression pacts. A hostile realm may declare a war only when it has a border, a serious grievance, a claim, sufficient readiness and a field army; it issues an actual campaign order.
- **More geographic map rendering:** irregular coastline, clipped Voronoi province boundaries, ownership shading, terrain symbols, rivers, roads, settlement markers and selectable province inspectors. This is a generated strategic continent map, not a GIS-accurate map.
- **Dedicated economic neural policies:** each kingdom owns a persistent 12-input, 8-hidden, 6-action economic policy network. It chooses agriculture, industry, trade, research, relief or reserves. Monthly outcomes are measured against the previous economic state and used as reward feedback; weights, visits, rolling reward and decision history persist in the save. The laboratory can train 1,000 synthetic scenarios per kingdom and reports held-out accuracy.
- **Generative Game Master context:** online requests now include household, dynastic disputes, queued orders, independent diplomatic decisions and economic neural-policy state. Hosted model weights are not fine-tuned.

### Stage 7 automated checks
Run `node tests/stage7-living-world-smoke.js`. It verifies that queued orders execute before the monthly tick, courtship/marriage/children, household inheritance, royal succession disputes, per-kingdom economic policy training and monthly feedback, non-aggression pacts and conditional AI war declarations. The browser smoke test additionally exercises navigation, geographic map rendering, chat-driven courtship/marriage/childbirth, queued orders and the mobile layout. Run it with `npm install --no-save playwright` and `npx playwright install chromium`, then `node tests/browser-smoke.cjs`. The hosted generative API still requires a separately configured API key and live request test.
