import type { Block } from './frontage';

// East to west on BOTH sides. A bay is a walking/test axis, not a tenancy.
// Empty titles keep their interior/display type but make no claim on the sign.
// See docs/manual-landmark-evidence.md for the limits of each shot.
export const cafeDoor = { x: -260, z: 508, y: .18, yaw: 0 };
const paper=0xece9df, red=0xb62b30, blue=0x20569b, coal=0x31353d, tea=0x7a4833;
export const east: Block[] = [
  // Z18: short slate roof by the alley, longer roof under the round skylight west of it.
  {west:-212,east:-186,front:509,depth:14,height:8.3,wall:0xe1d8c7,style:'band',roof:'slate',shops:[
    ['',blue],['',paper]]},
  {west:cafeDoor.x-9,east:cafeDoor.x+45,front:cafeDoor.z,depth:19,height:11,wall:0xd4cabb,style:'band',roof:'lantern',shops:[
    ['',tea],['',paper],['',0x324e43,'cafe']]},
  {west:-341,east:-271,front:506,depth:32,height:18.5,wall:0xe4d7c1,style:'arcade',steps:2,shops:[
    ['',red],['',0xac5765,'clothes'],['',0xa42627,'clothes'],['',0x323447,'clothes'],['',red,'food']]},
  {west:-284,east:-236,front:550,south:true,depth:19,height:14.8,wall:0xe4dfd0,style:'band',roof:'blue',shops:[
    ['',0x6f392f,'books'],['',blue],['',coal]]},
  {west:-342,east:-286,front:553,south:true,depth:46,height:17.7,wall:0xc4a069,style:'gold',steps:2,shops:[
    ['',red],['',0x9c241e,'clothes'],['百米百糕',0xc45c3e,'food'],['雪丹枝 品牌女装工厂店',0x95b0a8,'clothes']]},
];

// 0005 00:12–02:42. Recessed Clothing World courtyard (z=495.5), projecting 1F
// Haoxianglai + Yidunzhou pavilion (z=503.5), then deep setback to Shunbang (z=493).
export const square:Block[]=[
  {west:-421,east:-385,front:495.5,depth:48,height:20.8,wall:0xcabba7,style:'grille',steps:2,cornerFascia:true,shops:[
    ['联德手机连锁',0xe9bc54,'phone'],['六康银楼',0x8f282a,'gold'],['商 场 入 口',blue,'clothes'],['云朵影巢酒店',0x2a2f38]]},
  {west:-441,east:-421,front:503.5,depth:10.5,height:5.65,wall:0xcabba7,style:'pavilion',steps:4,shops:[
    ['好想来 品牌零食',red,'food'],['好想来 品牌零食',red,'food']]},
  {west:-454,east:-441,front:503.5,depth:10.5,height:5.65,wall:0xcabba7,style:'pavilion',steps:4,shops:[
    ['壹顿粥',0x3a2a28,'food']]},
  {west:-575,east:-458,front:493,depth:53,height:25.2,wall:0xc9baa8,style:'stone',steps:3,shops:[
    ['中国移动  5G',blue,'phone'],['联德手机',0xe9bc54,'phone'],['vivo',coal,'phone'],['八方通讯',coal,'phone'],['中国移动',0x18347b,'phone'],['HONOR',0x4f4843,'phone'],['oppo',0x414642,'phone'],['HUAWEI',coal,'phone'],['客 房',0x382f2b]]},
  // Z18 shows an open car park here, with a low blue roof along its south edge.
  // Preserve four inferred doors there instead of building across the forecourt.
  {west:-433,east:-394,front:577,south:true,depth:12,height:5.1,wall:0xd8d0bf,style:'band',roof:'blue',shops:[
    ['',0x6e4437],['',red,'clothes'],['',0x284a5a,'clothes'],['',coal,'clothes']]},
  {west:-578,east:-439,front:551,south:true,depth:40,height:16,wall:0xe0d8c8,style:'band',shops:[
    ['医 药',paper],['中国移动',blue,'phone'],['同仁眼镜',coal],['',red],['',0x684738,'clothes'],['',paper,'clothes'],['',0x476455],['',blue]]},
];

// 0005 02:42–05:54. The purple Huayu board is ACROSS Market Street (05:36–05:48).
export const westGate:Block[]=[
  {west:-651,east:-604,front:503,depth:16.5,height:16.1,wall:0xeee9dd,style:'band',steps:2,shops:[
    ['小米之家',paper,'phone'],['联德手机连锁',0xe9bc54,'phone'],['',coal,'phone'],['',red]]},
  {west:-708,east:-653,front:506,depth:17,height:11.3,wall:0xd4c3ac,style:'market',steps:3,shops:[
    ['5元3件',red],['2元优品',paper],['香甜糯  中国好栗子',tea,'food'],['',0x95252f,'food'],['',blue],['',0x94606a,'clothes']]},
  {west:-742,east:-710,front:503,depth:23,height:14.5,wall:0xe8decf,style:'band',steps:4,shops:[
    ['阳光名酒行',paper,'food'],['',0x97ad45,'optician'],['',0x283746]]},
  {west:-650,east:-605,front:552,south:true,depth:29,height:19,wall:0xd5d3c6,style:'band',shops:[
    ['',0x13754b,'post'],['',0x13754b,'post'],['',0x13754b,'post']]},
  {west:-742,east:-654,front:551,south:true,depth:22,height:13.3,wall:0xc1ad92,style:'market',shops:[
    ['',coal],['',tea],['',0x7b3935,'clothes'],['',blue,'clothes'],['',0x405842,'food'],['',0x8e3f35],['',red]]},
];

// 0005 05:54–08:06 & 0010 facing back east. Leave the central market alley open.
// Seated on natural lower ground below the rising Fuqi Bridge approach ramp.
export const market:Block[]=[
  {west:-808,east:-766,front:498,roofAC:true,depth:20,height:9.3,wall:0xe2d6c6,style:'market',shops:[
    ['车 业',red],['金亿恋珠宝',0x337c76,'gold'],['电子配匙',0x763f36],['金亿恋珠宝 · 黄金加工',0x76222a,'gold']]},
  {west:-876,east:-822,front:496,roofAC:true,depth:28,height:10.2,wall:0xcdad63,style:'market',shops:[
    ['千禧家纺',paper],['',blue],['海王健康医药',paper],['齐鲁办公',0x47566d],['',0x722628]]},
  {west:-917,east:-880,front:494,depth:15,height:7.9,wall:0xe2d7bf,style:'band',shops:[
    ['',0x325885],['',red],['',0x784a37]]},
  {west:-900,east:-842,front:552,south:true,depth:21,height:11.7,wall:0xd7cdc0,style:'market',shops:[
    ['',blue],['',red],['',paper],['',0x88363b],['',0x24594d]]},
];
