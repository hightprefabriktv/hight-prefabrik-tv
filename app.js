'use strict';
// Aucune clé/API, aucun identifiant ou lien vidéo privé dans le navigateur.
const $=id=>document.getElementById(id),modal=$('modal'),target=$('modalBody');
const series=[
 {key:'alice',name:'L’Héritière Magicienne',count:6,genre:'Fantastique · Côte d’Ivoire'},
 {key:'soweto',name:'Les Rêves de Soweto',count:2,genre:'Série originale'},
 {key:'boris',name:'BORIS : L’Héritier Divin',count:1,genre:'Fantastique'},
 {key:'dieux',name:'Le Savoir des Dieux',count:1,genre:'Fantastique · Côte d’Ivoire'}
];
let catalog=series.flatMap(s=>Array.from({length:s.count},(_,i)=>({id:s.key+'-'+(i+1),series:s.name,number:i+1,title:s.name+' — Épisode '+(i+1)})));
let enabled=false,account=null,owned=[],orders=[],pending=[],pendingIntent=null;
let startup=true,serviceUnavailable=false;
const prices={1:500,5:2000,10:4000};
const pendingFor=id=>pending.find(o=>o.episode_id===id);
const playerHost='customer-msdlpr4p1v42wwrs.cloudflarestream.com';
function clearAccount(){account=null;owned=[];orders=[];pending=[];}
function validURL(value,kind){
 let u;try{u=new URL(value)}catch{throw Error('Adresse de '+(kind==='payment'?'paiement':'lecture')+' invalide.')}
 const hostOk=kind==='payment'?(u.hostname==='cinetpay.net'||u.hostname.endsWith('.cinetpay.net')||u.hostname==='gateway.cinetpay.com'):(u.hostname===playerHost&&/^\/[-A-Za-z0-9_.]+\/iframe$/.test(u.pathname));
 if(!hostOk||u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Adresse du service non reconnue.');
 return u.href;
}
const fmt=n=>new Intl.NumberFormat('fr-FR').format(n)+' FCFA';
async function api(path,body){
 let r;try{r=await fetch('/api/'+path,{...(body!==undefined?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),credentials:'same-origin',cache:'no-store'});}catch{throw Error('Connexion au serveur interrompue. Vérifiez votre réseau. Si un paiement a été lancé, vérifiez d’abord Ma bibliothèque.');}
 let d;try{d=await r.json()}catch{throw Error('Réponse du serveur inattendue. Si vous avez tenté un paiement, vérifiez vos commandes avant de réessayer.')}
 if(!r.ok){const e=Error(d?.error||'Service indisponible.');e.status=r.status;if(r.status===401&&!['login','signup'].includes(path)){clearAccount();render();}throw e;}if(!d||typeof d!=='object')throw Error('Réponse serveur invalide.');return d;
}
function el(tag,txt,css){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(css)n.className=css;return n;}
function btn(label,fn,cls='btn'){const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;}
function show(title,desc){modal.classList.remove('series-dialog');target.replaceChildren(el('h2',title));if(desc)target.append(el('p',desc));if(!modal.open)modal.showModal();}
function message(title,text){show(title,text);target.append(btn('Compris',()=>modal.close()));}
function showError(e){message('Impossible de continuer',e.message||String(e));if(e.status===401&&enabled)target.append(btn('Se connecter',()=>auth('login'),'btn ghost'));}
function waiting(button,task){return async()=>{if(button.disabled)return;button.disabled=true;try{await task()}catch(e){showError(e)}finally{button.disabled=false;}}}

const synopses={
 alice:'Alice découvre ses pouvoirs et retrouve sa véritable famille. Entrez dans un univers où magie, liens familiaux et forces mystérieuses se rencontrent.',
 soweto:'Découvrez Les Rêves de Soweto, une série originale du catalogue HIGHT PREFABRIK TV.',
 boris:'Entrez dans l’univers fantastique de Boris, l’héritier divin.',
 dieux:'JP Gavra profite de sa piscine lorsque des divinités le projettent dans un monde inconnu. Une nouvelle vie commence, loin de ses repères.'
};
function savedEpisode(key){try{return localStorage.getItem('hptv:last:'+key)}catch{return null}}
function episodeAction(e){if(owned.includes(e.id))play(e.id);else if(pendingFor(e.id))returned(pendingFor(e.id).order_id);else choose([e.id])}
function seriesDetail(s){
 const items=catalog.filter(e=>e.id.startsWith(s.key+'-')).sort((a,b)=>a.number-b.number);
 show(s.name);modal.classList.add('series-dialog');
 const cover=el('div',undefined,'cover detail-cover '+s.key);cover.append(el('span','HIGHT PREFABRIK TV · ORIGINAL'),el('strong',s.name));
 const tags=el('p',s.genre+' · '+items.length+' épisode'+(items.length>1?'s':''),'detail-meta');
 target.append(cover,tags,el('h3','Synopsis'),el('p',synopses[s.key]),el('h3','Épisodes'));
 const grid=el('div',undefined,'episode-grid');
 const last=items.find(e=>e.id===savedEpisode(s.key));
 for(const e of items){
  const available=owned.includes(e.id),pendingOrder=pendingFor(e.id);
  const b=btn('',()=>episodeAction(e),'episode-tile'+(last?.id===e.id?' last-episode':''));
  b.append(el('strong',String(e.number)),el('small',available?'▶ Lire':pendingOrder?'À vérifier':'500 FCFA'));
  b.setAttribute('aria-label',e.title+' · '+(available?'Lire':pendingOrder?'Vérifier le paiement':'500 FCFA'));
  if(last?.id===e.id)b.setAttribute('aria-current','true');
  grid.append(b);
 }
 target.append(grid);
 const resume=last||items[0];
 if(resume){const actions=el('div',undefined,'detail-actions');actions.append(btn(last?'▶ Continuer · Épisode '+resume.number:'▶ Découvrir · Épisode '+resume.number,()=>episodeAction(resume)));target.append(actions)}
 target.append(el('h3','Découvrez aussi'));
 const related=el('div',undefined,'related-series');
 for(const other of series.filter(x=>x.key!==s.key&&catalog.some(e=>e.id.startsWith(x.key+'-')))){
  const b=btn('',()=>seriesDetail(other),'related-card cover '+other.key);
  b.append(el('span','SÉRIE ORIGINALE'),el('strong',other.name));related.append(b);
 }
 target.append(related);
}

function render(){
 $('catalog').replaceChildren();
 for(const s of series){
  const items=catalog.filter(e=>e.id.startsWith(s.key+'-'));if(!items.length)continue;
  const card=el('article',undefined,'series'),cover=el('div',undefined,'cover '+s.key);
  cover.append(el('span','SÉRIE ORIGINALE'),el('strong',s.name));card.append(cover);
  const info=el('div',undefined,'series-info');info.append(el('h3',s.name),el('p',s.genre+' · '+items.length+' épisode(s)'));
  const open=btn('Découvrir la série',()=>seriesDetail(s),'btn ghost discover');open.disabled=startup;
  cover.tabIndex=0;cover.setAttribute('role','button');cover.setAttribute('aria-label','Découvrir '+s.name);
  cover.addEventListener('click',()=>{if(!startup)seriesDetail(s)});
  cover.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();if(!startup)seriesDetail(s)}});
  info.append(open);card.append(info);$('catalog').append(card);
 }
 $('login').hidden=!!account;$('signup').hidden=!!account;$('logout').hidden=!account;
 if($('catalogMeta'))$('catalogMeta').textContent=series.filter(s=>catalog.some(e=>e.id.startsWith(s.key+'-'))).length+' séries · '+catalog.length+' épisodes';
 $('login').disabled=startup;$('signup').disabled=startup;
 $('notice').textContent=startup?'Chargement du catalogue…':serviceUnavailable?'Service temporairement indisponible. Aucun nouveau paiement ne sera lancé.':enabled?'Mode Sandbox · Essais réservés aux personnes autorisées. Aucun argent réel ne sera encaissé.':'Catalogue officiel · Paiements en préparation. Aucun paiement réel ne sera effectué.';
}
async function refresh(){if(enabled){const me=await api('me');if(!Array.isArray(me.owned)||!Array.isArray(me.orders))throw Error('Bibliothèque temporairement indisponible.');account=me.user||null;owned=me.owned;orders=me.orders;pending=Array.isArray(me.pending)?me.pending:[];}render();}
function notReady(){message(startup?'Chargement':serviceUnavailable?'Service temporairement indisponible':'Paiements en préparation',startup?'Veuillez patienter pendant le chargement.':serviceUnavailable?'Actualisez la page et vérifiez votre connexion. Aucun nouveau paiement ne sera lancé.':'Le catalogue est disponible. La connexion CinetPay Sandbox et la protection vidéo doivent être configurées avant les essais. Aucun débit réel.');}
function auth(mode,intent){
 if(!enabled){notReady();return}
 pendingIntent=intent||null;show(mode==='signup'?'Créer un compte de test':'Se connecter','Accès privé au pilote Sandbox. Le code est fourni par le responsable de la plateforme.');
 const f=el('form',undefined,'form');
 const inputs={};
 for(const field of (mode==='signup'?[['name','Nom et prénom','text']]:[]).concat([['email','Adresse e-mail','email'],['password','Mot de passe (12 caractères minimum)','password'],['code','Code d’accès test','password']])){
  const [k,label,type]=field,l=el('label',label),inp=el('input');inp.name=k;inp.type=type;inp.required=true;inp.maxLength=k==='password'?128:k==='email'?180:100;if(k==='password')inp.minLength=12;inp.autocomplete=k==='email'?'email':k==='password'?(mode==='signup'?'new-password':'current-password'):'off';l.append(inp);f.append(l);inputs[k]=inp;
 }
 const error=el('p','', 'error');error.setAttribute('role','alert');const submit=el('button',mode==='signup'?'Créer mon compte':'Se connecter','btn');submit.type='submit';f.append(error,submit);target.append(f,btn(mode==='signup'?'J’ai déjà un compte':'Créer un compte',()=>auth(mode==='signup'?'login':'signup',pendingIntent),'btn ghost'));
 f.addEventListener('submit',async ev=>{ev.preventDefault();submit.disabled=true;error.textContent='';try{const b={};for(const k of Object.keys(inputs))b[k]=inputs[k].value;await api(mode,b);await refresh();const next=pendingIntent;pendingIntent=null;modal.close();if(next)await next();}catch(e){error.textContent=e.message;}finally{submit.disabled=false;}});
}
function choose(ids){
 if(!enabled){notReady();return}if(!account){auth('login',()=>choose(ids));return}
 if(!Array.isArray(ids)||!prices[ids.length]||new Set(ids).size!==ids.length||ids.some(id=>!catalog.some(e=>e.id===id)||owned.includes(id)||pendingFor(id))){message('Sélection indisponible','Un épisode est déjà acheté, indisponible ou en cours de paiement. Vérifiez Ma bibliothèque.');return;}
 const label=ids.length===1?catalog.find(e=>e.id===ids[0])?.title:ids.length+' épisodes sélectionnés';
 const amount=prices[ids.length];
 show('Confirmer l’achat test',label+' · '+fmt(amount)+'. Vous serez redirigé vers le guichet Sandbox CinetPay. Aucun argent réel.');
 const b=btn('Ouvrir le paiement de test',()=>{});b.addEventListener('click',waiting(b,async()=>{try{const d=await api('checkout',{episodes:ids});location.assign(validURL(d.paymentUrl,'payment'));}catch(e){try{await refresh()}catch{}showError(e);target.append(btn('Vérifier mes commandes',library,'btn ghost'));}}));target.append(b);
}
function pack(count){
 if(!enabled){notReady();return}if(!account){auth('login',()=>pack(count));return}
 const eligible=catalog.filter(e=>!owned.includes(e.id)&&!pendingFor(e.id));if(eligible.length<count){message('Pack indisponible','Il ne reste pas assez d’épisodes non achetés pour ce pack.');return}
 show('Pack de '+count+' épisodes','Sélectionnez exactement '+count+' épisodes.');
 const selected=new Set(),p=el('p','0 / '+count+' sélectionné(s)'),b=btn('Continuer',()=>choose([...selected]));b.disabled=true;
 for(const e of eligible){const label=el('label',undefined,'check-row'),input=el('input');input.type='checkbox';label.append(input,el('span',e.title));target.append(label);input.addEventListener('change',()=>{if(input.checked&&selected.size>=count){input.checked=false;return}if(input.checked)selected.add(e.id);else selected.delete(e.id);p.textContent=selected.size+' / '+count+' sélectionné(s)';b.disabled=selected.size!==count;});}
 target.append(p,b);
}
async function library(){
 if(!enabled){notReady();return}if(!account){auth('login',library);return}
 try{await refresh();if(!account){auth('login',library);return;}show('Ma bibliothèque','Bonjour '+account.name+'. Vos épisodes de test sont accessibles ici après confirmation CinetPay.');
 if(!owned.length)target.append(el('p','Aucun épisode débloqué.'));
 for(const id of owned){const item=catalog.find(x=>x.id===id);if(!item)continue;const row=el('div',undefined,'entry');row.append(el('span',item.title),btn('▶ Lire',()=>play(id),'btn ghost'));target.append(row)}
 target.append(el('h3','Vos commandes'));
 if(!orders.length)target.append(el('p','Aucune commande.'));
 for(const o of orders){const row=el('div',undefined,'entry');let label={SUCCESS:'Confirmée',FAILED:'Échouée',PENDING:'En attente',INITIALIZING:'Initialisation à vérifier'}[o.status]||'À vérifier';row.append(el('span',o.label+' · '+fmt(o.amount)+' · '+label));if(['PENDING','INITIALIZING'].includes(o.status)){const b=btn('Vérifier',()=>{} ,'btn ghost');b.addEventListener('click',waiting(b,async()=>{await returned(o.id)}));row.append(b);}target.append(row)}
 }catch(e){showError(e)}
}
async function play(id){
 if(!enabled){notReady();return}if(!account){auth('login',()=>play(id));return}try{const d=await api('play',{id});const url=validURL(d.url,'video');show(d.title);const f=el('iframe',undefined,'player');f.src=url;f.title=d.title;f.allow='accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin';target.append(f);try{localStorage.setItem('hptv:last:'+id.split('-')[0],id)}catch{}target.append(btn('Retour à ma bibliothèque',library,'btn ghost'));}catch(e){showError(e)}
}
function clearReturn(id){const url=new URL(location.href);if(url.searchParams.get('order')===id){url.searchParams.delete('order');history.replaceState(null,'',url.pathname+url.search+url.hash);}}
async function returned(id){
 if(!enabled){notReady();return}
 if(!/^HT[0-9a-f]{24}$/.test(id)){message('Commande invalide','Ouvrez Ma bibliothèque pour retrouver vos commandes.');return}
 if(!account){auth('login',()=>returned(id));return}
 show('Vérification du paiement','La confirmation est demandée à CinetPay. Ne payez pas une deuxième fois.');
 const b=btn('Vérifier maintenant',()=>{});b.disabled=true;b.addEventListener('click',waiting(b,()=>returned(id)));target.append(b);
 try{const {order}=await api('status',{id});await refresh();if(order.status==='SUCCESS'){clearReturn(id);show('Paiement test confirmé','Vos épisodes sont débloqués dans la bibliothèque. Aucun argent réel n’a été encaissé.');target.append(btn('Ma bibliothèque',library));}
 else if(order.status==='FAILED'){clearReturn(id);message('Paiement test échoué','Aucun épisode débloqué. Vous pouvez réessayer.');}else{show('Paiement en attente','Le serveur n’a pas reçu de confirmation définitive. Vérifiez votre commande plus tard. Ne payez pas deux fois.');target.append(b,btn('Ma bibliothèque',library,'btn ghost'));}}
 catch(e){if(e.status===401){auth('login',()=>returned(id));return;}show('Confirmation indisponible',e.message+' Vérifiez la commande plus tard. Ne payez pas une deuxième fois.');target.append(b,btn('Ma bibliothèque',library,'btn ghost'));}finally{b.disabled=false;}
}
modal.addEventListener('close',()=>{if(!modal.open){target.replaceChildren();pendingIntent=null;}});$('close').onclick=()=>modal.close();
$('login').onclick=()=>auth('login');$('signup').onclick=()=>auth('signup');$('library').onclick=library;$('navLibrary').onclick=library;
$('logout').onclick=async()=>{try{await api('logout',{});clearAccount();render();message('Déconnexion','Vous êtes déconnecté.');}catch(e){showError(e);}};
document.querySelectorAll('.pack').forEach(b=>b.onclick=()=>pack(Number(b.dataset.count)));
(async()=>{
 render();
 try{
  const d=await api('catalog');
  if(!Array.isArray(d.episodes))throw Error('Catalogue invalide.');
  catalog=d.episodes;enabled=d.sandboxEnabled===true;await refresh();
 }catch{enabled=false;serviceUnavailable=true;clearAccount();}
 finally{startup=false;render();}
 const url=new URL(location.href),id=url.searchParams.get('order');
 if(id&&/^HT[0-9a-f]{24}$/.test(id)&&enabled){
  // Conserver la référence jusqu'à une vérification définitive, même après actualisation.
  await returned(id);
 }
})();
