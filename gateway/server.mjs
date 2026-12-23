// Passerelle dédiée à HIGHT PREFABRIK TV. Aucun service de proxy général.
import http from 'node:http';
import https from 'node:https';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const API = 'api.cinetpay.net'; // Sandbox uniquement ; aucun paramètre de destination.
const SITE = 'https://hight-prefabrik-tv.pages.dev';
const PORT = 8787;
const MAX_REQUEST = 16 * 1024;
const MAX_RESPONSE = 128 * 1024;
const TIMEOUT = 12000;
const orderId = /^HT[0-9a-f]{24}$/;
const isText = (s,max) => typeof s === 'string' && s.length>0 && s.length<=max;
const json = (status, message) => ({status,headers:{'content-type':'application/json'},body:Buffer.from(JSON.stringify({error:message}))});
function send(res, result) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(result.status, {
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',
    'Content-Type':result.headers?.['content-type'] || 'application/octet-stream',
    ...(result.headers?.['cf-mitigated']==='challenge'?{'CF-Mitigated':'challenge'}:{}),
  });
  res.end(result.body);
}
function authorized(req, secret) {
  const key=req.headers['x-hptv-gateway-key'];
  return typeof key==='string' && /^[a-f0-9]{64}$/.test(key) &&
    timingSafeEqual(Buffer.from(key),Buffer.from(secret));
}
function readBody(req) {
  return new Promise((resolve,reject)=>{
    let size=0, chunks=[];
    const timer=setTimeout(()=>{reject(new Error('body timeout'));req.destroy();},5000);
    req.on('data',chunk=>{
      size+=chunk.length;
      if(size>MAX_REQUEST){clearTimeout(timer);reject(new Error('body too large'));req.destroy();return;}
      chunks.push(chunk);
    });
    req.once('end',()=>{clearTimeout(timer);resolve(Buffer.concat(chunks));});
    req.once('error',()=>{clearTimeout(timer);reject(new Error('request error'));});
    req.once('aborted',()=>{clearTimeout(timer);reject(new Error('request aborted'));});
  });
}
function validLogin(d) {
  return d && !Array.isArray(d) && isText(d.api_key,1024) && /^sk_test_[\x21-\x7e]+$/.test(d.api_key) &&
    isText(d.api_password,1024) && Object.keys(d).length===2;
}
function validPayment(d) {
  return d && !Array.isArray(d) && orderId.test(d.merchant_transaction_id||'') &&
    d.currency==='XOF' && [500,2000,4000].includes(d.amount) &&
    d.channel==='PUSH' && d.notify_url===SITE+'/api/notify' &&
    d.success_url===SITE+'/?order='+d.merchant_transaction_id &&
    d.failed_url===d.success_url;
}
function isBearer(s){return typeof s==='string' && /^Bearer [\x21-\x7e]{1,8192}$/.test(s);}
export function sendUpstream({path,method,authorization,body}) {
  return new Promise((resolve,reject)=>{
    let timer;
    const request=https.request({
      hostname:API, servername:API, port:443, path, method, family:4,
      minVersion:'TLSv1.2', rejectUnauthorized:true,
      headers:{Accept:'application/json',...(authorization?{Authorization:authorization}:{}),
        ...(body?{'Content-Type':'application/json','Content-Length':body.length}:{})},
    },response=>{
      let size=0, chunks=[];
      response.on('data',chunk=>{
        size+=chunk.length;
        if(size>MAX_RESPONSE){response.destroy();request.destroy();reject(new Error('response limit'));return;}
        chunks.push(chunk);
      });
      response.once('end',()=>resolve({status:response.statusCode||502,headers:response.headers,body:Buffer.concat(chunks)}));
      response.once('error',()=>reject(new Error('upstream response')));
      response.once('aborted',()=>reject(new Error('upstream aborted')));
    });
    request.once('error',()=>reject(new Error('upstream unavailable')));
    request.once('close',()=>clearTimeout(timer));
    timer=setTimeout(()=>request.destroy(new Error('upstream timeout')),TIMEOUT);
    request.end(body);
  });
}
export function createGateway({secret,upstream=sendUpstream}) {
  if(typeof secret!=='string'||!/^[a-f0-9]{64}$/.test(secret))throw new Error('Invalid gateway configuration');
  let active=0;
  const server=http.createServer(async(req,res)=>{
    // Ne jamais journaliser corps, identifiants, jetons, en-têtes ou URL.
    if(!authorized(req,secret)){send(res,json(401,'Unauthorized'));return;}
    const path=req.url;
    if(path==='/health'&&req.method==='GET'){send(res,{status:200,headers:{'content-type':'application/json'},body:Buffer.from('{"mode":"sandbox","ready":true}')});return;}
    const login=path==='/v1/oauth/login'&&req.method==='POST';
    const payment=path==='/v1/payment'&&req.method==='POST';
    const status=/^\/v1\/payment\/[a-zA-Z0-9_-]{1,128}$/.test(path)&&req.method==='GET';
    if(!login&&!payment&&!status){send(res,json(404,'Not allowed'));return;}
    if(!login&&!isBearer(req.headers.authorization)){send(res,json(401,'Missing provider authorization'));return;}
    if(active>=12){send(res,json(503,'Busy'));return;}
    active++;
    try {
      let body;
      if(login||payment){
        if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')||
          Number(req.headers['content-length']||0)>MAX_REQUEST){send(res,json(400,'Invalid request'));return;}
        body=await readBody(req);
        let d;try{d=JSON.parse(body.toString('utf8'));}catch{send(res,json(400,'Invalid JSON'));return;}
        if(!(login?validLogin(d):validPayment(d))){send(res,json(400,'Invalid Sandbox request'));return;}
        body=Buffer.from(JSON.stringify(d));
      }
      const result=await upstream({path,method:req.method,authorization:login?undefined:req.headers.authorization,body});
      // Aucun suivi des redirections et aucun en-tête Location transmis.
      send(res,result);
    }catch{send(res,json(502,'Sandbox gateway unavailable'));}
    finally{active--;}
  });
  server.headersTimeout=5000;
  server.requestTimeout=10000;
  server.keepAliveTimeout=3000;
  server.maxHeadersCount=40;
  server.maxConnections=100;
  return server;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const server=createGateway({secret:process.env.CINETPAY_GATEWAY_SECRET});
  server.listen(PORT,'127.0.0.1');
}
