'use strict';

const {units}=require('./data.js');
const R=require('./rules.js');
const weights=require('./weights.js');

// The reference feed uses some PC names. Show the corresponding mobile labels.
const mobile={
  饮血剑:'汲取剑', 暴风大剑:'暴风之剑', 死亡之刃:'锐利之刃', 巨人杀手:'巨人捕手',
  灭世者的死亡之帽:'班克斯的魔法帽', 窃贼手套:'秘法手套'
};
const label=item=>mobile[item]||item;
const shortNames={
  石像鬼石板甲:'石像鬼',振奋盔甲:'振奋',狂徒铠甲:'狂徒',薄暮法袍:'薄暮',圣盾使的誓约:'圣盾',
  日炎斗篷:'日炎',巨龙之爪:'龙牙',棘刺背心:'反甲',坚定之心:'坚定',朔极之矛:'青龙刀',
  无尽之刃:'无尽',最后的轻语:'轻语',鬼索的狂暴之刃:'羊刀',海妖之怒:'海妖',巨人杀手:'巨杀',
  夜之锋刃:'夜刃',斯特拉克的挑战护手:'血手',泰坦的坚决:'泰坦',正义之手:'正义',
  莫雷洛秘典:'鬼书',珠光护手:'法爆',虚空之杖:'虚空',灭世者的死亡之帽:'帽子',
  适应性头盔:'头盔',大天使之杖:'大天使',海克斯科技枪刃:'科技枪',死亡之刃:'锐利',强袭者的链枷:'链枷'
};
const short=n=>shortNames[n]||label(n);
const byShort=Object.fromEntries(Object.entries(shortNames).map(([k,v])=>[v,k]));
const common={
  tank:'石像鬼 狂徒 振奋 圣盾 龙牙 反甲',
  gun:'羊刀 无尽 轻语 海妖 锐利 巨杀',
  ad:'无尽 青龙刀 轻语 蓝霸符 巨杀 红霸符',
  ap:'青龙刀 法爆 虚空 蓝霸符 帽子 大天使',
  onhit:'羊刀 法爆 虚空 帽子 巨杀 海妖',
  brawl:'饮血剑 泰坦 血手 夜刃 正义 无尽',
  blade:'正义 法爆 夜刃 饮血剑 帽子 泰坦'
};
const tailored={
  史密奇:'饮血剑 血手 泰坦 无尽 夜刃 正义',
  盖伦:'血手 冕卫 石像鬼 圣盾 振奋 狂徒',
  蕾欧娜:'石像鬼 振奋 狂徒 薄暮 冕卫 圣盾',
  蒙多医生:'石像鬼 狂徒 振奋 日炎 薄暮 冕卫',
  约里克:'石像鬼 振奋 狂徒 圣盾 冕卫',
  希瓦娜:'石像鬼 冕卫 振奋 狂徒 圣盾',
  加里奥:'石像鬼 圣盾 狂徒 振奋 日炎',
  斯维因:'石像鬼 狂徒 日炎 振奋 冕卫',
  奎桑提:'薄暮 石像鬼 振奋 狂徒 圣盾',
  努努:'头盔 鬼书 离子火花 圣盾 冕卫',
  永恩:'无尽 正义 轻语 锐利 夜刃',
  亚索:'无尽 正义 轻语 血手 锐利',
  格雷福斯:'血手 正义 轻语 饮血剑 夜刃',
  烬:'无尽 轻语 锐利 巨杀 羊刀',
  霞:'无尽 青龙刀 轻语 锐利 红霸符',
  泽丽:'无尽 青龙刀 轻语 蓝霸符 红霸符 巨杀',
  梅尔:'青龙刀 虚空 鬼书 蓝霸符 法爆 大天使',
  阿狸:'蓝霸符 法爆 鬼书 虚空 红霸符 青龙刀',
  悠米:'蓝霸符 法爆 虚空 鬼书 青龙刀',
  凯尔:'羊刀 法爆 巨杀 虚空 帽子 链枷',
  拉露恩:'蓝霸符 鬼书 法爆 虚空 青龙刀',
  金克丝:'羊刀 无尽 轻语 锐利 海妖',
  厄运小姐:'轻语 无尽 青龙刀 红霸符 巨杀',
  崔斯特:'羊刀 虚空 法爆 巨杀 帽子',
  蔚:'血手 饮血剑 泰坦 无尽 夜刃',
  洛克:'饮血剑 法爆 夜刃 正义 泰坦',
  洛:'夜刃 圣盾 正义 虚空 鬼书',
  格温:'法爆 鬼书 虚空 帽子 正义',
  迦娜:'蓝霸符 鬼书 法爆 虚空 红霸符',
  李青:'血手 饮血剑 夜刃 泰坦 正义',
  派克:'夜刃 正义 血手 饮血剑 无尽',
  莫德凯撒:'羊刀 夜刃 饮血剑 水银 泰坦',
  弗拉基米尔:'蓝霸符 法爆 头盔 鬼书 青龙刀',
  奈德丽:'法爆 红霸符 虚空 鬼书 正义',
  佛耶戈:'饮血剑 泰坦 血手 正义 夜刃',
  烈娜塔:'大天使 科技枪 虚空 蓝霸符 青龙刀',
  巴德:'羊刀 虚空 鬼书 法爆 红霸符',
  萨勒芬妮:'青龙刀 鬼书 虚空 法爆 大天使',
  伊泽瑞尔:'无尽 蓝霸符 锐利 轻语 青龙刀',
  妮蔻:'青龙刀 法爆 虚空 帽子 巨杀',
  辛德拉:'法爆 帽子 青龙刀 大天使 蓝霸符',
  贾克斯:'饮血剑 泰坦 法爆 正义 夜刃',
  卡尔萨斯:'法爆 蓝霸符 帽子 大天使 青龙刀',
  娑娜:'蓝霸符 头盔 羊刀 法爆 无尽',
  纳什男爵:'法爆 蓝霸符 巨杀 无尽 链枷'
};
function style(n){
  const u=units[n];
  if(u.role.includes('坦克')||n==='努努') return 'tank';
  const ap=u.role.startsWith('魔法');
  if(u.range<=2) return ap?'blade':'brawl';
  if(u.role.includes('射手'))return ap?'onhit':'gun';
  return ap?'ap':'ad';
}
function build(n){
  return (tailored[n]||common[style(n)]).split(' ').map(k=>byShort[k]||k);
}

const isTank=n=>style(n)==='tank';
const isRanged=n=>units[n].range>=3 && !isTank(n);
const physical=n=>['ad','gun','brawl'].includes(style(n));
const isFront=n=>isTank(n)||units[n].range<=2;
const quality=(n,o)=>[0,1.5,2.8,4.6,7.4,9.5,0,13.5][units[n].cost]+weights[n]+
  [0,0,2.6+units[n].cost*0.48,8+units[n].cost*1.75][R.star(n,o)];
const coreBias={泽丽:1.35,金克丝:2.7,凯尔:2.4,烬:2.1,霞:1.9,阿狸:2,梅尔:0.65,悠米:1.6,崔斯特:1.2,
  永恩:2.0,亚索:1.9,厄运小姐:1.3,奈德丽:-1.5,迦娜:-2.5,巴德:-0.8,努努:-1.5,蒙多医生:1,蕾欧娜:1.5,盖伦:1.1};
function power(n,o) {
  return quality(n,o)+(coreBias[n]||0);
}
function priority(n,o,report){
  const engaged=report.active.filter(t=>t.members.includes(n)).length;
  return power(n,o)+engaged*0.65-R.attached(n,o).length*1.3;
}
function gear(board,options={},previous=[]){
  const o=R.normalize(options);
  const report=R.inspect(board,o);
  const sorted=R.unique(board).filter(n=>units[n]).sort((a,b)=>priority(b,o,report)-priority(a,o,report));
  const out=[];
  function add(n,role){
    if(!n||out.some(g=>g.name===n))return;
    const gear=build(n);
    const seats=3-R.attached(n,o).length;
    out.push({name:n,role,items:gear.slice(0,seats),alternate:gear.slice(seats,seats+2)});
  }
  const dmg=sorted.filter(n=>!isTank(n)&&n!=='史密奇');
  // Buying Smeech changes synergy totals, but already equipped cores that
  // stay on the board should not have to start their builds over.
  const retain=role=>previous.find(g=>g.role===role&&sorted.includes(g.name))?.name;
  const carry=retain('主 C')||dmg.find(n=>isRanged(n)&&priority(n,o,report)>=(dmg[0]?priority(dmg[0],o,report):0)-2.4)||dmg[0];
  add(carry,'主 C');
  add(retain('主坦')||sorted.find(isTank),'主坦');
  if(sorted.includes('史密奇'))add('史密奇',carry?'副 C':'主 C');
  if(out.length<3) add(dmg.find(n=>n!==carry && physical(n)!==physical(carry))||dmg[1],'副 C');
  if(out.length<3) add(sorted.find(n=>isTank(n)&&!out.some(g=>g.name===n)),'副坦');
  if(out.length<3) add(sorted.find(n=>!out.some(g=>g.name===n)),'补强');
  return out.slice(0,3);
}
module.exports={label,short,build,style,isTank,isFront,isRanged,physical,quality,power,gear};
