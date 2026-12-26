import type { Block } from './frontage';

// The break between 0004 and 0005 is not on film. Retain the old book cafe as an
// illustrative tenancy here, not a claim about a real business or its floor plan.
export const cafeDoor = { x: -260, z: 508, y: .18, yaw: 0 };
const paper=0xece9df, red=0xb62b30, blue=0x20569b, coal=0x31353d, tea=0x7a4833;
export const east: Block[] = [
  {west:-245,east:-186,front:509,depth:21,height:15,wall:0xdcd6c9,style:'band',shops:[
    ['文印',blue,'books'],['文具 · 办公',paper,'books'],['书画装裱',tea,'books'],['报刊',0x1f6752,'books']]},
  {west:cafeDoor.x-9,east:cafeDoor.x+9,front:cafeDoor.z,depth:19,height:11,wall:0xb99476,style:'band',shops:[['和平街  ·  书咖',0x324e43,'cafe']]},
  {west:-341,east:-271,front:506,depth:32,height:18.5,wall:0xe4d7c1,style:'arcade',steps:2,shops:[
    ['百货',red],['童装',0xac5765,'clothes'],['人民商场',0xa42627,'clothes'],['服 饰',0x323447,'clothes'],['海源零食',red,'food']]},
  {west:-284,east:-236,front:550,south:true,depth:19,height:14.8,wall:0xe4dfd0,style:'band',shops:[
    ['图书',0x6f392f,'books'],['眼 镜',blue],['钟表维修',coal]]},
  {west:-342,east:-286,front:553,south:true,depth:46,height:17.7,wall:0xc4a069,style:'gold',steps:2,shops:[
    ['百货商场',red],['商业大厦',0x9c241e,'clothes'],['珠 宝',tea,'gold'],['鑫源金店',0x9c241e,'gold']]},
];

// 0005 00:12–02:42. The setback of the long phone arcade is deliberate: two
// parking aisles run between the portico and the avenue, not in the cycle lane.
export const square:Block[]=[
  {west:-452,east:-385,front:501,depth:54,height:20.8,wall:0xe1cba8,style:'grille',steps:3,shops:[
    ['联德手机连锁',0xe9bc54,'phone'],['衣世界服装超市',blue,'clothes'],['服装超市',blue,'clothes'],['好想来 品牌零食',red,'food'],['好想来',red,'food']]},
  {west:-575,east:-458,front:493,depth:53,height:25.2,wall:0xc9baa8,style:'stone',steps:3,shops:[
    ['中国移动  5G',blue,'phone'],['联德手机',red,'phone'],['vivo',0x244ba6,'phone'],['八方通讯',coal,'phone'],['中国电信',blue,'phone'],['HONOR',0x282f3d,'phone'],['oppo',0x414642,'phone'],['HUAWEI',coal,'phone'],['家居生活',tea]]},
  {west:-445,east:-385,front:553,south:true,depth:37,height:15.2,wall:0xd8d0bf,style:'arcade',shops:[
    ['惠丰大厦',0x6e4437],['佰思特购物广场',red,'clothes'],['服 饰',0x284a5a,'clothes'],['鞋 城',coal,'clothes']]},
  {west:-578,east:-447,front:551,south:true,depth:40,height:16,wall:0xe0d8c8,style:'band',shops:[
    ['时装',0x642938,'clothes'],['男装',coal,'clothes'],['鞋包',tea],['生活超市',red,'food'],['运动',blue,'clothes'],['文体用品',paper,'books'],['百 货',0x476455],['家电',blue]]},
];

// 0005 02:42–05:54. Unreadable fascias use a category rather than an invented brand.
export const westGate:Block[]=[
  {west:-651,east:-604,front:503,depth:24,height:16.1,wall:0xeee9dd,style:'band',steps:1,shops:[
    ['小米之家',paper,'phone'],['oppo',paper,'phone'],['电讯',coal,'phone'],['手机维修',red,'phone']]},
  {west:-708,east:-653,front:506,depth:17,height:11.3,wall:0xd4c3ac,style:'market',steps:3,shops:[
    ['5元3件',red],['2元商品',0xe9bc54],['香甜糯  中国好栗子',tea,'food'],['阳光名酒行',0x95252f,'food'],['日用百货',blue],['针织',0x94606a,'clothes']]},
  {west:-742,east:-710,front:503,depth:23,height:14.5,wall:0xe8decf,style:'band',shops:[
    ['家居广场',0x692978],['车 业',red],['电子配锁',0x283746]]},
  {west:-650,east:-605,front:552,south:true,depth:29,height:19,wall:0xd5d3c6,style:'band',shops:[
    ['中国邮政  CHINA POST',0x13754b,'post'],['邮政储蓄',0x13754b,'post'],['邮政速递',0x13754b,'post']]},
  {west:-742,east:-654,front:551,south:true,depth:22,height:13.3,wall:0xc1ad92,style:'market',shops:[
    ['钟表',coal],['皮具',tea],['服装',0x7b3935,'clothes'],['缝纫',blue,'clothes'],['茶庄',0x405842,'food'],['家居',0x8e3f35],['五金',red]]},
];

// 0005 05:54–08:06 & 0010 facing back east. Leave the central market alley open.
export const market:Block[]=[
  {west:-808,east:-766,front:498,roofAC:true,depth:20,height:9.3,wall:0xe2d6c6,style:'market',shops:[
    ['家纺',0x337c76],['电子配锁',red],['金 银 珠 宝',0x962728,'gold'],['首饰加工',0x76222a,'gold']]},
  {west:-876,east:-822,front:496,roofAC:true,depth:28,height:10.2,wall:0xcdad63,style:'market',shops:[
    ['千禧家纺',paper],['床上用品',blue],['窗帘',0x703948],['针 织',tea,'clothes'],['服饰',0x722628,'clothes']]},
  {west:-917,east:-880,front:494,depth:15,height:7.9,wall:0xe2d7bf,style:'band',shops:[
    ['布 艺',0x325885],['百货',red],['小商品',0x784a37]]},
  {west:-918,east:-842,front:552,south:true,depth:21,height:11.7,wall:0xd7cdc0,style:'market',shops:[
    ['验光配镜',blue],['康明眼镜总店',red],['家 纺',paper],['服装',0x88363b,'clothes'],['便民商店',0x24594d,'food']]},
];
