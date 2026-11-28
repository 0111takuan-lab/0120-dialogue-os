// 0120' Dialogue OS v11.1 — Node.js 20+, standard library only
// Set OPENAI_API_KEY, DIALOGUE_ACCESS_TOKEN (long random secret), ALLOWED_ORIGIN, MODEL.
// Deliberately refuse AI traffic until a private access token is configured.
import http from 'node:http';
import { randomUUID, timingSafeEqual, createHash } from 'node:crypto';
const PORT = Number(process.env.PORT || 8787);
const MODEL = process.env.MODEL || 'gpt-4.1-mini';
const ORIGIN = (process.env.ALLOWED_ORIGIN || 'http://localhost:8000').replace(/\/$/, '');
const API_KEY = process.env.OPENAI_API_KEY || '';
const TOKEN = process.env.DIALOGUE_ACCESS_TOKEN || '';
const LOG_PREFIX = '[0120-backend]';
const stages = [
 '受容：相手の意図を確認し、早急な結論を避け、必要に応じて一つだけ質問する。',
 '構造化：事実、解釈、課題、選択肢を区別して簡潔に整理する。',
 '俯瞰：別の仮説や視点を検討し、不確実性と反証可能性を明示する。',
 '統合：ここまでの論点をまとめ、利用者自身が選べる次の一歩を提示する。'
];
const reqTimes = new Map(); let totalRequests = 0; const boot = Date.now();
function corsHeaders(origin){ return {
 'Content-Type':'application/json; charset=utf-8',
 'Access-Control-Allow-Origin': origin === ORIGIN ? origin : ORIGIN,
 'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
 'Access-Control-Allow-Headers':'Content-Type, X-0120-Access-Token',
 'Vary':'Origin', 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer'
}; }
function send(res,code,data,origin){res.writeHead(code,corsHeaders(origin));res.end(JSON.stringify(data));}
function matchSecret(actual,expected){if(!expected||expected.length<24||!actual)return false;
 const a=createHash('sha256').update(actual).digest();
 const b=createHash('sha256').update(expected).digest();return timingSafeEqual(a,b);}
function log(id,route,code,extra=''){console.log(`${LOG_PREFIX} id=${id} route=${route} status=${code} ${extra}`.trim());}
const server=http.createServer(async(req,res)=>{
 const id=randomUUID().slice(0,8), path=(req.url||'').split('?')[0], origin=req.headers.origin;
 if(origin && origin!==ORIGIN){send(res,403,{error:'CORS_ORIGIN_DENIED',detail:'ALLOWED_ORIGIN と公開サイトのドメインが一致しません',requestId:id});log(id,path,403,'origin-denied');return;}
 if(req.method==='OPTIONS') {res.writeHead(204,corsHeaders(origin));res.end();log(id,path,204,'preflight');return;}
 if(path==='/health'&&req.method==='GET') {send(res,200,{ok:true,service:'0120-dialogue-os-v11.1',aiEnabled:Boolean(API_KEY&&TOKEN.length>=24),uptimeSeconds:Math.round((Date.now()-boot)/1000)},origin);log(id,path,200);return;}
 if(path==='/diagnostics'&&req.method==='GET') {send(res,200,{ok:true,service:'0120-dialogue-os-v11.1',aiEnabled:Boolean(API_KEY&&TOKEN.length>=24),allowedOrigin:ORIGIN,requiredAuth:'X-0120-Access-Token',note:'診断情報のみ。秘密情報は公開しません'},origin);log(id,path,200);return;}
 if(path!=='/api/chat'||req.method!=='POST'){send(res,404,{error:'NOT_FOUND',detail:'このURLにページはありません。動作確認は /health を使用してください',requestId:id},origin);log(id,path,404);return;}
 // The public static site cannot keep credentials secret. Requiring a separate private
 // access token limits casual unauthorized use; it is not a full user-account system.
 if(!TOKEN||TOKEN.length<24){send(res,503,{error:'ACCESS_TOKEN_NOT_CONFIGURED',detail:'Render の DIALOGUE_ACCESS_TOKEN を設定してください',requestId:id},origin);log(id,path,503);return;}
 if(!matchSecret(req.headers['x-0120-access-token']||'',TOKEN)){send(res,401,{error:'ACCESS_DENIED',detail:'接続トークンが未入力または一致しません',requestId:id},origin);log(id,path,401);return;}
 if(!API_KEY){send(res,503,{error:'API_KEY_NOT_CONFIGURED',detail:'AI APIキーが未設定です',requestId:id},origin);log(id,path,503);return;}
 const ip=req.socket.remoteAddress||'unknown',now=Date.now();
 const recent=(reqTimes.get(ip)||[]).filter(ts=>now-ts<60000);
 if(recent.length>=6){send(res,429,{error:'RATE_LIMIT',detail:'1分あたりの利用上限に達しました',requestId:id},origin);log(id,path,429);return;}
 recent.push(now);reqTimes.set(ip,recent);
 // Per-instance emergency cap; Render restarts reset it. Set account-level spend limits as well.
 const maxRequests = Math.max(1,Math.min(500,Number(process.env.MAX_AI_REQUESTS_PER_BOOT)||40));
 if(totalRequests>=maxRequests){send(res,429,{error:'INSTANCE_LIMIT',detail:'今回の起動中の利用上限に達しました',requestId:id},origin);log(id,path,429);return;}
 totalRequests++;
 try{
  let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>32000)throw Object.assign(new Error('入力サイズが大きすぎます'),{http:413});}
  let data;try{data=JSON.parse(raw)}catch{throw Object.assign(new Error('JSON形式が不正です'),{http:400});}
  if(!['baseline','0120'].includes(data.mode)||!Number.isInteger(data.stage)||data.stage<0||data.stage>3||!Array.isArray(data.messages)||data.messages.length>18)throw Object.assign(new Error('送信データの形式が不正です'),{http:400});
  const msgs=data.messages.map(m=>{if(!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>4000)throw Object.assign(new Error('メッセージ形式が不正です'),{http:400});return {role:m.role,content:m.content};});
  if(!msgs.length||msgs.at(-1).role!=='user')throw Object.assign(new Error('ユーザー入力がありません'),{http:400});
  const base='あなたは日本語で対話する支援AIです。事実と推測を区別し、利用者の判断を尊重してください。医療診断や心理状態の断定はしません。簡潔に答えてください。';
  const instructions=data.mode==='0120'?base+' 現在の対話支援方針：'+stages[data.stage]:base;
  const upstream=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,instructions,input:msgs,max_output_tokens:500,store:false}),signal:AbortSignal.timeout(45000)});
  const result=await upstream.json().catch(()=>({}));
  if(!upstream.ok){send(res,502,{error:'AI_PROVIDER_ERROR',detail:'AI事業者がHTTP '+upstream.status+' を返しました。APIの利用可能額・モデル・キーを確認してください',requestId:id},origin);log(id,path,502,'upstream='+upstream.status);return;}
  const reply=(result.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text||'').join('\n').trim();
  if(!reply){send(res,502,{error:'EMPTY_AI_RESPONSE',detail:'AIから本文が返りませんでした',requestId:id},origin);log(id,path,502,'empty');return;}
  send(res,200,{reply,model:MODEL,requestId:result.id||id},origin);log(id,path,200,'mode='+data.mode);
 }catch(err){const code=err.http||(err.name==='TimeoutError'?504:500);send(res,code,{error:code===504?'AI_TIMEOUT':'REQUEST_ERROR',detail:code===500?'サーバー側で処理に失敗しました。Render Logsを確認してください':err.message,requestId:id},origin);log(id,path,code,'error='+err.name);}
});
server.listen(PORT,'0.0.0.0',()=>console.log(`${LOG_PREFIX} v11.1 listening port=${PORT} origin=${ORIGIN} aiEnabled=${Boolean(API_KEY&&TOKEN.length>=24)}`));
