var SG_HTML="\u003cdiv class=\"sg-ov\" id=\"sgOv\"\u003e\u003c/div\u003e\n\u003caside class=\"sg\" id=\"sizeGuide\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"sgTitle\" aria-hidden=\"true\"\u003e\n\u003cdiv class=\"sg-top\"\u003e\u003cdiv\u003e\u003cp class=\"eyebrow\" style=\"margin-bottom:8px\"\u003eSize guide\u003c/p\u003e\u003ch2 id=\"sgTitle\"\u003eFind your size\u003c/h2\u003e\u003c/div\u003e\u003cbutton class=\"sg-x\" type=\"button\" aria-label=\"Close size guide\"\u003e\u0026times;\u003c/button\u003e\u003c/div\u003e\n\u003cdiv class=\"sg-tabs\" role=\"tablist\"\u003e\u003cbutton class=\"sg-tab on\" type=\"button\" role=\"tab\" data-t=\"ring\"\u003eRing\u003c/button\u003e\u003cbutton class=\"sg-tab\" type=\"button\" role=\"tab\" data-t=\"bangle\"\u003eBangle\u003c/button\u003e\u003c/div\u003e\n\u003cdiv class=\"sg-body\"\u003e\n\n\u003cdiv class=\"sg-pane\" data-p=\"ring\"\u003e\n\u003cdiv class=\"sg-m open\"\u003e\u003cbutton type=\"button\"\u003e\u003cdiv\u003e\u003cspan\u003eUse a ring you already own\u003c/span\u003e\u003csmall\u003ePlace it on your screen and match the circle\u003c/small\u003e\u003c/div\u003e\u003ci\u003e+\u003c/i\u003e\u003c/button\u003e\n\u003cdiv class=\"sg-in\"\u003e\n\u003cdiv id=\"sgCal\"\u003e\n\u003cp class=\"sg-step\"\u003e\u003cb\u003eStep 1 of 2.\u003c/b\u003e Screens differ in size, so first \u003cspan id=\"sgCalTxt\"\u003ehold any bank card flat on the screen and drag until the dashed box matches its width.\u003c/span\u003e\u003c/p\u003e\n\u003cdiv class=\"sg-stage\"\u003e\u003cdiv class=\"sg-card\" id=\"sgCard\"\u003eBank card\u003c/div\u003e\u003c/div\u003e\n\u003cinput class=\"sg-range\" id=\"sgCardR\" type=\"range\" min=\"200\" max=\"520\" step=\"1\" value=\"320\" aria-label=\"Match the card width\"\u003e\n\u003cdiv class=\"sg-row\"\u003e\u003cspan class=\"sg-step\" style=\"margin:0\"\u003eMatches my card?\u003c/span\u003e\u003cbutton class=\"sg-btn\" type=\"button\" id=\"sgCalOk\"\u003eYes, next\u003c/button\u003e\u003c/div\u003e\n\u003c/div\u003e\n\u003cdiv id=\"sgMeas\" hidden\u003e\n\u003cp class=\"sg-step\"\u003e\u003cb\u003eStep 2 of 2.\u003c/b\u003e Lay your ring on the circle and drag until the circle sits exactly inside the ring.\u003c/p\u003e\n\u003cdiv class=\"sg-stage\"\u003e\u003cdiv class=\"sg-circle\" id=\"sgCircle\"\u003e\u003c/div\u003e\u003c/div\u003e\n\u003cinput class=\"sg-range\" id=\"sgDiaR\" type=\"range\" min=\"14\" max=\"23\" step=\"0.1\" value=\"17.3\" aria-label=\"Ring inner diameter\"\u003e\n\u003cdiv class=\"sg-res\"\u003e\u003cdiv\u003e\u003csmall\u003eYour ring size\u003c/small\u003e\u003cbr\u003e\u003cstrong id=\"sgRingOut\"\u003eEU 54\u003c/strong\u003e\u003c/div\u003e\u003cspan id=\"sgRingSub\"\u003eUS 7 \u0026middot; 17.3 mm\u003c/span\u003e\u003c/div\u003e\n\u003cp class=\"sg-step\" style=\"margin-top:12px\"\u003e\u003cbutton class=\"sg-link\" type=\"button\" id=\"sgRecal\" style=\"margin:0\"\u003eRe-match the card\u003c/button\u003e\u003c/p\u003e\n\u003c/div\u003e\n\u003c/div\u003e\u003c/div\u003e\n\n\u003cdiv class=\"sg-m\"\u003e\u003cbutton type=\"button\"\u003e\u003cdiv\u003e\u003cspan\u003eMeasure with a string\u003c/span\u003e\u003csmall\u003eNo ring at hand? Takes a minute\u003c/small\u003e\u003c/div\u003e\u003ci\u003e+\u003c/i\u003e\u003c/button\u003e\n\u003cdiv class=\"sg-in\"\u003e\n\u003cdiv class=\"sg-draw\"\u003e\n\u003cdiv\u003e\u003csvg viewBox=\"0 0 60 46\"\u003e\u003cpath d=\"M24 44V14a6 6 0 0 1 12 0v30\" fill=\"none\" stroke=\"#9C7A2E\" stroke-width=\"2\"/\u003e\u003cpath d=\"M20 22c6-4 14-4 20 0\" fill=\"none\" stroke=\"#17130F\" stroke-width=\"2\"/\u003e\u003c/svg\u003e1. Wrap a string around the base of your finger\u003c/div\u003e\n\u003cdiv\u003e\u003csvg viewBox=\"0 0 60 46\"\u003e\u003cpath d=\"M6 23h48\" stroke=\"#17130F\" stroke-width=\"2\"/\u003e\u003cpath d=\"M40 15v16\" stroke=\"#B8902F\" stroke-width=\"3\"/\u003e\u003c/svg\u003e2. Mark where it meets\u003c/div\u003e\n\u003cdiv\u003e\u003csvg viewBox=\"0 0 60 46\"\u003e\u003crect x=\"4\" y=\"16\" width=\"52\" height=\"14\" fill=\"none\" stroke=\"#17130F\" stroke-width=\"2\"/\u003e\u003cpath d=\"M12 16v6M20 16v4M28 16v6M36 16v4M44 16v6\" stroke=\"#9C7A2E\" stroke-width=\"2\"/\u003e\u003c/svg\u003e3. Measure it in millimetres\u003c/div\u003e\n\u003c/div\u003e\n\u003clabel class=\"sg-step\" for=\"sgCirc\" style=\"display:block;margin:0\"\u003e\u003cb\u003eLength of the string\u003c/b\u003e\u003c/label\u003e\n\u003cdiv class=\"sg-field\"\u003e\u003cinput id=\"sgCirc\" type=\"number\" inputmode=\"decimal\" min=\"40\" max=\"75\" step=\"0.5\" placeholder=\"e.g. 54\"\u003e\u003cspan\u003eMM\u003c/span\u003e\u003c/div\u003e\n\u003cdiv class=\"sg-res\" id=\"sgCircRes\" hidden\u003e\u003cdiv\u003e\u003csmall\u003eYour ring size\u003c/small\u003e\u003cbr\u003e\u003cstrong id=\"sgCircOut\"\u003eEU 54\u003c/strong\u003e\u003c/div\u003e\u003cspan id=\"sgCircSub\"\u003e\u003c/span\u003e\u003c/div\u003e\n\u003c/div\u003e\u003c/div\u003e\n\n\u003cdiv class=\"sg-m open\"\u003e\u003cbutton type=\"button\"\u003e\u003cdiv\u003e\u003cspan\u003eRing size chart\u003c/span\u003e\u003csmall\u003eYour size is highlighted once measured\u003c/small\u003e\u003c/div\u003e\u003ci\u003e+\u003c/i\u003e\u003c/button\u003e\n\u003cdiv class=\"sg-in\"\u003e\u003ctable class=\"sg-tbl\" id=\"sgRingTbl\"\u003e\u003cthead\u003e\u003ctr\u003e\u003cth\u003eEU\u003c/th\u003e\u003cth\u003eUS\u003c/th\u003e\u003cth\u003eDiameter\u003c/th\u003e\u003cth\u003eAround\u003c/th\u003e\u003c/tr\u003e\u003c/thead\u003e\u003ctbody\u003e\u003c/tbody\u003e\u003c/table\u003e\n\u003cp class=\"sg-tip\"\u003eBetween two sizes? Pick the larger one. Fingers are a little bigger in the evening and in warm weather.\u003c/p\u003e\u003c/div\u003e\u003c/div\u003e\n\u003c/div\u003e\n\n\u003cdiv class=\"sg-pane\" data-p=\"bangle\" hidden\u003e\n\u003cdiv class=\"sg-m open\"\u003e\u003cbutton type=\"button\"\u003e\u003cdiv\u003e\u003cspan\u003eMeasure your hand\u003c/span\u003e\u003csmall\u003eA bangle has to slide over your hand, not your wrist\u003c/small\u003e\u003c/div\u003e\u003ci\u003e+\u003c/i\u003e\u003c/button\u003e\n\u003cdiv class=\"sg-in\"\u003e\n\u003cdiv class=\"sg-draw\"\u003e\n\u003cdiv\u003e\u003csvg viewBox=\"0 0 60 46\"\u003e\u003cpath d=\"M18 44V22c0-8 4-14 12-14s12 6 12 14v22\" fill=\"none\" stroke=\"#9C7A2E\" stroke-width=\"2\"/\u003e\u003cpath d=\"M14 26c10 5 22 5 32 0\" fill=\"none\" stroke=\"#17130F\" stroke-width=\"2\"/\u003e\u003c/svg\u003e1. Bring your thumb and little finger together\u003c/div\u003e\n\u003cdiv\u003e\u003csvg viewBox=\"0 0 60 46\"\u003e\u003cellipse cx=\"30\" cy=\"23\" rx=\"22\" ry=\"8\" fill=\"none\" stroke=\"#17130F\" stroke-width=\"2\"/\u003e\u003cpath d=\"M48 18v10\" stroke=\"#B8902F\" stroke-width=\"3\"/\u003e\u003c/svg\u003e2. Wrap a tape around the widest part of the hand\u003c/div\u003e\n\u003cdiv\u003e\u003csvg viewBox=\"0 0 60 46\"\u003e\u003crect x=\"4\" y=\"16\" width=\"52\" height=\"14\" fill=\"none\" stroke=\"#17130F\" stroke-width=\"2\"/\u003e\u003cpath d=\"M12 16v6M20 16v4M28 16v6M36 16v4M44 16v6\" stroke=\"#9C7A2E\" stroke-width=\"2\"/\u003e\u003c/svg\u003e3. Note the length in millimetres\u003c/div\u003e\n\u003c/div\u003e\n\u003clabel class=\"sg-step\" for=\"sgHand\" style=\"display:block;margin:0\"\u003e\u003cb\u003eAround your hand\u003c/b\u003e\u003c/label\u003e\n\u003cdiv class=\"sg-field\"\u003e\u003cinput id=\"sgHand\" type=\"number\" inputmode=\"decimal\" min=\"150\" max=\"240\" step=\"1\" placeholder=\"e.g. 190\"\u003e\u003cspan\u003eMM\u003c/span\u003e\u003c/div\u003e\n\u003cdiv class=\"sg-res\" id=\"sgHandRes\" hidden\u003e\u003cdiv\u003e\u003csmall\u003eYour bangle size\u003c/small\u003e\u003cbr\u003e\u003cstrong id=\"sgHandOut\"\u003e2.6\u003c/strong\u003e\u003c/div\u003e\u003cspan id=\"sgHandSub\"\u003e\u003c/span\u003e\u003c/div\u003e\n\u003c/div\u003e\u003c/div\u003e\n\u003cdiv class=\"sg-m open\"\u003e\u003cbutton type=\"button\"\u003e\u003cdiv\u003e\u003cspan\u003eBangle size chart\u003c/span\u003e\u003csmall\u003eInner diameter of the bangle\u003c/small\u003e\u003c/div\u003e\u003ci\u003e+\u003c/i\u003e\u003c/button\u003e\n\u003cdiv class=\"sg-in\"\u003e\u003ctable class=\"sg-tbl\" id=\"sgBangTbl\"\u003e\u003cthead\u003e\u003ctr\u003e\u003cth\u003eSize\u003c/th\u003e\u003cth\u003eInner diameter\u003c/th\u003e\u003cth\u003eFits hands around\u003c/th\u003e\u003c/tr\u003e\u003c/thead\u003e\u003ctbody\u003e\n\u003ctr data-s=\"2.2\"\u003e\u003ctd\u003e2.2\u003c/td\u003e\u003ctd\u003e54 mm\u003c/td\u003e\u003ctd\u003eup to 172 mm\u003c/td\u003e\u003c/tr\u003e\n\u003ctr data-s=\"2.4\"\u003e\u003ctd\u003e2.4\u003c/td\u003e\u003ctd\u003e57 mm\u003c/td\u003e\u003ctd\u003e173 \u0026ndash; 181 mm\u003c/td\u003e\u003c/tr\u003e\n\u003ctr data-s=\"2.6\"\u003e\u003ctd\u003e2.6\u003c/td\u003e\u003ctd\u003e60 mm\u003c/td\u003e\u003ctd\u003e182 \u0026ndash; 191 mm\u003c/td\u003e\u003c/tr\u003e\n\u003ctr data-s=\"2.8\"\u003e\u003ctd\u003e2.8\u003c/td\u003e\u003ctd\u003e63.5 mm\u003c/td\u003e\u003ctd\u003e192 \u0026ndash; 202 mm\u003c/td\u003e\u003c/tr\u003e\n\u003ctr data-s=\"2.10\"\u003e\u003ctd\u003e2.10\u003c/td\u003e\u003ctd\u003e67 mm\u003c/td\u003e\u003ctd\u003e203 mm and over\u003c/td\u003e\u003c/tr\u003e\n\u003c/tbody\u003e\u003c/table\u003e\n\u003cp class=\"sg-tip\"\u003ePrefer a looser fall on the wrist? Go one size up.\u003c/p\u003e\u003c/div\u003e\u003c/div\u003e\n\u003c/div\u003e\n\n\u003cdiv class=\"sg-help\"\u003e\u003ch3\u003eStill not sure?\u003c/h3\u003e\u003cp\u003eMessage us and we\u0026rsquo;ll help, or visit a Lewis store for a free fitting. Your first resize is on us.\u003c/p\u003e\n\u003cdiv class=\"sg-row\"\u003e\u003ca class=\"sg-btn\" href=\"https://wa.me/201115577707\" target=\"_blank\" rel=\"noopener\"\u003eChat on WhatsApp\u003c/a\u003e\u003ca class=\"sg-btn ghost\" href=\"contact.html\" data-sg-close\u003eVisit a store\u003c/a\u003e\u003c/div\u003e\u003c/div\u003e\n\u003c/div\u003e\n\u003c/aside\u003e";
/* Lewis Jewelry · shared data and page chrome. All prices, SKUs and stock are SAMPLE values. */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var LW=(function(){
var RATES={
  // EGP per gram (pound: per 8 g coin). sell = price we sell at, buy = price we buy back at.
  list:[
    {k:'24K',p:'999',use:'Pure gold',sell:4570,buy:4525,ch:25,wk:[4480,4495,4510,4530,4522,4545,4570]},
    {k:'21K',p:'875',use:'Egyptian standard',sell:4000,buy:3960,ch:20,wk:[3925,3935,3950,3965,3958,3980,4000],hot:1},
    {k:'18K',p:'750',use:'Diamond settings',sell:3430,buy:3395,ch:15,wk:[3365,3372,3385,3398,3392,3410,3430]},
    {k:'14K',p:'585',use:'Everyday wear',sell:2665,buy:2640,ch:-5,wk:[2640,2648,2652,2668,2662,2670,2665]},
    {k:'Pound',p:'21K · 8 g',use:'Gold coin',sell:32000,buy:31680,ch:160,wk:[31400,31480,31600,31720,31660,31840,32000],coin:1}
  ],
  source:'[RATE PROVIDER]',basis:'Retail sell price, per gram, before making charge',
  observed:new Date(),down:false,last:{}
};
function rate(k){for(var i=0;i<RATES.list.length;i++)if(RATES.list[i].k===k)return RATES.list[i].sell;return 0}
// freshness: the rate refreshes every minute. Older than 15 min = stale, no answer from the feed = off.
function state(){if(RATES.down)return 'off';return (Date.now()-RATES.observed)>15*60000?'stale':'fresh'}
function observedAt(){return RATES.observed}
// live refresh (sample movement): every karat moves with the same market step
var KF={'24K':1,'21K':.875,'18K':.75,'14K':.585,'Pound':7};
function tick(){var base=Math.round(Math.random()*24-11)||3;RATES.last={};
  RATES.list.forEach(function(r){var d=Math.round(base*KF[r.k]);r.sell+=d;r.buy+=d;r.ch+=d;r.wk[r.wk.length-1]=r.sell;RATES.last[r.k]=d});
  RATES.observed=new Date();var el=$('#rateStrip');if(el)el.outerHTML=rateStrip();
  document.dispatchEvent(new CustomEvent('lw:rates'))}
setInterval(tick,60000);
function hm(d){return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)}
function dayhm(d){return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' · '+hm(d)}
function ago(d){var m=Math.round((Date.now()-d)/60000);return m<1?'just now':m<60?m+' min ago':Math.floor(m/60)+' h '+(m%60)+' min ago'}
var STATE_TXT={fresh:'Live',stale:'Out of date',off:'Unavailable'};

var CATS={ring:'Rings',necklace:'Necklaces',chain:'Chains',earring:'Earrings',bracelet:'Bracelets',bangle:'Bangles',anklet:'Anklets',set:'Sets & coins'};
var GROUPS={
  rings:{n:'Rings',c:['ring'],img:'cat1',d:'Everyday bands, signets and statement rings in 21K and 18K gold. Every ring can be resized in store.'},
  necklaces:{n:'Necklaces & chains',c:['necklace','chain'],img:'cat2',d:'Fine chains, pendants and layered pieces, weighed and priced in the open.'},
  earrings:{n:'Earrings',c:['earring'],img:'cat4',d:'Hoops and drops, from light everyday pairs to bold evening gold.'},
  bracelets:{n:'Bracelets & bangles',c:['bracelet','bangle'],img:'cat3',d:'Solid bangles, link and charm bracelets. Use the size guide to find your bangle size.'},
  anklets:{n:'Anklets',c:['anklet'],img:'cat8',d:'Light 18K anklets with charms that catch the light.'},
  sets:{n:'Sets & coins',c:['set'],img:'cat6',d:'Matching sets and gold coins, a classic gift that keeps its value.'}
};
// name, sku, category, karat, grams, price (EGP), stock, images [main, worn], collection, added (days ago)
var P=[
 ['Classic ring','LW-R21-0045','ring','21K',4.5,18580,'ok',['prod1','cat1'],'Everyday Layers',40],
 ['Twisted chain','LW-C21-0049','chain','21K',4.9,20228,'ok',['prod2','cat5'],'Everyday Layers',62],
 ['Hoop earrings','LW-E18-0032','earring','18K',3.2,11496,'ok',['prod3','cat4'],'Everyday Layers',55],
 ['Plain bangle','LW-B21-0090','bangle','21K',9.0,36940,'low',['prod4','cat3'],'The Filigree Set',80],
 ['Pendant necklace','LW-N18-0026','necklace','18K',2.6,9398,'ok',['prod5','cat2'],'Everyday Layers',30],
 ['Link bracelet','LW-L21-0062','bracelet','21K',6.2,25560,'ok',['prod6','cat10'],'Everyday Layers',70],
 ['Signet ring','LW-R21-0052','ring','21K',5.2,21440,'mto',['prod7','cat1'],'The Filigree Set',90],
 ['Large hoops','LW-E18-0041','earring','18K',4.1,14653,'ok',['prod8','cat4'],'Diamond Evening',45],
 ['Layered necklace','LW-N21-0078','necklace','21K',7.8,32080,'ok',['prod9','cat2'],'Everyday Layers',6],
 ['Bangle pair','LW-B21-0120','bangle','21K',12.0,49100,'mto',['prod10','cat9'],'The Filigree Set',4],
 ['Coin set','LW-S18-0084','set','18K',8.4,34520,'low',['cat6'],'Gifts',9],
 ['Charm anklet','LW-A18-0036','anklet','18K',3.6,13890,'ok',['cat8'],'Everyday Layers',3],
 ['Charm bracelet','LW-L18-0048','bracelet','18K',4.8,18610,'ok',['cat10','prod6'],'Everyday Layers',8],
 ['Pendant trio','LW-N18-0051','necklace','18K',5.1,19850,'ok',['cat7','prod5'],'Diamond Evening',2],
 ['Bangle stack','LW-B21-0150','bangle','21K',15.0,62400,'mto',['cat9','prod10'],'The Filigree Set',5],
 ['Rope chain','LW-C21-0102','chain','21K',10.2,42300,'ok',['cat5','prod2'],'Everyday Layers',1]
].map(function(a,i){var g=+(a[4]*rate(a[3])).toFixed(0);return {i:i,name:a[0],sku:a[1],cat:a[2],k:a[3],w:a[4],price:a[5],av:a[6],img:a[7],coll:a[8],age:a[9],gold:g,making:a[5]-g,best:i<8}});
var AV={ok:'In stock',low:'Only 1 left',mto:'Made to order · 10 days'};
function bySku(s){s=String(s||'').trim().toUpperCase();for(var i=0;i<P.length;i++)if(P[i].sku===s)return P[i];return null}
function groupOf(p){for(var g in GROUPS)if(GROUPS[g].c.indexOf(p.cat)>=0)return g;return ''}
function f(n){return Math.round(n).toLocaleString('en-US')}
function img(k){return 'img/'+k+'.jpg'}
function sized(p){return p.cat==='ring'?'ring':p.cat==='bangle'?'bangle':''}
var IC={
 heart:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z"/></svg>',
 copy:'<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
 phone:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
 wa:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.2-3.8A8 8 0 1 1 8 19z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .9c-1-.4-2.4-1.8-2.8-2.8l.9-1-1-2z"/></svg>',
 search:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
 arrow:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>',
 clock:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
 pin:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11.5a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.3"/></svg>'
};
var PHONE='+201117999070',PHONE_T='0111 799 9070',WA='201115577707';
function waLink(text){return 'https://wa.me/'+WA+(text?'?text='+encodeURIComponent(text):'')}
function card(p,n){
  var s=sized(p);
  return '<article class="pc" style="--n:'+(n||0)+'"><div class="pw"><a class="pimg" href="product.html?sku='+p.sku+'" aria-label="'+p.name+'"><img class="a" src="'+img(p.img[0])+'" alt="'+p.name+'" loading="lazy">'+(p.img[1]?'<img class="b" src="'+img(p.img[1])+'" alt="" loading="lazy">':'')+'</a>'
   +'<button class="ib wish" type="button" aria-pressed="'+(isWish(p.sku)?'true':'false')+'" data-wish="'+p.sku+'" aria-label="Add to wishlist: '+p.name+'">'+IC.heart+'</button>'
   +'<button class="qa" type="button" data-bag="'+p.sku+'">Add to bag</button>'+'</div>'
   +'<h3><a href="product.html?sku='+p.sku+'">'+p.name+'</a></h3><p class="spec"><span class="k">'+p.k+'</span> &middot; '+p.w.toFixed(1)+' g</p><p class="price">EGP '+f(p.price)+'</p>'
   +'<p class="pc-basis" title="Gold at today\u2019s '+p.k+' rate of EGP '+f(rate(p.k))+'/g">Gold <b>'+f(p.gold)+'</b> + making <b>'+f(p.making)+'</b></p>'
   +'<div class="pc-meta"><span class="pc-av '+p.av+'">'+AV[p.av]+'</span><button type="button" class="pc-sku" data-sku="'+p.sku+'" aria-label="Copy SKU '+p.sku+'" title="Copy SKU">'+p.sku+IC.copy+'</button></div>'
   +(s?'<button class="pc-size" type="button" data-sg="'+s+'">Find your size</button>':'')+'</article>';
}
function skeleton(n){var h='';for(var i=0;i<n;i++)h+='<div class="pc sk" aria-hidden="true"><div class="pimg"></div><span class="sk-l t"></span><span class="sk-l s"></span><span class="sk-l"></span></div>';return h}
// wishlist + bag kept across pages
function load(k){try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return []}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function isWish(s){return load('lwWish').indexOf(s)>=0}
function badges(){var w=load('lwWish').length,b=load('lwBag').length;[['#wcount',w],['#bcount',b]].forEach(function(x){var el=$(x[0]);if(el){el.textContent=x[1];el.style.display=x[1]?'flex':'none'}})}
function toast(t){var el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.className='toast';el.setAttribute('role','status');document.body.appendChild(el)}el.textContent=t;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(function(){el.classList.remove('on')},2000)}
function copy(v,done){if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(v).then(done,done)}else{var t=document.createElement('textarea');t.value=v;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();try{document.execCommand('copy')}catch(_){}t.remove();done()}}
function addBag(s,sz){var b=load('lwBag');b.push(sz?s+'|'+sz:s);save('lwBag',b);badges();var p=bySku(s);toast((p?p.name:'Piece')+' added to your bag')}
function rateStrip(){
  var s=state(),off=s==='off';
  var k=['24K','21K','18K'].map(function(x){var r=RATES.list.filter(function(y){return y.k===x})[0],d=RATES.last[x];
    return '<li'+(r.hot?' class="hot"':'')+'><em>'+x+'</em><b>'+(off?'&mdash;':f(r.sell))+'</b>'+(off||d===undefined?'':'<s class="'+(d<0?'dn':'up')+'">'+(d<0?'&#9660;':'&#9650;')+Math.abs(d)+'</s>')+'</li>'}).join('');
  return '<a class="rs" id="rateStrip" href="gold-prices.html" aria-label="Gold prices today, '+STATE_TXT[s]+'"><div class="rs-in">'
   +'<span class="rs-live '+s+'"><i></i>'+(s==='fresh'?'Live<span class="rs-w"> gold</span>':STATE_TXT[s])+'<time>'+(off?'':hm(RATES.observed))+'</time></span>'
   +'<ul class="rs-k">'+k+'</ul>'
   +'<span class="rs-t">EGP per gram &middot; '+(off?'not available right now':'updated '+dayhm(RATES.observed))+'</span>'
   +'<span class="rs-go">All prices<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg></span></div></a>';
}
// sorting, shared by catalog and collections
var SOLD={'LW-R21-0045':42,'LW-C21-0049':35,'LW-E18-0032':30,'LW-B21-0090':28,'LW-N18-0026':40,'LW-L21-0062':22,'LW-R21-0052':18,'LW-E18-0041':25,'LW-N21-0078':12,'LW-B21-0120':8,'LW-S18-0084':15,'LW-A18-0036':20,'LW-L18-0048':17,'LW-N18-0051':11,'LW-B21-0150':6,'LW-C21-0102':9};
var SORTS=[['feat','Featured'],['rel','Most relevant'],['best','Best selling'],['az','Alphabetically, A\u2013Z'],['za','Alphabetically, Z\u2013A'],['pa','Price, low to high'],['pd','Price, high to low'],['old','Date, old to new'],['new','Date, new to old'],['wa','Weight, light to heavy']];
function sortList(l,key,q){var c=l.slice(),Q=(q||'').toLowerCase().trim();
  var fn={feat:function(a,b){return (b.best-a.best)||a.i-b.i},
   rel:function(a,b){var sa=Q&&a.name.toLowerCase().indexOf(Q)===0?0:1,sb=Q&&b.name.toLowerCase().indexOf(Q)===0?0:1;return sa-sb||(SOLD[b.sku]-SOLD[a.sku])},
   best:function(a,b){return SOLD[b.sku]-SOLD[a.sku]},az:function(a,b){return a.name.localeCompare(b.name)},za:function(a,b){return b.name.localeCompare(a.name)},
   pa:function(a,b){return a.price-b.price},pd:function(a,b){return b.price-a.price},old:function(a,b){return b.age-a.age},new:function(a,b){return a.age-b.age},wa:function(a,b){return a.w-b.w}}[key]||null;
  if(fn)c.sort(fn);return c}
function sortName(k){for(var i=0;i<SORTS.length;i++)if(SORTS[i][0]===k)return SORTS[i][1];return 'Featured'}
// sort menu: dropdown on desktop, bottom sheet on mobile
function sortMenu(host,cur,onPick){
  host.innerHTML='<button type="button" class="so-b" aria-haspopup="listbox" aria-expanded="false"><span>Sort by</span><b>'+sortName(cur)+'</b><svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button>'
   +'<div class="so-ov"></div><div class="so-p" role="listbox" aria-label="Sort by"><div class="so-h"><span>Sort by</span><button type="button" class="so-x" aria-label="Close">'+'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>'
   +SORTS.map(function(s){return '<button type="button" role="option" data-so="'+s[0]+'" aria-selected="'+(s[0]===cur)+'">'+s[1]+'</button>'}).join('')+'</div>';
  var b=host.querySelector('.so-b');
  function open(o){host.classList.toggle('open',o);b.setAttribute('aria-expanded',o);document.body.classList.toggle('so-lock',o&&matchMedia('(max-width:1023px)').matches);if(o){var s=host.querySelector('[aria-selected=true]');if(s)s.focus()}}
  b.onclick=function(e){e.stopPropagation();open(!host.classList.contains('open'))};
  host.addEventListener('click',function(e){var o=e.target.closest('[data-so]');if(o){cur=o.dataset.so;$$('[data-so]',host).forEach(function(x){x.setAttribute('aria-selected',x===o)});b.querySelector('b').textContent=sortName(cur);open(false);b.focus();onPick(cur);return}
    if(e.target.closest('.so-x')||e.target.classList.contains('so-ov'))open(false)});
  document.addEventListener('click',function(e){if(!host.contains(e.target))open(false)});
  addEventListener('keydown',function(e){if(e.key==='Escape'&&host.classList.contains('open')){open(false);b.focus()}});
}
return {RATES:RATES,rate:rate,state:state,observedAt:observedAt,SORTS:SORTS,sortList:sortList,sortMenu:sortMenu,sortName:sortName,hm:hm,dayhm:dayhm,ago:ago,STATE_TXT:STATE_TXT,CATS:CATS,GROUPS:GROUPS,P:P,AV:AV,bySku:bySku,groupOf:groupOf,f:f,img:img,sized:sized,IC:IC,PHONE:PHONE,PHONE_T:PHONE_T,waLink:waLink,card:card,skeleton:skeleton,load:load,save:save,isWish:isWish,badges:badges,toast:toast,copy:copy,addBag:addBag,rateStrip:rateStrip};
})();

/* page chrome: header, footer, size guide */
(function(){
var page=document.body.dataset.page||'';
function cur(p){return page===p?' aria-current="page"':''}
var H='<header><div class="bar"><div><button class="ib burger" id="burger" aria-label="Open menu" aria-expanded="false"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 8h16M4 16h16"/></svg></button>'
+'<nav class="nav" aria-label="Primary"><a href="products.html"'+cur('shop')+'>Shop</a><a href="collections.html"'+cur('collection')+'>Collections</a><a href="gold-prices.html"'+cur('prices')+'>Gold prices</a><a href="calculator.html"'+cur('calc')+'>Calculator</a><a href="contact.html"'+cur('contact')+'>Visit</a></nav></div>'
+'<a class="logo" href="index.html" aria-label="Lewis Jewelry home"><span><b>LEWIS</b><small>Fine Jewelry</small></span></a>'
+'<div class="icons"><button class="ib" id="hsBtn" type="button" aria-label="Search" aria-expanded="false">'+LW.IC.search+'</button>'
+'<button class="ib sg-ib hide-s" type="button" data-sg="ring" aria-label="Size guide"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="2.5" y="8" width="19" height="8" rx="1"/><path d="M6.5 8v3M10 8v2M13.5 8v3M17 8v2"/></svg><em>Size guide</em></button>'
+'<a class="ib" href="products.html?wish=1" aria-label="Wishlist"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z"/></svg><span class="badge" id="wcount">0</span></a>'
+'<a class="ib hide-s" href="login.html" aria-label="Account"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5"/></svg></a>'
+'<a class="ib" href="cart.html" aria-label="Shopping bag"'+cur('bag')+'><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg><span class="badge" id="bcount">0</span></a></div></div>'
+'<div class="hs" id="hs"><form action="products.html" role="search">'+LW.IC.search+'<input name="q" type="search" placeholder="Search rings, chains, SKU&hellip;" aria-label="Search the catalog" autocomplete="off"><button class="lnk" type="submit">Search</button></form><div class="hs-q"><span>Popular:</span><a href="products.html?q=ring">Rings</a><a href="products.html?q=bangle">Bangles</a><a href="products.html?k=21K">21K gold</a><a href="products.html?q=LW-R21-0045">LW-R21-0045</a></div></div>'
+'<nav id="mnav" aria-label="Mobile"><a href="products.html">Shop</a><a href="collections.html">Collections</a><a href="gold-prices.html">Gold prices</a><a href="calculator.html">Gold calculator</a><a href="#" data-sg="ring">Size guide</a><a href="contact.html">Visit &amp; contact</a><a href="login.html">Sign in</a></nav></header>';
var Fo='<footer class="ft"><div class="ft-in"><div class="ft-top"><div class="ft-news"><p class="eyebrow">The Lewis list</p><h3>New pieces and gold price alerts, <em>first.</em></h3>'
+'<form class="ft-form" id="ftForm" novalidate><input type="email" required placeholder="Your email address" aria-label="Email address"><button type="submit" aria-label="Subscribe"><span>Subscribe</span>'+LW.IC.arrow+'</button></form><p class="ft-ok" id="ftOk" hidden>Thank you. You&rsquo;re on the list.</p></div>'
+'<div class="ft-soc"><p class="ft-h">Follow Lewis</p><div><a href="https://www.instagram.com/lewisjewelryegypt/" target="_blank" rel="noopener" aria-label="Instagram"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/></svg></a><a href="https://www.facebook.com/lewisjewelry.eg" target="_blank" rel="noopener" aria-label="Facebook"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14.5 21v-7.5h2.6l.4-3h-3V8.7c0-.9.3-1.5 1.5-1.5h1.6V4.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H9v3h2.5V21"/></svg></a><a href="'+LW.waLink()+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+LW.IC.wa+'</a></div></div></div>'
+'<div class="ft-cols"><div><p class="ft-h">Shop</p><a href="collection.html?c=rings">Rings</a><a href="collection.html?c=necklaces">Necklaces</a><a href="collection.html?c=earrings">Earrings</a><a href="collection.html?c=bracelets">Bracelets &amp; bangles</a><a href="products.html?sort=new">Newest pieces</a></div>'
+'<div><p class="ft-h">Gold</p><a href="gold-prices.html">Today&rsquo;s gold prices</a><a href="calculator.html">Gold calculator</a><a href="collection.html?c=sets">Gold pounds &amp; coins</a></div>'
+'<div><p class="ft-h">Help</p><a href="#" data-sg="ring">Size guide</a><a href="#">Delivery</a><a href="#">Returns &amp; exchange</a><a href="#">Jewelry care</a><a href="#">FAQ</a></div>'
+'<div><p class="ft-h">Visit &amp; contact</p><a href="contact.html">Our stores &middot; Egypt &amp; USA</a><a href="tel:'+LW.PHONE+'">Call '+LW.PHONE_T+'</a><a href="'+LW.waLink()+'" target="_blank" rel="noopener">WhatsApp 0111 557 7707</a><a href="mailto:lewisjewelryegypt@gmail.com">lewisjewelryegypt@gmail.com</a></div></div></div>'
+'<div class="ft-mark" aria-hidden="true">LEWIS</div><div class="ft-legal"><div class="ft-in"><span>&copy; 2026 Lewis Jewelry. All rights reserved.</span><span class="ft-lk"><a href="#">Privacy</a><a href="#">Terms</a><span class="ft-cur">EGP &middot; English</span></span><a class="ft-up" href="#">Back to top<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 20V4M6 10l6-6 6 6"/></svg></a></div></div></footer>';
if(!document.body.hasAttribute('data-bare')){document.body.insertAdjacentHTML('afterbegin',H)/* footer only on the home page */}
document.body.insertAdjacentHTML('beforeend',SG_HTML);
var rs=$('[data-rates]');if(rs)rs.outerHTML=LW.rateStrip();
})();

/* shared behaviour */
(function(){
var mn=$('#mnav'),bg=$('#burger'),hs=$('#hs'),hb=$('#hsBtn');
if(bg){bg.onclick=function(){bg.setAttribute('aria-expanded',mn.classList.toggle('open'));if(hs)hs.classList.remove('open')};mn.onclick=function(e){if(e.target.closest('a'))mn.classList.remove('open')}}
if(hb){hb.onclick=function(){var o=hs.classList.toggle('open');hb.setAttribute('aria-expanded',o);if(mn)mn.classList.remove('open');if(o)setTimeout(function(){hs.querySelector('input').focus()},30)};
 addEventListener('keydown',function(e){if(e.key==='Escape'&&hs.classList.contains('open')){hs.classList.remove('open');hb.focus()}})}
function setH(){var h=$('header');if(h)document.documentElement.style.setProperty('--hdr',$('.bar').offsetHeight+1+'px')}
addEventListener('resize',setH);setH();
LW.badges();
document.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('[data-wish],[data-bag],.pc-sku,[data-copy]');if(!t)return;
  if(t.dataset.wish){var w=LW.load('lwWish'),s=t.dataset.wish,i=w.indexOf(s);if(i>=0)w.splice(i,1);else w.push(s);LW.save('lwWish',w);$$('[data-wish="'+s+'"]').forEach(function(b){b.setAttribute('aria-pressed',i<0)});LW.badges();LW.toast(i<0?'Saved to your wishlist':'Removed from your wishlist');return}
  if(t.dataset.bag){e.preventDefault();LW.addBag(t.dataset.bag);if(t.classList.contains('qa')){t.textContent='Added to bag';setTimeout(function(){t.textContent='Add to bag'},1400)}return}
  var v=t.dataset.sku||t.dataset.copy;if(!v)return;e.preventDefault();
  var old=t.innerHTML;LW.copy(v,function(){t.classList.add('ok');t.innerHTML='Copied';LW.toast('SKU '+v+' copied');setTimeout(function(){t.classList.remove('ok');t.innerHTML=old},1400)});
});
var fm=$('#ftForm');if(fm){fm.addEventListener('submit',function(e){e.preventDefault();var i=fm.querySelector('input'),ok=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.value);fm.classList.toggle('err',!ok);if(ok){fm.hidden=true;$('#ftOk').hidden=false}});$('.ft-up').addEventListener('click',function(e){e.preventDefault();scrollTo({top:0,behavior:'smooth'})})}
LW.reveal=function(){var els=$$('.reveal:not(.in)');if(!('IntersectionObserver' in window)){els.forEach(function(el){el.classList.add('in')});return}var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:.05});els.forEach(function(el){io.observe(el)})};
LW.reveal();
})();

/* size guide (from Home v14) */
(function(){
var sg=$('#sizeGuide'),ov=$('#sgOv'),last=null,PX=parseFloat(localStorage.getItem('lewisPxMm'))||0;
function open(tab){last=document.activeElement;setTab(tab||'ring');sg.classList.add('open');ov.classList.add('open');sg.setAttribute('aria-hidden','false');document.body.classList.add('sg-lock');setTimeout(function(){$('.sg-x').focus()},50)}
function close(){sg.classList.remove('open');ov.classList.remove('open');sg.setAttribute('aria-hidden','true');document.body.classList.remove('sg-lock');if(last)last.focus()}
function setTab(t){$$('.sg-tab').forEach(function(b){b.classList.toggle('on',b.dataset.t===t)});$$('.sg-pane').forEach(function(p){p.hidden=p.dataset.p!==t})}
document.addEventListener('click',function(e){
  var o=e.target.closest('[data-sg]');if(o){e.preventDefault();open(o.dataset.sg);return}
  if(e.target===ov||e.target.closest('.sg-x')||e.target.closest('[data-sg-close]')){close();return}
  var tb=e.target.closest('.sg-tab');if(tb){setTab(tb.dataset.t);return}
  var m=e.target.closest('.sg-m>button');if(m){m.parentNode.classList.toggle('open')}
});
addEventListener('keydown',function(e){if(e.key==='Escape'&&sg.classList.contains('open'))close()});
// ring sizes: US size -> inner diameter (mm)
var rows=[];for(var us=3;us<=11.01;us+=.5){var d=11.63+.8128*us;rows.push({us:us,d:d,c:Math.PI*d,eu:Math.round(Math.PI*d)})}
var tb=$('#sgRingTbl tbody');tb.innerHTML=rows.map(function(r,i){return '<tr data-i="'+i+'"><td>'+r.eu+'</td><td>'+r.us+'</td><td>'+r.d.toFixed(1)+' mm</td><td>'+r.c.toFixed(1)+' mm</td></tr>'}).join('');
function nearest(d){var b=rows[0];rows.forEach(function(r){if(Math.abs(r.d-d)<Math.abs(b.d-d))b=r});return b}
function mark(r){$$('#sgRingTbl tr').forEach(function(tr){tr.classList.toggle('hit',+tr.dataset.i===rows.indexOf(r))})}
// on-screen ring
var cardR=$('#sgCardR'),card=$('#sgCard'),diaR=$('#sgDiaR'),circ=$('#sgCircle');
function drawCard(){card.style.setProperty('--cw',cardR.value)}
function drawRing(){var d=+diaR.value,r=nearest(d);circ.style.setProperty('--cd',d*PX);$('#sgRingOut').textContent='EU '+r.eu;$('#sgRingSub').textContent='US '+r.us+' \u00b7 '+d.toFixed(1)+' mm';mark(r)}
function showMeas(on){$('#sgCal').hidden=on;$('#sgMeas').hidden=!on;if(on)drawRing()}
var SIDE=85.6;if(matchMedia('(max-width:700px)').matches){SIDE=53.98;card.classList.add('tall');cardR.min=150;cardR.max=370;cardR.value=300;$('#sgCalTxt').textContent='turn it upright, hold it flat on the screen and drag until the dashed box matches its short edge.'}
if(PX){cardR.value=Math.round(PX*SIDE)}drawCard();
cardR.addEventListener('input',drawCard);
$('#sgCalOk').addEventListener('click',function(){PX=cardR.value/SIDE;try{localStorage.setItem('lewisPxMm',PX)}catch(e){}showMeas(true)});
$('#sgRecal').addEventListener('click',function(){showMeas(false)});
diaR.addEventListener('input',drawRing);
if(PX)showMeas(true);
// string
$('#sgCirc').addEventListener('input',function(){var c=parseFloat(this.value),box=$('#sgCircRes');if(!(c>=40&&c<=75)){box.hidden=true;return}var r=nearest(c/Math.PI);box.hidden=false;$('#sgCircOut').textContent='EU '+r.eu;$('#sgCircSub').textContent='US '+r.us+' \u00b7 '+(c/Math.PI).toFixed(1)+' mm across';mark(r)});
// bangle
var bs=[[172,'2.2'],[181,'2.4'],[191,'2.6'],[202,'2.8'],[999,'2.10']];
$('#sgHand').addEventListener('input',function(){var h=parseFloat(this.value),box=$('#sgHandRes');if(!(h>=150&&h<=240)){box.hidden=true;return}var s=bs.filter(function(b){return h<=b[0]})[0][1];box.hidden=false;$('#sgHandOut').textContent=s;$('#sgHandSub').textContent='for a '+Math.round(h)+' mm hand';$$('#sgBangTbl tbody tr').forEach(function(tr){tr.classList.toggle('hit',tr.dataset.s===s)})});
})();
