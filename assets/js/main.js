(function(){
  var ko=(document.documentElement.lang||'').indexOf('ko')===0;
  var b=document.getElementById('menu-btn'),m=document.getElementById('mnav');
  if(b&&m){
    var mobileMenu=window.matchMedia('(max-width: 1279px)');
    function setMenuOpen(open,returnFocus){
      m.hidden=!open;
      b.setAttribute('aria-expanded',String(open));
      if(returnFocus)b.focus();
    }
    setMenuOpen(false);
    b.addEventListener('click',function(){setMenuOpen(m.hidden);});
    m.addEventListener('click',function(e){
      var link=e.target.closest&&e.target.closest('a');
      if(link&&m.contains(link))setMenuOpen(false);
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&!m.hidden){
        e.preventDefault();
        setMenuOpen(false,true);
      }
    });
    document.addEventListener('click',function(e){
      if(!m.hidden&&!m.contains(e.target)&&!b.contains(e.target))setMenuOpen(false);
    });
    function resetDesktopMenu(e){if(!e.matches)setMenuOpen(false);}
    if(mobileMenu.addEventListener)mobileMenu.addEventListener('change',resetDesktopMenu);
    else mobileMenu.addListener(resetDesktopMenu);
  }
  // active nav
  var links=[].slice.call(document.querySelectorAll('nav.primary a'));
  var ids=links.map(function(a){return a.getAttribute('href').slice(1)});
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){links.forEach(function(a){a.removeAttribute('aria-current')});var a=links[ids.indexOf(e.target.id)];if(a)a.setAttribute('aria-current','true');}})},{rootMargin:'-40% 0px -55% 0px'});
    ids.forEach(function(id){var s=document.getElementById(id);if(s)io.observe(s)});
  }
  // contact form: EmailJS (default) → custom endpoint → visitor's email app
  var f=document.getElementById('cform'),msg=document.getElementById('form-msg');
  if(!f)return;
  var C=window.ZBIO_FORM||{};
  var ADMIN=C.adminEmail||'zerothbio@zerothbio.com';
  var MIN_FILL=typeof C.minFillMs==='number'?C.minFillMs:3000, THROTTLE=typeof C.throttleMs==='number'?C.throttleMs:10000;
  var M=ko?{
    missing:'다음 필수 항목을 입력해 주세요: ', consent:'개인정보 수집·이용 동의',
    sending:'전송 중…', ok:'문의가 접수되었습니다. 입력하신 이메일로 답변드리겠습니다.',
    err:'전송에 실패했습니다. 잠시 후 다시 시도하시거나 ', errLink:'메일 앱으로 보내기', errTail:'를 이용해 주세요.',
    check:'문의가 전송되지 않았습니다. 입력 내용은 유지됩니다. 계속하려면 ',
    wait:'아직 문의가 전송되지 않았습니다. 잠시 후 다시 제출해 주세요. 입력 내용은 유지됩니다.',
    rate:'짧은 시간에 여러 번 제출되었습니다. 잠시 후 다시 시도해 주세요.',
    draft:'메일앱에서 작성', delivery:'입력한 내용으로 메일앱을 엽니다. 메일앱에서 직접 전송해 주세요.',
    opened:'메일 앱에 문의 초안 열기를 요청했습니다. 아직 문의가 전송된 것은 아닙니다. 메일 앱에서 직접 보내기를 눌러 주세요. 열리지 않으면 '+ADMIN+'으로 직접 보내 주세요.',
    subject:'[제로스바이오 홈페이지] ', name:'이름', org:'소속', email:'이메일', topic:'문의 유형', product:'선택 제품'
  }:{
    missing:'Please complete the required fields: ', consent:'consent to data use',
    sending:'Sending…', ok:'Thank you — your inquiry has been received. We will reply to the email you provided.',
    err:'Sending failed. Please try again later or ', errLink:'send it from your email app', errTail:'.',
    check:'Your inquiry was not sent. Your entries are unchanged. To continue, ',
    wait:'Your inquiry has not been sent yet. Please wait a moment and submit again. Your entries are unchanged.',
    rate:'Too many submissions in a short time. Please try again later.',
    draft:'Open email draft', delivery:'We will open an email draft with your details. Send it directly from your email app.',
    opened:'We asked your email app to open a draft. Your inquiry has not been sent yet. Send it from your email app, or email '+ADMIN+' directly if it does not open.',
    subject:'[ZerothBIO website] ', name:'Name', org:'Organization', email:'Email', topic:'Topic', product:'Selected product'
  };
  var started=Date.now(), lastSent=0, submitting=false;
  var btn=document.getElementById('f-submit');
  var submitLabel=btn?btn.innerHTML:'';
  var topic=document.getElementById('f-topic'),product=document.getElementById('f-product');
  var productContext=document.getElementById('f-product-context'),productLabel=document.getElementById('f-product-label'),productClear=document.getElementById('f-product-clear');
  var selectedProductLabel='';
  var g=function(id){var el=document.getElementById(id);return el?(el.value||'').trim():''};
  function currentTopic(){var option=topic&&topic.options[topic.selectedIndex];return option?option.getAttribute('data-topic'):'';}
  function selectInquiryTopic(key){
    if(!topic||!key)return false;
    for(var i=0;i<topic.options.length;i++){
      if(topic.options[i].getAttribute('data-topic')===key){topic.selectedIndex=i;return true;}
    }
    return false;
  }
  function clearProduct(){
    if(product)product.value='';
    selectedProductLabel='';
    if(productLabel)productLabel.textContent='';
    if(productContext)productContext.hidden=true;
  }
  function selectProduct(code,label){
    if(!product||(code!=='C1110'&&code!=='C1120'))return;
    product.value=code;
    selectedProductLabel=label||code;
    if(productLabel)productLabel.textContent=selectedProductLabel;
    if(productContext)productContext.hidden=false;
  }
  clearProduct();
  // Cross-page inquiry links carry only a known topic, never a visitor's sequence or message.
  var entryTopic=new URLSearchParams(location.search||'').get('inquiry');
  if(selectInquiryTopic(entryTopic)&&location.hash==='#cform')f.focus({preventScroll:true});
  if(productClear)productClear.addEventListener('click',function(){clearProduct();if(topic)topic.focus();});
  if(topic)topic.addEventListener('change',function(){if(currentTopic()!=='cfps')clearProduct();});
  document.addEventListener('click',function(e){
    var link=e.target.closest&&e.target.closest('a[data-inquiry-topic]');
    if(!link||!topic)return;
    var key=link.getAttribute('data-inquiry-topic');
    if(!selectInquiryTopic(key))return;
    if(currentTopic()!=='cfps')clearProduct();
    else if(link.hasAttribute('data-inquiry-product'))selectProduct(link.getAttribute('data-inquiry-product'),link.getAttribute('data-product-label'));
    else clearProduct();
  });
  function messageText(){
    var field=document.getElementById('f-msg'),body=field?(field.value||''):'';
    return g('f-product')?'['+M.product+'] '+(selectedProductLabel||g('f-product'))+'\n\n'+body:body;
  }
  function mailtoHref(){
    var subject=M.subject+g('f-topic')+' - '+g('f-name');
    var body=M.name+': '+g('f-name')+'\n'+M.org+': '+g('f-org')+'\n'+M.email+': '+g('f-email')+'\n'+M.topic+': '+g('f-topic')+'\n\n'+messageText();
    return 'mailto:'+ADMIN+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  }
  function show(text,cls){msg.hidden=false;msg.className='form-msg'+(cls?' '+cls:'');msg.textContent=text;}
  function showFallback(text){
    show(text,'err');
    var a=document.createElement('a');a.href=mailtoHref();a.textContent=M.errLink;msg.appendChild(a);
    a.addEventListener('click',function(){a.href=mailtoHref();});
    msg.appendChild(document.createTextNode(M.errTail));
  }
  function setSubmitting(value){
    submitting=value;f.setAttribute('aria-busy',String(value));
    if(btn){btn.disabled=value;if(value)btn.textContent=M.sending;else btn.innerHTML=submitLabel;}
  }
  function kst(){
    try{return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'medium'}).format(new Date())+' KST'}catch(_){return new Date().toISOString()}
  }
  var ej=C.emailjs||{};
  var useEmailJS=C.provider==='emailjs'&&ej.publicKey&&ej.serviceId&&ej.templateId&&window.emailjs&&typeof window.emailjs.init==='function'&&typeof window.emailjs.send==='function';
  var endpoint=(C.endpoint||'').trim();
  if(!useEmailJS&&!(C.provider==='endpoint'&&endpoint)){
    var deliveryNote=document.getElementById('form-delivery-note');
    if(deliveryNote)deliveryNote.textContent=M.delivery;
    if(btn){btn.textContent=M.draft;submitLabel=btn.innerHTML;}
  }
  var ejReady=false;
  function initEJ(){
    if(ejReady||!useEmailJS||!window.emailjs)return ejReady;
    window.emailjs.init({publicKey:ej.publicKey,blockHeadless:true,limitRate:{id:'zbio-contact',throttle:THROTTLE}});
    return ejReady=true;
  }
  f.addEventListener('submit',function(e){
    e.preventDefault();
    if(submitting){show(M.sending);return;}
    var req=[].slice.call(f.querySelectorAll('[required]'));
    var missing=req.filter(function(el){return el.type==='checkbox'?!el.checked:!el.value.trim()});
    var emailEl=document.getElementById('f-email');
    if(emailEl&&emailEl.value.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())&&missing.indexOf(emailEl)<0)missing.push(emailEl);
    req.forEach(function(el){el.setAttribute('aria-invalid',missing.indexOf(el)>-1?'true':'false')});
    if(missing.length){
      show(M.missing+missing.map(function(el){
        if(el.type==='checkbox')return M.consent;
        var l=f.querySelector('label[for="'+el.id+'"]');
        return (l?l.textContent:el.name).replace(/\((required|필수)\)/g,'').trim();
      }).join(', ')+'.','err');
      missing[0].focus();return;
    }
    // A blocked submission was not sent; keep the visitor's entries for retry or email fallback.
    if(g('f-website')){showFallback(M.check);return;}
    if(Date.now()-started<MIN_FILL){show(M.wait,'err');return;}
    if(lastSent&&Date.now()-lastSent<THROTTLE){show(M.rate,'err');return;}

    var params={
      name:g('f-name'), org:g('f-org')||'-', email:g('f-email'), reply_to:g('f-email'),
      topic:g('f-topic'), product:g('f-product'), message:messageText(), lang:ko?'KR':'EN', page:location.href,
      submitted_at:kst(), consent:'yes'
    };
    if(!useEmailJS&&!(C.provider==='endpoint'&&endpoint)){
      show(M.opened);window.location.href=mailtoHref();return;
    }
    setSubmitting(true);show(M.sending);
    // Start inside a promise so synchronous SDK/network errors also restore the form.
    var job=Promise.resolve().then(function(){
      if(useEmailJS){
        if(!initEJ())throw {status:0};
        return window.emailjs.send(ej.serviceId,ej.templateId,params).then(function(r){
          if(!r||r.status!==200)throw {status:r&&r.status};
        });
      }
      var data=new URLSearchParams();Object.keys(params).forEach(function(k){data.append(k,params[k])});
      data.append('elapsed_ms',String(Date.now()-started));data.append('website','');
      return fetch(endpoint,{method:'POST',body:data,headers:{'Accept':'application/json'}})
        .then(function(r){return r.text().then(function(t){var j={};try{j=JSON.parse(t)}catch(_){}
          if(j.error==='rate_limited')throw {status:429};
          if(!r.ok||j.error||!(j.ok===true||j.success===true))throw {status:r.status};});});
    });
    job.then(function(){lastSent=Date.now();show(M.ok,'ok');f.reset();clearProduct();started=Date.now();})
      .catch(function(err){if(err&&err.status===429)show(M.rate,'err');else showFallback(M.err);})
      .then(function(){setSubmitting(false);});
  });
})();
