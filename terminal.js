'use strict';
const SongyanViews=(function(){
document.body.insertAdjacentHTML('beforeend',"\u003cdialog id=\"guide\" aria-labelledby=\"guideTitle\"\u003e\u003cdiv class=\"guideHead\"\u003e\u003ch2 id=\"guideTitle\"\u003e如何阅读松研\u003c/h2\u003e\u003cbutton aria-label=\"关闭\" id=\"dismiss\"\u003e\u003csvg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"\u003e\u003cpath d=\"m6 6 12 12M6 18 18 6\"/\u003e\u003c/svg\u003e\u003c/button\u003e\u003c/div\u003e\u003cp\u003e红色代表上涨，绿色代表下跌。表头可排序。点股票看图表和分析，星标只保存在当前浏览器。\u003c/p\u003e\u003cp\u003e方案 C 在当日首次取得有效数据时由 DeepSeek 分批简评，每轮在候选中复筛，纳入盘中异动补选，最后为入选的 20 只逐一详评。缺少有效复评时展示本地初选。\u003c/p\u003e\u003cp\u003eAI 分是五项加权评价。本地分位是相对位置，数值越大排名越靠前。两者都不能推算收益率。\u003c/p\u003e\u003cp\u003e时间为北京时间。每个交易日按 09:30、10:30、11:30、13:00、14:00、15:00 六个时点采集快照。盘中最后一根日线还在变化。日报和周报由本机统计生成。\u003c/p\u003e\u003cp\u003e网络或采集延迟时请先看页面日期。行情和公告可能不完整，请以交易所和公司原文为准。\u003c/p\u003e\u003c/dialog\u003e");
const enhancements=document.createElement('style');enhancements.textContent="button:disabled{opacity:.42;cursor:default}a:focus-visible,button:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--rust);outline-offset:2px}button:active{opacity:.68}.tools button[aria-pressed=true],.tools button:hover,#dismiss:hover{background:var(--wash)}#notice:not(:empty){padding-block:9px;background:#f4eadb;color:#783b22;font-size:.93rem}#notice a{margin-left:1em;font-weight:bold;text-decoration:underline}:root.large{font-size:118%}#favorites[aria-pressed=true]{color:var(--rust)}#favorites[aria-pressed=true] svg{fill:var(--clay)}.find:focus-within{border-color:var(--rust)}.name.saved small:after{content:\" ★\";color:var(--rust)}.asc:after{content:'↑'}#empty{padding:38px 0;text-align:center;color:var(--sub)}#guide{width:min(92%,500px);background:var(--paper);padding:18px 26px 28px;border:1px solid var(--rule);border-radius:18px;color:var(--ink);max-height:88dvh}#guide::backdrop{background:#14141363}.guideHead{display:flex;align-items:center;justify-content:space-between}#guide p{margin-top:13px;line-height:1.68}@media(max-width:490px){.large .round .row{grid-template-columns:1.45rem 1fr 4.45rem 3.5rem 9px}.large .round .row\u003e:nth-child(4){display:none}.large .round .row .price,.large .round .row .change{grid-column:3}.large .round .row strong,.large .round .row #scoreLabel{grid-column:4}.large .round .row .chev{grid-column:5}.large .round .switch button{padding:0 7px;font-size:.85rem}.large .round .bar{gap:4px}.large .round h1 small{display:none}.large .round .ticker b{font-size:.96rem}}@media(hover:hover){.row[href]:hover{background:#f2f0e9}.columns button:hover{color:var(--rust)}}#missing{padding:40px 0}#missing p{margin:12px 0}.classic,#missing a{display:inline-block;color:var(--rust);text-decoration:underline;margin:0 12px 6px 0}#names a[aria-current=true]:focus-visible{outline-offset:-2px}nav,.action,#tabs{isolation:isolate}nav{position:relative}.optics :is(nav,.action,#tabs):before{content:\"\";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1;backdrop-filter:url(#rim);box-shadow:inset 0 1px 0 #ffffff90}.optics .full #tabs{background:#faf9f5df}#tabs:has(#cursorBar) button[aria-selected=true]{box-shadow:none}#cursorBar{position:absolute;width:1px;height:3px;background:var(--clay);bottom:0;left:0;transform-origin:0 50%;pointer-events:none}@media(min-width:661px){.optics .action:before{display:none}}@media(prefers-reduced-transparency:reduce),(prefers-contrast:more){.optics :is(nav,.action,#tabs):before{display:none}.optics .full #tabs{background:var(--paper)}}#stale{font-size:.93rem;background:#f5ecdf;border-block:1px solid #ded0b9;color:#703b22;padding-block:9px}.universe[open]\u003ediv{max-width:46rem;margin-bottom:14px;padding:12px 0 8px;border-block:1px solid var(--rule)}.universe p{line-height:1.75;margin:0 0 8px;font-size:.94rem}";document.head.append(enhancements);
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const pref=(key,otherwise)=>{try{return JSON.parse(localStorage.getItem('songyan.'+key)??'null')??otherwise}catch{return otherwise}};
const store=(key,val)=>{try{localStorage.setItem('songyan.'+key,JSON.stringify(val))}catch{}};
const version=$('meta[name=round-version]').content;
const faves=()=>{const a=pref('favorites',[]);return new Set(Array.isArray(a)?a:[])};
const fontSize=big=>{
document.documentElement.classList.toggle('large',big);
$('#font').setAttribute('aria-pressed',String(big));
};
fontSize(pref('large',false));
$('#font').onclick=()=>{
const big=!document.documentElement.classList.contains('large');
fontSize(big);store('large',big);
};
const guide=$('#guide');
$('#help').onclick=()=>guide.showModal();
$('#dismiss').onclick=()=>guide.close();
guide.onclick=e=>{if(e.target!==guide)return;const b=guide.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)guide.close()};
if($('#history'))$('#history').onchange=e=>{
const target=new URL(location.href);target.search='?at='+encodeURIComponent(e.target.value);target.hash='';location.assign(target.href)
};
const announce=(msg,url)=>{
const line=$('#notice');line.textContent=msg;
if(url){const a=document.createElement('a');a.href=url;a.textContent='看最新';line.append(a)}
};
function poll(path,period){
const due=$('time[data-due]')?.dataset.due,stale=$('#stale');
function clockNotice(){
if(!due||!stale)return;
const over=Date.now()-Date.parse(due);
stale.hidden=!(over>=8*60000);
if(!stale.hidden)stale.textContent='已过 '+due.slice(5,10)+' '+due.slice(11,16)+' 的计划更新时间，当前仍是上轮快照。请核对日期和网络。';
}
clockNotice();
let busy=false,checked=Date.now(),lastProblem=0;
async function check(force){
clockNotice();
if(document.hidden||busy||(!force&&Date.now()-checked<period-100))return;
busy=true;checked=Date.now();
const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
try{
const r=await fetch(path+'?t='+Math.floor(checked/period),{cache:'no-store',signal:ctrl.signal});
if(!r.ok)throw Error();
const state=await r.json(),id=state.reviewVersion;
if(!id)throw Error();
if(id===version){if(lastProblem||$('#notice').textContent)announce('');lastProblem=0;return}
lastProblem=0;
const u=new URL(location.href);u.search='?v='+encodeURIComponent(id);
if(u.href===location.href)return;
if(!document.body.classList.contains('full')&&window.scrollY<40&&document.body.classList.contains('round')&&!guide.open&&!$('.columns .ordered:not(#scoreLabel),.columns .asc')&&!$('#q')?.value&&!$('#favorites')?.matches('[aria-pressed=true]')&&!$('#local')?.matches('[aria-pressed=true]')){
location.replace(u.href);
}else{announce('有新一期数据，当前保留正在阅读的记录。',u.href)}
}catch{
lastProblem++;if(lastProblem>=2)announce('暂时无法核对更新，请留意当前快照时间。');
}finally{clearTimeout(timer);busy=false}
}
document.addEventListener('visibilitychange',()=>check(false));
window.addEventListener('pageshow',e=>{if(e.persisted)check(true)});
setTimeout(()=>check(true),3500);
setInterval(()=>check(false),period);
}
function glassEdges(){
if(!CSS.supports('backdrop-filter','blur(2px)')||matchMedia('(prefers-reduced-transparency:reduce),(prefers-contrast:more)').matches)return;
const map='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 50" preserveAspectRatio="none"><defs><linearGradient id="x">'+
'<stop stop-color="#ff0000"/><stop offset=".035" stop-color="#800000"/><stop offset=".965" stop-color="#800000"/><stop offset="1" stop-color="#000"/></linearGradient>'+
'<linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#00ff00"/><stop offset=".11" stop-color="#008000"/><stop offset=".89" stop-color="#008000"/><stop offset="1" stop-color="#000"/></linearGradient></defs>'+
'<path fill="url(#x)" d="M0 0h240v50H0z"/><path fill="url(#y)" style="mix-blend-mode:screen" d="M0 0h240v50H0z"/></svg>';
document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>'+
'<filter id="rim" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">'+
'<feImage href="data:image/svg+xml;base64,'+btoa(map)+'" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="warp"/>'+
'<feDisplacementMap in="SourceGraphic" in2="warp" xChannelSelector="R" yChannelSelector="G" scale="6"/></filter></defs></svg>');
document.documentElement.classList.add('optics');
}
glassEdges();
function finish(){
const mode=document.body.dataset.mode;
if(mode==='public')poll('./api/status.json',60000);else if(mode==='local')poll('./api/status',10000);
document.getElementById('boot')?.remove();document.documentElement.classList.add('active');
}
function showReadingCopy(){
const page=$('#boot');if(!page)return;
const requested=location.hash.match(/^#s\/(\d{6})(?:\/local)?$/)?.[1];
try{
const {book,ready}=JSON.parse($('#firstData').textContent);
const p=requested?book.picks.find(row=>row.code===requested):book.picks[0];
const block=document.createDocumentFragment();
const put=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;block.append(el);return el};
if(p){
put('h2',p.name+'　'+p.code);
put('p',book.date+' '+book.slot+'　'+p.price.toFixed(2)+' 元　'+(p.pct>0?'+':'')+p.pct.toFixed(2)+'%');
put('h3',ready&&p.review?'本轮 AI 研判':'本地初选');
put('p',p.review?.analysis||p.summary||'');
if(p.review?.finance)put('p',p.review.finance);
put('h3','风险与观察');
put('p',p.review?.risk||p.risks?.[0]||'');
put('p',p.review?.watch||p.watch||'');
put('p','请核对行情时间、财报与公告。图表还未加载完成。').className='fine';
}else put('p','当前榜单未收录此股票。');
const refresh=put('button','重新加载');refresh.onclick=()=>location.reload();
put('a','返回榜单').href=$('#back').href;
page.replaceChildren(block)
}catch{}
}
if(document.body.classList.contains('full')){setTimeout(showReadingCopy,320);return Object.freeze({$,all,store,faves,finish})}
if(document.body.classList.contains('round')){
if(['#day','#week'].includes(location.hash))location.replace('./'+location.hash.slice(1)+'.html');
const rows=all('#stocks a'), label=$('#scoreLabel'), filter=$('#favorites'), search=$('#q');
let local=!$('#ai'),only=false,column=9,dir=-1;
for(const line of all('.spark')){
const y=[...line.dataset.y].map((c,i)=>[i*5,c.charCodeAt(0)-62]);
line.innerHTML='<svg viewBox="0 0 96 31" preserveAspectRatio="none" aria-hidden="true"><path d="M0 16H96" stroke="#d1cfc4" stroke-dasharray="2 3"/><polyline points="'+y.join(' ')+'" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
}
const code=r=>r.querySelector('small').textContent;
function fill(){
const saved=faves(),key=search.value.trim().toLowerCase();
let shown=0;
for(const r of rows){
const star=saved.has(code(r));r.children[1].classList.toggle('saved',star);
r.hidden=(only&&!star)||!(r.children[1].textContent+r.children[2].textContent).toLowerCase().includes(key);
if(!r.hidden)shown++;
}
$('#empty').hidden=shown>0;
$('#empty').textContent=key?'本轮未找到匹配股票。':only?'本轮没有已关注的股票。在个股页点星标即可关注。':'本轮暂无结果。';
}
for(const r of rows){
r.a=r.children[9].textContent;
r.link=r.href;
}
function sort(){
const field=local?'local':'ai';
for(const r of rows){
r.children[0].textContent=r.dataset[field].padStart(2,'0');
r.children[9].textContent=local?r.dataset.ls:r.a;
r.href=r.link+(local&&$('#ai')?'/local':'');
}
const val=r=>parseFloat(r.children[column].textContent);
rows.sort((a,b)=>{
const x=val(a),y=val(b);
if(Number.isNaN(x)!==Number.isNaN(y))return Number.isNaN(x)?1:-1;
return dir*(x-y)||a.dataset[field]-b.dataset[field]
});
$('#stocks').append(...rows);
for(const b of all('[data-sort]')){
const active=+b.dataset.sort===column;
b.classList.toggle('ordered',active);
b.classList.toggle('asc',active&&dir===1);
b.setAttribute('aria-label',b.textContent+(active?(dir===1?'，升序':'，降序'):'，排序'));
}
}
function mode(f){
local=f;
$('#local').setAttribute('aria-pressed',String(f));$('#ai').setAttribute('aria-pressed',String(!f));
label.textContent=f?'分位':'AI 分';column=9;dir=-1;sort()
}
if($('#ai')){$('#ai').onclick=()=>mode(false);$('#local').onclick=()=>mode(true)}
for(const b of all('[data-sort]'))b.onclick=()=>{dir=column===+b.dataset.sort?-dir:-1;column=+b.dataset.sort;sort()};
filter.onclick=()=>{only=!only;filter.setAttribute('aria-pressed',String(only));fill()};
search.oninput=fill;
window.addEventListener('pageshow',fill);
fill();
const net=navigator.connection;
if(document.body.dataset.mode==='public'&&rows.length&&!net?.saveData&&!/2g|3g/.test(net?.effectiveType||'')){
let started=false;
function warm(){
if(started||document.hidden||!navigator.onLine)return;
started=true;
const reader=$('meta[name=reader]')?.content;
for(const [url,kind] of [[rows[0].href.split('#')[0],'document'],[reader,'script']]){
if(!url)continue;
const hint=document.createElement('link');
if(hint.relList?.supports?.('prefetch')){
hint.rel='prefetch';hint.href=url;hint.as=kind;document.head.append(hint)
}else{
fetch(url,{priority:'low',credentials:'same-origin'}).then(r=>r.arrayBuffer()).catch(()=>{});
}
}
}
if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:2000});else setTimeout(warm,650);
$('#stocks').addEventListener('focusin',warm,{once:true});
}
$('#stocks').addEventListener('click',e=>{
const el=e.target.closest('a');if(!el||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
try{
sessionStorage.setItem('songyan.fromList',JSON.stringify({page:el.pathname+el.search,from:location.href,at:Date.now()}));
history.replaceState({songyan:true,only,local,column,dir,filter:search.value,top:scrollY},'');
}catch{}
});
const restore=history.state;
if(restore?.songyan){
if($('#ai')&&restore.local)mode(true);
if([4,5,6,7,9].includes(restore.column)){column=restore.column;dir=restore.dir===1?1:-1;sort()}
only=!!restore.only;filter.setAttribute('aria-pressed',String(only));search.value=restore.filter||'';fill();
if(restore.top>0)requestAnimationFrame(()=>window.scrollTo(0,restore.top))
}
}
if(document.body.matches('.day,.week')){
const sectorData=JSON.parse($('#firstData')?.textContent||'[]');
if(sectorData.length){
let down=false,show=false;
const limit=Math.max(.01,...sectorData.map(v=>Math.abs(v[1])));
function sectors(){
const html=document.createDocumentFragment();
const sorted=sectorData.slice().sort((a,b)=>(down?1:-1)*(a[1]-b[1]));
for(const [name,pct,n] of show?sorted:sorted.slice(0,8)){
const row=document.createElement('div');
row.className='item '+(pct>0?'rise':pct<0?'fall':'even');
const title=document.createElement('span');title.textContent=name+' ';
const sub=document.createElement('small');sub.textContent='('+n+')';title.append(sub);
const bar=document.createElement('i');bar.style.width=Math.max(.4,Math.abs(pct)*100/limit)+'%';
const value=document.createElement('b');value.textContent=(pct>0?'+':'')+pct.toFixed(2)+'%';
row.append(title,bar,value);html.append(row);
}
$('#sectors').replaceChildren(html);
$('#best').setAttribute('aria-pressed',String(!down));$('#worst').setAttribute('aria-pressed',String(down));
$('#more').hidden=sorted.length<=8;$('#more').textContent=show?'收起行业':'全部 '+sorted.length+' 个行业';
$('#more').setAttribute('aria-expanded',String(show));
}
$('#best').onclick=()=>{down=false;sectors()};
$('#worst').onclick=()=>{down=true;sectors()};
$('#more').onclick=()=>{show=!show;sectors();if(!show)$('#best').scrollIntoView({block:'center'})};
sectors()
}
}
finish()
})();