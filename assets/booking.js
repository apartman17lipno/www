(function(){
  var PROD_ENDPOINT='https://script.google.com/macros/s/AKfycbxqNQdGvT4scxO_k0uNsjusx61ivbBodvtGSQCqQwsHtzOn6fPTu6IHN-PEZ7Qisspr9A/exec';
  var TEST_ENDPOINT='https://script.google.com/macros/s/AKfycbyZViBGlJQ0I8rDSNPGJMOhPOv0Go2KEEsoSoqvS6wH9HP4es48nBq288caje392S2fYA/exec';
  var isProd=window.location.hostname==='apartman17lipno.cz'||window.location.hostname==='www.apartman17lipno.cz';
  var ENDPOINT=isProd?PROD_ENDPOINT:TEST_ENDPOINT;
  var I18N=window.CP_I18N||{lang:'cs',locale:'cs-CZ',t:function(s){return s;}}, T=I18N.t, locale=I18N.locale;
  // Komunikace se skriptem přes element script (obchází omezení CORS u Google Apps Script)
  function jsonp(params){
    return new Promise(function(resolve,reject){
      var cb='cb'+Date.now()+Math.floor(Math.random()*1e6), sc=document.createElement('script'), done=false, timer;
      function cleanup(){done=true;clearTimeout(timer);delete window[cb];if(sc.parentNode)sc.parentNode.removeChild(sc);}
      window[cb]=function(j){if(done)return;cleanup();resolve(j);};
      sc.onerror=function(){if(done)return;cleanup();reject(new Error('net'));};
      timer=setTimeout(function(){if(done)return;cleanup();reject(new Error('timeout'));},20000);
      var q=Object.keys(params).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(params[k]);}).join('&');
      sc.src=ENDPOINT+'?'+q+'&callback='+cb;
      document.head.appendChild(sc);
    });
  }
  var fromEl=document.getElementById('f-from'), toEl=document.getElementById('f-to');
  var calEl=document.getElementById('cal');
  var bookingDetails=document.getElementById('booking-details');
  var trevlixBooking=document.getElementById('trevlix-booking');
  var mixedBooking=document.getElementById('mixed-booking');
  var busy={}, status='', selFrom='', selTo='', limit='9999-12-31',busyRequest=0;
  function p2(n){return n<10?'0'+n:''+n;}
  function iso(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
  function parse(s){var a=s.split('-');return new Date(+a[0],+a[1]-1,+a[2]);}
  function addDays(s,n){var d=parse(s);d.setDate(d.getDate()+n);return iso(d);}
  function nightsBetween(a,b){return Math.round((parse(b)-parse(a))/86400000);}
  function fmt(s){var d=parse(s);return d.toLocaleDateString(locale,{day:'numeric',month:'short',year:'numeric'});}
  var today=iso(new Date());
  var view=new Date(); view.setDate(1);
  var minView=new Date(view.getTime());
  function limitFor(a){var d=addDays(a,1),i;for(i=0;i<400;i++){if(busy[d])return d;d=addDays(d,1);}return '9999-12-31';}
  function occupancy(ds){var previous=!!busy[addDays(ds,-1)],night=!!busy[ds];if(previous&&night)return 'busy-full';if(previous)return 'busy-departure';if(night)return 'busy-arrival';return '';}
  function state(ds){
    if(ds<today) return 'off';
    if(selFrom&&!selTo){
      if(ds===selFrom) return 'sel';
      if(ds>selFrom) return ds<=limit?'ok':(busy[ds]?'busy':'off');
      return busy[ds]?'busy':'ok';
    }
    if(ds===selFrom||ds===selTo) return 'sel';
    if(selFrom&&selTo&&ds>selFrom&&ds<selTo) return 'rng';
    return busy[ds]?'busy':'ok';
  }
  function monthHtml(y,m,cls){
    var first=(new Date(y,m,1).getDay()+6)%7, days=new Date(y,m+1,0).getDate(), i, d, h='';
    h+='<div class="cal-m '+cls+'"><h4>'+new Date(y,m,1).toLocaleDateString(locale,{month:'long',year:'numeric'})+'</h4><div class="cal-g">';
    (I18N.lang==='en'?['Mo','Tu','We','Th','Fr','Sa','Su']:I18N.lang==='de'?['Mo','Di','Mi','Do','Fr','Sa','So']:['Po','Út','St','Čt','Pá','So','Ne']).forEach(function(n){h+='<span>'+n+'</span>';});
    for(i=0;i<first;i++) h+='<i></i>';
    for(d=1;d<=days;d++){
      var ds=y+'-'+p2(m+1)+'-'+p2(d), st=state(ds), occupied=occupancy(ds);
      var c='cal-d'+(st==='busy'?' busy':'')+(st==='sel'?' sel':'')+(st==='rng'?' rng':'')+(occupied?' '+occupied:'');
      var label=d+'. '+(m+1)+'. '+y;
      if(occupied==='busy-full')label+=', '+T('Obsazeno');
      else if(occupied==='busy-arrival')label+=', '+T('Obsazená noc');
      else if(occupied==='busy-departure')label+=', '+T('Odjezd hostů; příjezd možný');
      h+='<button type="button" class="'+c+'" data-d="'+ds+'"'+((st==='off'||st==='busy')?' disabled':'')+' aria-label="'+label+'">'+d+'</button>';
    }
    return h+'</div></div>';
  }
  function summary(){
    if(status) return T(status);
    if(selFrom&&selTo){var n=nightsBetween(selFrom,selTo), unit=n===1?'noc':(n<5?'noci':'nocí');return T('Příjezd {from} · Odjezd {to} ({nights} {unit})',{from:fmt(selFrom),to:fmt(selTo),nights:n,unit:T(unit)});}
    if(selFrom) return T('Příjezd: {date}. Nyní vyberte odjezd.',{date:fmt(selFrom)});
    return T('Vyberte příjezd a odjezd. Poté doplníte údaje k poptávce.');
  }
  function render(){
    var y=view.getFullYear(), m=view.getMonth(), next=new Date(y,m+1,1);
    calEl.innerHTML='<div class="cal-top"><button type="button" class="cal-nav" data-nav="-1" aria-label="'+T('Předchozí měsíc')+'"'+(view<=minView?' disabled':'')+'>‹</button><span class="cal-title">'+T('Termín pobytu')+'</span><button type="button" class="cal-nav" data-nav="1" aria-label="'+T('Další měsíc')+'">›</button></div>'+
      '<div class="cal-months">'+monthHtml(y,m,'m1')+monthHtml(next.getFullYear(),next.getMonth(),'m2')+'</div>'+
      '<div class="cal-sum" aria-live="polite">'+summary()+'</div><div class="cal-legend"><span class="cal-legend-item"><i class="cal-key" aria-hidden="true"></i>'+T('Obsazené noci')+'</span><span class="cal-legend-item"><i class="cal-key cal-key-half" aria-hidden="true"></i>'+T('Půlený den: dopoledne odjezd / odpoledne příjezd')+'</span></div>';
  }
  // Ceny se načítají ze skriptu (nastavují se v administraci, záložka Ceník). Tady žádné nejsou.
  var PRICES=null, priceFailed=false;
  var lastPrice='';
  function kc(n){return new Intl.NumberFormat(locale,{style:'currency',currency:'CZK',maximumFractionDigits:0}).format(n);}
  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function hit(r,md){return r.from<=r.to?(md>=r.from&&md<=r.to):(md>=r.from||md<=r.to);}
  function nightPrice(ds){var md=ds.slice(5),p=PRICES.defaultPrice;PRICES.rules.forEach(function(r){if(hit(r,md))p=r.price;});return p;}
  function channelForNight(ds){var md=ds.slice(5),channel='local';PRICES.rules.forEach(function(r){if(hit(r,md))channel=r.channel==='trevlix'?'trevlix':'local';});return channel;}
  function stayChannel(){
    if(!PRICES)return 'unknown';
    var channel=null;
    for(var d=selFrom;d<selTo;d=addDays(d,1)){var current=channelForNight(d);if(channel&&current!==channel)return 'mixed';channel=current;}
    return channel||'local';
  }
  function trevlixUrl(){
    var params={cid:'6203716',lang:I18N.lang,mode:'window',date_from:selFrom,date_to:selTo,
      'book_id_room_types[3337]':'','book_id_room_types[3334]':'','book_id_room_types[4473]':'','book_id_room_types[9172]':'1',email_1:'',step:'2'};
    return 'https://book.trevlix.com/book/app/?'+Object.keys(params).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(params[k]);}).join('&');
  }
  function coversYear(){var d=new Date(2024,0,1),i,md,ok;for(i=0;i<366;i++){md=p2(d.getMonth()+1)+'-'+p2(d.getDate());ok=PRICES.rules.some(function(r){return hit(r,md);});if(!ok)return false;d.setDate(d.getDate()+1);}return true;}
  function tariffLabel(rule){var label=T(rule.label);if(I18N.lang==='cs'||label!==rule.label)return label;function part(md){var a=md.split('-');return new Date(2024,+a[0]-1,+a[1]).toLocaleDateString(locale,{day:'numeric',month:'short'});}return part(rule.from)+' – '+part(rule.to);}
  function renderTariff(){
    if(!PRICES){
      document.getElementById('tariff').innerHTML='';
      document.getElementById('tariffnote').textContent=priceFailed?T('Ceník se nepodařilo načíst. Aktuální ceny vám rádi sdělíme e-mailem na apartman17lipno@gmail.com.'):T('Načítám ceník…');
      return;
    }
    var h='',hasTrevlix=false;PRICES.rules.forEach(function(r){if(r.channel==='trevlix')hasTrevlix=true;h+='<div><dt>'+esc(tariffLabel(r))+'</dt><dd>'+(r.channel==='trevlix'?T('Cena se zobrazí v Trevlixu'):kc(r.price))+'</dd></div>';});
    if(!coversYear())h+='<div><dt>'+T('Ostatní období')+'</dt><dd>'+kc(PRICES.defaultPrice)+'</dd></div>';
    document.getElementById('tariff').innerHTML=h;
    var note=T('U přímých poptávek se k ceně připočítává jednorázový úklid <strong>{cleaning}</strong> a místní poplatek <strong>{fee} za dospělou osobu a noc</strong>. Děti jsou od místního poplatku osvobozeny.',{cleaning:kc(PRICES.cleaning),fee:kc(PRICES.perPersonNight)});
    if(hasTrevlix)note+=' '+T('Cena a místní poplatky pro období rezervovaná přes Trevlix se zobrazí v rezervačním systému.');
    document.getElementById('tariffnote').innerHTML=note;
  }
  function adjustOccupancy(changed){
    var adultsEl=document.getElementById('f-adults'), childrenEl=document.getElementById('f-children');
    var adults=parseInt(adultsEl.value,10)||2, children=parseInt(childrenEl.value,10)||0;
    if(changed==='adults') children=Math.min(children,4-adults);
    if(changed==='children') adults=Math.max(1,Math.min(adults,4-children));
    adults=Math.max(1,Math.min(4,adults));
    children=Math.max(0,Math.min(3,4-adults,children));
    function fill(select,max,value,label){
      select.textContent='';
      for(var n=0;n<=max;n++){
        if(select===adultsEl&&n===0) continue;
        var option=document.createElement('option');option.value=String(n);option.textContent=label(n);
        option.selected=n===value;select.appendChild(option);
      }
    }
    fill(adultsEl,4-children,adults,function(n){return T(n===1?'1 dospělá osoba':n+' dospělé osoby');});
    fill(childrenEl,Math.min(3,4-adults),children,function(n){return T(n===0?'0 dětí':n===1?'1 dítě':n+' děti');});
    updatePrice();
  }
  function updatePrice(){
    var box=document.getElementById('pricebox'); lastPrice='';
    if(!selFrom||!selTo){box.innerHTML='';return;}
    var route=stayChannel();
    if(route==='trevlix'){box.textContent=T('Cena se zobrazí v Trevlixu před dokončením rezervace.');return;}
    if(route==='mixed'){box.textContent='';return;}
    if(route==='unknown'){box.innerHTML='';return;}
    if(!PRICES){box.innerHTML='';return;}
    var groups={},order=[],n=0,sum=0,d;
    for(d=selFrom;d<selTo;d=addDays(d,1)){var pr=nightPrice(d);if(!groups[pr]){groups[pr]=0;order.push(pr);}groups[pr]++;n++;sum+=pr;}
    var adults=parseInt(document.getElementById('f-adults').value,10)||1;
    var children=parseInt(document.getElementById('f-children').value,10)||0;
    var fee=PRICES.perPersonNight*adults*n, total=sum+PRICES.cleaning+fee;
    var people=adults+' '+T(adults===1?'dospělá osoba':'dospělé osoby')+', '+(children===0?T('0 dětí'):children+' '+T(children===1?'dítě':'děti'));
    var h='';
    order.forEach(function(pr){h+='<div class="r"><span>'+groups[pr]+' × '+kc(pr)+'</span><b>'+kc(groups[pr]*pr)+'</b></div>';});
    h+='<div class="r"><span>'+T('Úklid')+'</span><b>'+kc(PRICES.cleaning)+'</b></div>';
    h+='<div class="r"><span>'+T('Hosté')+'</span><b>'+people+'</b></div>';
    h+='<div class="r"><span>'+T('Místní poplatek {fee} × {adults} {adultLabel} × {nights} {nightLabel}',{fee:kc(PRICES.perPersonNight),adults:adults,adultLabel:T(adults===1?'dospělá osoba':'dospělé osoby'),nights:n,nightLabel:T(n===1?'noc':(n<5?'noci':'nocí'))})+'</span><b>'+kc(fee)+'</b></div>';
    h+='<div class="r"><span>'+T('Místní poplatek za děti')+'</span><b>'+kc(0)+'</b></div>';
    h+='<div class="r tot"><span>'+T('Cena za pobyt')+'</span><b>'+kc(total)+'</b></div><small>'+T('Orientační nabídka. Děti jsou od místního poplatku osvobozeny; konečnou cenu potvrdíme e-mailem. Po schválení rezervace se hradí záloha 50 % z ceny ubytování bez úklidu a místního poplatku. Doplatek je splatný 14 dní před příjezdem; při rezervaci 14 dní a méně před příjezdem se hradí celá částka.')+' <a href="rezervacni-a-storno-podminky.html">'+T('Podrobné podmínky rezervace a storna')+'</a>.</small>';
    box.innerHTML=h; lastPrice=kc(total);
  }
  function sync(){
    fromEl.value=selFrom;toEl.value=selTo;
    var complete=!!(selFrom&&selTo),route=complete?stayChannel():'local';
    bookingDetails.hidden=!(complete&&(route==='local'||route==='mixed'));
    var providerNote=document.getElementById('direct-provider');
    if(providerNote)providerNote.hidden=route!=='local'||selFrom<'2027-01-03';
    var ack=document.getElementById('terms-ack'),terms=document.getElementById('f-terms');
    if(ack&&terms){ack.hidden=route!=='local'||!complete||selFrom<'2027-01-03';terms.required=!ack.hidden;terms.disabled=ack.hidden;if(ack.hidden)terms.checked=false;}
    trevlixBooking.hidden=!(complete&&route==='trevlix');
    mixedBooking.hidden=!(complete&&(route==='mixed'||route==='unknown'));
    if(route==='trevlix'){
      document.getElementById('trevlix-note').textContent=T('Cena se zobrazí v Trevlixu před dokončením rezervace.');
      var link=document.getElementById('trevlix-link');link.href=trevlixUrl();link.textContent=T('Zobrazit dostupnost a cenu v Trevlixu');
    }else if(route==='mixed')mixedBooking.textContent=T('Vybraný termín zasahuje do období s různým způsobem rezervace. Odešlete poptávku formulářem; dostupnost a cenu ověříme a potvrdíme vám je e-mailem.');
    else if(route==='unknown')mixedBooking.textContent=T('Rezervační systém právě načítáme. Obnovte prosím stránku nebo nám napište na apartman17lipno@gmail.com.');
    updatePrice();
  }
  function reset(){selFrom='';selTo='';limit='9999-12-31';sync();}
  function pick(ds){
    if(selFrom&&!selTo&&ds>selFrom&&ds<=limit){selTo=ds;}
    else if(!busy[ds]&&ds>=today){selFrom=ds;selTo='';limit=limitFor(ds);}
    else return;
    sync();render();
    if(selFrom&&selTo&&window.innerWidth<=820)setTimeout(function(){var route=stayChannel(),target=route==='trevlix'?trevlixBooking:((route==='local'||route==='mixed')?bookingDetails:mixedBooking);if(target&&!target.hidden)target.scrollIntoView({behavior:'smooth',block:'start'});},0);
  }
  calEl.addEventListener('click',function(e){
    var t=e.target.closest?e.target.closest('button'):null; if(!t) return;
    if(t.getAttribute('data-nav')){view=new Date(view.getFullYear(),view.getMonth()+ +t.getAttribute('data-nav'),1);render();loadBusy();return;}
    if(t.getAttribute('data-d')) pick(t.getAttribute('data-d'));
  });
  document.getElementById('trevlix-link').addEventListener('click',function(){
    if(!selFrom||!selTo||stayChannel()!=='trevlix')return;
    fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'trevlixHandoff',data:{from:selFrom,to:selTo,language:I18N.lang}}),keepalive:true}).catch(function(){});
  });
  function visibleRange(){
    var start=new Date(view.getFullYear(),view.getMonth(),1),end=new Date(view.getFullYear(),view.getMonth()+2,1);
    return {from:iso(start),to:iso(end)};
  }
  function loadBusy(){
    var request=++busyRequest;status='Načítám obsazené termíny…';render();
    var range=visibleRange();
    return jsonp({action:'busy',from:range.from,to:range.to}).then(function(j){
      if(request!==busyRequest)return;
      busy={};(j.busy||[]).forEach(function(d){busy[d]=1;});status=j.trevlixUnavailable?T('Dostupnost Trevlixu není právě ověřena. Konečný stav ověří rezervační systém.') : '';
      if(selFrom&&selTo){for(var d=selFrom;d<selTo;d=addDays(d,1)){if(busy[d]){reset();break;}}}
    }).catch(function(){if(request===busyRequest)status='Dostupnost se nepodařilo načíst, termín ověříme po odeslání.';}).then(render);
  }
  var form=document.getElementById('inq');
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var btn=form.querySelector('button[type=submit]');
    var box=document.getElementById('sent');
    if(!box){
      box=document.createElement('div');box.id='sent';box.setAttribute('role','status');
      box.style.cssText='margin-top:20px;padding:18px 20px;border:1px solid var(--line);border-radius:10px;background:var(--bg)';
      form.insertAdjacentElement('afterend',box);
    }
    var mailLink='<a href="mailto:apartman17lipno@gmail.com">apartman17lipno@gmail.com</a>';
    if(!selFrom||!selTo){box.textContent=T('Vyberte prosím v kalendáři příjezd a odjezd.');return;}
    var adults=parseInt(document.getElementById('f-adults').value,10)||1;
    var children=parseInt(document.getElementById('f-children').value,10)||0;
    var webEl=document.getElementById('f-web');
    var data={email:document.getElementById('f-mail').value,from:selFrom,to:selTo,
      adults:adults,children:children,guests:adults+children,message:document.getElementById('f-msg').value,cot:document.getElementById('f-cot').checked,chair:document.getElementById('f-chair').checked,termsAcknowledged:document.getElementById('f-terms').checked,price:lastPrice,language:I18N.lang,web:webEl?webEl.value:''};
    btn.disabled=true;btn.textContent=T('Odesílám…');box.textContent='';
    fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'submit',data:data})}).then(function(r){return r.json();})
    .then(function(j){
      if(!j||!j.ok){throw new Error(j&&j.error||'x');}
      box.textContent=j.inquiryOnly?(j.confirmationSent===false?T('Poptávku jsme přijali. Potvrzovací e-mail se nepodařilo odeslat, ozveme se vám.'):T('Děkujeme, poptávku jsme přijali. Termín a cenu ověříme a ozveme se vám e-mailem.')):T('Děkujeme, žádost o rezervaci jsme přijali. Nyní čeká na schválení. O jejím stavu vás budeme informovat e-mailem.');
      form.reset();document.getElementById('f-adults').value='2';document.getElementById('f-children').value='0';reset();adjustOccupancy('init');return loadBusy();
    }).catch(function(err){
      var c=err&&err.message;
      if(c==='busy'){box.textContent=T('Tento termín je bohužel už obsazený. Vyberte prosím jiný.');reset();return loadBusy();}
      if(c==='people'){box.textContent=T('Počet dospělých a dětí nesmí překročit kapacitu 4 osob.');return;}
      box.innerHTML=(c==='dates')?T('Zkontrolujte prosím data pobytu.'):T('Odeslání se nepodařilo. Napište nám prosím na ')+mailLink+'.';
    }).then(function(){btn.disabled=false;btn.textContent=T('Odeslat poptávku');});
  });
  document.getElementById('f-adults').addEventListener('change',function(){adjustOccupancy('adults');});
  document.getElementById('f-children').addEventListener('change',function(){adjustOccupancy('children');});
  adjustOccupancy('init');
  renderTariff();
  jsonp({action:'prices'}).then(function(j){
    if(j&&j.ok&&j.prices&&Array.isArray(j.prices.rules)){PRICES=j.prices;}
  }).catch(function(){}).then(function(){if(!PRICES)priceFailed=true;renderTariff();sync();});
  render();loadBusy();
})();

