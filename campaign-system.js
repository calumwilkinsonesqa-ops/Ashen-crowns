/* Campaign integration layer: persistent generals, provincial armies, logistics, wars and battle consequences. */
(()=>{'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const TYPES=['Infantry','Spearmen','Archers','Cavalry','Men-at-arms','Militia'];
const PROVINCES=[
 ['Greyfen','Valedorn',120,220,42],['Kingsreach','Valedorn',170,115,55],['Riverwatch','Valedorn',270,175,48],
 ['Redwater','Karth',440,85,52],['Dunmarsh','Karth',520,160,40],['Blackridge','Karth',590,235,45],
 ['Highpass','Eldwych',700,125,50],['Stonehame','Eldwych',760,215,38],['Mereport','Merefall',280,310,54],['Ashenford','Ashen March',590,315,43],
 ['Northmere','Valedorn',80,55,50],['Westreach','Merefall',145,260,44],['Ironvale','Karth',560,55,50],['Eastwatch','Ashen March',820,300,45],['Frostholm','Eldwych',820,40,55],['Deepdelve','Eldwych',820,205,47],['Saltmere','Merefall',100,350,42],['Greenhaven','Merefall',400,380,48],['Cinderwatch','Ashen March',700,370,52],['Thornfield','Ashen March',520,390,38]
].map((p,i)=>({id:'p'+i,name:p[0],owner:p[1],x:p[2],y:p[3],fort:p[4],prosperity:55,food:70,devastation:0}));
const GENERALS=[
 {id:'g-val',name:'Ser Edric Thorn',realm:'Valedorn',command:76,personality:'Cautious',trait:'Logistician',loyalty:88,experience:42},
 {id:'g-kar',name:'Marshal Vargan',realm:'Karth',command:82,personality:'Aggressive',trait:'Shock commander',loyalty:91,experience:58},
 {id:'g-eld',name:'Thane Rurik',realm:'Eldwych',command:69,personality:'Defensive',trait:'Mountain tactician',loyalty:84,experience:35},
 {id:'g-mer',name:'Captain Selise',realm:'Merefall',command:73,personality:'Cunning',trait:'Skirmisher',loyalty:86,experience:31},
 {id:'g-ash',name:'Marshal Vey',realm:'Ashen March',command:71,personality:'Pragmatic',trait:'Veteran leader',loyalty:77,experience:49}
];
const UNIT_BASE=[120,100,95,65,80,110];
function init(world){
 if(world.campaignVersion>=1&&world.provinces&&world.armies){
  const neighbors=[['p1','p2','p8','p10','p11'],['p0','p2','p10','p11'],['p0','p1','p3','p8','p9','p10','p11'],['p2','p4','p5','p12','p13'],['p3','p5','p9','p12','p13'],['p3','p4','p6','p9','p12','p18','p19'],['p5','p7','p14','p15'],['p6','p9','p14','p15'],['p0','p2','p9','p16','p17'],['p2','p4','p5','p7','p8','p17','p18'],['p0','p1','p11'],['p0','p1','p2','p10','p8','p16'],['p3','p4','p5','p13'],['p3','p4','p12','p18','p19'],['p6','p7','p15'],['p6','p7','p14'],['p8','p17'],['p8','p9','p16','p18'],['p5','p9','p17','p19','p13'],['p5','p18','p13']];
  const terrain=['hills','plains','river','plains','marsh','hills','mountains','mountains','plains','forest','plains','forest','hills','coast','mountains','mountains','coast','plains','hills','forest'];for(const spec of PROVINCES){if(!world.provinces.some(p=>p.id===spec.id))world.provinces.push({...clone(spec),neighbours:neighbors[Number(spec.id.slice(1))]||[],terrain:terrain[Number(spec.id.slice(1))],road:[0,2,3,5,8,10,11,12,14,16,17].includes(Number(spec.id.slice(1))),garrison:Math.round(spec.fort*9),recruitmentCenter:spec.fort>=48?2:1,siegeProgress:0})}
  world.provinces.forEach(p=>{const index=Number(p.id.slice(1));p.neighbours=neighbors[index]||p.neighbours||[];p.terrain=p.terrain||terrain[index]||'plains';p.road=p.road??[0,2,3,5,8,10,11,12,14,16,17].includes(index);p.garrison=p.garrison??Math.round(p.fort*9);p.recruitmentCenter=p.recruitmentCenter??(p.fort>=48?2:1);p.siegeProgress=p.siegeProgress||0});
  world.armies.forEach(a=>{a.homeProvince=a.homeProvince||a.province;a.position=a.position||a.province;a.destination=a.destination||null;a.route=a.route||[];a.stance=a.stance||'campaign';a.commandMode=a.commandMode||'autonomous';a.orderType=a.orderType||null;a.defensiveProvince=a.defensiveProvince||null;a.siegeTarget=a.siegeTarget||null;a.siegeMonths=a.siegeMonths||0;a.siegeProgress=a.siegeProgress||0;a.lastDecision=a.lastDecision||'Holding position'});
  world.wars.forEach(war=>{war.conquestStarted=war.conquestStarted||false});world.campaignVersion=2;return world;
 }
 const neighbors=[['p1','p2','p8','p10','p11'],['p0','p2','p10','p11'],['p0','p1','p3','p8','p9','p10','p11'],['p2','p4','p5','p12','p13'],['p3','p5','p9','p12','p13'],['p3','p4','p6','p9','p12','p18','p19'],['p5','p7','p14','p15'],['p6','p9','p14','p15'],['p0','p2','p9','p16','p17'],['p2','p4','p5','p7','p8','p17','p18'],['p0','p1','p11'],['p0','p1','p2','p10'],['p3','p4','p5','p13'],['p3','p4','p12'],['p6','p7','p15'],['p6','p7','p14'],['p8','p17'],['p8','p9','p16','p18'],['p5','p9','p17','p19','p13'],['p5','p18','p13']],terrain=['hills','plains','river','plains','marsh','hills','mountains','mountains','plains','forest','plains','forest','hills','coast','mountains','mountains','coast','plains','hills','forest'];
 world.provinces=clone(PROVINCES).map((p,i)=>({...p,neighbours:neighbors[i],terrain:terrain[i],road:[0,2,3,5,8,10,11,12,14,16,17].includes(i),garrison:Math.round(p.fort*9),recruitmentCenter:p.fort>=48?2:1,siegeProgress:0}));
 world.generals=clone(GENERALS);
 world.armies=world.realms.map((r,i)=>{const home=world.provinces.find(p=>p.owner===r.name)?.id||'p0';return {id:'army-'+i,realm:r.name,name:r.name+' Field Army',general:GENERALS[i].id,province:home,homeProvince:home,position:home,destination:null,route:[],stance:'campaign',siegeTarget:null,siegeMonths:0,siegeProgress:0,lastDecision:'Preparing campaign',treasury:Math.max(0,r.wealth*80),food:Math.max(20,r.food*50),manpower:Math.round(r.army*.12),maxManpower:Math.round(r.army*.2),supply:78,readiness:75,veterans:0,prisoners:0,units:TYPES.map((type,j)=>({type,count:Math.round((r.army/570)*UNIT_BASE[j]),experience:Math.max(0,Math.round((i*3+j*2)%12)),morale:72+((i+j*3)%18),equipment:70}))}});
 world.wars=[{id:'war-1',a:'Valedorn',b:'Karth',active:true,started:world.year,warScore:0,front:'p2',lastBattle:0}];
 world.campaignLog=['The five realms mobilise their field armies. Valedorn and Karth are at war.'];world.campaignVersion=2;return world;
}
function armyFor(world,realm){return world.armies.find(a=>a.realm===realm)}
function generalFor(world,army){return world.generals.find(g=>g.id===army.general)}
function totalTroops(a){return a.units.reduce((s,u)=>s+u.count,0)}
function generalDoctrine(g){const traits={'Logistician':.08,'Shock commander':.09,'Mountain tactician':.07,'Skirmisher':.06,'Veteran leader':.08};const temperaments={'Cautious':.01,'Aggressive':.05,'Defensive':.03,'Cunning':.04,'Pragmatic':.025};return (traits[g.trait]||0)+(temperaments[g.personality]||0)}
function armyPower(a){return a.units.reduce((s,u)=>s+u.count*(.45+u.experience/100)*(.5+u.morale/200)*(.5+u.equipment/200),0)*a.readiness/100*a.supply/100}
function note(w,s){w.campaignLog.unshift('Year '+w.year+': '+s);w.campaignLog=w.campaignLog.slice(0,80)}
const NEIGHBOURS={p0:['p1','p2','p8','p10','p11'],p1:['p0','p2','p10','p11'],p2:['p0','p1','p3','p8','p9','p10','p11'],p3:['p2','p4','p5','p12','p13'],p4:['p3','p5','p9','p12','p13'],p5:['p3','p4','p6','p9','p12','p18','p19'],p6:['p5','p7','p14','p15'],p7:['p6','p9','p14','p15'],p8:['p0','p2','p9','p11','p16','p17'],p9:['p2','p4','p5','p7','p8','p17','p18'],p10:['p0','p1','p11'],p11:['p0','p1','p2','p10','p8','p16'],p12:['p3','p4','p5','p13'],p13:['p3','p4','p12','p18','p19'],p14:['p6','p7','p15'],p15:['p6','p7','p14'],p16:['p8','p11','p17'],p17:['p8','p9','p16','p18'],p18:['p5','p9','p13','p17','p19'],p19:['p5','p13','p18']};
function province(world,id){return world.provinces.find(p=>p.id===id)}
function routeTo(world,start,target,realm){
 if(start===target)return [];
 const distance={[start]:0},previous={},open=new Set([start]),done=new Set();
 while(open.size){let at=null,best=Infinity;for(const id of open)if(distance[id]<best){best=distance[id];at=id}if(at===null)break;open.delete(at);done.add(at);if(at===target)break;const here=province(world,at);for(const next of here?.neighbours||NEIGHBOURS[at]||[]){if(done.has(next))continue;const p=province(world,next);if(!p||p.owner!==realm&&next!==target)continue;const link=(world.geography?.roads||[]).find(x=>(x.a===at&&x.b===next)||(x.a===next&&x.b===at)),river=(world.geography?.rivers||[]).find(x=>(x.a===at&&x.b===next)||(x.a===next&&x.b===at)),terrain=p.terrain==='mountains'?1.65:p.terrain==='marsh'?1.45:p.terrain==='forest'?1.2:1,cost=link?.condition>40?.68:river?.navigable?.82:terrain,alt=best+cost;if(alt<(distance[next]??Infinity)){distance[next]=alt;previous[next]=at;open.add(next)}}}
 if(distance[target]===undefined)return [];const path=[];let at=target;while(at!==start){path.unshift(at);at=previous[at];if(at===undefined)return []}return path;
}
function strategicTarget(world,army,war){
 const enemy=army.realm===war.a?war.b:war.a,candidates=world.provinces.filter(p=>p.owner===enemy);let best=null,bestScore=-Infinity;
 const resourceValues={gold:11,silver:9,iron:7,coal:7,grain:6,timber:4,wool:3,salt:3,fish:3,stone:2};const reserves=world.economy?.stockpiles?.[army.realm]||{};for(const p of candidates){const path=routeTo(world,army.position,p.id,army.realm);if(!path.length&&army.position!==p.id)continue;const resourceValue=Object.entries(p.deposits||{}).reduce((sum,[resource,quality])=>sum+(resourceValues[resource]||1)*Math.min(2,quality)*(Number(reserves[resource]||0)<25?1.5:1),0);const claim=(world.diplomacy?.claims||[]).find(x=>x.realm===army.realm&&x.provinceId===p.id&&x.status==='active'),score=80-p.fort*.65+p.prosperity*.12+(p.recruitmentCenter||0)*5-path.length*13+(p.garrison<250?8:0)+resourceValue*1.8+(claim?claim.strength*.55:0);if(score>bestScore){bestScore=score;best=p}}
 return best;
}
function hasSupplyLine(world,army){
 const home=province(world,army.homeProvince),here=province(world,army.position);if(!home||!here||home.owner!==army.realm)return false;
 const queue=[home.id],seen=new Set(queue);
 while(queue.length){const id=queue.shift();if(id===here.id)return true;const adjacent=province(world,id)?.neighbours||[];if(here.owner!==army.realm&&adjacent.includes(here.id))return true;for(const n of adjacent){const p=province(world,n);if(p&&p.owner===army.realm&&!seen.has(n)){seen.add(n);queue.push(n)}}}
 return false;
}
function decideMarch(world,army,war){
 const general=generalFor(world,army),target=strategicTarget(world,army,war);if(!target){army.destination=null;army.route=[];army.lastDecision='No reachable enemy province';return}
 const path=routeTo(world,army.position,target.id,army.realm);
 if(army.destination!==target.id||(!army.route.length&&army.position!==target.id)){army.destination=target.id;army.route=path;army.lastDecision=general.personality+' general targets '+target.name+' (fort '+target.fort+')';note(world,general.name+' orders '+army.realm+' forces towards '+target.name+'.')}
 if(army.position===target.id){army.siegeTarget=target.id;army.stance='besieging';return}
 if(army.route.length){const next=army.route[0],p=province(world,next);if(p&&p.owner===army.realm){army.position=next;army.province=next;army.route.shift();note(world,army.realm+' army marches to '+p.name+'.')}else if(p&&p.owner!==army.realm){army.position=next;army.province=next;army.route.shift();army.siegeTarget=next;army.destination=next;army.stance='besieging';army.lastDecision='Besieging '+p.name;note(world,army.realm+' army reaches the walls of '+p.name+'.');}}
}
function issueOrder(world,armyId,type,targetId){
 const army=world.armies.find(a=>a.id===armyId);if(!army)return {ok:false,error:'Army not found'};
 const target=province(world,targetId);if(type!=='hold'&&type!=='autonomous'&&!target)return {ok:false,error:'Choose a valid province'};
 if(type==='march'&&target.owner!==army.realm)return {ok:false,error:'March orders must end in friendly territory'};
 if((type==='attack'||type==='siege')&&target.owner===army.realm)return {ok:false,error:'Attack orders need an enemy province'};
 if(type==='defend'&&target.owner!==army.realm)return {ok:false,error:'Defensive positions must be in friendly territory'};
 if(!['march','attack','siege','defend','hold','autonomous'].includes(type))return {ok:false,error:'Unknown order'};
 army.commandMode=type==='autonomous'?'autonomous':'player';army.orderType=type;army.lastDecision='Player order: '+type+(target?' '+target.name:'');
 if(type==='hold'||type==='autonomous'){army.destination=null;army.route=[];army.siegeTarget=null;army.stance=type==='hold'?'holding':'campaign';army.defensiveProvince=null;}
 else{const path=routeTo(world,army.position,target.id,army.realm);if(!path.length&&army.position!==target.id)return {ok:false,error:'No legal friendly route to that province'};army.destination=target.id;army.route=path;army.defensiveProvince=type==='defend'?target.id:null;army.siegeTarget=null;army.siegeProgress=0;army.stance=type==='defend'?'defending':type==='march'?'marching':'attacking';}
 note(world,army.realm+' army receives player order: '+type+(target?' towards '+target.name:'')+'.');return {ok:true,army};
}
function assignGeneral(world,armyId,generalId){
 const army=world.armies.find(a=>a.id===armyId),general=world.generals.find(g=>g.id===generalId);
 if(!army||!general||general.realm!==army.realm)return {ok:false,error:'Choose a general belonging to this realm'};
 if(world.armies.some(a=>a.id!==army.id&&a.general===generalId))return {ok:false,error:'That general already commands another field army'};
 army.general=generalId;note(world,general.name+' assumes command of '+army.name+'.');return {ok:true,army};
}
function commandGroup(world,armyIds,type,targetId){const results=armyIds.map(id=>issueOrder(world,id,type,targetId));return {ok:results.every(r=>r.ok),results};}
function resolveCampaignClash(world,war,aa,bb){
 const ga=generalFor(world,aa),gb=generalFor(world,bb),scoreA=armyPower(aa)*(1+ga.command/500+generalDoctrine(ga)),scoreB=armyPower(bb)*(1+gb.command/500+generalDoctrine(gb));if(Math.min(totalTroops(aa),totalTroops(bb))<160)return;
 const winner=Math.random()<clamp(.5+(scoreA-scoreB)/Math.max(1,scoreA+scoreB)*.7,.2,.8)?aa:bb,loser=winner===aa?bb:aa,lossRate=.09+Math.random()*.06,winLoss=.035+Math.random()*.035;applyLosses(loser,lossRate);applyLosses(winner,winLoss);
 const captives=Math.round(totalTroops(loser)*(.012+Math.random()*.018));winner.prisoners+=captives;winner.veterans+=Math.round(totalTroops(winner)*.008);for(const u of winner.units)u.experience=clamp(u.experience+1,0,100);
 const wg=generalFor(world,winner),lg=generalFor(world,loser);wg.experience+=2;wg.command=clamp(wg.command+.15,1,100);lg.loyalty=clamp(lg.loyalty-.4,0,100);
 const delta=Math.max(4,Math.round(Math.abs(scoreA-scoreB)/Math.max(1,scoreA+scoreB)*25));war.warScore=clamp(war.warScore+(winner.realm===war.a?delta:-delta),-100,100);war.lastBattle=world.tick;
 const contested=province(world,loser.position);loser.position=loser.homeProvince;loser.province=loser.homeProvince;loser.destination=null;loser.route=[];loser.siegeTarget=null;loser.stance='campaign';if(contested&&contested.owner===loser.realm){winner.siegeTarget=contested.id;winner.destination=contested.id;winner.stance='besieging';winner.siegeProgress=contested.siegeProgress||winner.siegeProgress}winner.lastDecision='Won field engagement; advance cautiously';
 note(world,winner.realm+' defeats '+loser.realm+' in a field engagement at '+(province(world,winner.position)?.name||'the frontier')+'. '+captives+' prisoners are taken.');
}
function progressSieges(world,war){
 for(const army of world.armies){if(!army.siegeTarget)continue;const target=province(world,army.siegeTarget);if(!target||target.owner===army.realm){army.siegeTarget=null;army.siegeProgress=0;army.siegeMonths=0;continue}
 const defender=world.armies.find(other=>other.realm!==army.realm&&other.position===target.id&&war.active);if(defender){if(world.tick-war.lastBattle>=2)resolveCampaignClash(world,war,army,defender);continue}const troops=totalTroops(army),general=generalFor(world,army),connected=hasSupplyLine(world,army);army.stance='besieging';army.siegeMonths++;
 const rate=clamp((troops/850)*(army.supply/100)*(1+general.command/180)*(target.fort>50?.72:1),2,22);army.siegeProgress=clamp(army.siegeProgress+rate,0,100);target.siegeProgress=army.siegeProgress;
 if(!connected){army.supply=clamp(army.supply-8,0,100);army.siegeProgress=clamp(army.siegeProgress-3,0,100);note(world,army.realm+' siege of '+target.name+' suffers from a cut supply line.');if(army.supply<25){const friendly=world.provinces.filter(p=>p.owner===army.realm&&p.id!==army.position).map(p=>({p,path:routeTo(world,army.position,p.id,army.realm)})).filter(x=>x.path.length).sort((x,y)=>x.path.length-y.path.length)[0];if(friendly){army.position=friendly.path[0];army.province=army.position;army.destination=null;army.route=[];army.siegeTarget=null;army.siegeProgress=0;army.stance='retreating';army.lastDecision='Retreating to restore supply';note(world,army.realm+' army abandons the siege and retreats to '+province(world,army.position).name+' to restore its supply line.')}}}else{army.food=Math.max(0,army.food-troops*.009);army.supply=clamp(army.supply-2,0,100)}
 target.garrison=Math.max(0,target.garrison-Math.round(troops/220*(army.supply/100)));
 if(army.siegeProgress>=100&&target.garrison<=Math.max(30,target.fort*1.2)){const oldOwner=target.owner,elapsed=army.siegeMonths;target.owner=army.realm;if(typeof SimulationSystems!=='undefined'&&SimulationSystems.recordProvinceTransfer)SimulationSystems.recordProvinceTransfer(world,target,oldOwner,army.realm);war.conquestStarted=true;target.devastation=clamp(target.devastation+10,0,100);target.prosperity=clamp(target.prosperity-8,0,100);target.siegeProgress=0;target.garrison=Math.round(target.fort*3);army.position=target.id;army.province=target.id;army.destination=null;army.route=[];army.siegeTarget=null;army.siegeProgress=0;army.siegeMonths=0;army.stance='campaign';army.lastDecision='Captured '+target.name+'; selecting next objective';war.warScore=clamp(war.warScore+(army.realm===war.a?16:-16),-100,100);note(world,army.realm+' captures '+target.name+' from '+oldOwner+' after a '+elapsed+'-month siege.')}
 }
}
function month(world){
 init(world);
 for(const p of world.provinces){p.garrison=Math.max(0,p.garrison||0);if(p.owner&&p.recruitmentCenter&&p.prosperity>20)p.garrison=Math.min(p.fort*18,p.garrison+Math.round(p.recruitmentCenter*2))}
 for(const a of world.armies){
  const realm=world.realms.find(r=>r.name===a.realm),general=generalFor(world,a),troops=totalTroops(a),local=province(world,a.position),wages=troops*.018,foodUse=troops*.012;
  a.treasury=Math.max(0,a.treasury-wages+realm.wealth*5);const supplied=hasSupplyLine(world,a),stockpile=world.economy?.stockpiles?.[realm.name],rations=supplied&&stockpile?Math.min(foodUse*1.6,stockpile.grain||0):0;if(rations>0)stockpile.grain-=rations;a.food=Math.max(0,a.food-foodUse+rations*3+(supplied?realm.food*1.2:0));a.supply=clamp(a.supply+(supplied?(local?.road?5:local?.riverConnections?.length?4:3):-6)+(a.food>troops*.15?2:-4),0,100);a.readiness=clamp(a.readiness+(a.supply>45?1.2:-2),0,100);
  if(a.treasury<wages*.65||a.food<troops*.08||a.supply<12){const rate=a.supply<12?.045:a.food<troops*.08?.035:.018;for(const u of a.units){const loss=Math.ceil(u.count*rate);u.count=Math.max(0,u.count-loss);u.morale=clamp(u.morale-4,0,100)}note(world,a.realm+' army suffers from unpaid wages, hunger or isolation; desertion costs soldiers.')}else for(const u of a.units)u.morale=clamp(u.morale+(a.supply>60?1.4:.4),0,100);
  if(local&&local.owner===a.realm&&local.recruitmentCenter>0&&realm.wealth>35&&a.treasury>90&&a.food>troops*.2&&a.manpower>0&&totalTroops(a)<realm.army*1.2){const type=a.units.find(u=>u.type==='Militia'),recruited=Math.min(35,a.manpower,Math.floor(a.treasury/2),Math.floor(a.food/2),Math.max(0,Math.round(local.recruitmentCenter*18)));if(type&&recruited>0){type.count+=recruited;a.manpower-=recruited;a.treasury-=recruited*1.2;a.food-=recruited*.7;note(world,a.realm+' recruits '+recruited+' militia at '+local.name+'.')}}
  a.manpower=Math.min(a.maxManpower,a.manpower+Math.max(1,Math.round(realm.stability*.08)));realm.army=totalTroops(a);
 }
 for(const war of world.wars.filter(x=>x.active)){const aa=armyFor(world,war.a),bb=armyFor(world,war.b);if(!aa||!bb)continue;if(aa.position===bb.position){if(world.tick-war.lastBattle>=2)resolveCampaignClash(world,war,aa,bb)}else{const previousA=aa.position,previousB=bb.position;for(const army of [aa,bb]){
 if(army.commandMode==='player'){
  if(['march','attack','siege','defend'].includes(army.orderType)){
   if(army.position===army.destination){if(army.orderType==='attack'||army.orderType==='siege'){army.siegeTarget=army.destination;army.stance='besieging';army.lastDecision='Player-directed siege of '+(province(world,army.destination)?.name||army.destination);}else if(army.orderType==='defend'){army.stance='defending';army.lastDecision='Holding defensive position at '+(province(world,army.position)?.name||army.position);}}
   else if(army.route.length){const next=army.route[0],p=province(world,next);if(p&&p.owner===army.realm){army.position=next;army.province=next;army.route.shift();note(world,army.realm+' army follows player order to '+p.name+'.');}else if(p&&p.id===army.destination&&(army.orderType==='attack'||army.orderType==='siege')){army.position=next;army.province=next;army.route.shift();army.siegeTarget=next;army.stance='besieging';note(world,army.realm+' army reaches player-selected siege target '+p.name+'.');}}
  }
 }else if(!army.siegeTarget)decideMarch(world,army,war);
}const met=aa.position===bb.position||(aa.position===previousB&&bb.position===previousA);if(met&&world.tick-war.lastBattle>=2)resolveCampaignClash(world,war,aa,bb)}progressSieges(world,war);const ownedA=world.provinces.filter(p=>p.owner===war.a).length,ownedB=world.provinces.filter(p=>p.owner===war.b).length;if(ownedA===0||ownedB===0){const victor=ownedA===0?bb:aa,defeated=ownedA===0?aa:bb,captured=totalTroops(defeated);victor.prisoners+=Math.round(captured*.5);for(const u of defeated.units)u.count=0;war.active=false;note(world,defeated.realm+' capitulates after losing its final province. '+victor.realm+' captures the remaining field army.')}else if((war.warScore>=75||war.warScore<=-75)&&war.conquestStarted){war.active=false;note(world,'The war between '+war.a+' and '+war.b+' ends after territorial conquest and a decisive campaign.')}}
 for(const r of world.realms){const a=armyFor(world,r.name);r.army=totalTroops(a);r.wealth=clamp(r.wealth+(a.treasury/Math.max(1,r.wealth+1)-1)*.04,0,100)}
}
function applyLosses(a,rate){for(const u of a.units){const lost=Math.min(u.count,Math.round(u.count*rate*(.8+Math.random()*.4)));u.count-=lost;u.morale=clamp(u.morale-5,0,100)}}
function battleArmy(world,realm,side){
 const a=armyFor(world,realm),g=generalFor(world,a);
 const raw=NeuralTactics.makeArmy(side);
 const total=totalTroops(a),sum=a.units.reduce((s,u)=>s+u.count,0)||1;
 raw.forEach((u,i)=>{const source=a.units[i%a.units.length];u.count=Math.max(0,Math.round(total*(source.count/sum)));u.start=Math.max(1,u.count);const traitQuality={'Logistician':2,'Shock commander':5,'Mountain tactician':4,'Skirmisher':3,'Veteran leader':4}[g.trait]||0;const temperamentQuality={'Cautious':0,'Aggressive':4,'Defensive':2,'Cunning':3,'Pragmatic':1}[g.personality]||0;const temperamentMorale={'Cautious':3,'Aggressive':-2,'Defensive':4,'Cunning':1,'Pragmatic':2}[g.personality]||0;u.quality=clamp(50+source.experience*.55+g.command*.12+(source.equipment-70)*.25+traitQuality+temperamentQuality,20,100);u.morale=clamp(source.morale+(g.trait==='Veteran leader'?5:0)+temperamentMorale,0,100);u.supply=clamp(a.supply+(g.trait==='Logistician'?8:0),0,100);u.experience=source.experience});
 return raw;
}
function settleBattle(world,attacker,defender,battleA,battleB){
 const aa=armyFor(world,attacker),bb=armyFor(world,defender);
 const apply=(campaign,field)=>{const total=field.reduce((s,u)=>s+u.count,0),initial=field.reduce((s,u)=>s+u.start,0),survival=clamp(total/Math.max(1,initial),0,1);let remaining=total;campaign.units.forEach((u,i)=>{const before=u.count,share=field[i%field.length]?.count/Math.max(1,field.reduce((s,x)=>s+x.start,0));u.count=Math.max(0,Math.round(total*share));const lost=Math.max(0,before-u.count);u.morale=clamp(u.morale-lost/Math.max(1,before)*35+4,0,100);u.experience=clamp(u.experience+(lost>0?1:2),0,100);remaining-=u.count});campaign.supply=clamp(campaign.supply-18,0,100);campaign.readiness=clamp(campaign.readiness-12,0,100);campaign.veterans+=Math.round(total*.025);return {initial,survivors:total,casualties:Math.max(0,initial-total),survival}};
 const ra=apply(aa,battleA),rb=apply(bb,battleB);
 const scoreA=armyPower(aa),scoreB=armyPower(bb),margin=Math.abs(scoreA-scoreB)/Math.max(1,scoreA+scoreB),winner=(ra.casualties+rb.casualties===0||margin<.025)?null:(scoreA>scoreB?aa:bb),loser=winner===aa?bb:winner===bb?aa:null;
 if(winner&&loser)winner.prisoners+=Math.round((winner===aa?rb.casualties:ra.casualties)*.12);
 const province=loser?(world.provinces.find(p=>p.id===loser.province)||world.provinces.find(p=>p.owner===loser.realm)):null;
 if(winner&&province){province.owner=winner.realm;province.devastation=clamp(province.devastation+12,0,100);winner.province=province.id;loser.province=world.provinces.find(p=>p.owner===loser.realm&&p.id!==province.id)?.id||loser.province}
 const war=world.wars.find(x=>x.active&&[x.a,x.b].includes(attacker)&&[x.a,x.b].includes(defender));if(war){if(winner)war.warScore=clamp(war.warScore+(winner===aa?18:-18),-100,100);war.lastBattle=world.tick}
 if(winner){const wg=generalFor(world,winner);wg.experience+=5;wg.command=clamp(wg.command+.6,1,100)}
 world.realms.forEach(r=>{const a=armyFor(world,r.name);r.army=totalTroops(a)});
 note(world,winner?'Player-commanded battle: '+winner.realm+' wins; '+ra.casualties+' attackers and '+rb.casualties+' defenders are lost. Prisoners and veteran experience are added; '+(province?province.name+' changes hands.':'no province is captured.'):'Player-commanded battle ends in a stalemate. Casualties and veteran experience are recorded, but no province changes hands.');
 return {winner:winner?.realm||'Draw',attacker:ra,defender:rb,province:winner?province?.name||null:null};
}
function view(world){
 const troops=a=>totalTroops(a);
 return {provinces:world.provinces,generals:world.generals,armies:world.armies.map(a=>({...a,total:troops(a),power:Math.round(armyPower(a)),general:generalFor(world,a)})),wars:world.wars,log:world.campaignLog};
}
window.CampaignWorld={init,month,view,armyFor,battleArmy,settleBattle,totalTroops,armyPower,routeTo,hasSupplyLine,issueOrder,assignGeneral,commandGroup};
})();