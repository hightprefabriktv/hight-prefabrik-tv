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
let enabled=false,account=null,owned=[],orders=[],pendingIntent=null;
const fmt=n=>new Intl.NumberFormat('fr-FR').format(n)+' FCFA';
async function api(path,body){
 const r=await fetch('/api/'+path,{...(body!==undefined?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),credentials:'same-origin',cache:'no-store'});
 let d;try{d=await r.json()}catch{throw Error('Le serveur n’est pas encore déployé. Aucun paiement n’a été lancé.')}
 if(!r.ok)throw Error(d.error||'Service indisponible.');return d;
}
function el(tag,txt,css){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(css)n.className=css;return n;}
function btn(label,fn,cls='btn'){const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;}
function show(title,desc){target.replaceChildren(el('h2',title));if(desc)target.append(el('p',desc));if(!modal.open)modal.showModal();}
function message(title,text){show(title,text);target.append(btn('Compris',()=>modal.close()));}
function showError(e){message('Impossible de continuer',e.message||String(e));}
function waiting(button,task){return async()=>{if(button.disabled)return;button.disabled=true;try{await task()}catch(e){showError(e)}finally{button.disabled=false;}}}
function render(){
 $('catalog').replaceChildren();
 for(const s of series){
  const items=catalog.filter(e=>e.id.startsWith(s.key+'-'));if(!items.length)continue;
  const card=el('article',undefined,'series'),cover=el('div',undefined,'cover '+s.key);
  cover.append(el('span','SÉRIE ORIGINALE'),el('strong',s.name));card.append(cover);
  const info=el('div',undefined,'series-info');info.append(el('h3',s.name),el('p',s.genre+' · '+items.length+' épisode(s)'));
  const list=el('div',undefined,'episode-list');
  items.forEach(e=>{const b=btn('',()=>owned.includes(e.id)?play(e.id):choose([e.id]),'ep');b.append(el('span','Épisode '+e.number),el('span',owned.includes(e.id)?'▶ Lire':'500 FCFA'));list.append(b)});
  info.append(list);card.append(info);$('catalog').append(card);
 }
 $('login').hidden=!!account;$('signup').hidden=!!account;$('logout').hidden=!account;
 $('notice').textContent=enabled?'Mode Sandbox · Essais réservés aux personnes autorisées. Aucun argent réel ne sera encaissé.':'Catalogue officiel · Paiements en préparation. Aucun paiement réel ne sera effectué.';
}
async function refresh(){if(enabled){const me=await api('me');account=me.user;owned=me.owned;orders=me.orders;}render();}
function notReady(){message('Paiements en préparation','Le catalogue est disponible. La connexion CinetPay Sandbox et la protection vidéo doivent être configurées avant les essais. Aucun débit réel.');}
function auth(mode,intent){
 if(!enabled){notReady();return}
 pendingIntent=intent||null;show(mode==='signup'?'Créer un compte de test':'Se connecter','Accès privé au pilote Sandbox. Le code est fourni par le responsable de la plateforme.');
 const f=el('form',undefined,'form');
 const inputs={};
 for(const field of (mode==='signup'?[['name','Nom et prénom','text']]:[]).concat([['email','Adresse e-mail','email'],['password','Mot de passe (12 caractères minimum)','password'],['code','Code d’accès test','password']])){
  const [k,label,type]=field,l=el('label',label),inp=el('input');inp.name=k;inp.type=type;inp.required=true;inp.maxLength=k==='password'?128:k==='email'?180:100;if(k==='password')inp.minLength=12;inp.autocomplete=k==='email'?'email':k==='password'?(mode==='signup'?'new-password':'current-password'):'off';l.append(inp);f.append(l);inputs[k]=inp;
 }
 const error=el('p','', 'error');error.setAttribute('role','alert');const submit=el('button',mode==='signup'?'Créer mon compte':'Se connecter','btn');submit.type='submit';f.append(error,submit);target.append(f,btn(mode==='signup'?'J’ai déjà un compte':'Créer un compte',()=>auth(mode==='signup'?'login':'signup',pendingIntent),'btn ghost'));
 f.addEventListener('submit',async ev=>{ev.preventDefault();submit.disabled=true;error.textContent='';try{const b={};for(const k of Object.keys(inputs))b[k]=inputs[k].value;await api(mode,b);await refresh();modal.close();const next=pendingIntent;pendingIntent=null;if(next)await next();}catch(e){error.textContent=e.message;}finally{submit.disabled=false;}});
}
function choose(ids){
 if(!enabled){notReady();return}if(!account){auth('login',()=>choose(ids));return}
 const label=ids.length===1?catalog.find(e=>e.id===ids[0])?.title:ids.length+' épisodes sélectionnés';
 const amount={1:500,5:2000,10:4000}[ids.length];
 show('Confirmer l’achat test',label+' · '+fmt(amount)+'. Vous serez redirigé vers le guichet Sandbox CinetPay. Aucun argent réel.');
 const b=btn('Ouvrir le paiement de test',()=>{});b.addEventListener('click',waiting(b,async()=>{const d=await api('checkout',{episodes:ids});location.assign(d.paymentUrl);}));target.append(b);
}
function pack(count){
 if(!enabled){notReady();return}if(!account){auth('login',()=>pack(count));return}
 const eligible=catalog.filter(e=>!owned.includes(e.id));if(eligible.length<count){message('Pack indisponible','Il ne reste pas assez d’épisodes non achetés pour ce pack.');return}
 show('Pack de '+count+' épisodes','Sélectionnez exactement '+count+' épisodes.');
 const selected=new Set(),p=el('p','0 / '+count+' sélectionné(s)'),b=btn('Continuer',()=>choose([...selected]));b.disabled=true;
 for(const e of eligible){const label=el('label',undefined,'check-row'),input=el('input');input.type='checkbox';label.append(input,el('span',e.title));target.append(label);input.addEventListener('change',()=>{if(input.checked&&selected.size>=count){input.checked=false;return}if(input.checked)selected.add(e.id);else selected.delete(e.id);p.textContent=selected.size+' / '+count+' sélectionné(s)';b.disabled=selected.size!==count;});}
 target.append(p,b);
}
async function library(){
 if(!enabled){notReady();return}if(!account){auth('login',library);return}
 try{await refresh();show('Ma bibliothèque','Bonjour '+account.name+'. Vos épisodes de test sont accessibles ici après confirmation CinetPay.');
 if(!owned.length)target.append(el('p','Aucun épisode débloqué.'));
 for(const id of owned){const item=catalog.find(x=>x.id===id);if(!item)continue;const row=el('div',undefined,'entry');row.append(el('span',item.title),btn('▶ Lire',()=>play(id),'btn ghost'));target.append(row)}
 target.append(el('h3','Vos commandes'));
 if(!orders.length)target.append(el('p','Aucune commande.'));
 for(const o of orders){const row=el('div',undefined,'entry');let label={SUCCESS:'Confirmée',FAILED:'Échouée',PENDING:'En attente',INITIALIZING:'Initialisation à vérifier'}[o.status];row.append(el('span',o.label+' · '+fmt(o.amount)+' · '+label));if(o.status==='PENDING'){const b=btn('Vérifier',()=>{} ,'btn ghost');b.addEventListener('click',waiting(b,async()=>{await api('status',{id:o.id});await library()}));row.append(b);}target.append(row)}
 }catch(e){showError(e)}
}
async function play(id){
 try{const d=await api('play',{id});show(d.title);const f=el('iframe',undefined,'player');f.src=d.url;f.title=d.title;f.allow='accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin';target.append(f);target.append(btn('Retour à ma bibliothèque',library,'btn ghost'));}catch(e){showError(e)}
}
async function returned(id){
 if(!account){auth('login',()=>returned(id));return}
 show('Vérification du paiement','La confirmation est demandée à CinetPay. Ne payez pas une deuxième fois.');
 const b=btn('Vérifier maintenant',()=>{});b.addEventListener('click',waiting(b,()=>returned(id)));target.append(b);
 try{const {order}=await api('status',{id});await refresh();if(order.status==='SUCCESS'){show('Paiement test confirmé','Vos épisodes sont débloqués dans la bibliothèque. Aucun argent réel n’a été encaissé.');target.append(btn('Ma bibliothèque',library));}
 else if(order.status==='FAILED'){message('Paiement test échoué','Aucun épisode débloqué. Vous pouvez réessayer.');}else{show('Paiement en attente','Le serveur n’a pas reçu de confirmation définitive. Vérifiez votre commande plus tard. Ne payez pas deux fois.');target.append(b,btn('Ma bibliothèque',library,'btn ghost'));}}
 catch(e){show('Confirmation indisponible',e.message+' Vérifiez la commande plus tard.');target.append(b)}
}
modal.addEventListener('close',()=>target.replaceChildren());$('close').onclick=()=>modal.close();
$('login').onclick=()=>auth('login');$('signup').onclick=()=>auth('signup');$('library').onclick=library;$('navLibrary').onclick=library;
$('logout').onclick=async()=>{try{await api('logout',{});account=null;owned=[];orders=[];render();message('Déconnexion','Vous êtes déconnecté.');}catch(e){showError(e);}};
document.querySelectorAll('.pack').forEach(b=>b.onclick=()=>pack(Number(b.dataset.count)));
(async()=>{render();try{const d=await api('catalog');catalog=d.episodes;enabled=d.sandboxEnabled;await refresh();}catch{render()}const id=new URL(location.href).searchParams.get('order');if(id&&/^HT[0-9a-f]{24}$/.test(id)&&enabled){history.replaceState(null,'','/');await returned(id);}})();
