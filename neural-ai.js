/* Unit-level tactical reinforcement learning for Ashen Crowns.
   Shared 22 -> 32 -> 9 Q-network; per-unit observations; replay; TD learning;
   league evaluation and elite-policy retention. */
(()=>{'use strict';
const ACTIONS=['advance','hold','flank-left','flank-right','focus-fire','rally','withdraw','guard-flank','reform'];
const INPUTS=22,HIDDEN=32,OUTPUTS=ACTIONS.length;
const rand=()=>((Math.random()*2-1)*Math.sqrt(2/(INPUTS+HIDDEN)));
function validWeights(saved){return !!(saved&&Array.isArray(saved.w1)&&saved.w1.length===HIDDEN&&saved.w1.every(r=>Array.isArray(r)&&r.length===INPUTS&&r.every(Number.isFinite))&&Array.isArray(saved.b1)&&saved.b1.length===HIDDEN&&saved.b1.every(Number.isFinite)&&Array.isArray(saved.w2)&&saved.w2.length===OUTPUTS&&saved.w2.every(r=>Array.isArray(r)&&r.length===HIDDEN&&r.every(Number.isFinite))&&Array.isArray(saved.b2)&&saved.b2.length===OUTPUTS&&saved.b2.every(Number.isFinite))}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
class DenseQNetwork{
 constructor(saved){if(validWeights(saved)){this.w1=saved.w1;this.b1=saved.b1;this.w2=saved.w2;this.b2=saved.b2;this.updates=saved.updates||0;return}
 this.w1=Array.from({length:HIDDEN},()=>Array.from({length:INPUTS},rand));this.b1=Array(HIDDEN).fill(0);this.w2=Array.from({length:OUTPUTS},()=>Array.from({length:HIDDEN},rand));this.b2=Array(OUTPUTS).fill(0);this.updates=0}
 forward(x){const h=this.w1.map((w,i)=>Math.tanh(w.reduce((s,v,j)=>s+v*(Number.isFinite(x?.[j])?x[j]:0),this.b1[i])));const q=this.w2.map((w,i)=>w.reduce((s,v,j)=>s+v*h[j],this.b2[i]));return {h,q:q.map(v=>Number.isFinite(v)?Math.max(-30,Math.min(30,v)):0)}}
 choose(x,epsilon=0){if(Math.random()<epsilon)return Math.floor(Math.random()*OUTPUTS);const q=this.forward(x).q;let best=0;for(let i=1;i<q.length;i++)if(q[i]>q[best])best=i;return best}
 train(x,a,target,lr=.0002){if(!Array.isArray(x)||!Number.isInteger(a)||a<0||a>=OUTPUTS||!Number.isFinite(target))return 0;const {h,q}=this.forward(x),err=Math.max(-2,Math.min(2,q[a]-target)),dh=this.w2[a].slice();for(let j=0;j<HIDDEN;j++)this.w2[a][j]-=lr*err*h[j];this.b2[a]-=lr*err;for(let j=0;j<HIDDEN;j++){const g=err*dh[j]*(1-h[j]*h[j]);for(let k=0;k<INPUTS;k++)this.w1[j][k]-=lr*g*(x[k]||0);this.b1[j]-=lr*g;for(let k=0;k<INPUTS;k++)this.w1[j][k]=Math.max(-8,Math.min(8,this.w1[j][k]));this.b1[j]=Math.max(-8,Math.min(8,this.b1[j]))}for(let j=0;j<HIDDEN;j++)this.w2[a][j]=Math.max(-8,Math.min(8,this.w2[a][j]));this.b2[a]=Math.max(-8,Math.min(8,this.b2[a]));this.updates++;return Math.abs(err)}
 export(){return {w1:this.w1,b1:this.b1,w2:this.w2,b2:this.b2,updates:this.updates}}
 clone(){return new DenseQNetwork(JSON.parse(JSON.stringify(this.export())))}
}
const formationOffset=(i,n,formation)=>{const row=Math.floor(i/3),col=(i%3)-1;if(formation==='line')return {x:col*34,y:row*23};if(formation==='wedge')return {x:Math.abs(col)*23,y:row*26+Math.abs(col)*12};if(formation==='column')return {x:col*13,y:row*34};return {x:col*27,y:row*26}};
function makeArmy(side){const names=['Vanguard','Left Wing','Right Wing','Reserve','Archers','Cavalry'];return names.map((name,i)=>{const formation=i===0?'wedge':i===4?'line':'line',o=formationOffset(i,6,formation),x=side==='A'?105+o.x:695-o.x,y=100+i*48+o.y*.3;return {id:side+'-'+i,name,side,x,y,anchorX:x,anchorY:y,count:i===4?95:120,start:i===4?95:120,morale:76+Math.random()*14,cohesion:75+Math.random()*20,supply:82+Math.random()*16,quality:55+Math.random()*25,wounded:0,formation,order:'advance',target:null,alive:true,routing:false,flankBonus:0}})}
function nearest(unit,foes){return foes.filter(x=>x.count>0).sort((a,b)=>{const da=Math.hypot(a.x-unit.x,a.y-unit.y)-(unit.name==='Cavalry'&&a.routing?125:0),db=Math.hypot(b.x-unit.x,b.y-unit.y)-(unit.name==='Cavalry'&&b.routing?125:0);return da-db})[0]||null}
function observation(u,foe,friendCount,terrain,phase){const t=foe||u;return [u.count/u.start,u.morale/100,u.cohesion/100,u.supply/100,u.quality/100,u.wounded/u.start,u.x/900,u.y/440,(t.x-u.x)/900,(t.y-u.y)/440,t.count/t.start,t.morale/100,t.cohesion/100,t.quality/100,friendCount/6,terrain==='hills'?1:0,terrain==='forest'?1:0,terrain==='river'?1:0,phase/24,u.order==='hold'?1:0,u.order==='flank'?1:0,u.formation==='wedge'?1:0]}
function terrainAt(x,y,terrain){if(terrain==='river'&&x>405&&x<500)return {move:.48,defence:.78,attack:.78,kind:'river'};if(terrain==='forest'&&x>300&&x<610&&y>55&&y<390)return {move:.78,defence:1.18,attack:.94,kind:'forest'};if(terrain==='hills'&&y>130&&y<310)return {move:.82,defence:1.22,attack:.92,kind:'hill'};return {move:1,defence:1,attack:1,kind:'open'}}
function command(unit,action,foes){const target=(unit.manualTarget&&foes.find(x=>x.id===unit.manualTarget&&x.count>0))||nearest(unit,foes);if(target)unit.target=target.id;unit.order=action==='advance'?'advance':action==='hold'?'hold':action==='flank-left'||action==='flank-right'?'flank':action==='focus-fire'?'focus-fire':action==='rally'?'rally':action==='withdraw'?'withdraw':action==='guard-flank'?'guard-flank':'reform';if(action==='flank-left')unit.flankSide=-1;if(action==='flank-right')unit.flankSide=1;if(action==='rally'){unit.morale=Math.min(100,unit.morale+9);unit.cohesion=Math.min(100,unit.cohesion+4)}if(action==='reform')unit.cohesion=Math.min(100,unit.cohesion+7);if(action==='hold'||action==='guard-flank')unit.cohesion=Math.min(100,unit.cohesion+2);return target}
function moveToward(u,x,y,step,terrain){const dx=x-u.x,dy=y-u.y,d=Math.hypot(dx,dy);if(d<1)return;const cost=terrainAt(u.x,u.y,terrain).move,travel=Math.min(d,step*cost);u.x=clamp(u.x+dx/d*travel,22,878);u.y=clamp(u.y+dy/d*travel,22,418)}
function resolvePhase(army,foes,policy,terrain,phase,epsilon=0,memory=null){const events=[],living=army.filter(x=>x.count>0),center={x:living.reduce((n,u)=>n+u.x,0)/Math.max(1,living.length),y:living.reduce((n,u)=>n+u.y,0)/Math.max(1,living.length)};for(const u of army){if(u.count<=0)continue;const foe=(u.manualTarget&&foes.find(x=>x.id===u.manualTarget&&x.count>0))||nearest(u,foes);if(!foe)continue;
 const allies=army.filter(x=>x!==u&&x.count>0),near=allies.filter(x=>Math.hypot(x.x-u.x,x.y-u.y)<115),support=near.length;
 if(u.morale<17){u.routing=true;u.order='withdraw';const dx=u.side==='A'?-1:1;moveToward(u,u.x+dx*180,u.y+(u.y<220?-35:35),28,terrain);u.morale=Math.max(0,u.morale-1.2);u.count=Math.max(0,u.count-(u.x<=23||u.x>=877?Math.max(3,Math.round(u.count*.18)):1));events.push(u.name+' breaks and begins routing.');continue}
 const s=observation(u,foe,allies.length,terrain,phase),initialDistance=Math.hypot(foe.x-u.x,foe.y-u.y),moraleBefore=u.morale,cohesionBefore=u.cohesion;let loss=0,act;if(u.manualOrder){act=ACTIONS.indexOf(u.manualOrder);if(act<0)act=0}else act=policy.choose(s,epsilon);
 command(u,ACTIONS[act],foes);
 const side=u.side==='A'?1:-1, flank=u.order==='flank', lateral=u.flankSide||((u.y<foe.y)?-1:1);
 const slot=formationOffset(army.indexOf(u),army.length,u.formation);let tx=foe.x-side*55+slot.x*.65,ty=foe.y+(flank?lateral*105:0)+slot.y*.65;
 if(u.order==='withdraw'){tx=u.anchorX-side*130;ty=u.anchorY}
 if(u.order==='hold'||u.order==='guard-flank'){tx=u.x;ty=u.y}
 if(u.order==='reform'){tx=center.x+slot.x;ty=center.y+slot.y}
 if(u.order==='rally'){tx=u.x;ty=u.y}
 moveToward(u,tx,ty,u.order==='flank'?24:18,terrain);
 // Separate overlapping friendly units and measure formation cohesion against their anchor slots.
 for(const ally of allies){const dx=u.x-ally.x,dy=u.y-ally.y,d=Math.hypot(dx,dy);if(d>0&&d<23){u.x=clamp(u.x+dx/d*5,22,878);u.y=clamp(u.y+dy/d*5,22,418)}}
 const slotError=Math.hypot(u.x-(center.x+slot.x),u.y-(center.y+slot.y));u.cohesion=clamp(u.cohesion+(support>=2?1.2:-.45)-Math.max(0,slotError-45)*.018,0,100);
 const distance=Math.hypot(foe.x-u.x,foe.y-u.y),terrainU=terrainAt(u.x,u.y,terrain),terrainF=terrainAt(foe.x,foe.y,terrain);
 const isFlank=flank&&Math.abs(u.y-foe.y)>48&&distance<190;u.flankBonus=isFlank?1.35:1;
 const range=u.name==='Archers'?235:105;
 if(distance<range){const orderMod={advance:1.04,hold:.9,flank:1.15,'focus-fire':1.28,rally:.62,withdraw:.3,'guard-flank':.92,reform:.65}[u.order]||1;
 const moraleMod=.35+.65*u.morale/100,cohesionMod=.55+.45*u.cohesion/100,supportMod=1+Math.min(.18,support*.06),pursuitMod=foe.routing&&u.name==='Cavalry'?1.55:foe.routing?1.2:1;
 const damage=Math.max(1,Math.round((u.quality/19)*moraleMod*cohesionMod*supportMod*orderMod*terrainU.attack*terrainF.defence*u.flankBonus*pursuitMod*(.65+Math.random()*.7)));
 const before=foe.count;foe.count=Math.max(0,foe.count-damage);loss=before-foe.count;foe.wounded+=loss*.35;foe.morale=Math.max(0,foe.morale-loss*(foe.routing?.18:.13));foe.cohesion=Math.max(0,foe.cohesion-(u.order==='focus-fire'?2.2:1.25));
 if(foe.morale<17&&!foe.routing){foe.routing=true;foe.order='withdraw';events.push(foe.name+' loses nerve and routs.')}
 // Nearby units witness losses; disciplined support prevents morale collapse.
 const shock=loss*.035/(1+support*.35);for(const ally of foes.filter(x=>x!==foe&&x.count>0&&Math.hypot(x.x-foe.x,x.y-foe.y)<105))ally.morale=Math.max(0,ally.morale-shock);
 u.supply=Math.max(0,u.supply-.5);u.morale=clamp(u.morale+(u.order==='rally'?1.5:-.08),0,100);
 
 }
 if(memory){const remaining=nearest(u,foes)||foe,afterDistance=Math.hypot(remaining.x-u.x,remaining.y-u.y),progress=Math.max(-25,Math.min(25,initialDistance-afterDistance));const reward=loss*.12+progress*.012+(support>=2?.08:0)+(u.cohesion-cohesionBefore)*.012+(u.morale-moraleBefore)*.01-(u.count<u.start*.3?1.1:0)+(u.order==='rally'?.06:0);const ns=observation(u,remaining,allies.length,terrain,phase+1);memory.push({s,a:act,r:reward,ns,done:phase>=23||!foes.some(x=>x.count>0)||u.count<=0})}if(u.supply<20){u.morale=Math.max(0,u.morale-.35);u.cohesion=Math.max(0,u.cohesion-.3)}
 if(u.morale<32&&!u.routing&&Math.random()<.08){u.order='withdraw';u.morale=Math.max(0,u.morale-1)}
 }
 return events}
function simulateBattle(net,epsilon=0,enemyNet=net,terrain='plain',learn=false){const a=makeArmy('A'),b=makeArmy('B'),memory=learn?(net._memory||(net._memory=[])):null,memoryStart=memory?memory.length:0;let totalReward=0,events=[];for(let phase=0;phase<24;phase++){events.push(...resolvePhase(a,b,net,terrain,phase,epsilon,memory));events.push(...resolvePhase(b,a,enemyNet,terrain,phase,epsilon,null));for(const u of [...a,...b]){if(u.count<=0)continue;const nearestEnemy=nearest(u,u.side==='A'?b:a);if(nearestEnemy&&u.routing&&Math.hypot(nearestEnemy.x-u.x,nearestEnemy.y-u.y)<130&&nearestEnemy.name==='Cavalry')u.count=Math.max(0,u.count-1)}}
 if(memory){totalReward=memory.slice(memoryStart).reduce((sum,e)=>sum+e.r,0);if(memory.length>12000)memory.splice(0,memory.length-12000)}const score=army=>army.reduce((s,u)=>s+u.count*(.6+u.morale/250)+(u.routing?-u.count*.25:0),0);return {win:score(a)>score(b),scoreA:score(a),scoreB:score(b),reward:totalReward,armyA:a,armyB:b,events}}
class TacticalLearner{
 constructor(){let saved=null,meta={};try{saved=JSON.parse(localStorage.getItem('ashen-neural-policy-v2'));if(!validWeights(saved))saved=window.AshenCrownsTrainedPolicy||null;meta=JSON.parse(localStorage.getItem('ashen-neural-meta-v2'))||{}}catch{}this.net=new DenseQNetwork(saved);this.memory=[];this.net._memory=this.memory;this.epsilon=meta.epsilon??.18;this.games=meta.games||0;this.wins=meta.wins||0;this.losses=meta.losses||0;this.rewardTotal=meta.rewardTotal||0;this.history=meta.history||[];this.elite=meta.elite||[];this.bestWinRate=meta.bestWinRate||0}
 observe(u,e,terrain,phase){return observation(u,e,1,terrain,phase)}
 act(s,explore=true){return this.net.choose(s,explore?this.epsilon:0)}
 remember(s,a,r,ns,done){this.memory.push({s,a,r,ns,done});if(this.memory.length>12000)this.memory.shift();this.rewardTotal+=r}
 replay(batch=48){if(!this.memory.length)return 0;let loss=0;for(let i=0;i<batch;i++){const e=this.memory[Math.floor(Math.random()*this.memory.length)],next=e.done?0:Math.max(...this.net.forward(e.ns).q),target=e.r+(e.done?0:.92*next);loss+=this.net.train(e.s,e.a,target)}return loss/batch}
 finish(win){this.games++;win?this.wins++:this.losses++;for(let i=0;i<12;i++)this.replay(48);this.epsilon=Math.max(.025,this.epsilon*.9994);this.history.push({games:this.games,winRate:this.wins/this.games});if(this.history.length>200)this.history.shift();this.persist()}
 evaluate(policy=this.net,opponent=this.net.clone(),games=40){let wins=0;for(let i=0;i<games;i++){const terrain=['plain','hills','forest','river'][i%4];if(simulateBattle(policy,0,opponent,terrain).win)wins++}return wins/games}
 tournament(){const candidate=this.net.clone(),baseline=this.elite.length?new DenseQNetwork(this.elite[0].weights):new DenseQNetwork();const rate=this.evaluate(candidate,baseline,60);if(rate>this.bestWinRate){this.bestWinRate=rate;this.elite.unshift({weights:candidate.export(),winRate:rate,games:this.games});this.elite=this.elite.slice(0,5);this.net=candidate;this.net._memory=this.memory}return {rate,best:this.bestWinRate,retained:this.elite.length}}
 trainEpisodes(n,callback){let done=0;const batch=()=>{const end=Math.min(n,done+25);for(;done<end;done++){const opponent=this.elite.length&&Math.random()<.35?new DenseQNetwork(this.elite[Math.floor(Math.random()*this.elite.length)].weights):this.net;const result=simulateBattle(this.net,this.epsilon,opponent,['plain','hills','forest','river'][done%4],true);this.games++;result.win?this.wins++:this.losses++;this.replay(32);this.rewardTotal+=result.reward;if(done%100===99){this.epsilon=Math.max(.025,this.epsilon*.995);this.history.push({games:this.games,winRate:this.wins/Math.max(1,this.games)})}}if(done>=n){const tournament=this.tournament();this.persist();callback?.(done,n,tournament)}else{callback?.(done,n,null);setTimeout(batch,0)}};batch()}
 persist(){try{localStorage.setItem('ashen-neural-policy-v2',JSON.stringify(this.net.export()));localStorage.setItem('ashen-neural-meta-v2',JSON.stringify({games:this.games,wins:this.wins,losses:this.losses,rewardTotal:this.rewardTotal,epsilon:this.epsilon,history:this.history,bestWinRate:this.bestWinRate,elite:this.elite}))}catch{}}
 reset(){this.net=new DenseQNetwork();this.net._memory=this.memory=[];this.epsilon=.18;this.games=this.wins=this.losses=this.rewardTotal=0;this.history=[];this.elite=[];this.bestWinRate=0;localStorage.removeItem('ashen-neural-policy-v2');localStorage.removeItem('ashen-neural-meta-v2')}
}
window.NeuralTactics={TacticalLearner,ACTIONS,DenseQNetwork,makeArmy,nearest,observation,command,terrainAt,resolvePhase,simulateBattle};
})();