'use strict';

const D = require('./data.js');
const {units,traits,items,pools}=D;
const TARGET = 9;
const SPECIAL = new Set(['史密奇','娑娜']);
const AKALI = ['阿卡丽·K/DA','阿卡丽·真伤'];
const playerNames = Object.keys(units);
const ensembleNames = [...new Set(pools.flat())];
const emblems = Object.keys(traits).filter(name=>items[name+'纹章']);
const unique = names=>[...new Set(names||[])];
const star = (name,o={})=>[2,3].includes(o.stars?.[name]) ? o.stars[name] : 1;
const slots = names=>unique(names).reduce((v,n)=>v+units[n].slots,0);
const price = names=>unique(names).reduce((v,n)=>v+units[n].cost,0);
const matchPools = (names=[])=>pools.map((p,i)=>i).filter(i=>names.every(n=>pools[i].includes(n)));
const eligible = n=>!!Object.hasOwn(units,n) && !SPECIAL.has(n);
const empty = ()=>({pool:[],lock:[],have:[],ban:[],allow:[],stars:{},emblems:{},keep:false,noFive:false});

function attached(name,options={}) {
  const list = options.emblems?.[name];
  return Array.isArray(list) ? unique(list).filter(t=>emblems.includes(t) && !units[name].traits.includes(t)).slice(0,3) : [];
}

function normalize(options={}) {
  const o=empty();
  const names=arr=>unique(Array.isArray(arr)?arr:[]).filter(eligible);
  o.pool=names(options.pool).filter(n=>units[n].cost<=5).slice(0,6);
  o.lock=names(options.lock);
  o.have=names(options.have);
  o.allow=names(options.allow).filter(n=>units[n].quest);
  o.keep=!!options.keep;
  o.noFive=!!options.noFive;
  for (const n of playerNames) {
    const count=star(n,options);
    if(count>1 && eligible(n)) o.stars[n]=count;
    const a=attached(n,options);
    if (eligible(n) && a.length) {
      o.emblems[n]=a;
      if(!o.lock.includes(n)) o.lock.push(n);
    }
  }
  o.ban=names(options.ban).filter(n=>!o.lock.includes(n));
  o.have=o.have.filter(n=>!o.ban.includes(n));
  return o;
}

// An emblem is attached to a specific fielded unit, so a duplicate trait on that
// unit cannot be counted twice and the item still occupies an equipment slot.
function contributions(name,options={}) {
  const t=unique([...units[name].traits,...attached(name,options)]);
  if(options.pool?.includes(name) && !t.includes('合奏')) t.push('合奏');
  return t.map(key=>[key,key==='K/DA'?star(name,options):1]);
}
function inspect(names,options={}) {
  const board=unique(names).filter(n=>Object.hasOwn(units,n));
  const byTrait=new Map();
  for (const n of board) for (const [t,weight] of contributions(n,options)) {
    if(!byTrait.has(t)) byTrait.set(t,{name:t,members:[],count:0,tier:0});
    const stat=byTrait.get(t);
    stat.members.push(n);
    stat.count+=weight;
  }
  const active=[],pending=[],solo=[];
  for (const s of byTrait.values()){
    const t=traits[s.name];
    s.tier=t.levels.filter(v=>v<=s.count).at(-1)||0;
    s.next=t.levels.find(v=>v>s.count)||0;
    (t.unique?solo:s.tier?active:pending).push(s);
  }
  active.sort((a,b)=>(b.name==='合奏')-(a.name==='合奏') || b.tier-a.tier || b.count-a.count);
  pending.sort((a,b)=>a.next-a.count-b.next+b.count || b.count-a.count);
  const size=slots(board);
  const canUnlock=(options.level??9)>=9 && size<=9 && !board.some(n=>SPECIAL.has(n)) &&
    !AKALI.every(n=>board.includes(n)) && active.length>=TARGET;
  return {active,solo,pending,canUnlock,slots:size,cost:price(board),
    collab:byTrait.get('合奏')?.count||0, deficit:Math.max(0,TARGET-active.length)};
}
function candidates(options) {
  const o=normalize(options);
  // Owning a quest card confirms access. Showing up in a Collab pool alone does not.
  const approved=new Set([...o.lock,...o.have,...o.allow]);
  return playerNames.filter(n=>{
    if(!eligible(n) || o.ban.includes(n)) return false;
    if(o.lock.includes(n)) return true;
    if(AKALI.includes(n) && AKALI.some(k=>k!==n && approved.has(k))) return false;
    if(o.noFive && units[n].cost>=5 && !o.have.includes(n)) return false;
    return !units[n].quest || approved.has(n);
  });
}

module.exports={TARGET,AKALI,SPECIAL,playerNames,ensembleNames,emblems,unique,star,slots,price,
  matchPools,eligible,empty,attached,normalize,contributions,inspect,candidates};
