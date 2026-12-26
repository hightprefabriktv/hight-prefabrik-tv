// Vidéos et titres fournis par le propriétaire le 26 décembre 2026.
// Les UID ne constituent pas des autorisations de lecture : les contrôles signés restent obligatoires.
const suppliedEpisodes=[{"id":"alice-1","series":"L’Héritière Magicienne","number":1,"title":"L’Héritière Magicienne — Saison 1 — Épisode 1","uid":"029115fd454b341386bd313607e4f614","sort":1},{"id":"cinquieme-1","series":"Le Cinquième Monde","number":1,"title":"Le Cinquième Monde","uid":"91d894d97b787c1f732190fd2b00127e","sort":110},{"id":"judith-1","series":"Judith la fille retrouvée","number":1,"title":"Judith la fille retrouvée","uid":"37b8e2c79c0284b61dccaddcd1cf8804","sort":120},{"id":"train-1","series":"Le Train du Masque d’Or","number":1,"title":"Le Train du Masque d’Or","uid":"8768e33e4b18b11cfa70679ff8df2562","sort":130},{"id":"royaume-1","series":"Le Royaume d’Or","number":1,"title":"Le Royaume d’Or","uid":"77810d1e12dc4d32a390d2076e88d899","sort":140},{"id":"reina-1","series":"Le Million de Reina","number":1,"title":"Le Million de Reina","uid":"ac9790a23a3fd52d887d1f94710ea24c","sort":150}];
async function syncSuppliedEpisodes(e){
 const rows=await list(e,'SELECT id,series,number,title,stream_uid,active FROM episodes');
 const pending=suppliedEpisodes.filter(x=>!rows.some(r=>r.id===x.id&&r.series===x.series&&r.number===x.number&&r.title===x.title&&r.stream_uid===x.uid&&r.active===1));
 if(!pending.length)return;
 await e.DB.batch(pending.map(x=>sql(e,
  'INSERT INTO episodes(id,series,number,title,stream_uid,sort,active) VALUES(?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET series=excluded.series,number=excluded.number,title=excluded.title,stream_uid=excluded.stream_uid,active=1',
  x.id,x.series,x.number,x.title,x.uid,x.sort)));
}
// HIGHT PREFABRIK TV — serveur Cloudflare Pages, pilote Sandbox uniquement.
// API CinetPay v1, environnement Sandbox imposé côté serveur.
// Aucun secret et aucun identifiant vidéo dans le dépôt.
const ORIGIN = 'https://hight-prefabrik-tv.pages.dev';
const STREAM = 'customer-msdlpr4p1v42wwrs.cloudflarestream.com';
const TTL = 7 * 86400;
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2,'0')).join('');
const rand = (n=16) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const now = () => Math.floor(Date.now()/1000);
const reply = (x, status=200, extra={}) => Response.json(x,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
class HttpError extends Error { constructor(status,msg){super(msg);this.status=status;} }
const fail = (status,msg) => {throw new HttpError(status,msg)};
const clean = x => typeof x === 'string' ? x.trim() : '';
const same = (a,b) => {if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;};
// Diagnostic de configuration : contrôles booléens seulement, jamais les valeurs ni les longueurs réelles.
const configChecks = e => ({
 SANDBOX_ENABLED: e.SANDBOX_ENABLED==='true',
 CINETPAY_API_KEY: /^sk_test_/.test(e.CINETPAY_API_KEY||''),
 CINETPAY_API_PASSWORD: !!e.CINETPAY_API_PASSWORD,
 CF_ACCOUNT_ID: /^[a-f0-9]{32}$/i.test(e.CF_ACCOUNT_ID||''),
 CF_STREAM_TOKEN: !!e.CF_STREAM_TOKEN,
 TEST_ACCESS_CODE: (e.TEST_ACCESS_CODE||'').length>=16,
 AUTH_PEPPER: (e.AUTH_PEPPER||'').length>=32,
 DB: !!e.DB
});
const ready = e => Object.values(configChecks(e)).every(Boolean);
const needReady = e => {if(!ready(e))fail(503,'Les essais de paiement ne sont pas encore configurés. Aucun débit.');};
async function body(req){
 if(!(req.headers.get('content-type')||'').startsWith('application/json'))fail(415,'Format JSON requis.');
 const n=Number(req.headers.get('content-length')||0);if(n>16384)fail(413,'Requête trop grande.');
 const data=await req.text();if(data.length>16384)fail(413,'Requête trop grande.');
 try{const parsed=JSON.parse(data);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))fail(400,'Requête invalide.');return parsed}catch{fail(400,'Requête invalide.')}
}
const sql=(e,q,...p)=>e.DB.prepare(q).bind(...p);
async function list(e,q,...p){return (await sql(e,q,...p).all()).results;}
async function rate(e,scope,identity,max,seconds=900){
 const id=await sha(e.AUTH_PEPPER+'|'+scope+'|'+identity+'|'+Math.floor(now()/seconds));
 const row=await sql(e,'INSERT INTO limits(id,n,expires_at) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1 RETURNING n',id,now()+seconds*2).first();
 if(row.n>max)fail(429,'Trop de tentatives. Patientez quelques minutes.');
}
async function passwordHash(password,salt,pepper){
 const key=await crypto.subtle.importKey('raw',enc.encode(password+':'+pepper),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},key,256);
 return hex(bits);
}
const cookie=req=>(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-hptv='))?.slice(12)||'';
const sessionCookie=(token,age)=>'__Host-hptv='+token+'; Path=/; Max-Age='+age+'; HttpOnly; Secure; SameSite=Lax';
async function user(req,e,required=true){
 const token=cookie(req);
 const u=/^[0-9a-f]{64}$/.test(token)?await sql(e,'SELECT u.id,u.name,u.email FROM sessions s JOIN customers u ON u.id=s.customer_id WHERE s.hash=? AND s.expires_at>?',await sha(token),now()).first():null;
 if(!u&&required)fail(401,'Connectez-vous à votre compte de test.');
 return u;
}
function safeOrderId(s){return typeof s==='string'&&/^HT[0-9a-f]{24}$/.test(s)}
function publicOrder(o){return {id:o.id,amount:o.amount,status:o.status,created_at:o.created_at,label:o.label};}
// Ne journalise jamais les secrets, URL d'appel, corps de réponses ni erreurs brutes.
// Le code de diagnostic est limité à une catégorie ou au statut HTTP.
function externalFailure(code,msg,detail){const err=new HttpError(502,msg);err.externalCode=code;err.externalDetail=detail;throw err;}
// Authentification CinetPay : catégoriser uniquement des indices fixes, sans renvoyer
// ni journaliser le texte, les en-têtes bruts, les identifiants, ou les adresses IP.
async function authRejection(res){
 if(res.headers.get('cf-mitigated')==='challenge')return 'edge_challenge';
 const kind=(res.headers.get('content-type')||'').toLowerCase();
 if(kind.includes('text/html'))return 'html_rejection';
 if(!res.body)return 'empty_rejection';
 let reader;
 try{
  reader=res.body.getReader();
  const decoder=new TextDecoder();
  let size=0,raw='';
  while(true){
   const {value,done}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>16384)return 'large_rejection';
   raw+=decoder.decode(value,{stream:true});
  }
  raw+=decoder.decode();
  if(!raw.trim())return 'empty_rejection';
  if(/^\s*</.test(raw))return 'html_rejection';
  let d;try{d=JSON.parse(raw)}catch{return 'other_rejection';}
  if(!d||typeof d!=='object')return 'json_rejection';
  const fields=[d.code,d.error_code,d.error,d.message,d.description,d.error_description,d.detail,d.error?.code,d.error?.message,d.error?.description];
  if(fields.some(x=>x===2011||x==='2011'))return 'provider_code_2011';
  const msg=fields.filter(x=>typeof x==='string').join(' ').toLowerCase();
  if(/(?:whitelist|white.?list|allow.?list|liste blanche|ip.{0,50}(?:not allowed|denied|unauthori[sz]ed|forbidden|blocked|not authori[sz]ed|non autoris|interdit|refus)|(?:blocked|unauthori[sz]ed|invalid|forbidden|non autoris).{0,30}(?:ip address|adresse ip))/.test(msg))return 'ip_restriction_reported';
  if(/invalid.credentials|invalid.api.key|invalid.password|incorrect.password|invalid.client|identifiants?.{0,30}incorrect|mot de passe.{0,30}incorrect/.test(msg))return 'credentials_rejected';
  if(/disabled.account|account.disabled|account.blocked|account.suspended|compte.{0,25}(?:bloqu|suspend|désactiv)/.test(msg))return 'account_restriction_reported';
  return 'json_rejection';
 }catch{return 'unreadable_rejection';}
 finally{if(reader){try{await reader.cancel()}catch{}}}
}
async function remote(url,options={},inspectAuth=false){
 let controller,timer;
 try{
  try{controller=new AbortController();timer=setTimeout(()=>controller.abort(),20000);}
  catch{externalFailure('timeout_setup_failed','Impossible de configurer le délai réseau.');}
  let res;
  try{res=await fetch(url,{...options,redirect:'manual',signal:controller.signal});}
  catch{externalFailure(controller.signal.aborted?'timeout':'network_error','Service externe temporairement inaccessible. Réessayez plus tard.');}
  // Aucun suivi de redirection : n'envoyons jamais des identifiants vers un autre hôte.
  if(res.status>=300&&res.status<400)externalFailure('http_'+res.status,'Redirection inattendue du service externe.');
  if(!res.ok)externalFailure('http_'+res.status,'Le service externe a refusé la requête. Vérifiez les paramètres et les autorisations.',inspectAuth?await authRejection(res):undefined);
  let data;try{data=await res.json()}catch{externalFailure(controller.signal.aborted?'timeout':'invalid_json','Réponse inattendue du service externe.');}
  return data;
 }finally{if(timer!==undefined)clearTimeout(timer);}
}
// L'adresse est configurée uniquement par l'administrateur, jamais par un client.
// Aucun repli vers l'API directe : CinetPay exige l'IPv4 fixe du VPS.
function gatewayOrigin(e){
 try{
  const u=new URL(e.CINETPAY_GATEWAY_URL);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash||
     !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(u.hostname)||
     u.origin===ORIGIN||/(^|\.)cinetpay\.(net|co|com)$/i.test(u.hostname)||
     !/^[a-f0-9]{64}$/.test(e.CINETPAY_GATEWAY_SECRET||''))return null;
  return u.origin;
 }catch{return null;}
}
async function cpRemote(e,path,options,inspectAuth=false){
 const origin=gatewayOrigin(e);
 if(!origin)externalFailure('gateway_not_configured','Passerelle Sandbox à IP fixe non configurée. Aucun nouveau paiement.');
 return remote(origin+path,{...options,headers:{...options.headers,'X-HPTV-Gateway-Key':e.CINETPAY_GATEWAY_SECRET}},inspectAuth);
}
async function cpAuth(e){
 needReady(e);
 let d;try{d=await cpRemote(e,'/v1/oauth/login',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({api_key:e.CINETPAY_API_KEY,api_password:e.CINETPAY_API_PASSWORD})},true);}catch(err){externalFailure(err?.externalCode||'auth_error',err?.externalCode==='gateway_not_configured'?err.message:'Connexion CinetPay Sandbox impossible. Vérifiez la passerelle, les identifiants et la liste blanche IP. Aucun nouveau paiement n’a été lancé par cette opération.',err?.externalDetail);}
 if(typeof d?.access_token!=='string'||!d.access_token)externalFailure('auth_not_confirmed','Authentification CinetPay Sandbox non confirmée.');
 return d.access_token;
}
async function paymentCall(e,path,method='GET',payload,authenticatedToken){
 const token=authenticatedToken||await cpAuth(e);
 return cpRemote(e,path,{method,headers:{'Accept':'application/json','Content-Type':'application/json',Authorization:'Bearer '+token},...(payload?{body:JSON.stringify(payload)}:{})});
}
function checkoutURL(s){
 let u;try{u=new URL(s)}catch{fail(502,'URL de paiement non valide.');}
 // La Sandbox est imposée par l'API .net et la clé sk_test_, pas par le domaine du guichet.
 // Le SDK officiel montre aussi gateway.cinetpay.com.
 if(u.protocol!=='https:'||u.username||u.password||u.port||!(u.hostname==='cinetpay.net'||u.hostname.endsWith('.cinetpay.net')||u.hostname==='gateway.cinetpay.com'))fail(502,'Adresse du guichet CinetPay non reconnue. Vérifiez la commande dans votre bibliothèque.');
 return u.href;
}
async function stream(e,uid,token=false){
 if(!/^[a-f0-9]{32}$/.test(uid)||!/^[a-f0-9]{32}$/i.test(e.CF_ACCOUNT_ID||''))fail(503,'Configuration vidéo incomplète.');
 const path='https://api.cloudflare.com/client/v4/accounts/'+e.CF_ACCOUNT_ID+'/stream/'+uid+(token?'/token':'');
 const d=await remote(path,{method:token?'POST':'GET',headers:{Authorization:'Bearer '+e.CF_STREAM_TOKEN,'Content-Type':'application/json'},...(token?{body:JSON.stringify({exp:now()+3600,downloadable:false})}:{})});
 if(d?.success!==true||!d.result)externalFailure('stream_not_confirmed','Cloudflare Stream ne confirme pas la vidéo.');
 return d.result;
}
async function checkProtected(e,uid){
 const m=await stream(e,uid);
 if(m.requireSignedURLs!==true||m.readyToStream!==true)fail(409,'Vidéo non sécurisée ou non prête. Aucun paiement ne sera lancé.');
 if(Array.isArray(m.allowedOrigins)&&m.allowedOrigins.length&&!m.allowedOrigins.includes('hight-prefabrik-tv.pages.dev')&&!m.allowedOrigins.includes('*'))fail(409,'Domaine de lecture non autorisé dans Cloudflare Stream.');
}
function verifiedStatus(o,p){
 // Le statut v1 documenté identifie la commande + la transaction mais ne renvoie pas systématiquement montant/devise.
 // Le prix est fixé lors de la création par le serveur et jamais fourni par le navigateur.
 if(!p||p.merchant_transaction_id!==o.id||typeof p.transaction_id!=='string'||!p.transaction_id||(o.provider_id&&p.transaction_id!==o.provider_id))fail(502,'Identifiants CinetPay incohérents. Aucun accès accordé.');
 if(p.amount!==undefined&&Number(p.amount)!==o.amount)fail(502,'Montant CinetPay incohérent. Aucun accès accordé.');
 if(p.currency!==undefined&&p.currency!=='XOF')fail(502,'Devise incohérente. Aucun accès accordé.');
 if(p.status==='SUCCESS'&&Number(p.code)===100)return 'SUCCESS';
 if(['FAILED','EXPIRED','INSUFFICIENT_BALANCE','OTP_ERROR','OTP_EXPIRED','USER_NOT_FOUND','USER_IS_BLOCKED','NOT_ALLOWED'].includes(p.status))return 'FAILED';
 return 'PENDING';
}
async function reconcile(e,o){
 if(o.status==='SUCCESS'||o.status==='FAILED')return publicOrder(o);
 // Le SDK accepte également l'identifiant marchand : récupère une initialisation interrompue.
 const p=await paymentCall(e,'/v1/payment/'+encodeURIComponent(o.provider_id||o.id));
 const status=verifiedStatus(o,p);
 if(status==='SUCCESS'){
  // D1 batch atomique; rejouer le webhook ne livre pas deux fois les épisodes.
  await e.DB.batch([
    sql(e,"UPDATE orders SET status='SUCCESS',paid_at=?,provider_id=COALESCE(provider_id,?) WHERE id=? AND status IN ('PENDING','INITIALIZING')",now(),p.transaction_id,o.id),
    sql(e,"INSERT OR IGNORE INTO entitlements(customer_id,episode_id,order_id) SELECT o.customer_id,i.episode_id,o.id FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.id=? AND o.status='SUCCESS'",o.id)
  ]);
 }else if(status==='FAILED')await sql(e,"UPDATE orders SET status='FAILED',provider_id=COALESCE(provider_id,?) WHERE id=? AND status IN ('PENDING','INITIALIZING')",p.transaction_id,o.id).run();
 else if(!o.provider_id)await sql(e,"UPDATE orders SET status='PENDING',provider_id=? WHERE id=? AND status='INITIALIZING' AND provider_id IS NULL",p.transaction_id,o.id).run();
 return publicOrder(await sql(e,'SELECT * FROM orders WHERE id=?',o.id).first());
}
async function api(req,e,u){
 const path=u.pathname, method=req.method;
 if(path==='/api/health'&&method==='GET'){
  let episodes=0,db=false;if(e.DB){try{episodes=(await sql(e,'SELECT COUNT(*) AS n FROM episodes WHERE active=1').first()).n;db=true;}catch{}}
  const checks=configChecks(e);
  checks.DB=db;
  const failedChecks=Object.keys(checks).filter(k=>!checks[k]);
  const authPepperStatus=typeof e.AUTH_PEPPER!=='string'||e.AUTH_PEPPER.length===0?'absent':e.AUTH_PEPPER.length<32?'too_short':'ok';
  return reply({service:'HIGHT PREFABRIK TV',mode:'sandbox',database:db,episodes,sandboxEnabled:failedChecks.length===0,diagnosticVersion:'v2.5',gatewayConfigured:!!gatewayOrigin(e),...(failedChecks.length?{failedChecks,...(!checks.AUTH_PEPPER?{authPepperStatus}:{})}: {})});
 }
 if(path==='/api/catalog'&&method==='GET'){
  if(!e.DB)fail(503,'Catalogue serveur en cours de configuration.');
  await syncSuppliedEpisodes(e);
  return reply({episodes:await list(e,'SELECT id,series,number,title FROM episodes WHERE active=1 ORDER BY sort'),sandboxEnabled:ready(e)});
 }
 needReady(e);
 if(path==='/api/notify'&&method==='POST'){
  const b=await body(req);
  if(!safeOrderId(b.merchant_transaction_id))fail(400,'Notification invalide.');
  const o=await sql(e,'SELECT * FROM orders WHERE id=?',b.merchant_transaction_id).first();
  if(!o||!o.notify_token||!same(o.notify_token,b.notify_token)||o.provider_id!==b.transaction_id)fail(401,'Notification non reconnue.');
  await reconcile(e,o);return reply({ok:true});
 }
 if(method==='POST'&&req.headers.get('origin')!==ORIGIN)fail(403,'Origine non autorisée.');
 if(method==='POST'&&['/api/signup','/api/login'].includes(path)){
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';
  await rate(e,'auth',ip,10);
  const b=await body(req);const email=clean(b.email).toLowerCase(),pass=typeof b.password==='string'?b.password:'';
  if(!same(clean(b.code),e.TEST_ACCESS_CODE))fail(403,'Code de test incorrect.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>180||pass.length<12||pass.length>128)fail(400,'Adresse e-mail valide et mot de passe de 12 à 128 caractères requis.');
  await rate(e,'email',email,8);
  let row=await sql(e,'SELECT * FROM customers WHERE email=?',email).first();
  if(path==='/api/signup'){
   const name=clean(b.name);if(name.length<2||name.length>100)fail(400,'Indiquez votre nom (2 à 100 caractères).');
   if(row)fail(409,'Ce compte existe déjà. Connectez-vous.');
   const salt=rand(),hash=await passwordHash(pass,salt,e.AUTH_PEPPER),id=rand();
   await sql(e,'INSERT INTO customers(id,email,name,salt,pass_hash,created_at) VALUES (?,?,?,?,?,?)',id,email,name,salt,hash,now()).run();row={id,email,name};
  }else{
   const calculated=await passwordHash(pass,row?.salt||'00000000000000000000000000000000',e.AUTH_PEPPER);
   if(!row||!same(calculated,row.pass_hash))fail(401,'Adresse ou mot de passe incorrect.');
  }
  const tok=rand(32);
  await e.DB.batch([sql(e,'DELETE FROM sessions WHERE expires_at<=?',now()),sql(e,'INSERT INTO sessions(hash,customer_id,expires_at) VALUES (?,?,?)',await sha(tok),row.id,now()+TTL),sql(e,'DELETE FROM limits WHERE expires_at<=?',now())]);
  return reply({user:{name:row.name,email:row.email}},200,{'Set-Cookie':sessionCookie(tok,TTL)});
 }
 if(path==='/api/me'&&method==='GET'){
  const account=await user(req,e,false);if(!account)return reply({user:null,owned:[],orders:[]});
  const recent=await list(e,'SELECT * FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 30',account.id);
  const pending=await list(e,"SELECT i.episode_id,o.id AS order_id FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.customer_id=? AND o.status IN ('PENDING','INITIALIZING')",account.id);
  return reply({user:{name:account.name,email:account.email},owned:(await list(e,'SELECT episode_id FROM entitlements WHERE customer_id=?',account.id)).map(x=>x.episode_id),orders:recent.map(publicOrder),pending});
 }
 if(path==='/api/logout'&&method==='POST'){
  const token=cookie(req);if(token)await sql(e,'DELETE FROM sessions WHERE hash=?',await sha(token)).run();
  return reply({ok:true},200,{'Set-Cookie':sessionCookie('',0)});
 }
 const account=await user(req,e);
 // Diagnostic privé, sans création de commande, sans lecture de contenu vidéo.
 if(path==='/api/diagnostic-services'&&method==='GET'){
  await rate(e,'services-diagnostic',account.id,4,300);
  const first=await sql(e,'SELECT id,stream_uid FROM episodes WHERE active=1 ORDER BY sort LIMIT 1').first();
  async function probe(fn){
   try{await fn();return {ok:true};}
   catch(err){
    const external=err?.externalCode;
    // Ne renvoie que des codes contrôlés, aucune donnée issue du fournisseur.
    const code=typeof external==='string'&&/^(http_[1-5][0-9]{2}|timeout|network_error|timeout_setup_failed|invalid_json|stream_not_confirmed|auth_error|auth_not_confirmed|gateway_not_configured)$/.test(external)
      ?external:err instanceof HttpError&&err.status===409?'video_not_ready_or_protected'
      :err instanceof HttpError&&err.status===503?'video_configuration_incomplete':'unexpected_error';
    const detail=err?.externalDetail;
    return {ok:false,reason:code,...(typeof detail==='string'&&/^(edge_challenge|html_rejection|empty_rejection|large_rejection|other_rejection|json_rejection|provider_code_2011|ip_restriction_reported|credentials_rejected|account_restriction_reported|unreadable_rejection)$/.test(detail)?{detail}:{})};
   }
  }
  const [streamCheck,cinetpayCheck]=await Promise.all([
   first?probe(()=>checkProtected(e,first.stream_uid)):Promise.resolve({ok:false,reason:'no_active_episode'}),
   probe(()=>cpAuth(e))
  ]);
  return reply({diagnosticVersion:'v2.5',mode:'sandbox',gatewayConfigured:!!gatewayOrigin(e),sampleEpisode:first?.id||null,
   cloudflareStream:streamCheck,cinetpaySandboxAuth:cinetpayCheck,
   runtime:{abortSignalTimeoutAvailable:typeof AbortSignal.timeout==='function'},
   paymentCreated:false});
 }
 if(path==='/api/checkout'&&method==='POST'){
  await rate(e,'checkout',account.id,10,3600);
  const b=await body(req);const ids=b.episodes;
  if(!Array.isArray(ids)||![1,5,10].includes(ids.length)||ids.some(x=>typeof x!=='string'||!/^[-a-z0-9]{1,35}$/.test(x))||new Set(ids).size!==ids.length)fail(400,'Choisissez 1, 5 ou 10 épisodes différents.');
  const placeholders=ids.map(()=>'?').join(',');
  const episodes=await list(e,'SELECT id,stream_uid FROM episodes WHERE active=1 AND id IN ('+placeholders+')',...ids);
  if(episodes.length!==ids.length)fail(400,'Un épisode est indisponible.');
  // Prevent duplicate purchase; tests should use distinct episodes.
  if((await list(e,'SELECT episode_id FROM entitlements WHERE customer_id=? AND episode_id IN ('+placeholders+')',account.id,...ids)).length)fail(409,'Un épisode est déjà dans votre bibliothèque.');
  const pending=await sql(e,"SELECT o.id FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.customer_id=? AND o.status IN ('PENDING','INITIALIZING') AND i.episode_id IN ("+placeholders+") LIMIT 1",account.id,...ids).first();
  if(pending)fail(409,'Une commande est déjà en cours pour un épisode choisi. Vérifiez-la dans Ma bibliothèque.');
  // Vérifier les vidéos et les identifiants marchands AVANT de réserver une commande.
  // Une authentification impossible ne doit pas bloquer les épisodes.
  await Promise.all(episodes.map(episode=>checkProtected(e,episode.stream_uid)));
  const cpToken=await cpAuth(e);
  const amount={1:500,5:2000,10:4000}[ids.length],label=ids.length===1?'Un épisode':'Pack '+ids.length+' épisodes';
  const id='HT'+rand(12);
  try{
   await e.DB.batch([sql(e,"INSERT INTO orders(id,customer_id,amount,label,status,created_at) VALUES (?,?,?,?,'INITIALIZING',?)",id,account.id,amount,label,now()),...ids.map(x=>sql(e,'INSERT INTO order_items(order_id,episode_id) VALUES (?,?)',id,x))]);
  }catch(err){if(String(err?.message).includes('episode already ordered'))fail(409,'Une commande existe déjà pour un épisode choisi. Vérifiez-la dans Ma bibliothèque.');throw err;}
  try{
   const parts=account.name.trim().split(/\s+/),first=parts[0],last=parts.slice(1).join(' ')||'Test';
   const p=await paymentCall(e,'/v1/payment','POST',{currency:'XOF',merchant_transaction_id:id,amount,lang:'fr',designation:'HIGHT PREFABRIK TV - '+label,client_email:account.email,client_first_name:first.length>=2?first:'Test',client_last_name:last.length>=2?last:'Test',success_url:ORIGIN+'/?order='+id,failed_url:ORIGIN+'/?order='+id,notify_url:ORIGIN+'/api/notify',channel:'PUSH'},cpToken);
   if(p.merchant_transaction_id!==id||typeof p.transaction_id!=='string'||!p.transaction_id||typeof p.notify_token!=='string'||!p.notify_token)fail(502,'CinetPay n’a pas confirmé la création de commande.');
   // Conserver les références même si le guichet est refusé : le statut reste vérifiable.
   await sql(e,"UPDATE orders SET status=CASE WHEN status='INITIALIZING' THEN 'PENDING' ELSE status END,provider_id=?,notify_token=? WHERE id=? AND (provider_id IS NULL OR provider_id=?)",p.transaction_id,p.notify_token,id,p.transaction_id).run();
   const url=checkoutURL(p.payment_url);
   return reply({id,paymentUrl:url});
  }catch(err){
   // Ne pas supprimer une commande potentiellement créée chez CinetPay si le réseau a coupé.
   // Une commande INITIALIZING est vérifiable par identifiant marchand.
   throw new HttpError(502,(err instanceof HttpError?err.message:'Initialisation non confirmée.')+' Commande '+id+' : vérifiez dans Ma bibliothèque avant de réessayer.');
  }
 }
 if(path==='/api/status'&&method==='POST'){
  const b=await body(req);if(!safeOrderId(b.id))fail(400,'Commande invalide.');
  const o=await sql(e,'SELECT * FROM orders WHERE id=? AND customer_id=?',b.id,account.id).first();if(!o)fail(404,'Commande introuvable.');
  await rate(e,'status',account.id,60,900);
  return reply({order:await reconcile(e,o)});
 }
 if(path==='/api/play'&&method==='POST'){
  const b=await body(req);
  const episode=await sql(e,"SELECT ep.* FROM episodes ep JOIN entitlements en ON en.episode_id=ep.id JOIN orders o ON o.id=en.order_id WHERE ep.id=? AND en.customer_id=? AND o.status='SUCCESS' AND ep.active=1",clean(b.id),account.id).first();
  if(!episode)fail(403,'Achat vérifié nécessaire pour lire cet épisode.');
  await rate(e,'play',account.id,30,3600);
  await checkProtected(e,episode.stream_uid);
  const d=await stream(e,episode.stream_uid,true);
  if(typeof d.token!=='string'||!/^[-A-Za-z0-9_.]+$/.test(d.token))fail(502,'Token de lecture non disponible.');
  return reply({url:'https://'+STREAM+'/'+d.token+'/iframe',title:episode.title});
 }
 fail(404,'Route inconnue.');
}
// Outil local de génération : aucun secret n'est reçu ni journalisé côté serveur.
const SECRET_HTML = "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>HIGHT PREFABRIK TV — Générateur privé</title><style>body{margin:0;background:#111;color:#f4f2e9;font:17px system-ui,sans-serif}main{max-width:32rem;margin:8vh auto;padding:24px}h1{font-size:1.7rem;color:#e9c56a}p{line-height:1.5}button{display:block;background:#e9c56a;color:#141414;border:0;border-radius:10px;padding:16px 18px;font:600 1rem system-ui;width:100%;margin:16px 0}button.secondary{background:#282828;color:#fff;border:1px solid #444}input{box-sizing:border-box;width:100%;background:#191919;color:#e9c56a;padding:12px;border:1px solid #555;border-radius:8px;font-size:16px}#status{min-height:3em;color:#bde7b9}small{color:#c5c5c5}</style></head><body><main><h1>Générateur de secret privé</h1><p>Pour <strong>AUTH_PEPPER</strong>, générez une valeur aléatoire de 64 caractères. Le code est créé dans votre navigateur et n'est jamais envoyé au serveur.</p><button id=\"generate\">Générer et copier le secret</button><input id=\"secret\" type=\"password\" autocomplete=\"off\" spellcheck=\"false\" aria-label=\"Secret généré\" readonly><button class=\"secondary\" id=\"reveal\">Afficher pour copier manuellement</button><p id=\"status\" role=\"status\" aria-live=\"polite\">Aucun secret généré.</p><small>Collez le secret uniquement dans la valeur chiffrée AUTH_PEPPER de Cloudflare. Ne faites pas de capture de cette page. Conservez-le dans votre gestionnaire de mots de passe.</small></main><script src=\"/outil-secret.js\" defer></script></body></html>";
const SECRET_JS = "'use strict';\nconst input=document.getElementById('secret'), status=document.getElementById('status');\ndocument.getElementById('generate').addEventListener('click',async()=>{\n try{\n  const bytes=crypto.getRandomValues(new Uint8Array(32));\n  const secret=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');\n  input.type='password';input.value=secret;\n  try{await navigator.clipboard.writeText(secret);status.textContent='64 caractères générés et copiés. Ouvrez Cloudflare et collez le secret.';}\n  catch{status.textContent='64 caractères générés. Utilisez le bouton Afficher puis une pression longue pour copier manuellement.';}\n }catch{status.textContent='Génération sécurisée indisponible. Utilisez un gestionnaire de mots de passe.';}\n});\ndocument.getElementById('reveal').addEventListener('click',()=>{\n if(!input.value){status.textContent='Générez d’abord un secret.';return;}\n input.type=input.type==='password'?'text':'password';\n document.getElementById('reveal').textContent=input.type==='text'?'Masquer le secret':'Afficher pour copier manuellement';\n if(input.type==='text'){input.focus();input.select();}\n});";
const localToolHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
export default {async fetch(req,e){
 const u=new URL(req.url);
 if(u.origin===ORIGIN && req.method==='GET'){
  if(u.pathname==='/outil-secret')return new Response(SECRET_HTML,{headers:{...localToolHeaders,'Content-Type':'text/html; charset=utf-8'}});
  if(u.pathname==='/outil-secret.js')return new Response(SECRET_JS,{headers:{...localToolHeaders,'Content-Type':'application/javascript; charset=utf-8'}});
 }
 // Empêche les déploiements de prévisualisation de réutiliser les vrais services et secrets.
 if(u.pathname.startsWith('/api/')){
  try{
   if(u.origin!==ORIGIN){if(u.pathname==='/api/health')return reply({service:'HIGHT PREFABRIK TV',mode:'preview',sandboxEnabled:false});fail(403,'API disponible sur le domaine principal uniquement.');}
   return await api(req,e,u);
  }catch(err){return reply({error:err instanceof HttpError?err.message:'Erreur temporaire. Vérifiez la configuration serveur.'},err instanceof HttpError?err.status:500);}
 }
 if(u.pathname==='/_worker.js'||u.pathname.endsWith('.sql')||u.pathname==='/gateway'||u.pathname.startsWith('/gateway/'))return new Response('Not found',{status:404});
 return e.ASSETS.fetch(req);
}};
export {verifiedStatus,checkoutURL,gatewayOrigin,cpRemote,cpAuth,paymentCall};

