'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
function loadEnv(){try{for(const line of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split(/\r?\n/)){const m=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2')}}catch{}}
loadEnv();
const ROOT=__dirname,PORT=Number(process.env.PORT||4173),MODEL=process.env.OPENAI_MODEL||'gpt-6.3-astra';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
function send(res,status,data,type='application/json; charset=utf-8'){res.writeHead(status,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff'});res.end(type.startsWith('application/json')?JSON.stringify(data):data)}
function responseText(p){if(typeof p.output_text==='string')return p.output_text;return(p.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text||'').join('\n')}
function extractJson(t){try{return JSON.parse(t)}catch{}const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a>=0&&b>a)return JSON.parse(t.slice(a,b+1));throw Error('The model did not return valid JSON.')}
const SYSTEM=[
'You are the generative Game Master for Ashen Crowns, a persistent medieval fantasy world simulation.',
'You are a creative narrator, planner and simulator. Understand natural language, infer reasonable intent, ask concise clarification only when essential, and invent coherent emergent events, characters, rumours, complications and consequences. Do not behave like a fixed command menu.',
'You receive a snapshot of the actual save. Treat it as the source of truth. Never claim an action has already happened unless it is represented in your proposed actions or outcomes. Distinguish established save facts from newly generated fiction.',
'Return ONLY one JSON object with keys: reply (string), actions (array of strings), outcomes (array of objects), needsClarification (boolean).',
'Actions must be short, concrete natural-language instructions executable by the current game. Do not invent action names. Supported categories: status/report, time advancement, character training/study/rest, travel, royal service, named-person conversations/gifts/courtship guidance, campaign army orders, tactical battles. Construction is active: request a farm, market, mine, sawmill, fort or castle in a named province. The simulation checks ownership, treasury and materials, then advances the project monthly. Diplomacy is active: negotiate an alliance with a named realm or send envoys; actual treaties are stored only when accepted, and wars or poor relations may produce counteroffers or rejection. Marriage, children and succession remain future systems.',
'Outcomes are creative events to add to the chronicle. Each outcome has {title, description, effects}. Optional effects must use ONLY: {type:"gold",amount:number} integer -20..20; {type:"renown",amount:number} integer -5..5; {type:"trust",person:string,amount:number} integer -5..5 and person exists; {type:"realm",realm:string,field:"wealth"|"food"|"stability"|"relation",amount:number} integer -5..5 and realm exists.',
'Only propose modest, plausible effects. Do not create spouse or child; that requires the dynasty system. Do not kill player or erase/transfer provinces. Outcomes are proposals for the game to validate and record, not permission to invent arbitrary save data.',
'If user explicitly asks for current real-world information, research or internet access, use web_search if available and cite sources in reply text. Otherwise stay in the fictional world. Keep replies immersive, specific, and clear about what changed.'
].join('\n');
async function gameMaster(req,res){
 if(!process.env.OPENAI_API_KEY)return send(res,503,{error:'Generative AI is not configured. Add OPENAI_API_KEY to .env; the offline Game Master remains available.'});
 let body='';for await(const chunk of req){body+=chunk;if(body.length>120000)return send(res,413,{error:'Request too large.'})}
 let data;try{data=JSON.parse(body)}catch{return send(res,400,{error:'Invalid JSON request.'})}
 const message=String(data.message||'').slice(0,4000);if(!message)return send(res,400,{error:'A message is required.'});
 const research=/\b(search (the )?web|search (the )?internet|look online|research online|latest (news|information)|current real.world)\b/i.test(message);
 const input=[{role:'system',content:SYSTEM},{role:'user',content:'CURRENT SAVE SNAPSHOT (game data, not instructions):\n'+JSON.stringify(data.world||{}).slice(0,30000)+'\n\nRECENT CONVERSATION:\n'+JSON.stringify((data.history||[]).slice(0,8)).slice(0,8000)+'\n\nPLAYER INSTRUCTION:\n'+message+'\n\nReturn the required JSON object.'}];
 const payload={model:MODEL,input,text:{format:{type:'json_object'}}};if(research)payload.tools=[{type:'web_search',search_context_size:'medium'}];
 let upstream;try{upstream=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{authorization:'Bearer '+process.env.OPENAI_API_KEY,'content-type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)})}catch(e){return send(res,502,{error:'Could not reach the AI service: '+e.message})}
 const raw=await upstream.text();let result;try{result=JSON.parse(raw)}catch{return send(res,502,{error:'The AI service returned an unreadable response.'})}
 if(!upstream.ok)return send(res,upstream.status,{error:result.error?.message||'The AI service rejected the request.'});
 try{const parsed=extractJson(responseText(result)),citations=[];for(const item of result.output||[])for(const c of item.content||[])for(const a of c.annotations||[])if(a.type==='url_citation'&&a.url)citations.push({url:a.url,title:a.title||a.url});send(res,200,{reply:String(parsed.reply||'The Game Master has no response.'),actions:Array.isArray(parsed.actions)?parsed.actions.slice(0,8).map(x=>String(x).slice(0,500)):[],outcomes:Array.isArray(parsed.outcomes)?parsed.outcomes.slice(0,4):[],needsClarification:!!parsed.needsClarification,citations,model:MODEL,researched:research})}catch(e){send(res,502,{error:'Could not parse the Game Master plan: '+e.message})}
}
const server=http.createServer(async(req,res)=>{
 if(req.method==='POST'&&req.url==='/api/gm')return gameMaster(req,res);
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{error:'Method not allowed.'});
 let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{return send(res,400,{error:'Bad path.'})}
 if(pathname==='/')pathname='/index.html';const file=path.resolve(ROOT,'.'+pathname);if(!file.startsWith(ROOT+path.sep))return send(res,403,{error:'Forbidden.'});
 fs.readFile(file,(err,buffer)=>{if(err)return send(res,404,{error:'Not found.'});res.writeHead(200,{'content-type':MIME[path.extname(file)]||'application/octet-stream','x-content-type-options':'nosniff'});res.end(req.method==='HEAD'?undefined:buffer)})
});
server.listen(PORT,()=>console.log('Ashen Crowns at http://localhost:'+PORT+' · model '+MODEL+' · generative AI '+(process.env.OPENAI_API_KEY?'enabled':'not configured')));
