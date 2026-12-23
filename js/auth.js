/* Lewis Jewelry · sign-in mockup logic. No real SMS or server: accounts live in this browser (localStorage). */
var $=window.$||function(s,r){return (r||document).querySelector(s)},$$=window.$$||function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var AU=(function(){
var CODE='123456';                       // sample OTP for the mockup
var ADMINS=['+201000000000'];            // sample admin number
var SEED=[{phone:'+201000000001',email:'demo@lewis.test',pw:'Lewis2026',verified:true}]; // sample customer

function get(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function put(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function del(k){try{localStorage.removeItem(k)}catch(e){}}
function users(){var u=get('lwUsers',null);if(!u){u=SEED.slice();put('lwUsers',u)}return u}
function saveUsers(u){put('lwUsers',u)}

// phone: canonical form +<country><number>
function phone(cc,raw){var d=String(raw||'').replace(/\D/g,'');
  if(cc==='20'){if(d.indexOf('20')===0&&d.length===12)d=d.slice(2);if(d.charAt(0)==='0')d=d.slice(1);return /^1[0125]\d{8}$/.test(d)?'+20'+d:''}
  if(cc==='1'){if(d.length===11&&d.charAt(0)==='1')d=d.slice(1);return /^[2-9]\d{9}$/.test(d)?'+1'+d:''}
  return ''}
// login field: phone (Egypt by default) or email
function ident(v){v=String(v||'').trim();if(v.indexOf('@')>0)return {email:v.toLowerCase()};
  var d=v.replace(/\D/g,'');if(!d)return {};
  if(v.charAt(0)==='+'&&d.charAt(0)==='1')return {phone:phone('1',d)};
  return {phone:phone('20',d)||(d.length>=10?'+'+d:'')}}
function find(id){var u=users();for(var i=0;i<u.length;i++){if(id.phone&&u[i].phone===id.phone)return u[i];if(id.email&&u[i].email&&u[i].email===id.email)return u[i]}return null}
function pretty(p){if(!p)return '';if(p.indexOf('+20')===0){var n=p.slice(3);return '+20 '+n.slice(0,2)+' '+n.slice(2,6)+' '+n.slice(6)}if(p.indexOf('+1')===0){var m=p.slice(2);return '+1 ('+m.slice(0,3)+') '+m.slice(3,6)+'-'+m.slice(6)}return p}
function mask(p){var s=pretty(p),sp=s.indexOf(' '),head=s.slice(0,sp),tail=s.slice(sp),n=tail.replace(/\D/g,'').length,k=0;return head+tail.replace(/\d/g,function(c){k++;return k>n-4?c:'\u2022'})}
function pwRules(v){return {len:v.length>=8,let:/[A-Za-z]/.test(v),num:/\d/.test(v)}}
function pwOk(v){var r=pwRules(v);return r.len&&r.let&&r.num}

// flow state between pages
function pending(v){if(v===undefined)return get('lwPending',null);if(v===null)del('lwPending');else put('lwPending',v)}
function session(v){if(v===undefined)return get('lwSession',null);if(v===null)del('lwSession');else put('lwSession',v)}
function next(){var m=/[?&]next=([^&]+)/.exec(location.search);var n=m?decodeURIComponent(m[1]):'';return /^[a-z0-9-]+\.html([?#].*)?$/i.test(n)?n:'index.html'}

// field helpers
function err(fld,msg){fld.classList.add('err');var m=$('.msg',fld);if(m&&msg)m.textContent=msg;var i=$('input',fld);if(i)i.setAttribute('aria-invalid','true')}
function ok(fld){fld.classList.remove('err');var i=$('input',fld);if(i)i.removeAttribute('aria-invalid')}
function busy(btn,on){btn.classList.toggle('busy',on);btn.disabled=on}

// throttle: 5 wrong tries -> wait 60 s
function tries(k){return get(k,{n:0,until:0})}
function fail(k){var t=tries(k);t.n++;if(t.n>=5){t.until=Date.now()+60000;t.n=0}put(k,t);return t}
function clearTries(k){del(k)}
function lockLeft(k){var t=tries(k);return Math.max(0,Math.ceil((t.until-Date.now())/1000))}
function countdown(el,secs,fmt,done){clearInterval(el._t);var end=Date.now()+secs*1000;function tick(){var s=Math.max(0,Math.ceil((end-Date.now())/1000));el.textContent=fmt(s);if(!s){clearInterval(el._t);done&&done()}}tick();el._t=setInterval(tick,250)}
function mmss(s){return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}

// password reveal buttons
function reveal(){$$('.pw button').forEach(function(b){b.onclick=function(){var i=b.parentNode.querySelector('input'),on=i.type==='password';i.type=on?'text':'password';b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',on?'Hide password':'Show password')}})}

// 6-box code input
function otp(box,onFull){
  box.innerHTML='';var ins=[];
  for(var i=0;i<6;i++){var x=document.createElement('input');x.type='text';x.inputMode='numeric';x.autocomplete=i?'off':'one-time-code';x.maxLength=1;x.setAttribute('aria-label','Digit '+(i+1)+' of 6');x.pattern='[0-9]*';box.appendChild(x);ins.push(x)}
  function val(){return ins.map(function(x){return x.value}).join('')}
  function fill(s,from){s=s.replace(/\D/g,'');for(var j=0;j<s.length&&from+j<6;j++){ins[from+j].value=s[j];ins[from+j].classList.add('fill')}var n=Math.min(5,from+s.length);ins[n].focus();box.classList.remove('err');if(val().length===6)onFull(val())}
  ins.forEach(function(x,i){
    x.addEventListener('input',function(){var v=x.value.replace(/\D/g,'');x.value='';x.classList.remove('fill');if(v)fill(v,i)});
    x.addEventListener('keydown',function(e){if(e.key==='Backspace'&&!x.value&&i){ins[i-1].value='';ins[i-1].classList.remove('fill');ins[i-1].focus();e.preventDefault()}
      if(e.key==='ArrowLeft'&&i)ins[i-1].focus();if(e.key==='ArrowRight'&&i<5)ins[i+1].focus()});
    x.addEventListener('paste',function(e){var t=(e.clipboardData||window.clipboardData).getData('text');if(t){e.preventDefault();fill(t,i)}});
    x.addEventListener('focus',function(){x.select()});
  });
  return {val:val,focus:function(){ins[0].focus()},
    clear:function(){ins.forEach(function(x){x.value='';x.classList.remove('fill')});box.classList.remove('err','ok');ins[0].focus()},
    bad:function(){box.classList.add('err','shake');setTimeout(function(){box.classList.remove('shake')},420)},
    good:function(){box.classList.add('ok')},
    lock:function(on){ins.forEach(function(x){x.disabled=on})}};
}
return {CODE:CODE,ADMINS:ADMINS,users:users,saveUsers:saveUsers,phone:phone,ident:ident,find:find,pretty:pretty,mask:mask,pwRules:pwRules,pwOk:pwOk,
  pending:pending,session:session,next:next,err:err,ok:ok,busy:busy,tries:tries,fail:fail,clearTries:clearTries,lockLeft:lockLeft,countdown:countdown,mmss:mmss,reveal:reveal,otp:otp};
})();
AU.reveal();
