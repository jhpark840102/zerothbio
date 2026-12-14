// Exercise the shipped browser script with isolated DOM/provider doubles. No network is used.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const main=fs.readFileSync(path.join(__dirname,'../assets/js/main.js'),'utf8');
const config=fs.readFileSync(path.join(__dirname,'../assets/js/config.js'),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};

function harness(options={}){
  let now=Date.UTC(2026,11,14),doc;
  class Element{
    constructor(tag='input',attrs={}){this.tagName=tag.toUpperCase();this.attrs={...attrs};this.listeners={};this.children=[];this.value='';this.checked=false;this.hidden=false;this.disabled=false;this._text='';this._html='';this.name=attrs.name||attrs.id||'';this.type=attrs.type||'text';}
    set textContent(value){this._text=String(value);this._html='';this.children=[];}
    get textContent(){return this._text+this.children.map(child=>child.textContent).join('');}
    set innerHTML(value){this._html=String(value);this._text=String(value).replace(/<[^>]+>/g,'');this.children=[];}
    get innerHTML(){return this._html||this.textContent;}
    setAttribute(name,value){this.attrs[name]=String(value);}
    getAttribute(name){return Object.hasOwn(this.attrs,name)?this.attrs[name]:null;}
    hasAttribute(name){return Object.hasOwn(this.attrs,name);}
    addEventListener(name,listener){(this.listeners[name]||(this.listeners[name]=[])).push(listener);}
    dispatch(name,extra={}){const event={target:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...extra};for(const listener of this.listeners[name]||[])listener(event);return event;}
    appendChild(child){this.children.push(child);child.parentElement=this;return child;}
    focus(){doc.activeElement=this;}
    closest(selector){for(let node=this;node;node=node.parentElement){if(node.tagName==='A'&&(selector==='a'||selector==='a[data-inquiry-topic]'&&node.hasAttribute('data-inquiry-topic')))return node;}return null;}
  }
  const fields={};
  const add=(id,tag='input',attrs={})=>(fields[id]=new Element(tag,{id,...attrs}));
  const form=add('cform','form'),status=add('form-msg','p'),button=add('f-submit','button');
  button.innerHTML=options.lang==='en'?'Send inquiry':'문의 보내기';
  add('f-name').value='Test Visitor';add('f-org').value='Example Lab';
  add('f-email').value='visitor@example.invalid';add('f-msg','textarea').value='First line\n  Preserve this message.  ';
  add('f-website');add('f-consent','input',{type:'checkbox'}).checked=true;
  const topic=add('f-topic','select');
  topic.options=[['cfps','CFPS Kit 주문·견적'],['education','MyGenLab Campus·Faculty Pilot'],['technical','기술 문의'],['protein','단백질 엔지니어링 협업'],['data','기능 데이터 생성'],['investor','투자 문의(IR)']].map(([key,value])=>{const option=new Element('option',{'data-topic':key});option.value=value;return option;});
  topic.selectedIndex=0;
  Object.defineProperty(topic,'value',{get(){return this.options[this.selectedIndex]?.value||'';},set(value){this.selectedIndex=this.options.findIndex(option=>option.value===value);}});
  add('f-product','input',{type:'hidden'});add('f-product-context','p').hidden=true;add('f-product-label','span');add('f-product-clear','button');
  add('form-delivery-note','p').textContent='Complete your inquiry, then review the sending instructions.';
  const required=['f-name','f-email','f-msg','f-consent'].map(id=>fields[id]);
  form.querySelectorAll=selector=>selector==='[required]'?required:[];
  form.querySelector=selector=>{const match=selector.match(/^label\[for="([^"]+)"\]$/);if(!match)return null;const label=new Element('label');label.textContent=match[1];return label;};
  let resets=0;
  form.reset=()=>{resets++;for(const id of ['f-name','f-org','f-email','f-msg','f-website','f-product'])fields[id].value='';fields['f-consent'].checked=false;topic.selectedIndex=0;};
  doc=new Element('document');
  doc.documentElement={lang:options.lang||'ko'};doc.getElementById=id=>fields[id]||null;
  doc.querySelectorAll=()=>[];doc.createElement=tag=>new Element(tag);
  doc.createTextNode=text=>({textContent:text});
  const route=new URL(options.url||'https://www.zerothbio.com/ko/');
  const location={href:route.href,search:route.search,hash:route.hash},sends=[],requests=[];
  const window={location,emailjs:{init(){if(options.initThrows)throw new Error('SDK unavailable');},send(service,template,params){sends.push({service,template,params:JSON.parse(JSON.stringify(params))});return options.send?options.send():Promise.resolve({status:200});}}};
  if(options.noSDK)delete window.emailjs;
  class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
  const context=vm.createContext({window,document:doc,location,Date:Clock,URLSearchParams,fetch(url,request){requests.push({url,request});if(!options.fetch)throw new Error('Unexpected network request');return options.fetch();}});
  vm.runInContext(config,context,{filename:'config.js'});
  if(options.mode==='mailto')window.ZBIO_FORM.provider='mailto';
  else if(options.mode==='endpoint')Object.assign(window.ZBIO_FORM,{provider:'endpoint',endpoint:'https://endpoint.example.invalid/contact'});
  else Object.assign(window.ZBIO_FORM,{provider:'emailjs',emailjs:{publicKey:'test_public_key',serviceId:'test_service',templateId:'test_template'}});
  vm.runInContext(main,context,{filename:'main.js'});
  const snapshot=()=>Object.fromEntries(['f-name','f-org','f-email','f-msg','f-website','f-topic','f-product'].map(id=>[id,fields[id].value]).concat([['consent',fields['f-consent'].checked]]));
  function inquire(key,code,label,nested=false){
    const link=new Element('a',{'data-inquiry-topic':key});
    if(code){link.setAttribute('data-inquiry-product',code);link.setAttribute('data-product-label',label||code);}
    const target=nested?link.appendChild(new Element('span')):link;
    doc.dispatch('click',{target});
  }
  return {fields,form,status,button,topic,doc,location,sends,requests,snapshot,inquire,advance(ms=4000){now+=ms;},submit(){return form.dispatch('submit');},get resets(){return resets;}};
}

test('a design-tool inquiry selects the technical topic and focuses the form without modifying visitor fields',()=>{
  const h=harness({url:'https://www.zerothbio.com/ko/?inquiry=technical#cform'});
  assert.equal(h.topic.value,'기술 문의');
  assert.equal(h.doc.activeElement,h.form);
  assert.equal(h.fields['f-msg'].value,'First line\n  Preserve this message.  ');
  assert.equal(h.fields['f-product-context'].hidden,true);
  assert.equal(h.sends.length,0);assert.equal(h.requests.length,0);
});

test('unknown inquiry routes and arbitrary message parameters do not fill or submit the form',()=>{
  const h=harness({url:'https://www.zerothbio.com/ko/?inquiry=unknown&message=ATG&product=C1110#cform'});
  assert.equal(h.topic.value,'CFPS Kit 주문·견적');
  assert.equal(h.fields['f-msg'].value,'First line\n  Preserve this message.  ');
  assert.equal(h.fields['f-product'].value,'');
  assert.equal(h.sends.length,0);assert.equal(h.requests.length,0);
});

test('quick valid submission is not reported as sent and keeps all entries',async()=>{
  const h=harness(),before=h.snapshot();h.submit();await settle();
  assert.equal(h.sends.length,0);assert.equal(h.requests.length,0);assert.equal(h.resets,0);
  assert.deepEqual(h.snapshot(),before);assert.match(h.status.textContent,/아직 문의가 전송되지/);assert.doesNotMatch(h.status.className,/\bok\b/);
});

test('honeypot hold preserves entries and offers an honest email fallback',async()=>{
  const h=harness();h.fields['f-website'].value='autofill.example';h.advance();const before=h.snapshot();h.submit();await settle();
  assert.equal(h.sends.length,0);assert.equal(h.resets,0);assert.deepEqual(h.snapshot(),before);
  assert.match(h.status.textContent,/문의가 전송되지 않았습니다/);
  assert.ok(h.status.children.some(child=>child.tagName==='A'&&child.href.startsWith('mailto:zerothbio@zerothbio.com?')));
});

test('provider success includes selected product in the existing message field and then clears the form',async()=>{
  const pending=deferred(),h=harness({send:()=>pending.promise}),original=h.fields['f-msg'].value;
  h.inquire('cfps','C1110','CFPS Kit · 100 rxn (C1110)',true);h.advance();h.submit();await settle();
  assert.equal(h.fields['f-msg'].value,original);assert.equal(h.resets,0);assert.equal(h.button.disabled,true);
  assert.equal(h.sends[0].params.product,'C1110');assert.match(h.sends[0].params.message,/CFPS Kit · 100 rxn \(C1110\)/);
  assert.ok(h.sends[0].params.message.endsWith(original));assert.equal(h.sends[0].params.topic,'CFPS Kit 주문·견적');
  pending.resolve({status:200});await settle();
  assert.equal(h.resets,1);assert.equal(h.fields['f-product'].value,'');assert.equal(h.fields['f-product-context'].hidden,true);
  assert.equal(h.fields['f-product-label'].textContent,'');assert.equal(h.button.disabled,false);assert.equal(h.form.getAttribute('aria-busy'),'false');
  assert.match(h.status.className,/\bok\b/);assert.equal(h.button.textContent,'문의 보내기');
});

test('provider rejection preserves every entered field and the product selection',async()=>{
  const h=harness({send:()=>Promise.reject({status:503})});h.inquire('cfps','C1120','CFPS Kit · 200 rxn (C1120)');h.advance();
  const before=h.snapshot();h.submit();await settle();
  assert.deepEqual(h.snapshot(),before);assert.equal(h.resets,0);assert.equal(h.fields['f-product-context'].hidden,false);
  assert.equal(h.button.disabled,false);assert.match(h.status.textContent,/전송에 실패/);assert.doesNotMatch(h.status.className,/\bok\b/);
});

test('a pending request cannot be submitted twice',async()=>{
  const pending=deferred(),h=harness({send:()=>pending.promise});h.advance();h.submit();h.submit();await settle();
  h.submit();await settle();assert.equal(h.sends.length,1);assert.equal(h.button.disabled,true);assert.equal(h.resets,0);
  pending.resolve({status:200});await settle();assert.equal(h.resets,1);assert.equal(h.button.disabled,false);
});

test('email-app mode announces the mode before submission and preserves a product-specific draft',async()=>{
  const h=harness({mode:'mailto'}),original=h.fields['f-msg'].value;
  assert.equal(h.button.textContent,'메일앱에서 작성');assert.match(h.fields['form-delivery-note'].textContent,/메일앱에서 직접 전송/);
  h.inquire('cfps','C1120','CFPS Kit · 200 rxn (C1120)');h.advance();const before=h.snapshot();h.submit();await settle();
  const draft=new URL(h.location.href);
  assert.equal(draft.protocol,'mailto:');assert.equal(draft.pathname,'zerothbio@zerothbio.com');
  assert.match(draft.searchParams.get('body'),/CFPS Kit · 200 rxn \(C1120\)/);assert.ok(draft.searchParams.get('body').endsWith(original));
  assert.deepEqual(h.snapshot(),before);assert.equal(h.resets,0);assert.equal(h.sends.length,0);assert.equal(h.requests.length,0);
  assert.match(h.status.textContent,/아직 문의가 전송된 것은 아닙니다/);assert.doesNotMatch(h.status.className,/\bok\b/);
});

test('inquiry links, manual topic changes and clear control preserve the visitor message',()=>{
  const h=harness(),original=h.fields['f-msg'].value;
  h.inquire('cfps','C1110','CFPS Kit · 100 rxn (C1110)');assert.equal(h.fields['f-product-context'].hidden,false);
  h.inquire('education');assert.equal(h.topic.value,'MyGenLab Campus·Faculty Pilot');assert.equal(h.fields['f-product'].value,'');
  h.inquire('cfps','C1120');h.topic.selectedIndex=2;h.topic.dispatch('change');assert.equal(h.fields['f-product-context'].hidden,true);
  h.inquire('cfps','C1110');h.fields['f-product-clear'].dispatch('click');
  assert.equal(h.fields['f-product'].value,'');assert.equal(h.doc.activeElement,h.topic);assert.equal(h.fields['f-msg'].value,original);
});

test('generic CFPS inquiry clears a previous SKU while an ordinary contact link preserves it',()=>{
  const h=harness(),original=h.fields['f-msg'].value;
  h.inquire('cfps','C1110','CFPS Kit · 100 rxn (C1110)');
  const contact=h.doc.createElement('a');contact.href='#cform';h.doc.dispatch('click',{target:contact});
  assert.equal(h.fields['f-product'].value,'C1110');
  h.inquire('cfps');
  assert.equal(h.topic.value,'CFPS Kit 주문·견적');assert.equal(h.fields['f-product'].value,'');assert.equal(h.fields['f-product-context'].hidden,true);
  assert.equal(h.fields['f-msg'].value,original);
});

test('failure fallback reads the latest message instead of a stale draft',async()=>{
  const h=harness({send:()=>Promise.reject({status:500})});h.advance();h.submit();await settle();
  const fallback=h.status.children.find(child=>child.tagName==='A');h.fields['f-msg'].value='Updated after the failed attempt';fallback.dispatch('click');
  assert.match(new URL(fallback.href).searchParams.get('body'),/Updated after the failed attempt/);assert.equal(h.resets,0);
});

test('HTTP 200 without explicit endpoint acceptance is not reported as success',async()=>{
  const h=harness({mode:'endpoint',fetch:()=>Promise.resolve({ok:true,status:200,text:()=>Promise.resolve('<html>Server error</html>')})});
  h.advance();const before=h.snapshot();h.submit();await settle();
  assert.equal(h.requests.length,1);assert.equal(h.resets,0);assert.deepEqual(h.snapshot(),before);assert.match(h.status.textContent,/전송에 실패/);
});

test('an explicit endpoint acceptance completes the request and includes the product in message',async()=>{
  const h=harness({mode:'endpoint',fetch:()=>Promise.resolve({ok:true,status:200,text:()=>Promise.resolve('{"ok":true}')})});
  h.inquire('cfps','C1110','CFPS Kit · 100 rxn (C1110)');h.advance();h.submit();await settle();
  assert.equal(h.requests[0].request.body.get('product'),'C1110');assert.match(h.requests[0].request.body.get('message'),/CFPS Kit · 100 rxn \(C1110\)/);
  assert.equal(h.resets,1);assert.match(h.status.className,/\bok\b/);assert.equal(h.button.disabled,false);
});

test('synchronous SDK failure also restores the button and preserves input',async()=>{
  const h=harness({initThrows:true});h.advance();const before=h.snapshot();h.submit();await settle();
  assert.equal(h.sends.length,0);assert.equal(h.resets,0);assert.deepEqual(h.snapshot(),before);assert.equal(h.button.disabled,false);assert.match(h.status.textContent,/전송에 실패/);
});

test('English mode and an unavailable SDK use clear email-draft labels',()=>{
  const h=harness({lang:'en',noSDK:true});
  assert.equal(h.button.textContent,'Open email draft');assert.match(h.fields['form-delivery-note'].textContent,/Send it directly from your email app/);
  h.advance();h.submit();assert.match(h.status.textContent,/has not been sent yet/);assert.equal(h.resets,0);
});
