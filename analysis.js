'use strict';
(function({$,all,store,faves,finish}){
function glideTabs(){
const tabs=$('#tabs');if(!tabs)return;
const bar=document.createElement('i');bar.id='cursorBar';tabs.append(bar);
let target=0,current=0,width=0,toWidth=0,velocity=0,vw=0,frame,then=0;
const duration=.38,bounce=.08,k=2*Math.PI*1.42/duration;
function tick(t){
const step=Math.min(.022,Math.max(.001,(t-then)/1000));then=t;
const stepV=(v,delta)=>v+step*(delta*k*k-2*k*(1-2.5*bounce)*v);
velocity=stepV(velocity,target-current);vw=stepV(vw,toWidth-width);
current+=step*velocity;width+=step*vw;
const done=Math.abs(current-target)+Math.abs(width-toWidth)+Math.abs(velocity)*.02<.2;
if(done){current=target;width=toWidth;velocity=vw=0}
bar.style.transform='translate3d('+current+'px,0,0) scaleX('+width+')';
if(!done)frame=requestAnimationFrame(tick)
}
function update(snap){
const b=tabs.querySelector('[aria-selected=true]');if(!b)return;
target=b.offsetLeft;toWidth=b.offsetWidth;
if(snap||matchMedia('(prefers-reduced-motion:reduce)').matches){current=target;width=toWidth;vw=velocity=0}
cancelAnimationFrame(frame);then=performance.now();tick(then);
}
new MutationObserver(()=>update(false)).observe(tabs,{subtree:true,attributes:true,attributeFilter:['aria-selected']});
if(window.ResizeObserver)new ResizeObserver(()=>update(true)).observe(tabs);
update(true)
}
function unpack(book,p){
const bars=[],s=p.scale,flat=p.bars;
let c=0;
for(let i=0;i<flat.length;i+=6){
const o=c+flat[i+1];c=o+flat[i+4];
bars.push({d:book.dates[flat[i]],o:o/s,h:(o+flat[i+2])/s,l:(o+flat[i+3])/s,c:c/s,v:flat[i+5]});
}
return bars;
}
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const gap=(v,b)=>finite(v)&&finite(b)&&b>0?100*(v/b-1):null;
function ma(a,n){
return a.map((v,i)=>i<n-1?null:avg(a.slice(i+1-n,i+1)));
}
function ema(a,n){
const k=2/(n+1);let x;
return a.map(v=>x=x===undefined?v:x+k*(v-x));
}
function wilder(a,n){
let x=null;
return a.map((v,i)=>{
if(i+1<n)return null;
x=i+1===n?avg(a.slice(0,n)):((n-1)*x+v)/n;
return x;
});
}
function studySeries(bars){
const c=bars.map(b=>b.c),vol=bars.map(b=>b.v);
const m5=ma(c,5),m10=ma(c,10),m20=ma(c,20),mvol=ma(vol,5);
const sd=c.map((_,i)=>i<19?null:Math.sqrt(avg(c.slice(i-19,i+1).map(v=>(v-m20[i])**2))));
const upper=sd.map((z,i)=>z===null?null:m20[i]+2*z);
const lower=sd.map((z,i)=>z===null?null:m20[i]-2*z);
const slow=ema(c,26),dif=ema(c,12).map((v,i)=>v-slow[i]),dea=ema(dif,9);
const hist=dif.map((v,i)=>2*(v-dea[i]));
const change=c.slice(1).map((v,i)=>v-c[i]);
const gains=wilder(change.map(x=>Math.max(x,0)),14);
const losses=wilder(change.map(x=>Math.max(-x,0)),14);
const rsi=[null,...gains.map((v,i)=>v===null||v+losses[i]===0?null:100*v/(v+losses[i]))];
const ranges=bars.slice(1).map((b,i)=>Math.max(b.h-b.l,Math.abs(b.h-c[i]),Math.abs(b.l-c[i])));
const atr=[null,...wilder(ranges,14)];
return {c,vol,m5,m10,m20,mvol,upper,lower,dif,dea,hist,rsi,atr};
}
function drawdown(closes){
let top=-Infinity,low=0;
for(const c of closes){top=Math.max(top,c);low=Math.min(low,gap(c,top))}
return low;
}
function extremes(bars){
return [Math.min(...bars.map(b=>b.l)),Math.max(...bars.map(b=>b.h))];
}
const measuresCache=new WeakMap();
function measures(book,p){
const saved=measuresCache.get(p);
if(saved?.book===book)return saved.m;
const m=calculateMeasures(book,p);
measuresCache.set(p,{book,m});return m;
}
function calculateMeasures(book,p){
const bars=unpack(book,p),closed=book.slot==='15:00';
if(bars.length<21||bars.at(-1)?.d!==book.date)return null;
if(bars.some((b,i)=>!b.d||i>0&&bars[i-1].d>=b.d||![b.o,b.h,b.l,b.c,b.v].every(finite)||b.l<=0||b.v<0||b.l>Math.min(b.o,b.c)||b.h<Math.max(b.o,b.c)))return null;
const lines=studySeries(bars),{c,m5,m10,m20,vol}=lines;
const px=c.at(-1),last=bars.at(-1),prev=c.at(-2);
const [low,high]=extremes(bars.slice(-21,-1)),[bottom,top]=extremes(bars.slice(-20));
const full=closed?bars:bars.slice(0,-1),endVol=full.at(-1).v;
const baseVol=avg(full.slice(-6,-1).map(b=>b.v));
const r5=gap(px,c.at(-6)),r20=gap(px,c.at(-21));
const sma=m20.at(-1),short=m5.at(-1);
const maSlope=gap(sma,m20.at(-6));
const trend=px>short&&short>m10.at(-1)&&m10.at(-1)>sma?'多头排列':px<short&&short<m10.at(-1)&&m10.at(-1)<sma?'空头排列':'均线交错';
const fullCloses=full.map(b=>b.c),returns=fullCloses.slice(-21).slice(1).map((v,i)=>gap(v,fullCloses.slice(-21)[i]));
const days=returns.length,mean=avg(returns);
const sigma=days===20?Math.sqrt(returns.reduce((acc,r)=>acc+(r-mean)**2,0)/(days-1)):p.volatility;
const comp=(p.comparison||'').match(/^(候选池|.+?组)其余\s*(\d+)\s*只平均([+-]?\d+\.?\d*)%/);
let peer=null;
if(comp&&[p.sector+'组','候选池'].includes(comp[1])){
const raw=p.comparison.match(/本股(领先|落后)\s*([\d.]+)/);
peer={kind:comp[1]==='候选池'?'候选池':'同行',count:+comp[2],pct:+comp[3],gap:raw?(raw[1]==='领先'?1:-1)*Number(raw[2]):p.comparison.includes('接近')?0:p.pct-Number(comp[3])};
}
const highDelta=gap(px,high),lowDelta=gap(px,low);
const highTouch=last.h>=high;
const tr=lines.atr.at(closed?-1:-2);
const range=100*(last.h-last.l)/prev;
const pace=100*(px-last.o)/last.o;
const bias=gap(px,sma),dd=drawdown(c.slice(-20));
const lastRatio=baseVol>0?endVol/baseVol:null;
const ret10=gap(px,c.at(-11));
const position=top===bottom?null:100*(px-bottom)/(top-bottom);
const shade=last.h===last.l?null:100*(px-last.l)/(last.h-last.l);
const rangeReturn=n=>gap(px,c.at(-n-1));
const volume5=avg(vol.slice(-6,-1));
return {bars,closed,lines,px,last,prev,low,high,top,bottom,r5,r20,ret10,sma,short,maSlope,trend,sigma,
best:Math.max(...returns),worst:Math.min(...returns),upDays:returns.filter(d=>d>0).length,days,
peer,highDelta,lowDelta,highTouch,tr,range,pace,bias,dd,lastRatio,position,shade,rangeReturn,volume5,
rangeDate:full.at(-1).d,baseVol,endVol,rsi:lines.rsi.at(-1),macd:lines.hist.at(-1)};
}
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fixed=(n,k=2)=>finite(n)?(Math.abs(n)<.5*10**-k?0:n).toFixed(k):'—';
const add=(n,k=2)=>finite(n)?(n>=.5*10**-k?'+':'')+fixed(n,k):'—';
const percent=(n,k=2)=>finite(n)?add(n,k)+'%':'—';
const plainPct=n=>finite(n)?fixed(n)+'%':'—';
const tone=n=>n>0?'rise':n<0?'fall':'even';
const money=n=>finite(n)?(n>=1e8?fixed(n/1e8)+' 亿':fixed(n/1e4)+' 万'):'—';
const lots=n=>finite(n)?(n>=1e8?fixed(n/1e8)+' 亿股':fixed(n/1e4)+' 万股'):'—';
const commas=n=>finite(n)?n.toLocaleString('zh-CN'):'—';
const last=a=>a[a.length-1];
const timeString=s=>E((s||'').slice(0,19).replace('T',' '));
const numColor=(s,n)=>'<b class="'+tone(n)+'">'+s+'</b>';
const change=n=>numColor(percent(n),n);
const chip=(title,value)=>'<div><dt>'+title+'</dt><dd>'+value+'</dd></div>';
const facts=(pairs,cls='')=>'<dl class="facts '+cls+'">'+pairs.map(x=>chip(...x)).join('')+'</dl>';
const para=(title,html,cls='')=>'<section class="para '+cls+'"><h3>'+title+'</h3><p>'+html+'</p></section>';
const details=(t,html,open=false)=>'<details'+(open?' open':'')+'><summary>'+t+'</summary><div>'+html+'</div></details>';
const note=t=>'<p class="fine">'+t+'</p>';
const list=arr=>'<ul class="points">'+arr.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
const table=(titles,rows)=>'<div class="tableBox"><table><thead><tr>'+titles.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(item=>'<td>'+item+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const hasReport=p=>!!p.finance?.['报告期'];
const bank=p=>/银行|证券|保险|多元金融/.test(p.sector||'');
const moduleNote='股价为元，红涨绿跌。';
function periodLabel(fin){
const t=fin?.['报告期']||'';
return E(t.slice(0,4))+({'03':' 年一季度','06':' 年上半年','09':' 年前三季度','12':' 年全年'}[t.slice(5,7)]||' 年截至 '+E(t.slice(5)));
}
function trend(m){
if(!m)return '日线资料不足';
if(m.px>m.high)return '越过前 20 日高点';
if(m.px<m.low)return '跌破前 20 日低点';
if(m.highTouch&&m.px<m.high)return '冲高后回到区间';
if(m.px===m.high)return '触及前 20 日高点';
if(m.px===m.low)return '回到前 20 日低点';
if(m.px>m.sma&&m.r5<0)return '回落至均线上方';
if(m.px<m.sma&&m.r5>0)return '反弹仍在均线下方';
if(m.px>m.sma&&m.trend==='多头排列')return '短中期均线多头排列';
if(m.px<m.sma&&m.trend==='空头排列')return '短中期均线空头排列';
return m.px>m.sma?'位于 20 日线上方':m.px<m.sma?'位于 20 日线下方':'贴近 20 日线';
}
function peerClaim(m,compact=false){
const a=m.peer;
if(!a)return '本轮缺少可比样本。';
const lead=Math.abs(a.gap)<.005?'与'+a.kind+'均值持平':(a.gap>0?'领先':'落后')+a.kind+' '+fixed(Math.abs(a.gap))+' 个百分点';
return (compact?'':a.kind+'另 '+a.count+' 只平均'+percent(a.pct)+'，本股')+lead+'。';
}
function priceStory(m){
let v;
const lead=m.closed?'收盘价':'快照价';
if(m.px>m.high)v=lead+'高于前 20 日高点 '+fixed(m.high)+' 元约 '+plainPct(m.highDelta);
else if(m.px<m.low)v=lead+'低于前 20 日低点 '+fixed(m.low)+' 元约 '+plainPct(-m.lowDelta);
else if(m.highTouch)v='盘中最高 '+fixed(m.last.h)+' 元，'+lead+'未超过前高 '+fixed(m.high)+' 元';
else v=lead+'相对 20 日均线的偏离为 '+percent(m.bias)+'，距离前高还差 '+plainPct(gap(m.high,m.px));
return v+'。'+(m.closed?(finite(m.lastRatio)?'全天成交量为此前 5 日均量的 '+fixed(m.lastRatio)+' 倍。':'未取得有效的成交量基准。'):'当日成交量尚未完整，收盘后再核实量能。');
}
function financeLens(p){
if(!hasReport(p))return '本轮未取得截止时点前的可用报表，不能据此判断盈利质量。';
const f=p.finance,profit=f['累计归母净利(亿)'],growth=f['净利同比%'],rev=f['营收同比%'],cash=f['每股经营现金流(元)'];
let summary=periodLabel(f)+'，';
if(finite(profit)&&profit<0)summary+='归母净亏损 '+fixed(-profit)+' 亿元'+(finite(rev)?'，营收同比 '+percent(rev):'')+'。盈利仍为负，不能只看增速。';
else if(finite(profit)&&profit===0)summary+='归母净利润按披露精度接近零，增速容易受基数影响。';
else if(finite(profit)&&finite(rev)&&finite(growth)){
const d=growth-rev;
summary+='营收同比 '+percent(rev)+'，归母净利润同比 '+percent(growth)+'。';
if(profit>0&&growth>=100)summary+='利润增幅较大，应核对去年同期基数和非经常性损益。';
else if(growth<0&&rev>0)summary+='收入增长但利润下降，需核对成本与费用变化。';
else if(rev<0&&growth>0)summary+='收入下降但利润上升，需核实利润改善是否可持续。';
else if(Math.abs(d)>=1)summary+='利润增速'+(d>0?'高于':'低于')+'营收增速 '+fixed(Math.abs(d))+' 个百分点。';
else summary+='两项同比变化接近。';
}else summary+=finite(profit)?'归母净利润 '+fixed(profit)+' 亿元。同比口径不完整。':'盈利数据不完整，不据此推断趋势。';
if(bank(p))summary+=/银行/.test(p.sector)?'银行股还需核查净息差、不良率和拨备覆盖率。':'金融行业需另核实资本与风险指标。';
else if(finite(cash)&&cash<0)summary+='每股经营现金流为 '+fixed(cash)+' 元，需核对回款和营运资金占用。';
else if(finite(cash)&&finite(profit)&&profit>0&&cash>0)summary+='归母净利与经营现金流均为正，现金转化程度仍需查原表。';
return summary;
}
function tension(p,m){
const f=p.finance||{},profit=f['累计归母净利(亿)'],cfo=f['每股经营现金流(元)'];
const tests=[
[profit<0&&m.r20>0,'盈利与价格分化','20 日涨幅为 '+plainPct(m.r20)+'，但'+periodLabel(f)+'归母净亏损 '+fixed(-profit)+' 亿元，价格走强缺少同期盈利支持。'],
[m.px>m.high&&m.closed&&finite(m.lastRatio)&&m.lastRatio<1,'突破缺少量能配合','收盘超过前高，但成交量仅为此前 5 日均量的 '+fixed(m.lastRatio)+' 倍。'],
[m.highTouch&&m.px<m.high,'冲高未能守住前高','日内触及 '+fixed(m.last.h)+' 元，最新价已回到 '+fixed(m.high)+' 元之下。'],
[m.r20>0&&m.r5<0,'中期上涨，短期回落','近 20 日 '+percent(m.r20)+'，近 5 日 '+percent(m.r5)+'，短期方向已经不同。'],
[m.r20<0&&m.r5>0,'短期反弹，中期仍弱','近 5 日 '+percent(m.r5)+' 尚未改变 20 日 '+percent(m.r20)+' 的表现。'],
[!bank(p)&&profit>0&&cfo<0,'利润尚未带来正现金流',periodLabel(f)+'归母净利 '+fixed(profit)+' 亿元，但每股经营现金流为 '+fixed(cfo)+' 元，需核对回款。'],
[m.peer?.gap>0&&p.pct<0,'相对抗跌，绝对收益仍负','领先'+m.peer?.kind+'并不意味着股价上涨，本轮仍较昨收下跌 '+plainPct(-p.pct)+'。'],
[m.peer?.gap<0&&p.pct>0,'价格上涨，但跑输对照组','本股上涨 '+plainPct(p.pct)+'，低于'+m.peer?.kind+'均值 '+fixed(-(m.peer?.gap||0))+' 个百分点。'],
[m.bias>=5,'价格偏离均线','最新价比 20 日均线高 '+plainPct(m.bias)+'。若回到当前均线，较现价的变化为 '+percent(gap(m.sma,m.px))+'。'],
[m.sma>m.px,'均线尚未收复','当前距 20 日线 '+fixed(m.sma)+' 元还需上涨 '+plainPct(gap(m.sma,m.px))+'。'],
[m.closed&&finite(m.lastRatio)&&m.lastRatio<.8,'量能偏弱','全天量较此前 5 日均量少 '+plainPct(100*(1-m.lastRatio))+'。需看后续成交能否恢复。'],
[p.similar?.median<0,'相似走势的中位数为负','此前 '+(p.similar?.count||0)+' 个相似样本随后 5 日的涨跌中位数为 '+percent(p.similar?.median)+'，小样本只能作为反例。'],
[true,'日内波动仍需留意','日内振幅 '+plainPct(m.range)+'，最新价较日内高点 '+percent(gap(m.px,m.last.h))+'。近 20 日最大回撤 '+percent(m.dd)+'。']
];
return tests.find(x=>x[0]).slice(1);
}
function conditions(m){
const above=m.px>m.high,below=m.px<m.sma;
const test=below?m.sma:m.high;
const fail=above?m.high:below?m.low:m.sma;
const when=m.closed?'下一个交易日收盘':'本日收盘';
const watch='能否收在'+(below?'本轮 20 日线':'前高')+'上方';
const testText=above?'若'+when+'仍高于 '+fixed(test)+' 元，突破得到一次延续确认。':
when+'核对'+watch+'，参考值为 '+fixed(test)+' 元。';
const failure=above?'收盘回到 '+fixed(fail)+' 元或以下，突破未能保持。':
(m.px<fail?'收盘仍低于前低 ':'若收盘跌破'+(below?'前低 ':'本轮 20 日线 '))+fixed(fail)+' 元，原有支撑假设需要重估。';
const volume=m.closed?'本轮量为 '+lots(m.endVol)+'，下次可与最近五个完整交易日均量 '+lots(avg(m.lines.vol.slice(-5)))+' 对照。':
'本日累计 '+lots(m.last.v)+'。收盘后再与此前五日均量 '+lots(m.volume5)+' 比较。';
return [testText,failure,volume];
}
function keyLevels(m){
const items=[['此前 20 日高',m.high],['5 日均价',m.short],['20 日均价',m.sma],['此前 20 日低',m.low]];
return '<div class="levels"><div><span>价格参照</span><span>元</span><span>距现价</span></div>'+
items.map(([label,v])=>'<div><span>'+label+'</span><b>'+fixed(v)+'</b>'+numColor(percent(gap(v,m.px)),v-m.px)+'</div>').join('')+'</div>';
}
function briefing(p,m,book){
if(!m)return '<h2>日线数据不足</h2>'+note('本轮缺少可验证的日线，未推算技术指标。');
const [title,risk]=tension(p,m);
const group=book?.relative?.groups?.[p.code];
const position=group?'涨跌幅在行业样本中排第 '+group[3]+' / '+group[0]+'。':'';
return '<div class="kicker">行情解读<span>本地测算</span></div><h2>'+trend(m)+'</h2>'+
'<p>'+priceStory(m)+(m.peer?peerClaim(m,true):'')+position+'</p><p class="contrary"><b>'+title+'</b>'+risk+'</p>'+keyLevels(m);
}
function attention(p){
const r=p.review;
if(!r)return '';
const notes=[];
const raw=[r.analysis,r.finance,r.risk,r.watch].join(' ');
if(/回撤.{0,10}(?:同业|行业|同行)|(?:同行|同业|行业).{0,6}回撤/.test(raw))notes.push('只有同行涨跌幅，没有同行回撤统计，不能确认回撤高低。');
if(/(?:Q[234]|[二三四]季度)/i.test(r.finance||'')&&hasReport(p)&&!/累计|上半年|前三季/.test(r.finance))notes.push('可核对的报表为'+periodLabel(p.finance)+'累计数据，不能用来判断单季增速。');
if(/(?:成交额.{0,16}(?:偏小|偏低)|流动性.{0,5}(?:不足|偏薄|较差|差|一般|充裕))/.test(raw))notes.push('成交额只能反映成交规模。未提供买卖价差或盘口深度，流动性强弱仍待核实。');
if(/息差|不良率|拨备|订单|政策|运价|煤价|油价|金价|涨价|供需|价格周期|需求变化|库存|估值|主力|资金流入|资金流出|获利盘|资金面|换手率|PE\b|市盈率|负债率|业绩预告/i.test(raw))notes.push('模型提到的行业变化、估值或资金因素需另查原始资料。');
if(/增收不增利/.test(raw)&&p.finance?.['净利同比%']>0)notes.push('报表显示归母净利润仍增长，请以财报中的具体增速为准。');
if(/现金流.{0,10}(匹配|覆盖)|利润.{0,6}现金流.{0,5}(匹配|充裕)/.test(raw))notes.push('每股经营现金流和归母净利润的单位不同，难以据此验证现金转化率。');
return notes.length?'<div class="verify"><b>需要核实</b> '+notes.join('')+'</div>':'';
}
function factors(p,book){
const j=book.judge||{},r=p.review;
if(!r||j.weights?.length!==5||j.dimensions?.length!==5)return {};
const dims=j.dimensions.map((name,i)=>{
const score=r.scores[i],w=j.weights[i];
const rest=book.picks.filter(a=>a.code!==p.code&&finite(a.review?.scores?.[i])).map(a=>a.review.scores[i]);
const peers=avg(rest),delta=peers==null?null:(score-peers)*w/100;
return {name:E(name),score,w,delta,peers};
});
const sorted=dims.filter(i=>finite(i.delta)).sort((a,b)=>b.delta-a.delta),first=sorted[0],weak=last(sorted);
return {dims,first,weak};
}
function crosscheck(p,book){
const {first,weak}=factors(p,book);
if(!first||!p.localRank||!p.rank)return '';
const d=p.localRank-p.rank;
const result=d===0?'两种方法在本轮给出了相同的名次。':'在相同的 20 只中，AI 排名比本地'+(d>0?'靠前':'靠后')+' '+Math.abs(d)+' 位。';
const advantage=first.delta>=.005?first.name+'比其余 19 只均分高 '+fixed(first.score-first.peers)+' 分，加权后多 '+fixed(first.delta)+' 分。':'';
const risk=weak.delta<=-.005?weak.name+'的加权分低于其余 19 只均值 '+fixed(-weak.delta)+' 分。':'';
return '<section class="modelReview"><h3>两种排名怎么读</h3><div class="dual">'+
'<span>AI 排名 <b>'+p.rank+'</b> / 20</span><span>本地排名 <b>'+p.localRank+'</b> / 20</span></div>'+
'<p>'+result+advantage+risk+'</p>'+note('本地按量价等因素排序。以上分项差异只解释 AI 分与本轮均分的差距，不能单独解释名次变化。')+'</section>';
}
function horizon(m){
if(!m||m.bars.length<21)return '';
const series=m.lines.c.slice(0,m.closed?undefined:-1),limit=series.length;
const rows=[5,10,20,40].filter(n=>n<limit).map(n=>{
const values=series.slice(-n-1);
const gains=values.slice(1).filter((c,i)=>c>values[i]).length;
return [n+' 日',change(gap(last(values),values[0])),gains+' / '+n,change(drawdown(values))];
});
if(!rows.length)return '';
return '<div class="para"><h3>不同持有期的历史表现</h3>'+
table(['区间','涨跌幅','上涨天数','最大回撤'],rows)+note('各区间截至 '+E(m.rangeDate)+' 收盘。用区间起点到终点的收盘价计算，回撤含起点。'+(m.closed?'':'盘中未收盘的部分不参与这组比较。'))+'</div>';
}
function entryProof(p,book){
const q=p.lowCheck,t=book.selection;
if(!q||!t)return '';
const board=p.code.startsWith('60')?'沪市主板':p.code.startsWith('30')?'创业板':'深市主板';
const extra=q.low===q.prior?'最低价与此前低点持平，没有跌破。':'最低价高于此前低点 '+fixed(q.low-q.prior)+' 元。';
return '<section class="para lowProof"><h3>入选条件核对</h3><p>'+board+'，'+E(q.ipo)+' 上市，上市年限在十年以内。</p>'+
table(['低价对照','日期','价格 / 元'],[['近半年最低',E(q.lowDate),fixed(q.low)],['此前低点',E(q.priorDate),fixed(q.prior)]])+
'<p>'+extra+'近半年未创上市以来新低。</p>'+note('检查 '+E(t.fromDate)+' 至 '+E(book.date)+' 的 '+t.days+' 个交易日，按不复权实际最低价比较，含本轮盘中低点。除权分红会影响价格。')+'</section>';
}
function reviewTab(p,m,book){
const r=p.review,ai=!!r;
const [test,fail,volume]=m?conditions(m):[E(p.watch),'核实日线后再评估。',''];
const local=para('入选依据',E(p.summary)+' '+E(p.comparison))+list((p.reasons||[]).map(E));
const source=ai?'<div class="kicker">'+E(book.judge.label||'DeepSeek')+'<span>模型判断 · 未来 1 至 5 个交易日</span></div>':'<div class="kicker">本地量价模型<span>'+(book.selection?.transition?'收盘后按新条件重筛':'本轮无完整 AI 详评')+'</span></div>';
let analysis=ai?para('入选逻辑',E(r.analysis))+para('经营与事件',E(r.finance))+para('主要风险',E(r.risk),'risk')+para('观察重点',E(r.watch))+attention(p):local+para('主要风险',(p.risks||[]).map(E).join(' '),'risk');
if(p.alertReason)analysis='<div class="alertIn"><b>异动补选</b> '+E(p.alertReason)+'</div>'+analysis;
const conditionsHTML='<div class="kicker">验证条件<span>基于本轮行情测算</span></div>'+
para('价格确认',test)+para('哪些变化会削弱判断',fail,'risk')+(volume?para('量能复核',volume):'')+
note('参考价取自当前快照，仅用于复核。均线会随新数据变化。');
const extra=ai?details('本地模型的依据与风险',local+list((p.risks||[]).map(E))+para('后续观察',E(p.watch))):'';
return '<div class="divide"><section>'+source+analysis+entryProof(p,book)+note(ai?'以上为模型观点。行业事件、消息成因及未来走势需要另行核实。':'本地排名使用量价样本，财务资料仅作核对。')+'</section><section>'+conditionsHTML+(ai?crosscheck(p,book)+para('核对经营数据',financeLens(p))+tracking(p,book):(hasReport(p)?para('核对经营数据',financeLens(p)):''))+'</section></div>'+extra;
}
function volumeCheck(p,m,book){
if(m.closed)return '';
if(book.slot==='09:30')return note('开盘不同时刻的成交量差异较大。09:30 仅看实际成交量，暂不计算同期倍数。');
const samples=book.relative?.pace?.[p.code];
if(!samples)return '';
const [n,mean]=samples;
if(n<3||!finite(mean)||mean<=0)return note('前 5 个交易日仅有 '+n+' 天的同轮成交量可比。至少需要 3 天，暂不计算同期倍数。');
const ratio=m.last.v/mean;
return '<section class="para volumeCheck"><h3>同一时段的成交量</h3><p>今日累计量'+(ratio<.005?'不足':'为')+'此前 '+n+' 天同轮均量的 <b>'+(ratio<.005?'0.01':fixed(ratio))+' 倍</b>。</p>'+
facts([['本轮累计',lots(m.last.v)],['同期均量',lots(mean)],['较均量',change(100*(ratio-1))]])+
note('取前 5 个交易日中有有效记录的 '+n+' 天。与本次报价时刻相差最多 90 秒。仅比较成交量，无法判断资金进出。')+'</section>';
}
function sectorTable(p,m,book){
const values=book.relative?.groups?.[p.code];
if(!values)return note('缺少足够的同组样本或存档，未计算行业名次。');
const [count,up,flat,today,base,r5,b5,r20,b20]=values;
const down=count-1-up-flat;
const label='本轮'+E(p.sector)+'有 '+count+' 只合格样本。除本股外，'+up+' 只上涨，'+flat+' 只持平，'+down+' 只下跌。';
const rows=[['今日',p.pct,base,today],['近 5 日',p.ret5,b5,r5],['近 20 日',m.r20,b20,r20]];
const numbers=rows.map(([title,v,q,rank])=>[title,change(v),change(q),'<b>'+rank+'</b> / '+count]);
const short=p.ret5-b5,long=m.r20-b20;
const mismatch=short>=.01&&long<=-.01?'近 5 日强于同行中位数，但 20 日仍落后。':short<=-.01&&long>=.01?'近 20 日领先同行中位数，但 5 日已落后。':'';
return '<section class="para peerGroup"><h3>行业里的位置</h3><p>'+label+'</p>'+
table(['涨跌幅','本股','同行中位数','组内排名'],numbers)+(mismatch?'<p>'+mismatch+'</p>':'')+
note('名次含本股，按涨跌幅从高到低排列，保留两位小数后同值并列。中位数不含本股。样本仅限本轮通过本地行情与历史检查的股票。')+'</section>';
}
function priceTab(p,m,book){
if(!m)return note('当前日线资料不足。');
const {lines:l,peer}=m;
const volume=finite(m.lastRatio)?(m.closed?'全天成交量':'上个完整交易日成交量')+'为此前 5 日均量的 '+fixed(m.lastRatio)+' 倍。':'没有完整的量能基准。';
const quote=para('价格与量能','近 5 日 '+percent(m.r5)+'，近 20 日 '+percent(m.r20)+'。20 日均价较 5 个交易日前 '+percent(m.maSlope)+'，'+m.trend+'。'+volume+(m.closed?'':'本日为未收盘快照，最后一根日线仍会变化。'));
const metrics=facts([['近 5 日',change(m.r5)],['近 10 日',change(m.ret10)],['近 20 日',change(m.r20)],['均线偏离',change(m.bias)],['区间位置',plainPct(m.position)],['振幅',plainPct(m.range)]]);
const relative=[...(peer?[[peer.kind+'均值',change(peer.pct),numColor(add(peer.gap),peer.gap)]]:[]),
...(book.indices||[]).filter(i=>finite(i.pct)).map(i=>[E(i.name),change(i.pct),numColor(add(p.pct-i.pct),p.pct-i.pct)])];
const rel=para('与市场相比',peer?peerClaim(m):E(p.comparison||'缺少同行对照数据。'))+
(relative.length?table(['对照','本轮涨跌','领先幅度'],relative)+note('领先幅度为本股涨跌幅减去对照涨跌幅，单位为百分点。同行为本地合格样本中的同行，已剔除本股。差异可能受四舍五入影响。'):'');
const sig=m.macd>0?'DIF 高于 DEA':m.macd<0?'DIF 低于 DEA':'两线重合';
const slope=last(l.hist)>l.hist.at(-2)?'柱值增加':last(l.hist)<l.hist.at(-2)?'柱值降低':'柱值持平';
const rsiText=!finite(m.rsi)?'无有效数值':m.rsi>=70?'高于或等于 70，短期上涨相对集中':m.rsi<=30?'低于或等于 30，短期下跌相对集中':m.rsi>50?'高于 50，平滑平均涨幅大于平均跌幅':m.rsi<50?'低于 50，平滑平均跌幅大于平均涨幅':'涨跌强度接近';
const technical=para('动量与波动','MACD 的 '+sig+'，较前一日'+slope+'。RSI 为 '+fixed(m.rsi)+'，'+rsiText+'。指标可能长时间处在极端区间，不能单独判断反转。')+
facts([['DIF',fixed(last(l.dif),3)],['DEA',fixed(last(l.dea),3)],['MACD 柱',fixed(m.macd,3)],['布林上轨',fixed(last(l.upper))],['布林中轨',fixed(m.sma)],['布林下轨',fixed(last(l.lower))]])+
para('回撤与日内波动','最近 20 个价格点的最大回撤为 '+percent(m.dd)+'。最近 '+m.days+' 个完整交易日有 '+m.upDays+' 天上涨，最弱一天 '+percent(m.worst)+'，最强一天 '+percent(m.best)+'。')+
facts([['日波动率',plainPct(m.sigma)],['ATR 14',fixed(m.tr)+' 元'],['距日内高点',change(gap(m.px,m.last.h))]])+note('波动率和 ATR 截至 '+E(m.rangeDate)+' 的完整日线。回撤、区间位置和均线含本轮快照。');
const a=p.similar;
const hist=a?para('历史相似走势','截至 '+E(a.date)+'，按价格、量能、波动和区间位置匹配到 '+a.count+' 组历史样本。与本次最接近的是 '+E(a.first)+'。')+
facts([['随后 5 日中位数',change(a.median)],['最低',change(a.low)],['最高',change(a.high)]])+note('各组随后 5 个交易日互不重叠。样本有限，区间不能用作未来涨跌预测。'):note('没有足够的可比历史样本。');
return '<div class="divide"><section>'+quote+metrics+volumeCheck(p,m,book)+sectorTable(p,m,book)+rel+horizon(m)+'</section><section>'+technical+hist+'</section></div>'+
details('技术指标的计算口径',list(['MA 为最近 5、10、20 个交易日的收盘价算术平均。布林线上下轨取 20 日均值加减 2 倍总体标准差。','区间位置为本轮价格在含今日的 20 日最低价与最高价之间的位置。日内振幅为最高价与最低价之差除以前收。','MACD 使用 12、26 日指数均线之差作为 DIF，取其 9 日指数均线为 DEA。柱高为两者差值的 2 倍。首根以首个收盘价初始化。','RSI 与 ATR 使用 14 日 Wilder 平滑。RSI 比较涨跌强度，ATR 反映含跳空的真实波幅。日波动率取完整 20 个日涨跌幅的样本标准差。','历史仅取当前页面可用的 '+m.bars.length+' 根日线，初始值、行情时间或复权口径不同会使指标与券商软件存在差异。']));
}
function financeTab(p,m,book){
const f=p.finance||{},news=p.news||[];
let metrics='',bridge='';
if(hasReport(p)){
const keys=[['累计营收(亿)','营业收入','亿元'],['营收同比%','营收同比','%'],['累计归母净利(亿)','归母净利润','亿元'],['净利同比%','归母净利同比','%'],['加权ROE%','加权 ROE','%'],['毛利率%','毛利率','%'],['每股经营现金流(元)','每股经营现金流','元']];
const rev=f['累计营收(亿)'],profit=f['累计归母净利(亿)'];
if(!bank(p)&&finite(rev)&&finite(profit)&&rev>0&&profit!==0){
const portion=100*profit/rev;
bridge=para('把收入和利润放在一起看', '按公布的累计金额折算，每 100 元营业收入对应约 '+fixed(Math.abs(portion))+' 元归母净'+(portion<0?'亏损':'利润')+'。')+note('分子为归属母公司股东的净利润，分母为合并营业收入。这个比值与毛利率、经营现金流的口径不同。');
}
const rows=keys.map(([key,title,unit])=>[title,finite(f[key])?(title.includes('同比')?numColor(percent(f[key]),f[key]):fixed(f[key])+(unit==='%'?'':' ')+unit):'—']);
metrics='<div class="kicker">'+periodLabel(f)+'<span>披露日 '+E(f['披露日']||'未提供')+'</span></div>'+table(['报告指标','数值'],rows)+
note('报告期末 '+E(f['报告期'])+'。营收、净利润与现金流均按年初至报告期末累计，ROE 未年化。缺失项显示为“—”。来源为'+E(f['来源']||'随本轮归档的报表')+'。');
}else metrics='<h3>财务数据缺失</h3>'+note(p.review?'基本面按中性 50 分计入，无可用材料时不推算经营趋势。':'本轮只有量价记录，没有随附财务资料。');
const titles=news.map(t=>{
const d=/^\d{4}-\d\d-\d\d /.test(t);
return '<li>'+(d?'<time>'+E(t.slice(0,10))+'</time>':'')+E(d?t.slice(11):t)+'</li>';
}).join('');
const newsList='<div class="ann"><h3>近期公告'+(news.length?' · '+news.length+' 条':'')+'</h3>'+(news.length?'<ul>'+titles+'</ul>':'<p>'+((p.review||book.selection?.transition)?'本轮未匹配到相关标题。未匹配不表示没有公告。':'本轮没有随附公告资料。')+'</p>')+note('仅显示归档的近 5 个自然日公告标题样本，不含正文。披露意向、获批和落地是不同阶段，需以交易所公告原文为准。')+'</div>';
return '<div class="divide"><section>'+metrics+bridge+'</section><section>'+para('报表里值得核对的变化',financeLens(p))+(p.review?para('DeepSeek 观点',E(p.review.finance))+attention(p):'')+newsList+'</section></div>';
}
function gradeTab(p,m,book){
const j=book.judge||{},r=p.review,model=book.model||{};
let scoring='';
if(r&&j.weights?.length===5&&j.dimensions?.length===5){
const {dims,first,weak}=factors(p,book);
const peers=avg(book.picks.filter(a=>a.code!==p.code&&finite(a.score)).map(a=>a.score));
const sum=dims.reduce((a,d)=>a+d.score*d.w/100,0);
const delta=peers!=null?p.score-peers:null;
const comment='总分 '+fixed(sum)+'，本轮第 '+p.rank+' 名。'+(first?'与其余入选股票的平均分 '+fixed(peers)+' 相差 '+add(delta)+' 分。':'')+(first?.delta>.005?'相对优势最大的是'+first.name+'，贡献 '+add(first.delta)+' 分。':'')+(weak?.delta<-.005?weak.name+'相对偏弱，影响 '+add(weak.delta)+' 分。':'');
scoring=para('DeepSeek 如何打分',comment)+
'<div class="scoreFactors">'+table(['分项','分数','权重','加权分','相对贡献'],dims.map(d=>[d.name+'<i class="factorTrack"><i style="width:'+d.score+'%"></i></i>',d.score,d.w+'%',fixed(d.score*d.w/100),numColor(add(d.delta),d.delta)]))+'</div>'+
note('加权分为单项分数乘以权重。相对贡献为该项与同轮其余 19 只均分之差乘以权重。风险控制分越高，模型认为下行风险越低。分数相同时依次比较风险控制、价格趋势和代码。');
}else scoring=para('当前为本地初选',book.selection?.transition?'本轮收盘后按新条件重筛，未再调用付费模型。后续正常轮次采用 DeepSeek V4 Pro。':'没有通过完整校验的 DeepSeek 详评，本轮仅显示本地模型结果。');
const localScore=finite(p.localScore)?p.localScore:p.score;
const local=para('本地分位怎么看','本地分位 '+fixed(localScore)+(p.marketRank?'，在 '+commas(model.eligible)+' 只合格股票中排第 '+p.marketRank+' 名':'')+(p.localRank?'，在同批 20 只中排第 '+p.localRank+' 名。':'。')+(r?'本地模型侧重量价，AI 还评价财务、事件和风险，两项分数不可直接相减。':'分位反映本轮合格样本中的相对位置。'))+
(p.dimensions?table(['量价因素','分位','合成权重'],['日线模型','低波动','活跃度','当日涨跌'].map((k,i)=>[k,fixed(p.dimensions[i],1),[65,15,10,10][i]+'%'])):'')+
note('合成后会在本轮合格样本内重新排名。'+E(model.validation||'')+'检验仅覆盖日线模型，不能当作 AI 选股业绩。');
let flow=j.plan==='C'?'当日 '+E(j.screenSlot)+' 分批初评 '+commas(j.screened)+' / '+commas(j.screenTotal)+' 只。本轮复筛 '+commas(j.poolSize)+' 只，含 '+commas(j.alerts)+' 只盘中异动补选，最终入榜 '+commas(j.alertFinal)+' 只。最终 20 只单独详评。':E(model.description||'');
if(j.plan==='C'&&p.alertReason)flow+='本股由异动补选进入复筛。'+E(p.alertReason);
const stats=book.market;
const rows=stats?.counts?Object.entries({SH:'沪市',SZ:'深市',BJ:'北交所'}).map(([k,n])=>[n,commas(stats.counts[k]),commas(stats.coverage?.[k]),commas(stats.history?.[k])]):[];
return '<div class="divide"><section>'+scoring+entryProof(p,book)+tracking(p,book,true)+'</section><section>'+local+'</section></div>'+
details('本轮如何筛选 · 样本与局限',para('从行情到本轮名单',(book.selection?'沪深主板和创业板行情 '+commas(book.selection.boards)+' 只，上市十年以内 '+commas(book.selection.age)+' 只，半年数据完整 '+commas(book.selection.complete)+' 只，未创历史新低 '+commas(book.selection.passed)+' 只。本轮合格 '+commas(model.eligible)+' 只。下表为完整行情覆盖。':'')+flow)+(rows.length?table(['市场','名册','有效行情','满 120 根日线'],rows):'')+
para('模型与范围',E(model.name)+'，训练样本 '+commas(model.samples)+' 条。'+E(model.limitations||'')+' 此处的模型范围指本地排序阶段。')+
(j.state==='ready'?note('本轮详评覆盖财报 '+commas(j.financial)+' 只、匹配公告标题 '+commas(j.disclosures)+' 只。详评资料截至 '+timeString(j.cutoff)+'。'):''));
}
function tracking(p,book,open=false){
if(!p.review||!book.trail||!Object.keys(book.trail).length)return '';
const path=Object.keys(book.trail).sort().map(t=>[t,book.trail[t][p.code]]);
const lastPair=last(path),prev=lastPair[1];
const word=prev?('较 '+lastPair[0]+'，价格 '+percent(gap(p.price,prev[2]))+'，评分 '+add(p.score-prev[1])+' 分，'+
(prev[0]===p.rank?'排名持平':'排名'+(prev[0]>p.rank?'上升':'下降')+' '+Math.abs(prev[0]-p.rank)+' 位')+'。'):
(lastPair[0]+' 的 20 只榜单未包含本股，无法比较上轮价格与评分。');
const rows=[...path,[book.slot,[p.rank,p.score,p.price]]].map(([t,a])=>a?[E(t),fixed(a[2]),fixed(a[1]),'第 '+a[0]+' 名']:[E(t),'—','—','未入榜']);
return para('本轮变化',word)+details('查看今日入榜记录',table(['轮次','快照价','AI 分','排名'],rows)+
note('仅比较本机同日、同模型、已归档的详评轮次。缺席时不补价，入榜顺序受其他候选变化影响。'),open);
}
function pairedWindow(a,b,days){
if(!a||!b)return null;
const n=a.bars.length,m=b.bars.length;
if(n<=days||m<=days)return null;
const left=a.bars.slice(-days-1),right=b.bars.slice(-days-1);
if(left.some((bar,i)=>bar.d!==right[i].d))return null;
const make=items=>{
const close=items.map(t=>t.c);
const ret=close.map(c=>gap(c,close[0]));
return {ret,total:last(ret),dd:drawdown(close),up:close.filter((v,i)=>i>0&&v>close[i-1]).length};
};
const x=make(left),y=make(right);
return {days,dates:left.map(t=>t.d),x,y,difference:x.total-y.total};
}
let pinned='',period=20;
function compareTab(p,m,book){
const opts=book.picks.filter(q=>q.code!==p.code);
if(!opts.length)return note('本轮没有其他可对照的股票。');
const colleague=q=>!!p.sector&&p.sector!=='未分类'&&q.sector===p.sector;
const distance=q=>Math.abs(book.picks.indexOf(p)-book.picks.indexOf(q));
const others=opts.slice().sort((a,b)=>Number(colleague(b))-Number(colleague(a))||distance(a)-distance(b));
const chosen=opts.find(q=>q.code===pinned),q=chosen||others[0],b=measures(book,q);
const vs=pairedWindow(m,b,period);
const which=chosen?'手动选择':colleague(q)?'默认对比同行业相近排名':'同榜无同行，选取相邻排名';
const pick=opts.map(o=>'<option value="'+o.code+'" '+(o===q?'selected':'')+'>'+E(o.name)+'　'+o.code+'　'+E(o.sector)+'</option>').join('');
const ids='<div class="matchPick"><h3>'+E(p.name)+'</h3><span>对比</span><label><b>'+E(q.name)+'</b><select id="against" aria-label="选择对照股票">'+pick+'</select></label></div>';
const controls='<div class="matchPeriod" role="group" aria-label="比较区间">'+[5,10,20,40].map(n=>'<button data-span="'+n+'" aria-pressed="'+(n===period)+'">'+n+' 日</button>').join('')+'</div>';
const same=colleague(q);
let plot=note('所选区间的日线日期无法完整对齐，请缩短区间或切换股票。缺失日期不补价。');
const titles=[E(p.name),E(q.name)];
if(vs){
const {x,y,difference:d,dates}=vs;
const more=Math.abs(d)<.005?'基本持平':(d>0?'领先':'落后')+' '+fixed(Math.abs(d))+' 个百分点';
const retreat=Math.abs(x.dd-y.dd)<.005?'两只的最大回撤相近。':(x.dd<y.dd?'本股的最大回撤幅度多 ':'本股的最大回撤幅度少 ')+fixed(Math.abs(x.dd-y.dd))+' 个百分点。';
plot='<p class="matchThesis">从 '+E(dates[0])+' 收盘到本轮，'+titles[0]+' '+percent(x.total)+'，'+titles[1]+' '+percent(y.total)+'。本股区间涨跌幅'+more+'。'+retreat+'</p>'+
'<div class="matchRead"><time></time><span></span><span></span></div>'+
'<svg id="matchPlot" role="slider" tabindex="0" aria-label="两只股票的区间涨跌，左右移动查看日期" aria-valuemin="0" aria-valuemax="'+period+'"></svg>'+
note('横拖或用左右键查看两股相对起点的涨跌幅。'+(m.closed?'':'末点为盘中快照。'))+
table(['同一区间',...titles],[['涨跌幅',change(x.total),change(y.total)],['最大回撤',change(x.dd),change(y.dd)],['上涨天数',x.up+' / '+period,y.up+' / '+period]])+
note('回撤从起点收盘算起，包含 '+(period+1)+' 个价格。'+(period===20?'详评中的 20 日回撤取最近 20 个价格，少算一个起点。':'')+(p.basis==='raw'||q.basis==='raw'?'含不复权日线，除权除息会影响结果。':'')+'只比较本轮入选股票的历史，不能据此推算策略业绩。');
}
const names=book.judge?.dimensions;
const grades=(p.review&&q.review&&names?.length===5)?
table(['AI 分项',...titles],names.map((name,i)=>[E(name),p.review.scores[i],q.review.scores[i]]).concat([['加权总分','<strong>'+fixed(p.score)+'</strong>','<strong>'+fixed(q.score)+'</strong>']])):
note('本轮没有两份完整的 AI 分项。');
const f=p.finance,g=q.finance,ok=hasReport(p)&&hasReport(q)&&f['报告期']===g['报告期'];
const finance=ok?table(['累计指标',...titles],[['营收同比','营收同比%',percent],['归母净利同比','净利同比%',percent],['加权 ROE','加权ROE%',plainPct]].map(([name,key,show])=>[name,show(f[key]),show(g[key])]))+note('同为'+periodLabel(f)+'数据。利润同比要结合基数和盈亏方向解读。'):
note('报告期不同或一方资料不足，暂不并排比较。');
const basic=m&&b?table(['本轮行情',...titles],[['本轮涨跌',change(p.pct),change(q.pct)],['近 5 日',change(m.r5),change(b.r5)],['近 20 日',change(m.r20),change(b.r20)],['20 日波动',plainPct(m.sigma),plainPct(b.sigma)]])+note('波动按最近 20 个完整交易日的日涨跌幅计算。'):'';
return '<div class="divide match"><section>'+ids+note(which+'。'+E(p.sector||'未分类')+' / '+E(q.sector||'未分类')+'。')+controls+plot+'</section><section><h3>分项差在哪</h3>'+grades+
'<h3>行情与基本面</h3>'+basic+finance+(same?'':note('两家公司行业不同，业务模式、利润率及周转方式可能差异较大。'))+'</section></div>';
}
function wireComparison(p,m,book){
const select=$('#against');if(!select)return;
const redraw=control=>{openTab('compare');$(control)?.focus({preventScroll:true})};
select.onchange=()=>{pinned=select.value;redraw('#against')};
for(const btn of all('[data-span]'))btn.onclick=()=>{period=Number(btn.dataset.span);redraw('[data-span="'+period+'"]')};
const chart=$('#matchPlot');if(!chart)return;
const q=book.picks.find(x=>x.code===select.value);
const vs=pairedWindow(m,measures(book,q),period);if(!vs)return;
const {x,y,dates,days}=vs;
const hi=Math.max(0,...x.ret,...y.ret),low=Math.min(0,...x.ret,...y.ret);
const pad=Math.max(.05,(hi-low)*.12),top=hi+pad,bottom=low-pad;
const w=380,h=224,left=58,right=w-9;
const tx=i=>left+(right-left)*i/days,ty=z=>9+(h-39)*(top-z)/(top-bottom);
const path=(vals,cls)=>'<polyline fill="none" class="'+cls+'" points="'+vals.map((v,i)=>fixed(tx(i))+','+fixed(ty(v))).join(' ')+'"/>';
const grid=[top,0,bottom].map(a=>'<path d="M'+left+' '+ty(a)+'H'+right+'"/><text text-anchor="end" x="'+(left-7)+'" y="'+(ty(a)+4)+'">'+fixed(a,1)+'%</text>').join('');
const labels=[0,Math.floor(days/2),days].map((i,j)=>'<text text-anchor="'+['start','middle','end'][j]+'" x="'+tx(i)+'" y="'+(h-7)+'">'+E(dates[i].slice(5).replace('-','/'))+'</text>').join('');
chart.setAttribute('viewBox','0 0 '+w+' '+h);
chart.innerHTML=grid+labels+path(y.ret,'contrast')+path(x.ret,'primary')+
'<line y1="8" y2="'+(h-30)+'"/><circle r="4" class="dotB"/><circle r="3.5" class="dotA"/>';
const readout=$('.matchRead'),line=chart.querySelector('line'),circles=chart.querySelectorAll('circle');
let currentDay=-1;
function mark(day){
const i=Math.max(0,Math.min(days,Math.round(day)));if(i===currentDay)return;
currentDay=i;
line.setAttribute('x1',tx(i));line.setAttribute('x2',tx(i));
[y.ret[i],x.ret[i]].forEach((v,n)=>{circles[n].setAttribute('cx',tx(i));circles[n].setAttribute('cy',ty(v))});
readout.children[0].textContent=dates[i].slice(5).replace('-','/');
readout.children[1].textContent=p.name+' '+percent(x.ret[i]);
readout.children[2].textContent=q.name+' '+percent(y.ret[i]);
chart.setAttribute('aria-valuenow',String(i));chart.setAttribute('aria-valuetext',dates[i]+' '+readout.children[1].textContent+' '+readout.children[2].textContent);
}
const move=e=>{const b=chart.getBoundingClientRect();mark((((e.clientX-b.left)/b.width*w)-left)/(right-left)*days)};
chart.onpointerdown=e=>{chart.setPointerCapture?.(e.pointerId);move(e)};
chart.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)move(e)};
chart.onpointerleave=e=>{if(e.pointerType==='mouse')mark(days)};
chart.onkeydown=e=>{
const idx={ArrowLeft:currentDay-1,ArrowRight:currentDay+1,Home:0,End:days,Escape:days}[e.key];
if(idx==null)return;e.preventDefault();e.stopPropagation();mark(idx)
};
mark(days)
}
const sampleClock=['09:30','10:30','11:30','13:00','14:00','15:00'];
function sessionSeries(book,p,m){
const end=sampleClock.indexOf(book.slot);
if(!m||end<0||!p.stamp?.startsWith(book.date+' ')||!finite(p.amount)||p.amount<=0||p.basis!=='raw')return null;
const points=Array(end+1).fill(null);
let lastClock='';
const earlier=book.points?.[p.code]||[];
for(const [i,t,price,v,a] of [...earlier,[end,p.stamp.slice(11,19),p.price,m.last.v,p.amount]]){
if(!Number.isInteger(i)||i<0||i>end||!(/^\d\d:\d\d:\d\d$/.test(t))||t<=lastClock||![price,v,a].every(x=>finite(x)&&x>0))continue;
const prior=points[i-1],value=a/v;
const avgPrice=value>=m.last.l-.011&&value<=m.last.h+.011?value:null;
const amount=i===0?a:prior&&a>=prior.a?a-prior.a:null;
points[i]={price,v,a,avg:avgPrice,amount,t,change:gap(price,m.prev),i};lastClock=t
}
const count=points.filter(Boolean).length;
return points[end]&&(count>1||end===0&&!book.market?.fromDaily)?{points,end,count,prev:m.prev}:null;
}
function sessionInfo(data){
const {points,count}=data;
$('#pointCount').textContent=count+' 个采样点';
$('#pointTable>div').innerHTML=table(['轮次','报价时间','快照价','累计额 / 亿'],points.map((p,i)=>p?
[sampleClock[i],p.t,numColor(fixed(p.price),p.change),fixed(p.a/1e8,3)]:[sampleClock[i],'—','—','—']))+
note('均价按当时累计成交额除以累计股数估算。柱高取相邻两轮的累计成交额之差，首轮取开市以来累计额。采样间隔不同，不能据此直接比较成交速度。')+
note('仅列本股在本机归档中可核对的行情。采到报价不表示当时已入榜。没有可核对的记录就留空。');
}
function sessionPlot(data,cursor,paint){
const {ctx,width,height,segment,label,size,ink,red,green,grey,ochre,rule,back}=paint;
const {points,end,prev}=data;
const id=cursor<0?end:Math.max(0,Math.min(end,cursor)),point=points[id];
const maxDiff=Math.max(.02,...points.filter(Boolean).flatMap(p=>[Math.abs(p.price-prev),finite(p.avg)?Math.abs(p.avg-prev):0]))*1.12;
const left=2,right=width-Math.max(43,ctx.measureText(fixed(prev+maxDiff)).width+8),step=(right-left)/6;
const x=i=>left+(i+.5)*step;
const top=11,btm=height-26,mid=top+Math.round((btm-top)*.665),sub=mid+32;
const y=v=>top+(1-(v-prev)/maxDiff)*(mid-top)/2;
const maxAmt=Math.max(1,...points.filter(p=>finite(p?.amount)).map(p=>p.amount));
const vol=v=>btm-(btm-sub)*v/maxAmt;
const side=width-3;
for(const k of [1,.5,0,-.5,-1]){
const v=prev+maxDiff*k,lineY=y(v);
segment(left,lineY,right,lineY,k===0?'#89847c':rule,1,k===0?[4,3]:[]);
if(!point||Math.abs(lineY-y(point.price))>size+4)label(fixed(v),side,lineY,k===0?ink:grey,'right')
}
segment(left,sub,right,sub);segment(left,btm,right,btm);
const units=maxAmt/1e8>=1?fixed(maxAmt/1e8,1)+'亿':Math.round(maxAmt/1e4)+'万';
label(units,side,sub,grey,'right');label('0',side,btm,grey,'right');
for(let i=0;i<6;i++){
const p=points[i],sel=id===i;
const xx=x(i);
segment(xx,top,xx,mid,sel?grey:rule,sel?1:.65,[2,3]);segment(xx,sub,xx,btm,rule,.7,[3,3]);
const size0=ctx.font;
if(step<39)ctx.font='11px Arial,sans-serif';
label(sampleClock[i],xx,height-10,sel?'white':p?grey:'#89867f','center',sel?ink:false);
ctx.font=size0;
if(!p)continue;
if(finite(p.amount)&&p.amount>0){
const w=Math.round(Math.min(step*.54,42));
ctx.fillStyle=sel?'#5f695c':'#b8beb3';
ctx.fillRect(xx-w/2,vol(p.amount),w,Math.max(1,btm-vol(p.amount)));
}
}
for(const [key,col] of [['avg',ochre],['price',ink]]){
for(let i=0;i<=end;i++){
const v=points[i]?.[key];
if(!finite(v))continue;
const u=points[i-1]?.[key];
if(finite(u))segment(x(i-1),y(u),x(i),y(v),col,key==='price'?1.9:1.35,[5,3]);
ctx.beginPath();ctx.arc(x(i),y(v),key==='avg'?2.4:id===i?4.4:3.3,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();
ctx.strokeStyle=back;ctx.lineWidth=.8;ctx.stroke();
}
}
let aria;
if(point){
const {price,t,change:d,avg,amount,a}=point;
const c=d>0?red:d<0?green:grey;
label(fixed(price),side,y(price),'white','right',c);
$('#legend').innerHTML='<div class="inspect"><b>'+t+'</b><span>快照价 '+numColor(fixed(price),d)+'</span>'+change(d)+'</div>'+
'<div class="maLegend"><span style="color:'+ochre+'">均价估算 '+fixed(avg)+'</span><span>前收 '+fixed(prev)+'</span></div>';
$('#signals').innerHTML='<span>'+(id===0?'开市至首轮 ':'本段成交 ')+money(amount)+'</span><span>累计 '+money(a)+'</span>';
aria=t+' 价格 '+fixed(price)+' 较前收 '+percent(d)+' 累计额 '+money(a);
}else{
$('#legend').innerHTML='<div class="inspect"><b>'+sampleClock[id]+'</b>此轮缺少可核对的报价</div><div class="maLegend">快照价 —　均价 —</div>';
$('#signals').textContent='本段成交 —';aria=sampleClock[id]+' 暂无数据';
}
$('#signals').style.top=(mid+6)+'px';
const cv=ctx.canvas;
cv.setAttribute('aria-valuenow',String(id+1));cv.setAttribute('aria-valuemax',String(end+1));cv.setAttribute('aria-valuetext',aria);
return {start:0,end,left,step};
}
function marketPlot(){
const canvas=$('#plot canvas'),ctx=canvas.getContext('2d'),dialog=$('#bigChart');
const red='#bd3730',green='#08754f',grey='#68675e',ink='#292822',back='#faf9f5';
const ochre='#ae5a19',blue='#40688d',grape='#7c517c',rule='#e1dfd7';
let m=null,intraday=null,n=60,main='ma',line='k',sub='v',cursor=-1,graph,frame,lastX;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function press(data,current){
for(const b of all('[data-'+data+']'))b.setAttribute('aria-pressed',String(b.dataset[data]===String(current)));
}
function controls(){
if(!intraday&&line==='snap')line='k';
const snap=line==='snap';
$('[data-line=snap]').hidden=!intraday;
$('#chart').classList.toggle('showSnap',snap);
$('#panDays').hidden=snap;
$('#pointCount').hidden=!snap;
$('#pointTable').hidden=!snap;
$('#chart .indicators').hidden=snap;
canvas.setAttribute('aria-label',(snap?'日内快照。':'日线图。')+'横拖或使用左右键查看报价。');
press('n',n);press('main',main);press('line',line);press('sub',sub);
if(snap){
sessionInfo(intraday);
$('#chartHint').textContent=intraday.count===1?'仅有一个采样点，暂时无法判断日内走势。':'按轮次等距展示。虚线连接已采样的报价，空档不补。';
return;
}
$('#chartHint').textContent=(m?.closed?'收盘日线':'盘中末根未收盘')+' · '+(m?.raw?'不复权':'已复权')+' · 横拖或按左右键查价';
}
function update(snapshot,raw,series){
intraday=series;
cursor=-1;m=snapshot;
if(m)m.raw=raw;
$('#chartAnchor').hidden=!m;
controls();draw();
}
function formatLegend(i){
const {bars,closed,lines:l}=m,b=bars[i],prev=bars[i-1]?.c,now=i===bars.length-1&&!closed;
const col=(t,v,color,precision=2)=>'<span style="color:'+color+'">'+t+' '+fixed(v,precision)+'</span>';
const direction=b.c>=b.o?red:green;
const price='<div class="inspect"><b>'+b.d.slice(5).replace('-','/')+'</b>'+
['开','高','低',now?'现':'收'].map((s,j)=>'<span>'+s+' '+fixed([b.o,b.h,b.l,b.c][j])+'</span>').join('')+
'<span class="c-delta">'+change(gap(b.c,prev))+'</span></div>';
const over=main==='ma'?col('MA5',l.m5[i],ochre)+col('MA10',l.m10[i],blue)+col('MA20',l.m20[i],grape):
col('上轨',l.upper[i],ochre)+col('中轨',l.m20[i],blue)+col('下轨',l.lower[i],grape);
const volume='<span style="color:'+direction+'">'+(now?'累计量 ':'成交量 ')+lots(b.v)+'</span>';
const signal=sub==='v'?volume+col(now?'前5日均':'均量5',now?m.volume5/1e4:finite(l.mvol[i])?l.mvol[i]/1e4:null,ochre,1)+'<span>万股</span>':
sub==='macd'?col('DIF',l.dif[i],ochre,3)+col('DEA',l.dea[i],blue,3)+col('柱',l.hist[i],l.hist[i]>=0?red:green,3):col('RSI14',l.rsi[i],blue)+volume;
$('#legend').innerHTML=price+'<div class="maLegend">'+over+'</div>';
$('#signals').innerHTML=signal;
canvas.setAttribute('aria-valuetext',b.d+' 开 '+b.o+' 高 '+b.h+' 低 '+b.l+' 最新 '+b.c+' 量 '+lots(b.v));
canvas.setAttribute('aria-valuenow',String(i+1));
canvas.setAttribute('aria-valuemax',String(bars.length));
}
function draw(){
if(!m)return;
const width=canvas.clientWidth,height=canvas.clientHeight;
if(width<100||height<130)return;
const dpr=Math.min(3,window.devicePixelRatio||1);
const rWidth=Math.round(dpr*width),rHeight=Math.round(dpr*height);
if(canvas.width!==rWidth||canvas.height!==rHeight){canvas.width=rWidth;canvas.height=rHeight}
ctx.setTransform(dpr,0,0,dpr,0,0);
const {bars,lines:l,closed}=m;
const start=Math.max(0,bars.length-n),end=bars.length-1,raw=bars.slice(start);
const id=cursor<0?end:clamp(cursor,start,end);
const fontSize=width<490?11.5:12;
const size=document.documentElement.classList.contains('large')?fontSize+1.5:fontSize;
const baseline=size+'px Arial,"Microsoft YaHei",sans-serif';
ctx.font=baseline;ctx.textBaseline='middle';ctx.lineWidth=1;
ctx.fillStyle=back;ctx.fillRect(0,0,width,height);
function segment(x,y,x2,y2,col=rule,thick=1,dash=[]){
ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=thick;ctx.setLineDash(dash);
ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);
}
function label(s,x,y,col=grey,align='left',bg=false){
ctx.textAlign=align;
if(bg){const w=ctx.measureText(s).width;ctx.fillStyle=bg;ctx.fillRect(x-(align==='right'?w:align==='center'?w/2:0)-3,y-size/2-3,w+6,size+6)}
ctx.fillStyle=col;ctx.fillText(s,x,y);
}
if(line==='snap'&&intraday){
graph=sessionPlot(intraday,cursor,{ctx,width,height,segment,label,size,ink,red,green,grey,ochre,rule,back});
return;
}
const overlays=main==='ma'?[l.m5,l.m10,l.m20]:[l.upper,l.m20,l.lower];
const values=overlays.flatMap(row=>row.slice(start).filter(finite));
const hi=Math.max(...raw.map(b=>b.h)),lo=Math.min(...raw.map(b=>b.l));
const yhi=Math.max(hi,...values),ylo=Math.min(lo,...values);
const span=Math.max(.02,yhi-ylo),high=yhi+span*.11,low=ylo-span*.11;
const digits=ctx.measureText(fixed(high)).width;
const right=width-Math.max(digits+10,size*3.9),left=2;
const step=(right-left)/raw.length,bar=Math.max(1.3,Math.floor(step*.68*dpr)/dpr);
const x=i=>left+(i-start+.5)*step;
const top=10,btm=height-25;
const mid=Math.round((btm-top)*.68)+top,subTop=mid+33;
const y=v=>top+(high-v)*(mid-top)/(high-low);
graph={start,end,left,step};
const side=width-4;
const ticks=mid-top<160?3:4;
for(let k=0;k<=ticks;k++){
const yPos=top+k*(mid-top)/ticks;
segment(left,yPos,right,yPos);
if(Math.abs(yPos-y(bars[id].c))>size+5)label(fixed(high-k*(high-low)/ticks),side,yPos,grey,'right');
}
const count=width<435?3:width<710?4:6;
for(let k=0;k<count;k++){
const i=start+Math.round(k*(raw.length-1)/(count-1));
const xx=x(i);
if(k!==0&&k!==count-1){
segment(xx,top,xx,mid,rule,.7,[2,3]);segment(xx,subTop,xx,btm,rule,.7,[2,3]);
}
label(bars[i].d.slice(5).replace('-','/'),k===0?left:k===count-1?right:xx,height-10,grey,k===0?'left':k===count-1?'right':'center');
}
function curve(values,fy,color,width=1.35){
ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';
let pen=false;
for(let i=start;i<=end;i++){
if(!finite(values[i])){pen=false;continue}
if(!pen){ctx.moveTo(x(i),fy(values[i]));pen=true}else ctx.lineTo(x(i),fy(values[i]));
}
ctx.stroke()
}
if(line==='line'){
ctx.beginPath();ctx.moveTo(x(start),mid);
for(let i=start;i<=end;i++)ctx.lineTo(x(i),y(bars[i].c));
ctx.lineTo(x(end),mid);ctx.closePath();ctx.fillStyle='#45605010';ctx.fill();
curve(l.c,y,ink,1.8);
}else{
for(let i=start;i<=end;i++){
const b=bars[i],xx=x(i),up=b.c>=b.o,col=b.c===b.o?grey:up?red:green;
segment(xx,y(b.h),xx,y(b.l),col,Math.min(1.25,bar*.55));
const y1=y(Math.max(b.o,b.c)),h=Math.max(1.1,Math.abs(y(b.c)-y(b.o)));
ctx.fillStyle=col;ctx.fillRect(xx-bar/2,y1,bar,h);
if(up&&bar>3.3&&h>2.7){ctx.fillStyle=back;ctx.fillRect(xx-bar/2+1,y1+1,bar-2,h-2)}
}
}
overlays.forEach((data,i)=>curve(data,y,[ochre,blue,grape][i],width<400?1.15:1.48));
if(cursor===-1&&mid>160&&line==='k'){
for(const [v,k,s] of [[hi,'h',-1],[lo,'l',1]]){
const i=raw.findIndex(b=>b[k]===v)+start,xx=x(i),yy=y(v),dir=xx>right/2?-1:1;
segment(xx,yy+s*2,xx+dir*8,yy+s*8,grey,.8);
label(fixed(v),xx+dir*10,yy+s*8,ink,dir<0?'right':'left',back);
}
}
const focus=bars[id],priceY=y(focus.c),col=focus.c>=(bars[id-1]?.c??focus.o)?red:green;
segment(left,priceY,right,priceY,col,.8,[3,4]);
label(fixed(focus.c),side,priceY,'white','right',col);
segment(left,subTop,right,subTop);segment(left,btm,right,btm);
const range=btm-subTop;
const rect=(i,v,base,col)=>{
ctx.fillStyle=col;
ctx.fillRect(x(i)-bar/2,Math.min(v,base),bar,Math.max(1,Math.abs(v-base)));
};
if(sub==='v'){
const maxVol=Math.max(1,...l.vol.slice(start),...l.mvol.slice(start,m.closed?undefined:-1).filter(finite));
const scale=v=>btm-range*v/maxVol;
for(let i=start;i<=end;i++)rect(i,scale(l.vol[i]),btm,bars[i].c>=bars[i].o?red:green);
curve(m.closed?l.mvol:l.mvol.slice(0,-1),scale,ochre);
label(maxVol>=1e8?fixed(maxVol/1e8,1)+'亿':Math.round(maxVol/1e4)+'万',side,subTop,grey,'right');
label('0',side,btm,grey,'right');
}else if(sub==='macd'){
const r=Math.max(.001,...[l.dif,l.dea,l.hist].flatMap(v=>v.slice(start).map(Math.abs)))*1.07;
const map=v=>subTop+range*(r-v)/(2*r);
segment(left,map(0),right,map(0),'#b8b4a8');
for(let i=start;i<=end;i++)rect(i,map(l.hist[i]),map(0),l.hist[i]>=0?red:green);
curve(l.dif,map,ochre);curve(l.dea,map,blue);
for(const v of [-r,0,r])label(v===0?'0':fixed(v),side,map(v),grey,'right');
}else{
const scale=v=>btm-range*v/100;
for(const v of [30,70]){
segment(left,scale(v),right,scale(v),'#bbb7ab',1,[4,3]);label(String(v),side,scale(v),grey,'right');
}
curve(l.rsi,scale,blue,1.6);
}
if(cursor>=0){
const xx=x(id);
segment(xx,top,xx,mid,ink,1,[3,2]);segment(xx,subTop,xx,btm,ink,1,[3,2]);
ctx.fillStyle=ink;ctx.beginPath();ctx.arc(xx,priceY,3,0,Math.PI*2);ctx.fill();
label(focus.d,clamp(xx,40,right-40),height-10,'white','center',ink);
}
$('#signals').style.top=(mid+6)+'px';
formatLegend(id);
}
function schedule(){
cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);
}
function select(ev){
if(!graph||!m)return;
const {left,start,step,end}=graph;
const x=ev.clientX-canvas.getBoundingClientRect().left;
const idx=clamp(start+Math.floor((x-left)/step),start,end);
if(idx!==cursor){cursor=idx;schedule()}
}
canvas.onpointerdown=e=>{lastX=e.clientX;canvas.setPointerCapture?.(e.pointerId);select(e)};
canvas.onpointermove=e=>{if(e.pointerType==='mouse'||lastX!=null)select(e)};
canvas.onpointerup=()=>{lastX=null};
canvas.onpointercancel=()=>{lastX=null;cursor=-1;schedule()};
canvas.onpointerleave=e=>{if(e.pointerType==='mouse'){cursor=-1;schedule()}};
canvas.onkeydown=e=>{
if(!graph)return;
const {start,end}=graph;
const i=cursor<0?end:cursor;
const pos={ArrowLeft:Math.max(i-1,start),ArrowRight:Math.min(i+1,end),Home:start,End:end,Escape:-1}[e.key];
if(pos==null)return;e.preventDefault();e.stopPropagation();cursor=pos;schedule();
};
canvas.onblur=()=>{cursor=-1;schedule()};
for(const b of all('#chart [data-line],#chart [data-n],#chart [data-main],#chart [data-sub]')){
b.onclick=()=>{
const d=b.dataset;
if(d.line)line=d.line;
if(d.n)n=+d.n;
if(d.main)main=d.main;
if(d.sub)sub=d.sub;
cursor=-1;controls();draw()
};
}
$('#expand').onclick=()=>{
$('#zoomName').textContent=$('#pickTitle').textContent;
dialog.append($('#chart'));dialog.showModal();document.body.classList.add('zoomed');schedule();
};
$('#closeChart').onclick=()=>dialog.close();
dialog.onclose=()=>{$('#chartAnchor').append($('#chart'));document.body.classList.remove('zoomed');$('#expand').focus({preventScroll:true});schedule()};
if(window.ResizeObserver)new ResizeObserver(schedule).observe($('#plot'));
window.addEventListener('resize',schedule);
$('#font').addEventListener('click',schedule);
return update;
}
const {book,ready}=JSON.parse($('#firstData').textContent);
const picks=book.picks,j=book.judge||{},dock=$('#names');
const graph=marketPlot(),roots={study:reviewTab,motion:priceTab,finance:financeTab,grade:gradeTab,compare:compareTab};
let current,stats,section='study',order=[],local=!ready,position=-1;
const marketCode=c=>/^[69]/.test(c)&&!c.startsWith('92')?'沪 A':/^[03]/.test(c)?'深 A':'北 A';
const forward=step=>order[(position+step+order.length)%order.length].code;
const anchor=c=>'#s/'+c+(local&&ready?'/local':'');
const score=p=>fixed(local?p.localScore??p.score:p.score);
function watchStar(){
const saved=faves();
$('#save').setAttribute('aria-pressed',String(saved.has(current.code)));
$('#save').setAttribute('aria-label',saved.has(current.code)?'取消关注':'关注这只股票');
for(const a of all('#names a'))a.classList.toggle('saved',saved.has(a.dataset.stock));
}
function rank(){
order=picks.slice();
if(local&&ready)order.sort((a,b)=>a.localRank-b.localRank);
$('#chooseStock').innerHTML=order.map((p,i)=>'<option value="'+p.code+'">'+(i+1)+'　'+E(p.name)+'　'+p.code+'　'+score(p)+'</option>').join('');
$('#order').textContent=local?'本地分位':'AI 评分';
$('#order').disabled=!ready;
dock.innerHTML=order.map((p,i)=>'<a data-stock="'+p.code+'" href="'+anchor(p.code)+'"><span>'+String(i+1).padStart(2,'0')+'</span><div>'+E(p.name)+'<small>'+p.code+'</small></div><div>'+score(p)+'<small class="'+tone(p.pct)+'">'+percent(p.pct)+'</small></div></a>').join('');
}
function openTab(tab,keyboard=false){
if(!Object.prototype.hasOwnProperty.call(roots,tab))return;
section=tab;
const buttons=all('#tabs button');
for(const b of buttons){
const on=b.dataset.tab===tab;b.id='tab-'+b.dataset.tab;
b.setAttribute('aria-selected',String(on));b.setAttribute('aria-controls','panel');
b.tabIndex=on?0:-1;
if(on&&keyboard)b.focus({preventScroll:true});
}
const panel=$('#panel');panel.dataset.view=tab;
panel.setAttribute('aria-labelledby','tab-'+tab);
panel.innerHTML=roots[tab](current,stats,book);
if(tab==='compare')wireComparison(current,stats,book);
}
function quotation(p,m){
const meta=(p.lowCheck?(p.code.startsWith('60')?'沪主板':p.code.startsWith('30')?'创业板':'深主板'):marketCode(p.code))+' '+p.code+' · '+E(p.sector||'未分类');
const lastPrice=m?add(p.price-m.prev):'';
const name='<div class="security"><h1>'+E(p.name)+'</h1><div>'+meta+'</div></div>';
const price='<div class="spot '+tone(p.pct)+'"><b>'+fixed(p.price)+'</b><div><em>'+percent(p.pct)+'</em><small>'+lastPrice+'</small></div></div>';
const rankLabel=local?'本地分位':'AI 评分';
const grade='<button id="gradeLink" aria-label="查看评分拆解"><span>'+rankLabel+'<small>第 '+(position+1)+' 名</small></span><b>'+score(p)+'</b></button>';
if(!m)return '<div class="headline">'+name+price+grade+'</div>';
const quotes=facts([['今开',numColor(fixed(m.last.o),m.last.o-m.prev)],['最高',numColor(fixed(m.last.h),m.last.h-m.prev)],
['最低',numColor(fixed(m.last.l),m.last.l-m.prev)],['前收',fixed(m.prev)],
['振幅',plainPct(m.range)],['成交量',lots(m.last.v)],['成交额',money(p.amount)],['近 5 日',change(m.r5)]],'quoteFacts');
return '<div class="headline">'+name+price+grade+'</div><div class="phoneMeta">'+meta+' · '+E(book.date)+' '+E(book.slot)+(m.closed?' 收盘':book.slot==='11:30'?' 午间':' 盘中')+'</div>'+quotes;
}
function choose(code,initial=false){
current=picks.find(p=>p.code===code)||order[0];position=order.indexOf(current);
if(!initial)window.scrollTo({top:0,behavior:'instant'});
const missing=!!code&&!picks.some(p=>p.code===code);
$('#stock').hidden=missing;
for(const id of ['#save','#gradeLink','#read','#order','#prev','#next','#chooseStock'])if($(id))$(id).hidden=missing;
if(missing){
current=null;position=-1;
$('#pickTitle').textContent=code;
$('#missing').hidden=false;
$('#unlisted').textContent=code+' 不在本轮入选名单中。';
document.title='本轮未入选 · 松研选股';return;
}
$('#missing').hidden=true;
$('#chooseStock').value=current.code;
$('#pickTitle').textContent=current.name;
document.title=current.name+' '+current.code+' · 松研选股';
for(const a of all('#names a')){
if(a.dataset.stock===current.code){
a.setAttribute('aria-current','true');
const top=a.getBoundingClientRect().top-dock.getBoundingClientRect().top+dock.scrollTop;
if(top<dock.scrollTop||top+a.offsetHeight>dock.scrollTop+dock.clientHeight)dock.scrollTop=top-dock.clientHeight/2+a.offsetHeight/2;
}else a.removeAttribute('aria-current');
}
stats=measures(book,current);
$('#quote').innerHTML=quotation(current,stats);
$('#brief').innerHTML=briefing(current,stats,book);
$('#sources').innerHTML=E(book.source||'随本轮归档的行情')+' · '+(current.basis==='raw'?'不复权，除权除息可能造成价格断点。':'已复权，数值可能与其他口径不同。')+
'<br>行情 '+E(current.stamp||book.date+' '+book.slot)+'（北京时间）'+(ready&&j.at?'　详评生成 '+timeString(j.at):'')+'。'+moduleNote;
$('#gradeLink').onclick=()=>{openTab('grade');$('#tabs').scrollIntoView({block:'start'})};
watchStar();graph(stats,current.basis==='raw',sessionSeries(book,current,stats));openTab(section)
}
function switchStock(code){
const reading=!!current&&$('#tabs').getBoundingClientRect().top<90;
history.replaceState(history.state,'',anchor(code));choose(code);
if(reading)$('#tabs').scrollIntoView({block:'start'});
}
function readLink(initial=false){
if(['#day','#week'].includes(location.hash)){location.replace('./'+location.hash.slice(1)+'.html');return}
const [,code,mode]=location.hash.match(/^#s\/(\d{6})(\/local)?$/)||[];
local=!ready||!!mode;rank();choose(code,initial);
}
$('#chooseStock').onchange=e=>switchStock(e.target.value);
$('#prev').onclick=()=>switchStock(forward(-1));$('#next').onclick=()=>switchStock(forward(1));
$('#order').onclick=()=>{local=!local;rank();switchStock(current.code)};
dock.onclick=e=>{
const a=e.target.closest('[data-stock]');if(!a||e.ctrlKey||e.metaKey||e.button!==0)return;
e.preventDefault();switchStock(a.dataset.stock)
};
$('#save').onclick=()=>{
const saved=faves();
if(saved.has(current.code))saved.delete(current.code);else saved.add(current.code);
store('favorites',[...saved]);watchStar()
};
for(const b of all('#tabs button')){
b.onclick=()=>{
const y=$('#panel').getBoundingClientRect().top;openTab(b.dataset.tab);
if(y<0)$('#tabs').scrollIntoView({block:'start'})
};
b.onkeydown=e=>{
const delta={ArrowLeft:-1,ArrowRight:1}[e.key];if(!delta)return;
e.preventDefault();const keys=Object.keys(roots);openTab(keys[(keys.indexOf(section)+delta+keys.length)%keys.length],true)
};
}
document.addEventListener('keydown',e=>{
if(!current||e.target.closest('input,select,button,dialog,canvas,summary,#matchPlot')||e.ctrlKey||e.metaKey||e.altKey||$('dialog[open]'))return;
if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();switchStock(forward(e.key==='ArrowLeft'?-1:1))}
});
window.addEventListener('hashchange',()=>readLink());
window.addEventListener('pageshow',()=>{if(current)watchStar()});
let fromBoard=history.state?.songyanBack===true;
try{
const trace=JSON.parse(sessionStorage.getItem('songyan.fromList')||'null');
sessionStorage.removeItem('songyan.fromList');
if(trace&&trace.page===location.pathname+location.search&&Date.now()-trace.at<60000&&
new URL(trace.from).origin===location.origin&&new URL(trace.from).pathname.replace(/index\.html$/,'')===new URL('./',location.href).pathname){
fromBoard=true;history.replaceState({songyanBack:true},'');
}
}catch{}
$('#back').onclick=e=>{
if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
if(fromBoard&&history.length>1){e.preventDefault();history.back()}
};
readLink(true);
$('#read').onclick=()=>{openTab('study');$('#tabs').scrollIntoView({block:'start'})};
glideTabs();
finish()
})(SongyanViews);