'use strict';
// Aucune clé/API, aucun identifiant ou lien vidéo privé dans le navigateur.
const $=id=>document.getElementById(id),modal=$('modal'),target=$('modalBody');
const series=[
 {key:'alice',name:'L’Héritière Magicienne',count:6,genre:'Fantastique · Magie · Aventure',description:'Alice découvre un pouvoir extraordinaire qui bouleverse sa vie. Entre secrets de famille, affrontements magiques et quête de ses origines, elle doit apprendre à maîtriser son don et affronter les forces qui menacent son avenir.'},
 {key:'soweto',name:'Les Rêves de Soweto',count:2,genre:'Série originale',description:"Les Rêves de Soweto est une série originale de HIGHT PREFABRIK TV. Découvrez ses épisodes et poursuivez l’histoire dans l’ordre du catalogue."},
 {key:'boris',name:'BORIS : L’Héritier Divin',count:1,genre:'Fantastique',description:"Boris est au cœur d’une aventure fantastique placée sous le signe d’un héritage divin. Découvrez une série originale de HIGHT PREFABRIK TV, entre mystère et destinée."},
 {key:'dieux',name:'Le Savoir des Dieux',count:1,genre:'Fantastique · Côte d’Ivoire',description:"JP Gavrah, un homme aisé d’Abidjan, est entraîné par des divinités dans un autre monde. Auprès d’une tribu de femmes, ses connaissances modernes prennent une valeur nouvelle : il doit apprendre à les transmettre pour aider cette communauté."}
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
function show(title,desc){target.replaceChildren(el('h2',title));if(desc)target.append(el('p',desc));if(!modal.open)modal.showModal();}
function message(title,text){show(title,text);target.append(btn('Compris',()=>modal.close()));}
function showError(e){message('Impossible de continuer',e.message||String(e));if(e.status===401&&enabled)target.append(btn('Se connecter',()=>auth('login'),'btn ghost'));}
function waiting(button,task){return async()=>{if(button.disabled)return;button.disabled=true;try{await task()}catch(e){showError(e)}finally{button.disabled=false;}}}
const episodeDescriptions={
 'alice-1':{title:'Le pouvoir s’éveille',season:1,description:'La vie d’Alice bascule lorsqu’un pouvoir mystérieux commence à se révéler. Ce premier chapitre ouvre les portes d’un monde de magie et de secrets, où ses origines prennent une importance insoupçonnée.'},
 "alice-2":{"title":"Épisode 2","season":1,"description":"Retrouvez Alice et son univers de magie, de secrets de famille et de quête des origines. Poursuivez L’Héritière Magicienne avec le deuxième épisode de la saison 1."},
 "alice-3":{"title":"Épisode 3","season":1,"description":"La magie et les origines d’Alice sont au cœur de L’Héritière Magicienne. Retrouvez cet univers fantastique dans le troisième épisode de la saison 1."},
 "alice-4":{"title":"Épisode 4","season":1,"description":"Poursuivez l’aventure d’Alice, entre pouvoirs extraordinaires et liens familiaux. Le quatrième épisode vous invite à retrouver l’univers de L’Héritière Magicienne."},
 "alice-5":{"title":"Épisode 5","season":1,"description":"Retrouvez Alice, ses pouvoirs et sa quête d’identité dans le cinquième épisode de la saison 1 de L’Héritière Magicienne."},
 "alice-6":{"title":"Épisode 6","season":1,"description":"Découvrez le sixième épisode de L’Héritière Magicienne et retrouvez l’histoire d’Alice, dont le pouvoir extraordinaire est lié à ses origines et à sa famille."},
 "soweto-1":{"title":"Épisode 1","season":1,"description":"Découvrez Les Rêves de Soweto avec ce premier épisode. Une production originale de HIGHT PREFABRIK TV, à retrouver dans votre catalogue de séries."},
 "soweto-2":{"title":"Épisode 2","season":1,"description":"Poursuivez Les Rêves de Soweto avec ce deuxième épisode. Pour suivre l’histoire dans l’ordre, découvrez d’abord l’épisode 1."},
 "boris-1":{"title":"Épisode 1","season":1,"description":"Entrez dans l’univers fantastique de Boris : L’Héritier Divin. Ce premier épisode vous invite à découvrir une aventure placée sous le signe du mystère et d’un héritage extraordinaire."},
 "dieux-1":{"title":"Épisode 1","season":1,"description":"Découvrez JP Gavrah, un homme aisé d’Abidjan dont le destin est bouleversé par l’intervention de divinités. Le Savoir des Dieux ouvre une aventure où les connaissances modernes rencontrent un autre monde."}
};
function episodeDetails(id){
 const episode=catalog.find(e=>e.id===id),details=episodeDescriptions[id];if(!episode||!details)return;
 show(episode.series+' — Saison '+details.season+' — Épisode '+episode.number);
 target.append(el('h3',details.title),el('p',details.description),el('p','Production : HIGHT PREFABRIK TV'),el('p','Prix : '+fmt(prices[1])));
 target.append(btn(owned.includes(id)?'▶ Lire l’épisode':pendingFor(id)?'Vérifier ma commande':'Choisir cet épisode',()=>owned.includes(id)?play(id):pendingFor(id)?returned(pendingFor(id).order_id):choose([id])));
}
function render(){
 $('catalog').replaceChildren();
 for(const s of series){
  const items=catalog.filter(e=>e.id.startsWith(s.key+'-'));if(!items.length)continue;
  const card=el('article',undefined,'series'),cover=el('div',undefined,'cover '+s.key);
  cover.append(el('span','SÉRIE ORIGINALE'),el('strong',s.name));card.append(cover);
  const info=el('div',undefined,'series-info');info.append(el('h3',s.name),el('p',s.genre+' · '+items.length+' épisode(s)'));
  if(s.description)info.append(el('p',s.description));
  info.append(el('p','Visuel illustré de la série','artwork-note'));
  const list=el('div',undefined,'episode-list');
  items.forEach(e=>{const details=episodeDescriptions[e.id];const b=btn('',()=>details?episodeDetails(e.id):owned.includes(e.id)?play(e.id):pendingFor(e.id)?returned(pendingFor(e.id).order_id):choose([e.id]),'ep');const thumb=el('span',undefined,'episode-thumb '+s.key);thumb.setAttribute('aria-hidden','true');b.append(thumb);b.append(el('span','Épisode '+e.number+(details&&details.title!=='Épisode '+e.number?' — '+details.title:'')),el('span',details?'Voir la fiche':owned.includes(e.id)?'▶ Lire':pendingFor(e.id)?'Vérifier':'500 FCFA'));b.disabled=startup;list.append(b)});
  info.append(list);card.append(info);$('catalog').append(card);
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
 if(!enabled){notReady();return}if(!account){auth('login',()=>play(id));return}try{const d=await api('play',{id});const url=validURL(d.url,'video');show(d.title);const f=el('iframe',undefined,'player');f.src=url;f.title=d.title;f.allow='accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin';target.append(f);target.append(btn('Retour à ma bibliothèque',library,'btn ghost'));}catch(e){showError(e)}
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
