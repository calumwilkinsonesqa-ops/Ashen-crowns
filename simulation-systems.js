/* Stage 3: persistent construction, local production and negotiated diplomacy.
   All effects are deterministic rule-based save mutations; the language model only requests them. */
(()=>{'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const BUILDINGS={
 farm:{name:'Farm',cost:420,materials:{timber:8,stone:2},months:2,prosperity:3,food:5,fort:0},
 market:{name:'Market',cost:620,materials:{timber:12,stone:8},months:3,prosperity:7,food:0,fort:0},
 mine:{name:'Mine',cost:780,materials:{timber:10,stone:16,iron:4},months:4,prosperity:5,food:0,fort:0},
 sawmill:{name:'Sawmill',cost:540,materials:{timber:8,stone:5},months:3,prosperity:4,food:0,fort:0},
 fort:{name:'Fort',cost:900,materials:{timber:18,stone:24,iron:5},months:4,prosperity:1,food:0,fort:12},
 castle:{name:'Castle',cost:2600,materials:{timber:45,stone:85,iron:24},months:8,prosperity:5,food:0,fort:28}
};
const realmFor=(w,name)=>w.realms.find(r=>r.name.toLowerCase()===String(name||'').toLowerCase());
const provinceFor=(w,name)=>w.provinces.find(p=>p.name.toLowerCase()===String(name||'').toLowerCase());
function init(w){
 w.economy=w.economy||{version:1,stockpiles:{}};
 for(const r of w.realms){if(!w.economy.stockpiles[r.name]){const scale=Math.max(1,r.wealth);w.economy.stockpiles[r.name]={timber:Math.round(scale*1.1),stone:Math.round(scale*1.25),iron:Math.round(scale*.35)};}}
 w.diplomacy=w.diplomacy||{treaties:[],offers:[],history:[]};
 w.provinces.forEach(p=>{p.buildings=Array.isArray(p.buildings)?p.buildings:[];p.construction=Array.isArray(p.construction)?p.construction:[]});
 return w;
}
function build(w,buildingName,provinceName){
 init(w);const key=String(buildingName||'').toLowerCase().replace(/[^a-z]/g,'');const type=key==='castle'||key==='keep'?'castle':key==='farm'||key==='granary'?'farm':key==='market'||key==='marketplace'?'market':key==='mine'?'mine':key==='sawmill'||key==='lumbermill'?'sawmill':key==='fort'||key==='fortification'?'fort':null;
 if(!type)return {ok:false,reason:'Unknown building. Available: farm, market, mine, sawmill, fort and castle.'};
 const p=provinceFor(w,provinceName);if(!p)return {ok:false,reason:'Name an existing province.'};
 const realm=realmFor(w,p.owner);if(!realm)return {ok:false,reason:'The province has no recognised ruling realm.'};
 if(p.owner!==w.realms.find(r=>r.name===w.player.realm)?.name && p.owner!=='Valedorn' && w.player.role!=='Ruler')return {ok:false,reason:'You need the province ruler’s permission. Seek royal authority or build in a province governed by your own realm.'};
 const spec=BUILDINGS[type],queue=p.construction;
 if(queue.some(x=>x.type===type)||p.buildings.some(x=>x.type===type&&type!=='farm'))return {ok:false,reason:'That building is already under construction or already exists here.'};
 const stock=w.economy.stockpiles[realm.name];for(const [material,amount] of Object.entries(spec.materials))if((stock[material]||0)<amount)return {ok:false,reason:'Insufficient '+material+'. '+realm.name+' has '+Math.floor(stock[material]||0)+' and needs '+amount+'.'};
 if(realm.wealth*100<spec.cost)return {ok:false,reason:'The provincial treasury cannot afford '+spec.name+'. Cost: '+spec.cost+' treasury marks.'};
 realm.wealth=clamp(realm.wealth-spec.cost/100,0,100);
 for(const [material,amount] of Object.entries(spec.materials))stock[material]-=amount;
 const project={id:'build-'+w.year+'-'+w.tick+'-'+p.id+'-'+type,type,name:spec.name,monthsRemaining:spec.months,totalMonths:spec.months,cost:spec.cost,materials:{...spec.materials},startedYear:w.year,startedMonth:w.month,owner:realm.name};
 p.construction.push(project);
 const message=spec.name+' construction begins in '+p.name+'. Estimated completion: '+spec.months+' months.';
 w.events.unshift({year:w.year,text:message});w.events=w.events.slice(0,100);w.situation=message;
 return {ok:true,project,reply:message};
}
function finishProject(w,p,project){
 const spec=BUILDINGS[project.type];p.construction=p.construction.filter(x=>x.id!==project.id);
 p.buildings.push({id:project.id,type:project.type,name:project.name,builtYear:w.year,level:1});
 p.fort=clamp((p.fort||0)+spec.fort,0,100);p.prosperity=clamp((p.prosperity||0)+spec.prosperity,0,100);p.food=clamp((p.food||0)+spec.food,0,100);
 w.events.unshift({year:w.year,text:project.name+' is completed in '+p.name+'. '+(spec.fort?'The province is more defensible.':spec.food?'Local food production increases.':'Local prosperity improves.')});
}
function month(w){
 init(w);
 for(const treaty of w.diplomacy.treaties.filter(t=>t.active&&t.type==='alliance')){const a=realmFor(w,treaty.a),b=realmFor(w,treaty.b);if(a&&b){a.relation=clamp((a.relation||0)+.4,-100,100);b.relation=clamp((b.relation||0)+.4,-100,100);a.wealth=clamp((a.wealth||0)+.12,0,100);b.wealth=clamp((b.wealth||0)+.12,0,100);}}
 for(const p of w.provinces){
  const realm=realmFor(w,p.owner),stock=realm&&w.economy.stockpiles[realm.name];
  for(const b of p.buildings){const spec=BUILDINGS[b.type];if(!spec||!realm)continue;if(b.type==='farm')p.food=clamp((p.food||0)+1.4,0,100);if(b.type==='market')p.prosperity=clamp((p.prosperity||0)+.35,0,100);if(b.type==='mine'&&stock)stock.iron=clamp(stock.iron+1.2,0,9999);if(b.type==='sawmill'&&stock)stock.timber=clamp(stock.timber+2,0,9999);}
  for(const project of [...p.construction]){project.monthsRemaining--;if(project.monthsRemaining<=0)finishProject(w,p,project);}
 }
}
function negotiateAlliance(w,realmName){
 init(w);const target=realmFor(w,realmName);if(!target)return {ok:false,reason:'Name an existing realm to negotiate with.'};
 const own=realmFor(w,w.player.realm||'Valedorn')||realmFor(w,'Valedorn');if(!own||target.name===own.name)return {ok:false,reason:'You cannot negotiate an alliance with your own realm.'};
 const existing=w.diplomacy.treaties.find(t=>t.type==='alliance'&&t.active&&[t.a,t.b].includes(target.name)&&[t.a,t.b].includes(own.name));if(existing)return {ok:true,accepted:true,reply:own.name+' and '+target.name+' already share an alliance.'};
 const war=w.wars.find(x=>x.active&&[x.a,x.b].includes(own.name)&&[x.a,x.b].includes(target.name));
 const relation=Number(target.relation)||0,stability=Number(target.stability)||50;
 const offer={id:'offer-'+w.year+'-'+w.tick+'-'+target.name,type:'alliance',from:own.name,to:target.name,createdYear:w.year,createdMonth:w.month,terms:{mutualDefence:true,tradePreference:true}};
 if(war){offer.counterTerms={first:'End the current war',second:'Recognise existing borders and pay a modest reconstruction contribution'};offer.status='counteroffer';w.diplomacy.offers.unshift(offer);const text=target.ruler+' rejects an immediate alliance while '+target.name+' and '+own.name+' are at war. The court proposes peace negotiations and border guarantees first.';w.diplomacy.history.unshift(text);w.events.unshift({year:w.year,text});return {ok:true,accepted:false,counteroffer:true,reply:text};}
 const score=relation*.72+(stability-50)*.22+(target.wealth-own.wealth)*.08+(target.power-own.power)*.04;
 const threshold=13;
 if(score>=threshold){offer.status='accepted';w.diplomacy.offers.unshift(offer);w.diplomacy.treaties.push({id:'treaty-'+offer.id,type:'alliance',a:own.name,b:target.name,signedYear:w.year,signedMonth:w.month,active:true,terms:offer.terms});own.relation=clamp((own.relation||0)+18,-100,100);target.relation=clamp(relation+18,-100,100);const text=target.ruler+' accepts the alliance. '+own.name+' and '+target.name+' sign a mutual-defence treaty with preferential trade.';w.diplomacy.history.unshift(text);w.events.unshift({year:w.year,text});return {ok:true,accepted:true,reply:text,score};}
 offer.status='rejected';offer.counterTerms={first:'Exchange envoys and improve relations',second:'Offer a trade concession or defensive guarantee'};w.diplomacy.offers.unshift(offer);const text=target.ruler+' declines the alliance for now. The court cites strained relations and proposes further talks or trade concessions.';w.diplomacy.history.unshift(text);w.events.unshift({year:w.year,text});return {ok:true,accepted:false,counteroffer:true,reply:text,score};
}
function improveRelations(w,realmName){
 init(w);const target=realmFor(w,realmName);if(!target)return {ok:false,reason:'Name an existing realm.'};const own=realmFor(w,w.player.realm||'Valedorn')||realmFor(w,'Valedorn');if(target===own)return {ok:false,reason:'That is your own realm.'};
 if((w.player.gold||0)<5)return {ok:false,reason:'You need 5 gold to send a diplomatic gift and envoys.'};
 w.player.gold-=5;target.relation=clamp((target.relation||0)+8,-100,100);const text='Your envoys deliver gifts to '+target.ruler+'. Relations with '+target.name+' improve by 8.';w.events.unshift({year:w.year,text});w.diplomacy.history.unshift(text);return {ok:true,reply:text};
}
function inspect(w){init(w);return {economy:w.economy,diplomacy:w.diplomacy,provinces:w.provinces.map(p=>({name:p.name,owner:p.owner,fort:p.fort,prosperity:p.prosperity,food:p.food,buildings:p.buildings,construction:p.construction})),treaties:w.diplomacy.treaties};}
window.SimulationSystems={init,build,month,negotiateAlliance,improveRelations,inspect,BUILDINGS};
})();