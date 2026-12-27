'use strict';
const {units,pools}=require('./data.js');
const R=require('./rules.js');

// Common player shorthand and pinyin are deliberately separate from canonical IDs.
const roman=`
伊莉丝 yilisi 蜘蛛 yls
纳尔 naer 小恐龙 ne
卡特琳娜 katelinna 卡特 卡塔 ktln
凯隐 kaiyin 凯影 ky
凯南 kainan 电耗子 kn
可酷伯 kekubo 熊猫 kkb
莉莉娅 liliya 莉莉亚 小鹿 lly
妮蔻 nikou 妮蔻 妮可 nk
奥拉夫 aolafu 狂战士 alf
瑟提 seti 腕豪 st
塔里克 talike 宝石 tlk
韦鲁斯 weilusi 维鲁斯 wls
芸阿娜 yunana 芸娜 yan
吉格斯 jigesi 炸弹人 jgs
佐伊 zuoyi zy
安妮 anni an
艾希 aixi 寒冰 ax
卡蜜尔 kamier 青钢影 kme
伊泽瑞尔 yizeruier ez 探险家 yzre
古拉加斯 gulajiasi 酒桶 gljs
俄洛伊 eluoyi 触手妈 ely
贾克斯 jiakesi 武器 武器大师 jks
卡尔萨斯 kaersasi 死歌 kess
卢锡安 luxian 卢西安 奥巴马 lxa
璐璐 lulu 露露 ll
拉克丝 lakesi 光辉 lks
内瑟斯 neisesi 狗头 nss
奇亚娜 qiyana 琪亚娜 qyn
烈娜塔 lienata 列娜塔 炼金男爵 lnt
雷克顿 leikedun 鳄鱼 lkd
莎弥拉 shamila 莎米拉 sml
萨勒芬妮 salefenni 萨拉芬妮 粉毛 slfn
崔丝塔娜 cuisitana 小炮 cstn
阿木木 amumu 木木 amm
巴德 bade bd
布隆 bulong bl
贝蕾亚 beileiya 贝雷亚 bly
德莱文 delaiwen 德子 dlw
艾克 aike ak
伊芙琳 yifulin 寡妇 yfl
加里奥 jialiao 加里奥 加里 傀儡 jla
卡莎 kasha ks
奎桑提 kuisangti 黑哥 kst
玛尔扎哈 maerzhaha 蚂蚱 马尔扎哈 mezh
赛娜 saina 塞纳 塞娜 sn
斯维因 siweiyin 乌鸦 swy
辛德拉 xindela 球女 xdl
提伯斯 tibosi 熊 提波斯 tbs
佛耶戈 foyege 破败王 佛爷 维耶戈 fyg
阿狸 ali 狐狸 al
阿利斯塔 alisita 牛头 alst
拉露恩 laluen 月妹 lle
阿萝拉 aluola 兔子 阿罗拉 all
盖伦 gailun 盖伦 盖子 gl
格雷福斯 geleifusi 男枪 glfs
烬 jin 戏命师 j
金克丝 jinkesi 金克斯 爆爆 jks
凯尔 kaier 天使 ke
蕾欧娜 leiouna 日女 女坦 曙光 lon
洛克 luoke lk
梅尔 meier me
希瓦娜 xiwana 龙女 xwn
锤石 chuishi cs
薇恩 weien vn we
孙悟空 sunwukong 猴子 swk
霞 xia x
亚索 yasuo 风男 ys
永恩 yongen ye
约里克 yuelike 掘墓 ylk
悠米 youmi 猫咪 ym
扎克 zhake zk
阿卡丽·K/DA akalikda 阿卡丽 kda akl
阿卡丽·真伤 akalizhenshang 阿卡丽 真伤 akl
厄斐琉斯 efeiliusi 月男 efls
蒙多医生 mengduoyisheng 蒙多 mdys
格温 gewen 剪刀妹 gw
迦娜 jiana 风女 jn
李青 liqing 盲僧 瞎子 lq
厄运小姐 eyunxiaojie 女枪 好运姐 mf eyxj
莫德凯撒 modekaisa 铁男 金属 mdks
奈德丽 naideli 豹女 ndl
努努 nunu 雪人 nn
派克 paike 水鬼 pk
芮尔 ruier 瑞尔 re
塔莉垭 taliya 岩雀 tly
提莫 timo tm
崔斯特 cuisite 卡牌 cst
蔚 wei w
弗拉基米尔 fulajimier 吸血鬼 fljme
泽丽 zeli zl
纳什男爵 nashinanjue 大龙 男爵 nsnj
洛 luo l
史密奇 shimiqi 老鼠 鼠鼠 米老鼠 smq
娑娜 suona 琴女 sn
`;
const aliases=Object.fromEntries(roman.trim().split('\n').map(row=>{
  const [name,...rest]=row.split(' ');
  return [name,rest.join(' ')];
}));
const clean=s=>String(s??'').toLowerCase().replace(/[\s·/（）()#._-]/gu,'');
const index=Object.fromEntries(Object.values(units).map(u=>[u.name,
  [u.name,u.full,u.id,...aliases[u.name].split(' '),u.role,...u.traits].map(clean)]));
function matches(n,text){
  const q=clean(text);
  return !q||index[n].some(s=>s.includes(q));
}
function filterGrid(mode,cost,text,pool){
  return R.playerNames.filter(n=>(!cost||units[n].cost===cost)
    &&(mode!=='pool'||R.ensembleNames.includes(n)||pool.includes(n))
    && (matches(n,text) || (pool.includes(n)&&'合奏'.includes(text.trim()))));
}
function filterPools(text,names=[]){
  const tokens=text.trim().split(/[ ,，、+]+/).filter(Boolean);
  return R.matchPools(names).filter(i=>tokens.every(q=>/^#?\d+$/.test(q)
    ?i+1===Number(q.replace('#','')):pools[i].some(n=>matches(n,q))));
}
module.exports={matches,filterGrid,filterPools,aliases};
