'use strict';
// Aucune clé/API, aucun identifiant ou lien vidéo privé dans le navigateur.
const $=id=>document.getElementById(id),modal=$('modal'),target=$('modalBody');
const series=[
 {key:'alice',name:'L’Héritière Magicienne',count:6,genre:'Fantastique · Magie · Aventure',description:"Alice s’éveille dans un temple mystérieux et découvre son appartenance à une lignée de magiciens. Entre l’académie, les tournois de l’arène et la forêt du Banco, elle explore les secrets de sa famille. Un médaillon la relie à sa grand-mère Adjoua, dont la disparition est au cœur de sa quête."},
 {key:'soweto',name:'Les Rêves de Soweto',count:2,genre:'Série originale',description:"Les Rêves de Soweto est une série originale de HIGHT PREFABRIK TV. Découvrez ses épisodes et poursuivez l’histoire dans l’ordre du catalogue."},
 {key:'boris',name:'BORIS : L’Héritier Divin',count:1,genre:'Fantastique',description:"Une intrusion spectaculaire et une fuite nocturne dans Abidjan entraînent Boris vers un temple oublié. Face à une mystérieuse relique, une énergie dorée le transforme et révèle un pouvoir extraordinaire. Une nouvelle destinée commence pour l’héritier divin."},
 {key:'dieux',name:'Le Savoir des Dieux',count:1,genre:'Fantastique · Côte d’Ivoire',description:"JP Gavrah, un homme aisé d’Abidjan, est entraîné par des divinités dans un autre monde. Auprès d’une tribu de femmes, ses connaissances modernes prennent une valeur nouvelle : il doit apprendre à les transmettre pour aider cette communauté."},
 {"key":"reina","name":"Le Million de Reina","count":1,"genre":"Romance · Drame · Justice","presentationOnly":false,"description":"Reina, une jeune PDG, se déguise en mendiante pour tester la bonté de ses employés. Seul JP Gavrah lui tend la main, tandis que Tatiana et Hervé la méprisent. Sous une identité modeste, elle se rapproche de JP et de sa mère Christine. Entre sentiments, apparences et jalousies, la vérité menace de bouleverser leurs vies.","neutralCover":true,"film":true,"chapters":[{"id":"reina-1","title":"Le Million de Reina — Partie 1","image":"/assets/reina.webp","description":"Une jeune PDG met à l’épreuve la bonté de ses employés et se rapproche de JP."},{"title":"Le Million de Reina — Partie 2","image":"/assets/reina.webp","description":"Retrouvez Reina, JP et leurs proches dans la suite de cette histoire de sentiments, d’apparences et de rivalités."}]},
 {"key":"judith","name":"Judith la fille retrouvée","count":1,"genre":"Drame familial · Secrets · Justice","presentationOnly":false,"description":"Élevée au village par Mama Awa, Judith retrouve son père, le riche Angelo Gué Deh. Avec l’aide de Samuel Koné, un auditeur courageux, elle affronte Roly et l’homme d’affaires Désiré Bamba, qui menacent l’entreprise familiale. Un micro dissimulé dans un collier pourrait faire éclater la vérité.","neutralCover":true,"film":true,"chapters":[{"id":"judith-1","title":"Judith la fille retrouvée — Partie 1","image":"/assets/judith.webp","description":"Une jeune femme élevée au village retrouve son père et découvre les secrets de sa famille."},{"title":"Judith la fille retrouvée — Partie 2","image":"/assets/judith.webp","description":"Judith et ses proches font face aux nouvelles menaces qui pèsent sur leur famille et leur entreprise."}]},
 {"key":"sagajp","name":"La Saga de JP","count":0,"genre":"Aventure · Fantastique · Voyage entre les mondes","presentationOnly":true,"description":"JP Gavra et ses compagnons suivent les mystères des reliques et traversent des îles, des royaumes et plusieurs mondes fantastiques. Retrouvez les volets de cette aventure réunis dans une même saga.","chapters":[{"id":"train-1","title":"Le Train du Masque d’Or","image":"/assets/train-masque.webp","description":"JP et son compagnon découvrent les pouvoirs d’un masque doré. Leur aventure les conduit du musée vers un univers surnaturel."},{"id":"royaume-1","title":"Le Royaume d’Or — La suite","image":"/assets/jp-ile.webp","description":"La suite des aventures de JP : une île mystérieuse, un coffre lumineux, des pirates et une fuite au cœur de la forêt."},{"title":"Le Troisième Monde","image":"/assets/jp-troisieme.webp","description":"JP et ses alliés traversent les dunes, puis une cité de feu dominée par de redoutables adversaires."},{"title":"Le Quatrième Monde","image":"/assets/jp-quatrieme.webp","description":"Des terres volcaniques à un sanctuaire suspendu dans les nuages, JP poursuit son voyage entre les mondes."},{"id":"cinquieme-1","title":"Le Cinquième Monde","description":"Retrouvez la suite du voyage de JP dans ce nouveau volet de la saga."}],"memberKeys":["train","royaume","cinquieme"]},
 {"key":"cinquieme","name":"Le Cinquième Monde","count":1,"genre":"Production originale","neutralCover":true,"film":true,"description":"Découvrez « Le Cinquième Monde », une production HIGHT PREFABRIK TV. Le synopsis détaillé sera ajouté prochainement.","collection":"La Saga de JP Gavra","hiddenFromCatalog":true},
 {"key":"train","name":"Le Train du Masque d’Or","count":1,"genre":"Production originale","neutralCover":true,"film":true,"description":"Autour d’un mystérieux masque doré, JP et son compagnon sont entraînés dans une aventure qui dépasse les frontières du monde ordinaire. Intrusion au musée, créature monumentale et lions traversant les nuages : les secrets du masque ouvrent la voie à un univers fantastique.","collection":"La Saga de JP Gavra","hiddenFromCatalog":true},
 {"key":"royaume","name":"Le Royaume d’Or","count":1,"genre":"Production originale","neutralCover":true,"film":true,"description":"La suite des aventures de JP : une île mystérieuse, un coffre lumineux, des pirates et une fuite au cœur de la forêt.","collection":"La Saga de JP Gavra","hiddenFromCatalog":true},
 {"key":"coquille","name":"La Coquille d’Or","count":0,"genre":"Fantastique · Mystère · Aventure","film":true,"presentationOnly":true,"description":"Une mystérieuse coquille surgit dans la vie d’un homme à Abidjan. Entre une réception luxueuse, une créature aquatique retenue derrière une vitre et les eaux menaçantes de la lagune, une aventure fantastique se dessine.","collection":"La Saga de JP Gavra","hiddenFromCatalog":true}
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
const seriesImages={"sagajp":"/assets/jp-ile.webp","boris":"/assets/boris.webp","reina":"/assets/reina.webp","judith":"/assets/judith.webp","dieux":"/assets/jp-approved.webp","coquille":"/assets/coquille.webp","alice":"/assets/alice-approved.webp","soweto":"/assets/soweto-approved.webp","train":"/assets/train-masque.webp"};
const screenshotPositions={alice:'center 42%',soweto:'center 50%',dieux:'center 50%'};
const episodeDescriptions={
 'alice-1':{title:'Le pouvoir s’éveille',season:1,description:'Alice, une jeune femme ordinaire, s’éveille dans un temple mystérieux et découvre qu’elle descend d’une lignée de magiciens. Elle rejoint une académie et affronte un rival lors d’un tournoi dans l’arène. Son médaillon familial cache un secret lié à sa grand-mère disparue.'},
 "alice-2":{"title":"Épisode 2","season":1,"image":"/assets/alice-approved.webp","duration":"1 min 28","description":"Guidée par son vieux maître, Alice poursuit son apprentissage dans un univers de magie et de mystères. Des yeux qui s’illuminent, une apparition lumineuse et une silhouette encapuchonnée auprès d’une enfant annoncent de nouveaux secrets à découvrir."},
 "alice-3":{"title":"Épisode 3","season":1,"description":"La magie et les origines d’Alice sont au cœur de L’Héritière Magicienne. Retrouvez cet univers fantastique dans le troisième épisode de la saison 1."},
 "alice-4":{"title":"Épisode 4","season":1,"description":"Poursuivez l’aventure d’Alice, entre pouvoirs extraordinaires et liens familiaux. Le quatrième épisode vous invite à retrouver l’univers de L’Héritière Magicienne."},
 "alice-5":{"title":"Épisode 5","season":1,"description":"Retrouvez Alice, ses pouvoirs et sa quête d’identité dans le cinquième épisode de la saison 1 de L’Héritière Magicienne."},
 "alice-6":{"title":"Épisode 6","season":1,"description":"Découvrez le sixième épisode de L’Héritière Magicienne et retrouvez l’histoire d’Alice, dont le pouvoir extraordinaire est lié à ses origines et à sa famille."},
 "soweto-1":{"title":"Épisode 1","season":1,"description":"Découvrez Les Rêves de Soweto avec ce premier épisode. Une production originale de HIGHT PREFABRIK TV, à retrouver dans votre catalogue de séries."},
 "soweto-2":{"title":"Épisode 2","season":1,"description":"Poursuivez Les Rêves de Soweto avec ce deuxième épisode. Pour suivre l’histoire dans l’ordre, découvrez d’abord l’épisode 1."},
 "boris-1":{"title":"Épisode 1","season":1,"description":"Une intrusion spectaculaire et une fuite nocturne dans Abidjan entraînent Boris vers un temple oublié. Face à une mystérieuse relique, une énergie dorée le transforme et révèle un pouvoir extraordinaire. Une nouvelle destinée commence pour l’héritier divin.","image":"/assets/boris.webp"},
 "dieux-1":{"title":"Épisode 1","season":1,"description":"Découvrez JP Gavrah, un homme aisé d’Abidjan dont le destin est bouleversé par l’intervention de divinités. Le Savoir des Dieux ouvre une aventure où les connaissances modernes rencontrent un autre monde."},
 "cinquieme-1":{"title":"Le Cinquième Monde","film":true,"description":"Découvrez « Le Cinquième Monde », une production HIGHT PREFABRIK TV. Le synopsis détaillé sera ajouté prochainement."},
 "train-1":{"title":"Le Train du Masque d’Or","film":true,"image":"/assets/train-masque.webp","description":"Autour d’un mystérieux masque doré, JP et son compagnon sont entraînés dans une aventure qui dépasse les frontières du monde ordinaire. Intrusion au musée, créature monumentale et lions traversant les nuages : les secrets du masque ouvrent la voie à un univers fantastique."},
 "royaume-1":{"title":"Le Royaume d’Or — La suite","film":true,"image":"/assets/jp-ile.webp","description":"La suite des aventures de JP : une île mystérieuse, un coffre lumineux, des pirates et une fuite au cœur de la forêt."},
 "judith-1":{"title":"Judith la fille retrouvée","film":true,"description":"Élevée au village par Mama Awa, Judith retrouve son père, le riche Angelo Gué Deh. Avec l’aide de Samuel Koné, un auditeur courageux, elle affronte Roly et l’homme d’affaires Désiré Bamba, qui menacent l’entreprise familiale. Un micro dissimulé dans un collier pourrait faire éclater la vérité."},
 "reina-1":{"title":"Le Million de Reina","film":true,"description":"Reina, une jeune PDG, se déguise en mendiante pour tester la bonté de ses employés. Seul JP Gavrah lui tend la main, tandis que Tatiana et Hervé la méprisent. Sous une identité modeste, elle se rapproche de JP et de sa mère Christine. Entre sentiments, apparences et jalousies, la vérité menace de bouleverser leurs vies."}
};
function episodeDetails(id){
 const episode=catalog.find(e=>e.id===id),details=episodeDescriptions[id];if(!episode||!details)return;
 show(details.film?episode.series:episode.series+' — Saison '+details.season+' — Épisode '+episode.number);
 const photo=details.image||seriesImages[id.replace(/-\d+$/,'')];if(photo){const picture=el('img');picture.src=photo;picture.alt=details.title;picture.style.width='100%';picture.style.maxHeight='260px';picture.style.objectFit='contain';target.append(picture);}if(details.duration)target.append(el('p','Durée : '+details.duration));
 target.append(el('h3',details.title),el('p',details.description),el('p','Production : HIGHT PREFABRIK TV'),el('p','Prix : '+fmt(prices[1])));
 target.append(btn(owned.includes(id)?'▶ Lire l’épisode':pendingFor(id)?'Vérifier ma commande':'Choisir cet épisode',()=>owned.includes(id)?play(id):pendingFor(id)?returned(pendingFor(id).order_id):choose([id])));
}
function render(){
 $('catalog').replaceChildren();
 for(const s of series){
  if(s.hiddenFromCatalog)continue;
  const items=catalog.filter(e=>(s.memberKeys||[s.key]).some(key=>e.id.startsWith(key+'-')));if(!items.length&&!s.presentationOnly)continue;
  const card=el('article',undefined,'series'),cover=el('div',undefined,'cover '+s.key);
  if(s.presentationOnly||s.neutralCover)cover.style.backgroundImage='linear-gradient(145deg,#674b29,#201825 65%,#090909)';
  if(seriesImages[s.key]){cover.style.backgroundImage='linear-gradient(0deg,#000d,transparent 75%),url("'+seriesImages[s.key]+'")';cover.style.backgroundSize=screenshotPositions[s.key]?'100% 100%,100% auto':'100% 100%,cover';cover.style.backgroundPosition=screenshotPositions[s.key]?'center,'+screenshotPositions[s.key]:'center';}
  cover.append(el('span',s.presentationOnly?'PRÉSENTATION':'SÉRIE ORIGINALE'),el('strong',s.name));card.append(cover);
  const info=el('div',undefined,'series-info');info.append(el('h3',s.name),el('p',s.genre+' · '+(items.length?items.length+' épisode(s)':'Présentation de la série')));
  if(s.collection)info.append(el('p',s.collection,'eyebrow'));
  if(s.description)info.append(el('p',s.description));
  if(s.chapters){info.append(el('h4',s.key==='sagajp'?'Les chapitres de la saga':'Les épisodes'));for(const chapter of s.chapters){const row=el('div',undefined,'entry');if(chapter.image){const picture=el('img');picture.src=chapter.image;picture.alt=chapter.title;picture.loading='lazy';picture.style.width='100px';picture.style.aspectRatio='16/9';picture.style.objectFit='cover';picture.style.borderRadius='6px';row.append(picture);}const text=el('div');text.append(el('strong',chapter.title),el('p',chapter.description));if(chapter.id&&catalog.some(e=>e.id===chapter.id)){const action=btn('Voir la fiche',()=>episodeDetails(chapter.id),'btn ghost');action.disabled=startup;text.append(action);}else{text.append(el('p','Présentation · lecture à venir'));}row.append(text);info.append(row);}}
  if(seriesImages[s.key])info.append(el('p','Visuel fourni par la production','artwork-note'));
  else if(!s.presentationOnly&&!s.neutralCover)info.append(el('p','Visuel illustré de la série','artwork-note'));
  else if(s.presentationOnly)info.append(el('p','Les épisodes seront proposés ici après leur intégration au catalogue.'));
  const list=el('div',undefined,'episode-list');
  if(!s.chapters)items.forEach(e=>{const details=episodeDescriptions[e.id];const b=btn('',()=>details?episodeDetails(e.id):owned.includes(e.id)?play(e.id):pendingFor(e.id)?returned(pendingFor(e.id).order_id):choose([e.id]),'ep');const thumb=el('span',undefined,'episode-thumb '+s.key);thumb.setAttribute('aria-hidden','true');const photo=e.id==='soweto-1'?null:details?.image||seriesImages[s.key];if(photo){thumb.style.backgroundImage='url("'+photo+'")';thumb.style.backgroundSize=screenshotPositions[s.key]?'100% auto':'cover';thumb.style.backgroundPosition=screenshotPositions[s.key]||'center';}b.append(thumb);b.append(el('span',s.film?'Voir le film':'Épisode '+e.number+(details&&details.title!=='Épisode '+e.number?' — '+details.title:'')),el('span',details?'Voir la fiche':owned.includes(e.id)?'▶ Lire':pendingFor(e.id)?'Vérifier':'500 FCFA'));b.disabled=startup;list.append(b)});
  info.append(list);card.append(info);$('catalog').append(card);
 }
 $('login').hidden=!!account;$('signup').hidden=!!account;$('logout').hidden=!account;
 if($('catalogMeta'))$('catalogMeta').textContent=series.filter(s=>!s.hiddenFromCatalog&&(s.presentationOnly||catalog.some(e=>(s.memberKeys||[s.key]).some(key=>e.id.startsWith(key+'-'))))).length+' séries · '+catalog.length+' épisodes';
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
