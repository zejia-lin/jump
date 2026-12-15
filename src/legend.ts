import type {
  MineState,
  PickupCategory,
  PickupKind,
  PickupState,
  ProjectileKind,
  ProjectileState,
} from './core/types';
import { drawProjectile } from './render2d/TankSprites';
import { drawFireZoneHD, drawMineHD, drawPickupCrateHD } from './render2d/TileSprites';
import {
  armorBarSvg,
  armorHeartSvg,
  eagleSvg,
  enemyTankSvg,
  firepowerShellsSvg,
  keyboardActionSvg,
  levelRampSvg,
  mineRadarSvg,
  miniLifeTankSvg,
  pauseActionSvg,
  speedChevronsSvg,
  spiderWebSvg,
  stageFlagSvg,
} from './ui/HudIcons';

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width * 2;
  c.height = height * 2;
  c.style.width = `${width}px`;
  c.style.height = `${height}px`;
  const ctx = c.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return c;
}

function renderPickupCanvas(kind: PickupKind, category: PickupCategory, size = 56): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d')!;
  const pickup: PickupState = {
    id: `legend_${kind}`,
    kind,
    category,
    col: 2,
    row: 2,
    x: 4,
    y: 4,
    width: size - 8,
    height: size - 8,
    ttl: null,
  };
  drawPickupCrateHD(ctx, pickup, 0.45);
  return c;
}

function renderProjectileCanvas(kind: ProjectileKind, width = 128, height = 54): HTMLCanvasElement {
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d')!;
  const proj: ProjectileState = {
    id: `legend_proj_${kind}`,
    ownerId: 'p1',
    ownerTeam: 'PLAYER',
    ownerPlayerId: 1,
    kind,
    x: width * 0.62,
    y: height * 0.5,
    vx: 300,
    vy: 0,
    direction: 'RIGHT',
    speed: 300,
    radius: 4,
    damage: 1,
    powerLevel: 1,
    armorPierceRemaining: kind === 'AP_SHELL' ? 5 : undefined,
  };
  ctx.save();
  // Add subtle preview trail puffs/sparks for HE, FLAME, AP so poster shows live combat contrast
  if (kind === 'HE_SHELL') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(100,116,139,0.42)' : 'rgba(203,213,225,0.52)';
      ctx.beginPath();
      ctx.arc(proj.x - 20 - i * 11, proj.y + (i % 2 === 0 ? -2.5 : 2.5), 4 + i * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'FLAME_SHELL') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(249,115,22,0.55)' : 'rgba(254,240,138,0.85)';
      ctx.beginPath();
      ctx.arc(proj.x - 18 - i * 10, proj.y + Math.sin(i * 2.1) * 6, 3.8 - i * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'AP_SHELL') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const sx = proj.x - 24 - i * 11;
      const sy = proj.y + (i % 2 === 0 ? -4.5 : 4.5);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 9, sy);
      ctx.stroke();
    }
  }
  ctx.translate(proj.x, proj.y);
  ctx.scale(1.55, 1.55);
  ctx.translate(-proj.x, -proj.y);
  drawProjectile(ctx, proj, 0.32);
  ctx.restore();
  return c;
}

function renderFireAreaCanvas(width = 128, height = 54): HTMLCanvasElement {
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d')!;
  const cell = 16;
  const startX = (width - cell * 3) * 0.5;
  const startY = (height - cell * 3) * 0.5;
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 3; col++) {
      drawFireZoneHD(ctx, startX + col * cell, startY + r * cell, cell, 0.45, col + 2, r + 2, 1, false);
    }
  }
  return c;
}

function renderMineCanvas(ownerTeam: 'PLAYER' | 'ENEMY', size = 56): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);
  ctx.scale(2.1, 2.1);
  const mine: MineState = {
    id: `legend_mine_${ownerTeam}`,
    ownerId: 'legend',
    ownerTeam,
    col: 1,
    row: 1,
    x: 0,
    y: 0,
    radius: 6,
    damage: 2,
    blastRadiusHalfTiles: 1,
    detected: true,
    armTimer: 0,
  };
  drawMineHD(ctx, mine, 0.35);
  ctx.restore();
  return c;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const root = document.getElementById('root')!;

// Header
const header = el('div', 'header');
header.append(
  el('h1', '', '《坦克大战 2004》正版三色浮雕宝物 · 战车 · 地形 & HUD 全图鉴'),
  el('div', 'sub', '正版风格规范：红=武器/弹药 · 黄=自身升级/5件装备 · 银白=战术道具/加分宝物（半透明无底色纯剪影浮雕）'),
);
root.append(header);

// ============================================================================
// 1. ALL 9 TANKS (REAL HD PNGs AT RELATIVE SCALE!)
// ============================================================================
const secTanks = el('div', 'section');
secTanks.append(el('div', 'sec-title', '一、全部 9 款战车（己方王牌 1P/2P + 7 大敌方兵种 · 按实机相对体型与装甲/移速排序）'));
const tankGrid = el('div', 'grid grid-9');

const TANKS = [
  { img: '/assets/tank_p1.png', px: 54, name: '1P 王牌主角', badge: 't-hero', bText: '己方 1P', armor: '初始3/满5甲', spd: '1.00x', desc: '默认速射机枪(250发)，可升级主炮与移速' },
  { img: '/assets/tank_p2.png', px: 54, name: '2P 王牌主角', badge: 't-hero', bText: '己方 2P', armor: '初始3/满5甲', spd: '1.00x', desc: '双人同屏独立命数/护盾/副武器/装备' },
  { img: '/assets/tank_enemy_standard.png', px: 42, name: '普通坦克', badge: 't-r1', bText: '普通兵种', armor: '0 格甲', spd: '1.00x', desc: '体型小巧无装甲，1发主炮即毁' },
  { img: '/assets/tank_enemy_rapid.png', px: 48, name: '轻速射坦', badge: 't-wp', bText: '极速突击', armor: '1 格甲', spd: '1.42x 最快', desc: '尖头双喷极速冲家，概率掉速射机枪' },
  { img: '/assets/tank_enemy_assault.png', px: 54, name: '重速射坦', badge: 't-wp', bText: '连射压制', armor: '2 格甲', spd: '1.20x 较快', desc: '速射机枪压制并截弹，概率掉速射机枪' },
  { img: '/assets/tank_enemy_mine.png', px: 51, name: '布雷坦克', badge: 't-wp', bText: '隐蔽布雷', armor: '2 格甲', spd: '0.95x 中速', desc: '巡逻埋设紧凑隐蔽地雷，概率掉地雷' },
  { img: '/assets/tank_enemy_flame.png', px: 56, name: '喷火坦克', badge: 't-wp', bText: '纵火蔓延', armor: '3 格甲', spd: '0.76x 慢', desc: '巨型双红燃料罐，烧林蔓延，掉燃烧弹' },
  { img: '/assets/tank_enemy_demo.png', px: 64, name: '重型爆破坦', badge: 't-r3', bText: '重型攻城', armor: '4 格甲', spd: '0.62x 更慢', desc: '爆破弹(3格甲/清雷/不破钢)，掉爆破弹' },
  { img: '/assets/tank_enemy_ap.png', px: 64, name: '重型穿甲坦', badge: 't-r3', bText: '满甲巨兽', armor: '5 满甲', spd: '0.50x 最慢', desc: '电磁轨炮穿甲弹(一击必杀/破钢)，掉穿甲弹' },
];

for (const t of TANKS) {
  const card = el('div', 'card');
  const vis = el('div', 'visual');
  const img = el('img', 'tank');
  img.src = t.img;
  img.style.width = `${t.px}px`;
  img.style.height = `${t.px}px`;
  vis.append(img);
  card.append(vis, el('div', 'name', t.name));
  const tags = el('div', 'tags');
  tags.append(el('span', `tag ${t.badge}`, t.bText), el('span', 'tag t-armor', t.armor), el('span', 'tag t-spd', t.spd));
  card.append(tags, el('div', 'desc', t.desc));
  tankGrid.append(card);
}
secTanks.append(tankGrid);
root.append(secTanks);

// ============================================================================
// 2. RED FAMILY — WEAPONS & AMMO (6) + GROUND MINES (2)
// ============================================================================
const secRed = el('div', 'section');
secRed.append(el('div', 'sec-title sec-red', '二、🔴 红色系：武器与弹药（断角细框 · 纯外形区分）+ 地上地雷形态'));
const redGrid = el('div', 'grid grid-8');

const RED_ITEMS: Array<{
  kind: PickupKind;
  category: PickupCategory;
  name: string;
  tag: string;
  desc: string;
}> = [
  { kind: 'AMMO_CRATE', category: 'POWERUP', name: '增加强化子弹', tag: 'T1 弹药+50%', desc: '子弹束剪影；补充当前副武器50%上限弹药' },
  { kind: 'MACHINE_GUN', category: 'WEAPON', name: '密集火力(机枪)', tag: '250发·默认', desc: '三发斜排机枪弹；0.5甲/发，可拦截敌弹' },
  { kind: 'FLAME_SHELL', category: 'WEAPON', name: '燃烧弹', tag: '100发·3×3火区', desc: '撞击物体展开3×3火焰区域持续4s DoT + 烧林蔓延' },
  { kind: 'AP_SHELL', category: 'WEAPON', name: '穿甲弹', tag: '30发·最慢装填/弹速', desc: '自带5层破甲(少甲穿透减层)+穿红/灰墙+破钢；装填与飞行最慢' },
  { kind: 'HE_SHELL', category: 'WEAPON', name: '爆破弹', tag: '60发·中心4甲/溅射3甲', desc: '次慢装填/弹速；中心破4甲/周围3甲+损底盘减速5s+紧凑炸墙清雷，不破钢' },
  { kind: 'MINE', category: 'WEAPON', name: '隐蔽地雷', tag: '50枚', desc: '圆形压盘地雷；打2甲+35%炸飞传送，不破墙' },
];

for (const item of RED_ITEMS) {
  const card = el('div', 'card');
  const vis = el('div', 'visual visual-sm');
  vis.append(renderPickupCanvas(item.kind, item.category, 56));
  card.append(vis, el('div', 'name', item.name));
  const tags = el('div', 'tags');
  tags.append(el('span', 'tag t-wp', item.tag));
  card.append(tags, el('div', 'desc', item.desc));
  redGrid.append(card);
}

for (const m of [
  { team: 'PLAYER' as const, name: '己方地雷(地上)', tag: '青绿虚环', desc: '己方常显且绝无友伤，敌军踩上即炸' },
  { team: 'ENEMY' as const, name: '敌雷显形(地上)', tag: '红圈闪烁', desc: '默认隐身！靠近或扫雷仪显形，防滑装无视' },
]) {
  const card = el('div', 'card');
  const vis = el('div', 'visual visual-sm');
  vis.append(renderMineCanvas(m.team, 56));
  card.append(vis, el('div', 'name', m.name));
  const tags = el('div', 'tags');
  tags.append(el('span', 'tag t-r2', m.tag));
  card.append(tags, el('div', 'desc', m.desc));
  redGrid.append(card);
}
secRed.append(redGrid);
root.append(secRed);

// ============================================================================
// 2B. ALL 5 PROJECTILE VISUAL EFFECTS + 3x3 FLAME AREA COMPARISON!
// ============================================================================
const secProj = el('div', 'section');
secProj.append(el('div', 'sec-title', '二附、5 种实机飞行弹药美术对比 + 燃烧弹撞击展开 3×3 火焰区域（高对比度轮廓/配色/尾迹）'));
const projGrid = el('div', 'grid grid-6');

const PROJ_DEMOS: Array<{
  kind?: ProjectileKind;
  isFireArea?: boolean;
  name: string;
  tag: string;
  desc: string;
}> = [
  { kind: 'PRIMARY', name: '普通主炮弹', tag: '银灰短钢弹', desc: '短小紧凑经典金属炮弹，零光晕基线对比' },
  { kind: 'MACHINE_GUN', name: '速射机枪弹', tag: '极细亮金曳光针', desc: '细长高频亮黄曳光长尾，可拦截敌方炮弹' },
  { kind: 'AP_SHELL', name: '穿甲轨炮弹', tag: '电光蓝白标枪+激波锥', desc: '超长电光蓝等离子光束+双层音爆锥；破5甲穿透+穿红灰墙' },
  { kind: 'HE_SHELL', name: '高爆火箭弹', tag: '粗壮黑红黄弹+灰烟尾', desc: '2.5倍粗重型尾翼火箭弹+推进烟尾，3×3轰炸清雷' },
  { kind: 'FLAME_SHELL', name: '凝固汽油火球', tag: '翻滚三叉火球+火星', desc: '宽大扭动炽焰火球+飘落火星，撞击即展开一片火海' },
  { isFireArea: true, name: '燃烧弹展开火区', tag: '3×3 区域 DoT', desc: '撞击墙体/坦克后展开 3×3 燃烧区持续 4s 灼烧（敌我双伤）' },
];

for (const pd of PROJ_DEMOS) {
  const card = el('div', 'card');
  const vis = el('div', 'visual');
  vis.style.width = '128px';
  vis.style.height = '54px';
  vis.append(pd.isFireArea ? renderFireAreaCanvas(128, 54) : renderProjectileCanvas(pd.kind!, 128, 54));
  card.append(vis, el('div', 'name', pd.name));
  const tags = el('div', 'tags');
  tags.append(el('span', 'tag t-wp', pd.tag));
  card.append(tags, el('div', 'desc', pd.desc));
  projGrid.append(card);
}
secProj.append(projGrid);
root.append(secProj);

// ============================================================================
// 3. YELLOW FAMILY — SELF UPGRADES (4, BRACKET) + 5 EQUIPMENT (SOLID FRAME)
// ============================================================================
const secYellow = el('div', 'section');
secYellow.append(el('div', 'sec-title sec-yellow', '三、🟡 黄色系：自身强化升级（左 4 断角细框）+ 5 件通用装备（右 5 连续细框 · 有护甲时额外1层装备盾）'));
const yellowGrid = el('div', 'grid grid-9');

const YELLOW_ITEMS: Array<{
  kind: PickupKind;
  category: PickupCategory;
  name: string;
  tagClass: string;
  tag: string;
  desc: string;
}> = [
  { kind: 'ARMOR_UP', category: 'POWERUP', name: '增加防甲', tagClass: 't-r1', tag: 'T1 升级', desc: '空心金心；装甲/护盾 +1 格（上限 5 格）' },
  { kind: 'UPGRADE_SPEED', category: 'POWERUP', name: '加快移速射速', tagClass: 't-r1', tag: 'T1 升级', desc: '>>> 三连箭头；移动与射速等级 +1 (Lv0~3)' },
  { kind: 'UPGRADE_PRIMARY', category: 'POWERUP', name: '火力与发弹数', tagClass: 't-r1', tag: 'T1 升级', desc: '三发竖排炮弹；主炮等级 +1 (Lv2起双发)' },
  { kind: 'SUPER_STAR', category: 'POWERUP', name: '全能金星 ★', tagClass: 't-r3', tag: 'T3 稀有', desc: '立体五角星；同时 防甲+1 & 移速+1 & 火力+1' },
  { kind: 'AMPHIBIOUS', category: 'EQUIPMENT', name: '渡水装', tagClass: 't-eq', tag: '装备·蓝框', desc: '三道水波纹；坦克周身发光蓝框，自由渡河作战' },
  { kind: 'SNOW_TREADS', category: 'EQUIPMENT', name: '雪地防滑装', tagClass: 't-eq', tag: '装备·白翼', desc: '六角雪花；车体两侧白色羽翼，免雪滑且踩雷无事' },
  { kind: 'FRONTAL_ARMOR', category: 'EQUIPMENT', name: '正前方盔甲', tagClass: 't-eq', tag: '装备·金月', desc: '月亮形弯刀；车头弯月金盾，有护甲时正面弹开主炮/机枪' },
  { kind: 'CAMOUFLAGE', category: 'EQUIPMENT', name: '迷彩装', tagClass: 't-eq', tag: '装备·松树', desc: '三层针叶松树；密林深度隐身，烧林失效' },
  { kind: 'RAINBOW_FRAME', category: 'EQUIPMENT', name: '彩框', tagClass: 't-eq', tag: '装备·彩框', desc: '流光棱彩双框；移速+25%、主炮射速/弹速大幅强化' },
];

for (const item of YELLOW_ITEMS) {
  const card = el('div', 'card');
  const vis = el('div', 'visual visual-sm');
  vis.append(renderPickupCanvas(item.kind, item.category, 56));
  card.append(vis, el('div', 'name', item.name));
  const tags = el('div', 'tags');
  tags.append(el('span', `tag ${item.tagClass}`, item.tag));
  card.append(tags, el('div', 'desc', item.desc));
  yellowGrid.append(card);
}
secYellow.append(yellowGrid);
root.append(secYellow);

// ============================================================================
// 4. SILVER-WHITE FAMILY — 8 TACTICAL POWERUPS (BRACKET) + 4 SCORE TOKENS (SOLID)
// ============================================================================
const secWhite = el('div', 'section');
secWhite.append(el('div', 'sec-title sec-white', '四、⚪ 银白色系：战术道具（8 个断角细框）+ 加分宝物（4 个连续圆角细框 · T1→T4 稀有梯度）'));
const whiteGrid = el('div', 'grid grid-6');

const WHITE_ITEMS: Array<{
  kind: PickupKind;
  name: string;
  tierClass: string;
  tierText: string;
  desc: string;
}> = [
  { kind: 'HELMET', name: '无敌头盔', tierClass: 't-r2', tierText: 'T2 战术', desc: '钢盔剪影；10s 全免疫金罩（唯一能挡穿甲弹）' },
  { kind: 'SHOVEL', name: '金鹰保护', tierClass: 't-r2', tierText: 'T2 战术', desc: '保护伞剪影；修复基地围墙并升级钢板墙 18s' },
  { kind: 'SPIDER_WEB', name: '天网锁定', tierClass: 't-r3', tierText: 'T3 稀有', desc: '蜘蛛网剪影；全体敌坦定身困住 10s' },
  { kind: 'GRENADE', name: '超级炸弹', tierClass: 't-r3', tierText: 'T3 稀有', desc: '菠萝手雷剪影；一键清屏炸毁场上全部敌坦' },
  { kind: 'EXTRA_LIFE', name: '增加坦克数目', tierClass: 't-r3', tierText: 'T3 稀有', desc: '侧视小坦克剪影；拾取者剩余命数 +1 (1UP)' },
  { kind: 'GOLDEN_EAGLE', name: '金鹰护佑', tierClass: 't-r4', tierText: 'T4 传说 2%', desc: '展翅雄鹰剪影；老鹰基地命数 +1（跨关持久）' },
  { kind: 'FIRE_EXTINGUISHER', name: '灭火器', tierClass: 't-r2', tierText: 'T2 战术', desc: '喷嘴灭火瓶剪影；瞬间扑灭全图树林火势' },
  { kind: 'MINE_SWEEPER', name: '扫雷仪', tierClass: 't-r2', tierText: 'T2 战术', desc: '雷达扫描屏剪影；全图显形所有敌方隐蔽地雷 15s' },
  { kind: 'SCORE_200', name: '增加 200 分', tierClass: 't-r1', tierText: 'T1 加分', desc: '立体浮雕数字 200；拾取立即加 200 分' },
  { kind: 'SCORE_500', name: '增加 500 分', tierClass: 't-r1', tierText: 'T1 加分', desc: '立体浮雕数字 500；拾取立即加 500 分' },
  { kind: 'SCORE_1000', name: '增加 1000 分', tierClass: 't-r2', tierText: 'T2 加分', desc: '立体浮雕数字 1000；拾取立即加 1000 分' },
  { kind: 'SCORE_2000', name: '增加 2000 分', tierClass: 't-r3', tierText: 'T3 加分', desc: '立体浮雕数字 2000；拾取立即加 2000 分' },
];

for (const p of WHITE_ITEMS) {
  const card = el('div', 'card card-row');
  const vis = el('div', 'visual visual-sm');
  vis.append(renderPickupCanvas(p.kind, 'POWERUP', 56));
  const body = el('div');
  body.append(el('div', 'name', p.name));
  const tags = el('div', 'tags');
  tags.append(el('span', `tag ${p.tierClass}`, p.tierText));
  body.append(tags, el('div', 'desc', p.desc));
  card.append(vis, body);
  whiteGrid.append(card);
}
secWhite.append(whiteGrid);
root.append(secWhite);

// ============================================================================
// 5. TERRAINS (10) & HUD ICONS (10)
// ============================================================================
const secTerrains = el('div', 'section');
secTerrains.append(el('div', 'sec-title', '五、全部地形与基地贴图对照'));
const terrGrid = el('div', 'grid grid-10');

const TERRAINS = [
  { img: '/assets/brick.png', name: '普通砖墙', desc: '1发主炮即碎' },
  { img: '/assets/reinforced_3.png', name: '3血加固砖', desc: '3发主炮，越打越深' },
  { img: '/assets/reinforced_1.png', name: '残血加固砖', desc: '剩1血深灰重裂' },
  { img: '/assets/steel.png', name: '钢板墙', desc: '仅穿甲弹可破！' },
  { img: '/assets/energy.png', name: '能量墙', desc: '绝对不可破坏' },
  { img: '/assets/forest.png', name: '茂密树林', desc: '遮罩隐蔽/可蔓延燃烧' },
  { img: '/assets/scorched.png', name: '烧干树林', desc: '烧尽永久视野通透' },
  { img: '/assets/river.png', name: '河流', desc: '需渡水装，子弹可过' },
  { img: '/assets/snow.png', name: '雪地', desc: '惯性打滑，防滑装免滑' },
  { img: '/assets/eagle_alive.png', name: '老鹰基地', desc: '默认3命，跨关持久' },
];

for (const tr of TERRAINS) {
  const card = el('div', 'card');
  const vis = el('div', 'visual visual-sm');
  const img = el('img', 'tile');
  img.src = tr.img;
  vis.append(img);
  card.append(vis, el('div', 'name', tr.name), el('div', 'desc', tr.desc));
  terrGrid.append(card);
}
secTerrains.append(terrGrid);
root.append(secTerrains);

const secHud = el('div', 'section');
secHud.append(el('div', 'sec-title', '六、2004 正版风格四角半透明纯图标 HUD 速查（左上/右上分数命数 · 左下/右下装甲武器等级）'));
const hudGrid = el('div', 'grid grid-10');

const HUD_ITEMS: Array<{ html: string; isPips?: boolean; name: string; desc: string }> = [
  {
    html: `${miniLifeTankSvg(1)}${miniLifeTankSvg(1)}`,
    isPips: true,
    name: '左上/右上命数',
    desc: '分数下方微型坦克排=剩余命数',
  },
  {
    html: `${armorHeartSvg()}${armorBarSvg('full')}${armorBarSvg('half')}${armorBarSvg('empty')}`,
    isPips: true,
    name: '心形+5格竖甲',
    desc: '满/半/空金条；无敌变耀金',
  },
  {
    html: `${speedChevronsSvg()}${levelRampSvg(2)}`,
    isPips: true,
    name: '移速阶梯条',
    desc: '>>> + 绿黄红阶梯(0~3级)',
  },
  {
    html: `${firepowerShellsSvg()}${levelRampSvg(3)}`,
    isPips: true,
    name: '主炮阶梯条',
    desc: '三弹 + 绿黄红阶梯(Lv2双发)',
  },
  { html: stageFlagSvg(), name: '当前关卡', desc: '顶部：关卡编号 01/02...' },
  { html: enemyTankSvg(), name: '剩余敌军', desc: '顶部：场上+未刷敌坦总数' },
  { html: eagleSvg('secure'), name: '老鹰命数', desc: '顶部：基地跨关剩余命数' },
  { html: eagleSvg('fortified'), name: '钢板加固', desc: '青色护盾+倒计时秒数' },
  { html: spiderWebSvg(), name: '蜘蛛网计时', desc: '全图困敌剩余秒数' },
  { html: `${mineRadarSvg()}${keyboardActionSvg()}${pauseActionSvg(false)}`, isPips: true, name: '扫雷/键位/暂停', desc: '扫雷倒计时 · 改键与暂停' },
];

for (const hi of HUD_ITEMS) {
  const card = el('div', 'card');
  const vis = el('div', 'visual visual-hud');
  const box = el('div', hi.isPips ? 'svg-pips' : 'svg-box');
  box.innerHTML = hi.html;
  vis.append(box);
  card.append(vis, el('div', 'name', hi.name), el('div', 'desc', hi.desc));
  hudGrid.append(card);
}
secHud.append(hudGrid);
root.append(secHud);
