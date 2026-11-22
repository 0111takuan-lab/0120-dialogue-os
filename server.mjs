// 0120’ Dialogue OS 8.0 — Node.js 20+ (no npm dependencies)
// Start: OPENAI_API_KEY=... ALLOWED_ORIGIN=https://your-user.github.io MODEL=gpt-5.5 node server.mjs
import http from 'node:http';
import { randomUUID } from 'node:crypto';
const PORT=Number(process.env.PORT||8787);
const MODEL=process.env.MODEL||'gpt-5.5';
const ORIGIN=process.env.ALLOWED_ORIGIN||'http://localhost:8000';
const API_KEY=process.env.OPENAI_API_KEY;
const stages=[
 '受容：相手の意図を確認し、早急な結論を避け、必要に応じて一つだけ質問する。',
 '構造化：事実、解釈、課題、選択肢を区別して簡潔に整理する。',
 '俯瞰：別の仮説や視点を検討し、不確実性と反証可能性を明示する。',
 '統合：ここまでの論点をまとめ、利用者自身が選べる次の一歩を提示する。'
];
const hits=new Map();
function send(res,code,obj,origin){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':origin||ORIGIN,'Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj))}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin;
 if(origin&&origin!==ORIGIN){send(res,403,{error:'Origin not allowed'});return}
 if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'});res.end();return}
 if(req.url==='/health'&&req.method==='GET'){send(res,200,{ok:true,service:'0120-dialogue-os-v8'});return}
 if(req.url!=='/api/chat'||req.method!=='POST'){send(res,404,{error:'Not found'});return}
 if(!API_KEY){send(res,503,{error:'Server API key not configured'});return}
 const ip=req.socket.remoteAddress||'unknown',now=Date.now();const h=(hits.get(ip)||[]).filter(t=>now-t<60000);if(h.length>=10){send(res,429,{error:'Too many requests'});return}h.push(now);hits.set(ip,h);
 let raw='';try{for await(const chunk of req){raw+=chunk;if(raw.length>32000)throw Error('Request too large')}const data=JSON.parse(raw);if(!['0120','baseline'].includes(data.mode)||!Number.isInteger(data.stage)||data.stage<0||data.stage>3||!Array.isArray(data.messages)||data.messages.length>18)throw Error('Invalid request');const msgs=data.messages.map(m=>{if(!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>4000)throw Error('Invalid message');return {role:m.role,content:m.content}});if(!msgs.length||msgs.at(-1).role!=='user')throw Error('Missing user message');
 const base='あなたは日本語で対話する支援AIです。事実と推測を区別し、利用者の判断を尊重してください。医療診断や心理状態の断定はしません。簡潔に答えてください。';
 const instruction=data.mode==='0120'?base+' 現在の対話支援方針：'+stages[data.stage]:base;
 const upstream=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'Authorization':'Bearer '+API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,instructions:instruction,input:msgs,max_output_tokens:500,store:false}),signal:AbortSignal.timeout(25000)});
 const result=await upstream.json();if(!upstream.ok){send(res,502,{error:'AI provider error ('+upstream.status+')'});return}
 const reply=(result.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text||'').join('\n').trim();if(!reply){send(res,502,{error:'Empty AI response'});return}
 send(res,200,{reply,model:MODEL,requestId:result.id||randomUUID()});
 }catch(e){send(res,400,{error:e.message==='Request too large'?'Request too large':e instanceof SyntaxError?'Invalid JSON':e.message==='Invalid request'||e.message==='Invalid message'||e.message==='Missing user message'?e.message:'Request failed'})}
});
server.listen(PORT,()=>console.log('0120 Dialogue backend listening on '+PORT));
