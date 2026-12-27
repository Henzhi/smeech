'use strict';

const R=require('./rules.js');
const G=require('./loadouts.js');
const {traits,units}=require('./data.js');

// Up to 28 non-unique S19 traits fit in one 32-bit mask. The three bit planes
// encode "at least one/two/three contributions". Only the first breakpoint
// matters for unlocks. Tier bonuses are recomputed in full for finalists.
const keys=Object.keys(traits).filter(n=>!traits[n].unique);
if(keys.length>31 || keys.some(t=>traits[t].levels[0]>3)) throw Error('Unsupported breakpoint table');
const bit=Object.fromEntries(keys.map((k,i)=>[k,1<<i]));
const upgrades=keys.map(t=>traits[t].levels.slice(1));
// Jazz and Collab have dedicated team-wide bonuses in value().
const excludes=bit.合奏|bit.爵士乐;
function extraTiers(state){
  let gain=0;
  // Count second and subsequent breakpoints only for active traits.
  // The three masks on each card preserve the exact weight, including K/DA.
  for(let active=state.group&~excludes;active;active&=active-1){
    const flag=active&-active;
    const levels=upgrades[31-Math.clz32(flag)];
    if(!levels.length)continue;
    if(levels[0]===2&&!(state.b&flag)||levels[0]>=3&&!(state.c&flag))continue;
    let points=0;
    for(let x=state;x.card;x=x.prev){
      const v=x.card;
      if(v.one&flag)points+=1+Number(!!(v.two&flag))+Number(!!(v.three&flag));
    }
    for(const n of levels)if(points>=n)gain++;
  }
  return gain;
}
const masks=[0,0,0,0];
for(const k of keys) masks[traits[k].levels[0]]|=bit[k];
function count(x){
  x-=(x>>>1)&0x55555555;
  x=(x&0x33333333)+((x>>>2)&0x33333333);
  return ((x+(x>>>4)&0x0f0f0f0f)*0x01010101)>>>24;
}
const defensive=bit.主唱|bit.护卫|bit.主宰|bit.经纪人;
const offensive=bit.法师|bit.舞者|bit.迅击鼓手|bit.编舞师|bit.安可|bit.音乐制作人|bit.花式射手;

function prepare(o,names=R.candidates(o)){
  return names.map((n,i)=>{
    const u=units[n];
    let one=0,two=0,three=0;
    for(const [t,w] of R.contributions(n,o)){
      if(!bit[t])continue;
      one|=bit[t];
      if(w>1)two|=bit[t];
      if(w>2)three|=bit[t];
    }
    const q=G.quality(n,o),tank=G.isTank(n),ranged=G.isRanged(n);
    const held=o.have.includes(n);
    return {n,i,one,two,three,q,slots:u.slots,cost:u.cost,held,forced:o.lock.includes(n),
      tank:tank?1:0, ranged:ranged?1:0, front:G.isFront(n)?1:0, five:u.cost>=5&&!held?1:0,
      ak:R.AKALI.includes(n)?1:0, collab:(one&bit.合奏)?1:0,
      tanking:tank?G.power(n,o):0, damage:!tank?G.power(n,o)+(ranged?1.25:0):0,
      links:count(one)+count(two)+count(three),jazz:(one&bit.爵士乐)?1:0};
  });
}
function start(){
  return {a:0,b:0,c:0,active:0,amt:0,jazz:0,collab:0,tank:0,ranged:0,front:0,ak:0,
    carry:0,wall:0,raw:0,rank:0,fives:0,fours:0,next:0,prev:null,card:null,group:0};
}
function materialize(x){
  const names=[];
  for(;x.card;x=x.prev)names.push(x.card.n);
  return names.reverse();
}
function extend(p,v,next,level,bonus){
  const a=p.a|v.one;
  const b=p.b|v.two|(p.a&v.one);
  const c=p.c|v.three|(p.b&v.one)|(p.a&v.two);
  const act=(a&masks[1])|(b&masks[2])|(c&masks[3]);
  const active=count(act),amt=p.amt+v.slots;
  const jazz=p.jazz+v.jazz,collab=p.collab+v.collab,fives=p.fives+v.five;
  const tank=p.tank+v.tank,ranged=p.ranged+v.ranged,front=p.front+v.front;
  const carry=Math.max(p.carry,v.damage),wall=Math.max(p.wall,v.tanking);
  const raw=p.raw+v.q+bonus;
  const gaps=count((b&masks[3])&~c)+count((a&masks[2])&~b);
  const left=level-amt;
  const isNine=level===9;
  const needs=level>=8?3:2;
  const imbalance=Math.max(0,needs-front-left)+Math.max(0,2-ranged-left)+Math.max(0,1-tank-left)
    +Math.max(0,front-(level-2));
  const rank=raw+carry*0.8+wall*0.65 + (isNine?10.2:2.15)*Math.min(active,9)
    +Math.max(0,active-9)*1.7+Math.min(4,left)*gaps*0.35+count(act&defensive)*0.8
    +count(act&offensive)*0.55 + (jazz>=2?3.5+jazz*0.75:0)
    +(collab>=3?(isNine?4.8:11):collab*(isNine?1.0:2.65))
    -imbalance*11 - Math.max(0,fives-2)*4.25;
  return {a,b,c,active,amt,jazz,collab,tank,ranged,front,ak:p.ak+v.ak,carry,wall,
    raw,rank,fives,fours:p.fours+(v.cost===4&&!v.held?1:0),next,prev:p,card:v,group:act};
}
function compare(x,y){return y.rank-x.rank}
// Trimming the search frontier keeps the in-browser calculation bounded.
// Reserve room for other trait combinations, so a strong early pair does
// not crowd out all late completions of a different composition.
function trim(list,width,diverse=false) {
  list.sort(compare);
  if(list.length<=width)return list;
  if(!diverse){list.length=width;return list;}
  const head=Math.floor(width*0.65);
  const seen=new Set();
  for(let i=0;i<head;i++)seen.add(list[i].group);
  let at=head;
  for(let i=head;i<list.length && at<width;i++){
    const x=list[i];
    if(seen.has(x.group))continue;
    seen.add(x.group);
    const swap=list[at];list[at++]=x;list[i]=swap;
  }
  list.length=width;
  return list;
}
function beam(cards,{level=9,width=840,keep=false,order=0,prefer=[],sticky=[],releasable=[],strict=true,fit=null}={}){
  const late=level===9,base=start();
  let seed=base;
  const free=[];
  const optional=[];
  for(const v of cards){
    if(!late && !v.held && v.cost>(level===6?3:level===7?4:5))continue;
    if(late&&v.forced&&releasable.includes(v.n)){optional.push(v);continue;}
    const bonus=late?
      ((v.held?3.4:0)+v.collab*0.85 - (order===2?v.five*3.3:0)):
      ((prefer.includes(v.n)?8.3:0)+(v.held?7.6:0)+(v.forced?1.7:0)
       +(sticky.includes(v.n)?3.2:0)+v.collab*1.8-(v.five?3.2:0)+(fit?.get(v.n)||0));
    if(late && v.forced)seed=extend(seed,v,0,level,bonus);
    else {
      const key=order===1? (v.links*7+v.collab*4+v.jazz*3-v.q*0.24+bonus)
        :order===2? v.links*2.5+v.jazz*4+v.collab*4+v.q*0.7+bonus
        :v.q+v.links*1.8+v.collab*2.7+v.jazz*2.1+bonus;
      free.push({v,bonus,key});
    }
  }
  if(seed.amt>level||seed.ak>1)return [];
  free.sort((x,y)=>y.key-x.key||x.v.i-y.v.i);
  const grow=seeds=>complete(free,seeds,level,width,keep,strict);
  if(!optional.length)return grow([seed]);
  // Enumerate subsets of at most nine pins, ordered by number retained.
  // A released pin is never added back as a free card. Other requirements,
  // including attached emblems and no-new-five-costs, stay in force.
  const variants=[[seed]];
  for(const v of optional){
    variants.push([]);
    for(let n=variants.length-1;n>0;n--)for(const p of variants[n-1]){
      if(p.amt+v.slots<=level&&!(p.ak&&v.ak))
        variants[n].push(extend(p,v,0,level,v.held?3.4:0));
    }
  }
  for(let n=optional.length-1;n>=0;n--){
    const valid=grow(variants[n]).filter(p=>p.active>=R.TARGET&&(!keep||p.collab>=3));
    if(valid.length)return valid;
  }
  return [];
}
function complete(free,seeds,level,width,keep,strict){
  const late=level===9;
  const N=free.length,remaining=new Uint8Array(N+1),possible=new Uint8Array(N+1);
  for(let i=N-1;i>=0;i--){
    remaining[i]=remaining[i+1]+free[i].v.slots;
    possible[i]=possible[i+1]+free[i].v.collab;
  }
  const bins=Array.from({length:level+1},()=>[]);
  for(const p of seeds)if(!keep||p.collab+Math.min(level-p.amt,possible[0])>=3)bins[p.amt].push(p);
  for(let size=0;size<level;size++){
    const parents=trim(bins[size],width,late);
    for(const p of parents){
      for(let j=p.next;j<N;j++){
        if(strict && size+remaining[j]<level)break;
        const {v,bonus}=free[j];
        const s=size+v.slots;
        if(s>level || (p.ak&&v.ak))continue;
        if(keep && p.collab+v.collab+Math.min(level-s,possible[j+1])<3)continue;
        if(!late && ((level===8 && p.fives+v.five>1)||
          (level===7 && v.cost===4 && !v.held && p.fours>=2)))continue;
        const child=extend(p,v,j+1,level,bonus);
        bins[s].push(child);
      }
    }
  }
  const final=bins[level];
  if(!final.length && !strict) {
    for(let i=level-1;i>=0;i--)if(bins[i].length)return trim(bins[i],1);
  }
  if(late) {
    for(const x of final)x.rank+=Math.min(9,x.active)*300;
  }
  return trim(final,late?Math.min(width,480):44,late);
}
function quick(names,byName){
  let x=start();
  for(const name of names)x=extend(x,byName.get(name),0,9,0);
  return x;
}

// If constrained search misses, enumerate remaining short combinations. The
// cap is a latency guard for pathological user filters, never a proof of failure.
function fallback(cards,keep,cap=1100000){
  const free=cards.filter(v=>!v.forced).sort((a,b)=>b.links-a.links||b.q-a.q);
  let seed=start();
  for(const v of cards)if(v.forced)seed=extend(seed,v,0,9,0);
  let seen=0,best=null,answers=[];
  const left=Array(free.length+1).fill(0),co=left.slice(),bits=left.slice(),max=left.slice();
  for(let i=free.length-1;i>=0;i--){
    left[i]=left[i+1]+free[i].slots;
    co[i]=co[i+1]+free[i].collab;
    bits[i]=bits[i+1]|free[i].one;
    max[i]=Math.max(max[i+1],free[i].links);
  }
  function visit(p,i){
    const need=9-p.amt;
    if(keep&&p.collab+Math.min(need,co[i])<3)return;
    if(!need){
      if(!best||p.active>best.active||p.active===best.active&&p.rank>best.rank)best=p;
      if(p.active>=9)answers.push(p);
      return;
    }
    if(left[i]<need || p.active+Math.min(max[i]*need,count(bits[i]&~p.group))<(best?.active||0))return;
    for(let j=i;j<free.length&&left[j]>=need;j++){
      if(seen++>=cap||answers.length>=80)return;
      const v=free[j];
      if(need<v.slots||p.ak&&v.ak)continue;
      visit(extend(p,v,j+1,9,0),j+1);
    }
  }
  visit(seed,0);
  return {best,answers,exhausted:seen>=cap};
}
module.exports={prepare,beam,materialize,quick,fallback,extraTiers};
