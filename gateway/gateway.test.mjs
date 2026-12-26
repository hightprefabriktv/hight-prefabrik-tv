import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createGateway } from './server.mjs';
import { request as transportRequest, checkRelay } from './verify.mjs';
import http from 'node:http';
import worker from '../_worker.js';
import { gatewayOrigin, cpRemote, cpAuth, paymentCall, verifiedStatus } from '../_worker.js';

const secret='a'.repeat(64); // Fictif, réservé aux tests.
const config={CINETPAY_GATEWAY_URL:'https://gateway.example.com',CINETPAY_GATEWAY_SECRET:secret};
const login={api_key:'sk_test_fake',api_password:'fake'};
const id='HT'+'b'.repeat(24);
const SITE='https://hight-prefabrik-tv.pages.dev';
const payment={merchant_transaction_id:id,amount:500,currency:'XOF',channel:'PUSH',notify_url:SITE+'/api/notify',success_url:SITE+'/?order='+id,failed_url:SITE+'/?order='+id};
test('passerelle refuse accès, routes arbitraires, clé live et paiements non conformes',async(t)=>{
 const calls=[];
 const server=createGateway({secret,upstream:async r=>{calls.push(r);return {status:200,headers:{'content-type':'application/json'},body:Buffer.from('{"ok":true}')}}});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>server.close());
 const base='http://127.0.0.1:'+server.address().port;
 const request=(path,method='GET',data,key=secret,auth='Bearer fake-token')=>fetch(base+path,{method,headers:{'x-hptv-gateway-key':key,'content-type':'application/json',authorization:auth},...(data?{body:JSON.stringify(data)}:{})});
 assert.throws(()=>createGateway({secret:'bad'}));
 assert.equal((await request('/v1/oauth/login','POST',login,'wrong')).status,401);
 assert.equal((await request('/v1/transfer','POST',{})).status,404);
 assert.equal((await request('/v1/payment?url=https://evil.example','GET')).status,404);
 assert.equal((await request('/v1/oauth/login','POST',{...login,api_key:'sk_live_fake'})).status,400);
 assert.equal((await request('/v1/payment','POST',{...payment,amount:1})).status,400);
 assert.equal((await request('/v1/payment','POST',{...payment,notify_url:'https://evil.example'})).status,400);
 assert.equal((await request('/v1/payment','POST',{...payment,currency:'EUR'})).status,400);
 assert.equal((await request('/v1/payment','POST',payment,secret,'')).status,401);
 assert.equal(calls.length,0);
 assert.equal((await request('/health')).status,200);
 assert.equal(calls.length,0);
 assert.equal((await request('/v1/oauth/login','POST',login)).status,200);
 assert.equal(calls[0].authorization,undefined);
 assert.deepEqual(JSON.parse(calls[0].body),login);
 assert.equal((await request('/v1/payment','POST',payment)).status,200);
 assert.equal((await request('/v1/payment/'+id)).status,200);
 assert.equal(calls.length,3);
 assert.equal(calls[1].authorization,'Bearer fake-token');
 assert.equal(calls[2].body,undefined);
});
test('Worker : seul un hôte HTTPS valide, clé obligatoire, aucun appel direct',async(t)=>{
 assert.equal(gatewayOrigin(config),'https://gateway.example.com');
 for(const url of ['http://gateway.example.com','https://192.0.2.1','https://gateway.example.com/x','https://user@gateway.example.com','https://api.cinetpay.net','https://hight-prefabrik-tv.pages.dev','https://gateway.example.com?x=1'])
  assert.equal(gatewayOrigin({...config,CINETPAY_GATEWAY_URL:url}),null);
 let called=0;
 const original=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  called++;
  assert.equal(url,'https://gateway.example.com/v1/oauth/login');
  assert.equal(options.headers['X-HPTV-Gateway-Key'],secret);
  assert.equal(options.redirect,'manual');
  return Response.json({access_token:'test-token'});
 };
 t.after(()=>{globalThis.fetch=original});
 await assert.rejects(cpRemote({},'/v1/oauth/login',{}),/non configurée/);
 assert.equal(called,0);
 const e={...config,SANDBOX_ENABLED:'true',CINETPAY_API_KEY:login.api_key,CINETPAY_API_PASSWORD:login.api_password,CF_ACCOUNT_ID:'0'.repeat(32),CF_STREAM_TOKEN:'test',TEST_ACCESS_CODE:'x'.repeat(16),AUTH_PEPPER:'y'.repeat(32),DB:{}};
 assert.equal(await cpAuth(e),'test-token');
 assert.equal(called,1);
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,'https://gateway.example.com/v1/payment/'+id);
  assert.equal(options.headers.Authorization,'Bearer test-token');
  assert.equal(options.headers['X-HPTV-Gateway-Key'],secret);
  return Response.json({merchant_transaction_id:id,transaction_id:'fake-provider',status:'SUCCESS',code:100});
 };
 assert.equal((await paymentCall(e,'/v1/payment/'+id,'GET',undefined,'test-token')).status,'SUCCESS');
});
test('Worker : refuse un statut non authentique/cohérent et les fichiers passerelle',async()=>{
 const order={id,provider_id:'provider',amount:500};
 const response={merchant_transaction_id:id,transaction_id:'provider',status:'SUCCESS',code:100,amount:500,currency:'XOF'};
 assert.equal(verifiedStatus(order,response),'SUCCESS');
 assert.equal(verifiedStatus(order,{...response,code:0}),'PENDING');
 assert.throws(()=>verifiedStatus(order,{...response,transaction_id:'other'}));
 assert.throws(()=>verifiedStatus(order,{...response,amount:1}));
 assert.throws(()=>verifiedStatus(order,{...response,currency:'USD'}));
 assert.equal((await worker.fetch(new Request(SITE+'/gateway/server.mjs'),{})).status,404);
});
test('panne du fournisseur : réponse fermée, sans fuite et sans nouvelle tentative',async(t)=>{
 let calls=0;
 const server=createGateway({secret,upstream:async()=>{calls++;throw new Error('private-token-do-not-return')}});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>server.close());
 const res=await fetch('http://127.0.0.1:'+server.address().port+'/v1/oauth/login',{
  method:'POST',headers:{'x-hptv-gateway-key':secret,'content-type':'application/json'},body:JSON.stringify(login)
 });
 assert.equal(res.status,502);
 assert.deepEqual(await res.json(),{error:'Sandbox gateway unavailable'});
 assert.equal(calls,1);
});
test('vérificateur : ne transmet pas le secret lors d’une redirection',async(t)=>{
 let targetCalls=0;
 const target=http.createServer((req,res)=>{targetCalls++;res.end('unexpected')});
 target.listen(0,'127.0.0.1');await once(target,'listening');t.after(()=>target.close());
 const server=http.createServer((req,res)=>{res.writeHead(302,{location:'http://127.0.0.1:'+target.address().port+'/leak'});res.end()});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const r=await transportRequest('http://127.0.0.1:'+server.address().port+'/health',{'X-HPTV-Gateway-Key':secret});
 assert.equal(r.status,302);assert.equal(targetCalls,0);
});
test('vérificateur : vérifie le relais réel local sans contacter le fournisseur',async(t)=>{
 let calls=0;
 const server=createGateway({secret,upstream:async()=>{calls++;throw new Error('Aucun appel attendu')}});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 await checkRelay('http://127.0.0.1:'+server.address().port,secret);
 assert.equal(calls,0);
 await assert.rejects(checkRelay('http://127.0.0.1:'+server.address().port,'b'.repeat(64)),/ne confirme pas/);
});

