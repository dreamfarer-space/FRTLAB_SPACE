import type {
  CatalogItem,
  CustomSpec,
  DoorSpec,
  FloorZone,
  FurnitureRow,
  InsideCameraPreset,
  LayoutMap,
  Rect,
  WindowSpec,
  ZoneSign3D,
} from './types';

/**
 * FRTLAB 实验室建筑空间数据（单位：cm）
 * 坐标系：+X 向东（右），+Z 向南（下），+Y 向上（层高 300 cm）
 * 空间结构：
 *   - 主实验大厅（东西向，位于北侧）：X ∈ [0, 1800]，Z ∈ [0, 800]（18.0 m × 8.0 m）
 *   - 加工与 3D 打印区（南北向，西端向南延伸）：X ∈ [0, 540]，Z ∈ [800, 1350]（5.4 m × 5.5 m）
 *
 * 朝向约定（所有 2D 与 3D 组件严格统一）：
 *   本地坐标系下：背面在 -Z（靠墙侧），正面在 +Z（操作面/门面/座椅面向）
 *   q = 0：正面朝南 (+Z)，背靠北墙
 *   q = 1：正面朝东 (+X)，背靠西墙
 *   q = 2：正面朝北 (-Z)，背靠南墙
 *   q = 3：正面朝西 (-X)，背靠东墙
 */

export const PLAN_VERSION = 'frtlab-plan-a-v1';
export const CEILING_HEIGHT = 300;
export const WALL_THICKNESS = 20;

/** L 型建筑外壳外轮廓顶点（顺时针，用于 2D 地板底板与阴影） */
export const SHELL_POLYGON: [number, number][] = [
  [0, 0],
  [1800, 0],
  [1800, 800],
  [540, 800],
  [540, 1350],
  [0, 1350],
];

/** L 型地板矩形分解（用于 3D 地板底板） */
export const FLOOR_SLABS: Rect[] = [
  [0, 0, 1800, 800],
  [0, 800, 540, 550],
];

/** 外包边界 [left, top, right, bottom]（净内墙面） */
export const ROOM_BOUNDS: [number, number, number, number] = [20, 20, 1780, 1330];

/** L 型东南缺口室外禁区（参与碰撞检测，防止家具拖出 L 型外） */
export const EXTERIOR_VOID: Rect = [520, 780, 1300, 590];

/** 实心墙体段 [x, z, w, d] */
export const SOLID_WALLS: Rect[] = [
  // 东端整墙：皇家蓝「未来科创工坊」洞洞板墙（背墙）
  [1780, 55, 20, 690],
  // 南侧主内墙（东段：蓝墙角至主入口双开门东侧）
  [1675, 780, 70, 20],
  // 南侧主内墙（中东段：主入口双开门西侧至突出墙垛）
  [1480, 780, 35, 20],
  // 南侧主内墙（中段：突出墙垛西侧至次级双开门东侧）
  [795, 780, 620, 20],
  // 南侧主内墙（拐角衔接段：次级双开门西侧至内拐角方柱）
  [595, 780, 40, 20],
  // 加工打印翼东内墙（北段实墙：内拐角柱至百叶隔断）
  [520, 810, 20, 130],
  // 加工打印翼东内墙（南端收口）
  [520, 1310, 20, 40],
];

/** 标志性蓝洞洞板工具墙内侧挂载区域（位于东墙内表面 X = 1776..1780） */
export const BLUE_PEGBOARD_WALL = {
  x: 1776,
  zStart: 55,
  zEnd: 745,
  height: 300,
  title: '未来科创工坊',
};

/** 结构方柱 [x, z, w, d] */
export const COLUMNS: Rect[] = [
  [0, 0, 55, 55],       // 西北角柱
  [330, 0, 65, 60],     // 北窗柱 1（木桌工位后方）
  [925, 0, 65, 60],     // 北窗柱 2（围栏场与电视旁）
  [1420, 0, 65, 60],    // 北窗柱 3（窗边工位与白抽屉柜旁）
  [1745, 0, 55, 55],    // 东北角柱（蓝洞洞板北端）
  [0, 775, 55, 90],     // 西窗中柱（3D打印桌与电机柜之间的标志白柱）
  [0, 1280, 65, 70],    // 西南角柱（冷水机与靠墙大板旁）
  [520, 725, 75, 85],   // 内 L 拐角大白柱（蓝阶梯架与黄安全柜西侧）
  [1415, 735, 65, 65],  // 南内墙突出墙垛（主入口双开门西侧）
  [1745, 745, 55, 55],  // 东南角柱（蓝洞洞板南端）
];

/** 落地玻璃幕墙与百叶隔断 */
export const WINDOWS: WindowSpec[] = [
  // 北侧长排落地玻璃幕墙（全线配灰卷帘 + 白色四横杆护栏）
  { rect: [55, 0, 275, 20], guardrail: true, insideDir: 'S', blindStyle: 'roller' },
  { rect: [395, 0, 530, 20], guardrail: true, insideDir: 'S', blindStyle: 'roller' },
  { rect: [990, 0, 430, 20], guardrail: true, insideDir: 'S', blindStyle: 'roller' },
  { rect: [1485, 0, 260, 20], guardrail: true, insideDir: 'S', blindStyle: 'roller' },
  // 西侧整排落地玻璃幕墙（北段绿台后 + 南段3D打印桌后）
  { rect: [0, 55, 20, 720], guardrail: false, insideDir: 'E', blindStyle: 'roller' },
  { rect: [0, 865, 20, 415], guardrail: true, insideDir: 'E', blindStyle: 'roller' },
  // 加工打印翼南端落地玻璃幕墙（冷水机与黑屏风后）
  { rect: [65, 1330, 455, 20], guardrail: true, insideDir: 'N', blindStyle: 'roller' },
  // 加工打印翼东侧内百叶玻璃隔断（银货架与小绿台后）
  { rect: [520, 940, 20, 370], guardrail: false, insideDir: 'W', blindStyle: 'venetian' },
];

/** 双开浅木色门扇 [hingeX, hingeZ, radius, closedAngle, swingSign, label] */
export const DOORS: DoorSpec[] = [
  // 主入口浅木双开门（南内墙东段 X=1515..1675，两扇各 80 cm，向室外走廊开启）
  [1515, 790, 80, 0, 1, '主入口双开门'],
  [1675, 790, 80, Math.PI, -1],
  // 次级通道双开门（南内墙中段 X=635..795，位于黄安全柜与蓝阶梯架后方）
  [635, 790, 80, 0, 1, '通道双开门'],
  [795, 790, 80, Math.PI, -1],
];

/** 用于碰撞检测的固定障碍集合 */
export const BLOCKS: Rect[] = [
  ...SOLID_WALLS,
  ...COLUMNS,
  ...WINDOWS.map((w) => w.rect),
  EXTERIOR_VOID,
];

/** 地面功能分区（2D 与 3D 地面微色块标线） */
export const FLOOR_ZONES: FloorZone[] = [
  {
    id: 'fab',
    label: '3D打印与加工区',
    rect: [28, 865, 484, 456],
    fill2d: '#ddeaf23d',
    stroke2d: '#5889a8',
    color3d: 0xdce5ea,
    labelColor: '#255a7c',
  },
  {
    id: 'esd',
    label: '绿色ESD电子台',
    rect: [26, 60, 128, 708],
    fill2d: '#cce8de40',
    stroke2d: '#2c8a72',
    color3d: 0xd5e4df,
    labelColor: '#176c58',
  },
  {
    id: 'desk',
    label: '学生工位协作区',
    rect: [188, 130, 326, 610],
    fill2d: '#f1e4c93d',
    stroke2d: '#b88b47',
    color3d: 0xe6dfd0,
    labelColor: '#8d6224',
  },
  {
    id: 'arena',
    label: '围栏机器人测试场',
    rect: [538, 82, 334, 332],
    fill2d: '#e0e4ec55',
    stroke2d: '#637589',
    color3d: 0xdbe0e5,
    labelColor: '#3d5166',
  },
  {
    id: 'robot_corridor',
    label: '中央机器人调试区',
    rect: [590, 420, 775, 198],
    fill2d: '#d2ece540',
    stroke2d: '#35937f',
    color3d: 0xd5e4df,
    labelColor: '#196f60',
  },
  {
    id: 'pegboard_bay',
    label: '未来科创工具墙',
    rect: [1430, 60, 336, 680],
    fill2d: '#d6e3f73a',
    stroke2d: '#3b67b5',
    color3d: 0xd8e0ec,
    labelColor: '#244e9b',
  },
];

/** 3D 全景悬浮文字标牌（字数均衡统一，7–8 字） */
export const ZONE_SIGNS_3D: ZoneSign3D[] = [
  { x: 1745, y: 265, z: 400, text: '未来科创工具墙' },
  { x: 270, y: 110, z: 1090, text: '3D打印与加工区', layer: 'marks' },
  { x: 85, y: 175, z: 410, text: '绿色ESD电子台', layer: 'marks' },
  { x: 705, y: 65, z: 248, text: '围栏机器人测试场', layer: 'robots' },
  { x: 960, y: 95, z: 495, text: '中央机器人调试区', layer: 'robots' },
  { x: 715, y: 195, z: 745, text: '电池防火安全柜' },
  { x: 335, y: 90, z: 465, text: '学生工位协作区', layer: 'marks' },
];

/** 场内第一人称快捷机位（描述自然简洁、长短均衡） */
export const INSIDE_PRESETS: InsideCameraPreset[] = [
  {
    id: 'hall_west',
    label: '主厅全景',
    pos: [1525, 166, 540],
    target: [360, 96, 440],
    note: '东端向西纵览主厅、中央机器人桌与北侧落地窗',
  },
  {
    id: 'blue_wall',
    label: '工具墙区',
    pos: [1320, 162, 420],
    target: [1780, 145, 400],
    note: '东端皇家蓝「未来科创工坊」洞洞板与零件盒架',
  },
  {
    id: 'robots_pillar',
    label: '双臂与紫柱',
    pos: [1395, 152, 625],
    target: [1155, 95, 445],
    note: '移动双臂机器人、毕业立柱、轮式小车与窗边工位',
  },
  {
    id: 'arena_view',
    label: '围栏测试场',
    pos: [455, 162, 340],
    target: [760, 48, 240],
    note: '灰色围栏测试场、大屏电视与中央机器人桌',
  },
  {
    id: 'yellow_corner',
    label: '安全柜拐角',
    pos: [850, 158, 395],
    target: [570, 105, 860],
    note: '黄色电池安全柜、蓝阶梯架与通往打印区的拐角',
  },
  {
    id: 'esd_yellow',
    label: '绿台与工位',
    pos: [240, 158, 765],
    target: [255, 92, 240],
    note: '西窗绿色 ESD 测试台长排、协作黄桌与学生工位',
  },
  {
    id: 'fab_3dprint',
    label: '3D打印区',
    pos: [375, 160, 895],
    target: [92, 86, 1135],
    note: '两排 3D 打印机、工业冷水机、测试箱与黑屏风',
  },
];

/** 完整设备与家具组件库（尺寸为宽 W × 深 D × 高 H，单位 cm） */
export const CATALOG: Record<string, CatalogItem> = {
  // === 电子测试与绿台 ===
  esd_bench: {
    id: 'esd_bench',
    label: '绿色ESD防静电台',
    w: 140, d: 72, h: 168,
    category: 'esd', style: 'esd_bench', color: '#1f8a6e',
  },
  esd_bench_orange: {
    id: 'esd_bench_orange',
    label: '绿ESD台(带零件柜)',
    w: 140, d: 72, h: 168,
    category: 'esd', style: 'esd_bench', color: '#1f8a6e', prop: 'orange_bins',
  },
  esd_bench_vise: {
    id: 'esd_bench_vise',
    label: '绿ESD台(台钳/秤)',
    w: 140, d: 72, h: 168,
    category: 'esd', style: 'esd_bench', color: '#1f8a6e', prop: 'vise_scale',
  },
  esd_small: {
    id: 'esd_small',
    label: '小型绿ESD实验台',
    w: 150, d: 68, h: 162,
    category: 'esd', style: 'esd_bench', color: '#1f8a6e', prop: 'solder',
  },
  motor_cab: {
    id: 'motor_cab',
    label: '深灰钢柜+电机测试台',
    w: 120, d: 72, h: 122,
    category: 'esd', style: 'motor_cab', color: '#586670',
  },

  // === 3D打印与加工设备 ===
  printer_table_1: {
    id: 'printer_table_1',
    label: '3D打印桌(FIBRE SEEK+A1)',
    w: 140, d: 70, h: 138,
    category: 'fab', style: 'printer_table_1', color: '#3b739c',
  },
  printer_table_2: {
    id: 'printer_table_2',
    label: '3D打印桌(黑AMS+鼓风机)',
    w: 140, d: 70, h: 148,
    category: 'fab', style: 'printer_table_2', color: '#3b739c',
  },
  chiller: {
    id: 'chiller',
    label: '蓝白工业冷水机',
    w: 62, d: 58, h: 92,
    category: 'fab', style: 'chiller', color: '#4589d6',
  },
  chamber: {
    id: 'chamber',
    label: '不锈钢工业测试箱',
    w: 76, d: 78, h: 158,
    category: 'fab', style: 'chamber', color: '#8f9aa3',
  },
  folding_screen: {
    id: 'folding_screen',
    label: '黑色带孔折叠屏风',
    w: 220, d: 18, h: 180,
    category: 'fab', style: 'folding_screen', color: '#2b3137',
  },
  cnc_crate: {
    id: 'cnc_crate',
    label: '桌面精密加工机(托盘)',
    w: 74, d: 68, h: 108,
    category: 'fab', style: 'cnc_crate', color: '#616d78',
  },
  purifier: {
    id: 'purifier',
    label: '白色圆柱空气净化器',
    w: 34, d: 34, h: 68,
    category: 'fab', style: 'purifier', color: '#9ab0ba',
  },
  leaning_board: {
    id: 'leaning_board',
    label: '靠墙木质大板',
    w: 24, d: 66, h: 165,
    category: 'fab', style: 'leaning_board', color: '#c8b38c',
  },

  // === 实验桌与办公工位 ===
  yellow_table: {
    id: 'yellow_table',
    label: '浅黄色弧边协作桌',
    w: 165, d: 85, h: 75,
    category: 'table', style: 'yellow_table', color: '#dfc96a', prop: 'laptop',
  },
  wood_desk: {
    id: 'wood_desk',
    label: '原木色学生工位桌',
    w: 130, d: 65, h: 75,
    category: 'table', style: 'wood_desk', color: '#cbb589', prop: 'monitor',
  },
  wood_desk_arm: {
    id: 'wood_desk_arm',
    label: '原木工位桌(带机械臂)',
    w: 130, d: 65, h: 75,
    category: 'table', style: 'wood_desk', color: '#cbb589', prop: 'desktop_arm',
  },
  white_desk: {
    id: 'white_desk',
    label: '白色电脑工位桌',
    w: 130, d: 65, h: 75,
    category: 'table', style: 'white_desk', color: '#6c97a3', prop: 'monitor',
  },
  folding_table: {
    id: 'folding_table',
    label: '白色带轮折叠实验桌',
    w: 140, d: 68, h: 75,
    category: 'table', style: 'folding_table', color: '#538e96', prop: 'parts',
  },
  folding_table_hex: {
    id: 'folding_table_hex',
    label: '白色双拼折叠桌(多足机)',
    w: 140, d: 122, h: 75,
    category: 'table', style: 'folding_table', color: '#538e96', prop: 'hexapod',
  },
  folding_table_lidar: {
    id: 'folding_table_lidar',
    label: '白色折叠桌(雷达平台)',
    w: 140, d: 68, h: 75,
    category: 'table', style: 'folding_table', color: '#538e96', prop: 'lidar',
  },
  folding_table_rover: {
    id: 'folding_table_rover',
    label: '白色折叠桌(黄臂小车)',
    w: 140, d: 68, h: 75,
    category: 'table', style: 'folding_table', color: '#538e96', prop: 'mini_rover',
  },
  folding_table_drone: {
    id: 'folding_table_drone',
    label: '白色折叠桌(碳纤机架)',
    w: 120, d: 60, h: 75,
    category: 'table', style: 'folding_table', color: '#538e96', prop: 'drone_frame',
  },
  router_table: {
    id: 'router_table',
    label: '白色路由器小方桌',
    w: 55, d: 55, h: 48,
    category: 'table', style: 'router_table', color: '#9ab1b8',
  },

  // === 机器人与测试场 ===
  arena: {
    id: 'arena',
    label: '灰色围栏机器人测试场',
    w: 310, d: 310, h: 46,
    category: 'robot', style: 'arena', color: '#627382',
  },
  go2_case: {
    id: 'go2_case',
    label: '四足机器狗(手提箱上)',
    w: 68, d: 46, h: 52,
    category: 'robot', style: 'go2_case', color: '#4d6575',
  },
  wheel_rover: {
    id: 'wheel_rover',
    label: '地面轮足移动机器人',
    w: 66, d: 48, h: 28,
    category: 'robot', style: 'wheel_rover', color: '#5c7585',
  },
  dual_arm_robot: {
    id: 'dual_arm_robot',
    label: '移动双臂操作机器人',
    w: 74, d: 68, h: 162,
    category: 'robot', style: 'dual_arm_robot', color: '#3b6d82',
  },
  purple_pillar: {
    id: 'purple_pillar',
    label: '紫色「青春不散场」立柱',
    w: 64, d: 64, h: 128,
    category: 'robot', style: 'purple_pillar', color: '#6444b8',
  },
  gantry_stand: {
    id: 'gantry_stand',
    label: '铝合金移动吊架/支架',
    w: 66, d: 60, h: 168,
    category: 'robot', style: 'gantry_stand', color: '#708491',
  },

  // === 柜架与安全设施 ===
  yellow_cab: {
    id: 'yellow_cab',
    label: '黄色防火/电池安全柜',
    w: 112, d: 56, h: 182,
    category: 'storage', style: 'yellow_cab', color: '#e6c31c',
  },
  blue_step_rack: {
    id: 'blue_step_rack',
    label: '蓝色四层阶梯置物架',
    w: 48, d: 36, h: 108,
    category: 'storage', style: 'blue_step_rack', color: '#356ec4',
  },
  tv_stand: {
    id: 'tv_stand',
    label: '黑色移动大屏电视',
    w: 118, d: 52, h: 166,
    category: 'storage', style: 'tv_stand', color: '#344452',
  },
  rack_steel: {
    id: 'rack_steel',
    label: '银色四层钢制货架',
    w: 135, d: 52, h: 185,
    category: 'storage', style: 'rack_steel', color: '#8f9ea6',
  },
  filament_cart: {
    id: 'filament_cart',
    label: '不锈钢耗材卷盘推车',
    w: 88, d: 52, h: 86,
    category: 'storage', style: 'filament_cart', color: '#8398a3',
  },
  flight_cases: {
    id: 'flight_cases',
    label: '白矮柜+三层黑银铝箱',
    w: 80, d: 48, h: 132,
    category: 'storage', style: 'flight_cases', color: '#53616b',
  },
  black_cart: {
    id: 'black_cart',
    label: '黑色金属滚轮小车桌',
    w: 86, d: 56, h: 76,
    category: 'storage', style: 'black_cart', color: '#3d4852',
  },
  easel: {
    id: 'easel',
    label: '木质三脚画架/支架',
    w: 48, d: 44, h: 155,
    category: 'storage', style: 'easel', color: '#c49d68',
  },
  narrow_shelf: {
    id: 'narrow_shelf',
    label: '白色立式窄置物架',
    w: 42, d: 40, h: 148,
    category: 'storage', style: 'narrow_shelf', color: '#9ab0b8',
  },
  white_cab: {
    id: 'white_cab',
    label: '白色设备矮柜',
    w: 108, d: 54, h: 84,
    category: 'storage', style: 'white_cab', color: '#9cb2b8',
  },
  drawer_unit: {
    id: 'drawer_unit',
    label: '白色活动抽屉柜',
    w: 42, d: 50, h: 62,
    category: 'storage', style: 'drawer_unit', color: '#9cb2b8',
  },
  hand_truck: {
    id: 'hand_truck',
    label: '黑色折叠平板推车',
    w: 82, d: 52, h: 88,
    category: 'storage', style: 'hand_truck', color: '#45515c',
  },
  folded_table_stack: {
    id: 'folded_table_stack',
    label: '叠放白色折叠桌',
    w: 94, d: 66, h: 28,
    category: 'storage', style: 'folded_table_stack', color: '#b4c4c8',
  },
  wrapped_pallet: {
    id: 'wrapped_pallet',
    label: '缠膜运输木箱/托盘',
    w: 96, d: 84, h: 52,
    category: 'storage', style: 'wrapped_pallet', color: '#cab793',
  },
  extinguisher: {
    id: 'extinguisher',
    label: '红色双瓶灭火器',
    w: 40, d: 24, h: 56,
    category: 'storage', style: 'extinguisher', color: '#cc3a2b',
  },

  // === 座椅 ===
  mesh_chair: {
    id: 'mesh_chair',
    label: '黑色头枕工学椅',
    w: 58, d: 58, h: 112,
    category: 'seat', style: 'mesh_chair', color: '#46545e',
  },
  white_chair: {
    id: 'white_chair',
    label: '白色带轮实验椅',
    w: 52, d: 52, h: 82,
    category: 'seat', style: 'white_chair', color: '#8ea8b0',
  },
  beige_chair: {
    id: 'beige_chair',
    label: '米白色休闲扶手椅',
    w: 62, d: 58, h: 78,
    category: 'seat', style: 'beige_chair', color: '#c9bba3',
  },
  gray_swivel: {
    id: 'gray_swivel',
    label: '灰色包裹转椅',
    w: 58, d: 58, h: 84,
    category: 'seat', style: 'gray_swivel', color: '#8a959c',
  },
  stool: {
    id: 'stool',
    label: '蓝灰方圆凳',
    w: 36, d: 36, h: 45,
    category: 'seat', style: 'stool', color: '#5c7587',
  },

  // === 通用方块 ===
  generic_box: {
    id: 'generic_box',
    label: '通用设备/自定义方块',
    w: 80, d: 60, h: 80,
    category: 'generic', style: 'block', color: '#788ca8',
  },
};

/** 实景初始排布（逐项对应实拍视频，零碰撞校验通过） */
export function buildInitialRows(): LayoutMap {
  const rows: LayoutMap = {};
  let seq = 0;
  const put = (
    catalogId: string,
    x: number,
    z: number,
    q: 0 | 1 | 2 | 3 = 0,
    custom?: CustomSpec,
  ) => {
    const id = 'p' + (++seq);
    rows[id] = custom ? [x, z, q, catalogId, custom] : [x, z, q, catalogId];
  };

  // =========================================================================
  // 1. 加工 / 3D 打印翼（| 翼，X ∈ [20, 520]，Z ∈ [800, 1330]）
  // =========================================================================
  put('router_table', 88, 822, 1);         // 白柱旁白色路由器小方桌
  put('printer_table_2', 62, 955, 1);      // 3D打印桌 #2（黑AMS + 开放式打印机 + 橙色鼓风机）
  put('printer_table_1', 62, 1110, 1);     // 3D打印桌 #1（FIBRE SEEK + A1）
  put('purifier', 124, 1055, 0);           // 白色圆柱空气净化器
  put('leaning_board', 84, 1292, 0);       // 西南角靠墙大板材
  put('chiller', 152, 1294, 2);            // 蓝白工业冷水机（面向北）
  put('chamber', 240, 1245, 2);            // 不锈钢大型工业测试箱
  put('folding_screen', 378, 1308, 2);     // 黑色带孔金属折叠屏风
  put('esd_small', 480, 1185, 3);          // 靠百叶隔断的小绿ESD台（面向西）
  put('beige_chair', 402, 1185, 1);        // 米白休闲扶手椅（面朝东向小绿台）
  put('rack_steel', 488, 1002, 3);         // 银色四层钢制货架（靠东百叶壁）
  put('filament_cart', 416, 985, 3);       // 不锈钢耗材卷盘推车
  put('cnc_crate', 330, 1075, 2);          // 覆膜木托盘上的桌面精密加工机

  // =========================================================================
  // 2. 西窗长排：电机柜 + 连续 4 张绿色 ESD 防静电实验台（X ≈ 60，Z ∈ [60, 770]）
  // =========================================================================
  put('motor_cab', 60, 706, 1);            // 深灰钢柜 + 电机对拖测试台
  put('esd_bench_orange', 60, 568, 1);     // 绿台 #1（橙色多抽屉零件盒）
  put('esd_bench_vise', 60, 424, 1);       // 绿台 #2（蓝色台钳 + 电子秤）
  put('esd_bench', 60, 280, 1);            // 绿台 #3
  put('esd_bench', 60, 136, 1);            // 绿台 #4（笔记本 + 工具）
  put('mesh_chair', 136, 140, 3);          // 绿台端黑色工学椅（面朝西）

  // 西北角辅助置物区（Z ≈ 25..95，X ∈ [60..326]）
  put('narrow_shelf', 80, 44, 0);          // 白色立式窄置物架
  put('easel', 130, 46, 0);                // 木质三脚画架
  put('black_cart', 200, 52, 0);           // 黑色金属滚轮小车桌
  put('flight_cases', 286, 48, 0);         // 白色矮柜 + 叠放三层黑银铝箱

  // =========================================================================
  // 3. 西中部：浅黄协作桌 + 成对原木色学生工位集群
  // =========================================================================
  put('yellow_table', 318, 672, 0);        // 浅黄色弧边协作桌
  put('white_chair', 284, 598, 0);         // 协作桌北侧白椅
  put('white_chair', 350, 746, 2);         // 协作桌南侧白椅

  // 原木色学生工位 1 排（南排）
  put('wood_desk', 265, 456, 2);
  put('wood_desk_arm', 400, 456, 2);       // 东端配黄色桌面机械臂
  put('mesh_chair', 265, 522, 2);
  put('mesh_chair', 396, 522, 2);
  put('mesh_chair', 330, 390, 0);

  // 原木色学生工位 2 排（北排）
  put('wood_desk', 265, 252, 0);
  put('wood_desk', 400, 252, 0);
  put('mesh_chair', 265, 186, 0);
  put('mesh_chair', 400, 318, 2);

  // =========================================================================
  // 4. 北中部：方形灰色围栏机器人测试场 + 大屏电视 + 矮柜
  // =========================================================================
  put('arena', 705, 248, 0);               // 3.1 m × 3.1 m 方形灰色围栏测试场
  put('gray_swivel', 506, 260, 1);         // 围栏场西侧灰色包裹转椅
  put('white_cab', 662, 52, 0);            // 北窗下白色打印机矮柜 1
  put('tv_stand', 842, 56, 0);             // 黑色大屏移动电视（紧邻围栏与柱子）

  // =========================================================================
  // 5. 南侧内墙：蓝阶梯架 + 黄色安全柜 + 内墙电脑桌 + 门边装配桌与灭火器
  // =========================================================================
  put('blue_step_rack', 625, 756, 2);      // 紧邻内拐角白柱的蓝色四层阶梯架
  put('yellow_cab', 715, 748, 2);          // 标志性黄色防火/电池安全柜
  put('white_chair', 715, 678, 2);         // 安全柜前白色单椅

  // 内墙一字白色学生电脑桌
  put('white_desk', 895, 742, 2);
  put('white_chair', 895, 676, 2);
  put('white_desk', 1030, 742, 2);
  put('mesh_chair', 1030, 676, 2);
  put('white_desk', 1165, 742, 2);
  put('white_chair', 1165, 676, 2);

  // 入口墙垛西侧：垂直双拼白色折叠装配桌 + 铝合金移动吊架
  put('gantry_stand', 1254, 672, 1);
  put('folding_table_drone', 1350, 712, 2);
  put('folding_table_drone', 1350, 646, 0);
  put('stool', 1264, 738, 0);

  // 主入口双开门东侧：红灭火器 + 圆凳
  put('extinguisher', 1712, 764, 2);
  put('stool', 1696, 728, 0);

  // =========================================================================
  // 6. 中央主轴：白色带轮折叠长桌排 + 标志性机器人集群 + 紫色立柱
  // =========================================================================
  put('folding_table_hex', 672, 498, 0);   // 西端双拼宽白桌（带绿黑多足机器人）
  put('folding_table_lidar', 816, 498, 0); // 中央白桌 #2（圆柱激光雷达平台）
  put('folding_table_rover', 960, 498, 0); // 中央白桌 #3（黄色机械臂小车）
  put('folding_table', 1104, 498, 0);      // 中央白桌 #4（零件托盘与仪器）

  put('white_chair', 672, 588, 2);
  put('white_chair', 816, 566, 2);
  put('mesh_chair', 918, 428, 0);
  put('white_chair', 1086, 566, 2);

  // 标志性地面机器人与紫色展示立柱
  put('go2_case', 955, 584, 0);            // 四足机器狗（趴在深灰硬箱上）
  put('wheel_rover', 1185, 580, 3);        // 地面轮足移动机器人底盘
  put('dual_arm_robot', 1230, 456, 0);     // 移动双臂操作机器人（AGV + 双臂）
  put('purple_pillar', 1304, 456, 0);      // 紫色「青春不散场」立柱 + 标定板

  // 靠近蓝洞洞板区的双拼白色协作桌与四把白椅
  put('folding_table', 1502, 412, 2);
  put('folding_table', 1502, 484, 0);
  put('white_chair', 1465, 344, 0);
  put('white_chair', 1540, 344, 0);
  put('white_chair', 1465, 552, 2);
  put('white_chair', 1540, 552, 2);
  put('stool', 1598, 448, 0);

  // =========================================================================
  // 7. 北窗沿线（围栏东侧至蓝洞洞板）：窗边工位桌 + 白抽屉柜
  // =========================================================================
  put('wood_desk', 1118, 175, 0);
  put('white_desk', 1262, 175, 0);
  put('mesh_chair', 1118, 108, 0);
  put('mesh_chair', 1262, 108, 0);
  put('white_chair', 1190, 244, 2);
  put('drawer_unit', 1392, 66, 0);         // 紧贴北窗柱 3 左侧的白色活动抽屉柜

  put('white_desk', 1592, 185, 0);
  put('white_chair', 1556, 118, 0);
  put('white_chair', 1628, 254, 2);

  // =========================================================================
  // 8. 东端「未来科创工坊」蓝洞洞板前方整理区
  // =========================================================================
  put('white_cab', 1742, 650, 3);          // 靠蓝墙南端白色设备矮柜
  put('hand_truck', 1736, 534, 3);         // 黑色折叠平板推车
  put('folded_table_stack', 1712, 430, 3); // 地面叠放折叠白桌
  put('wrapped_pallet', 1605, 622, 0);     // 缠膜木箱/托盘

  return rows;
}

/** 读取某件物品的有效规格 [label, w, d, h] */
export function getRowSpec(row: FurnitureRow): [string, number, number, number] {
  if (row[4]) return row[4];
  const item = CATALOG[row[3]];
  if (!item) return ['未知组件', 60, 60, 75];
  return [item.label, item.w, item.d, item.h];
}

/** 计算组件在 2D 平面上的轴对齐包围盒 [x, z, w, d] */
export function getFootprint(row: FurnitureRow): Rect {
  const [x, z, q] = row;
  let [, w, d] = getRowSpec(row);
  if (q % 2 === 1) [w, d] = [d, w];
  return [x - w / 2, z - d / 2, w, d];
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a[0] < b[0] + b[2] - 0.05 &&
    a[1] < b[1] + b[3] - 0.05 &&
    b[0] < a[0] + a[2] - 0.05 &&
    b[1] < a[1] + a[3] - 0.05
  );
}

/** 校验指定组件是否与墙体、柱子、L型外空域、门扇开启区或其他家具冲突；返回空串表示合法 */
export function checkInvalid(rows: LayoutMap, key: string): string {
  const row = rows[key];
  if (!row) return '';
  const r = getFootprint(row);
  const [x, z, w, d] = r;
  const [left, top, right, bottom] = ROOM_BOUNDS;
  if (x < left - 0.05 || z < top - 0.05 || x + w > right + 0.05 || z + d > bottom + 0.05) {
    return '房间边界';
  }
  if (BLOCKS.some((b) => rectsOverlap(b, r))) {
    return '墙柱、幕墙或 L 型外边界';
  }
  // 检查主入口双开门内侧通行净空区（X ∈ [1515..1675], Z ∈ [720..780]）
  if (rectsOverlap(r, [1515, 720, 160, 60])) {
    return '主入口通行区';
  }
  for (const [k, other] of Object.entries(rows)) {
    if (k !== key && rectsOverlap(r, getFootprint(other))) {
      return k;
    }
  }
  return '';
}

export function validCustomSpec(a: unknown): a is CustomSpec {
  return (
    Array.isArray(a) &&
    a.length === 4 &&
    typeof a[0] === 'string' &&
    a[0].trim().length > 0 &&
    a[0].length <= 32 &&
    !/[<>\u0000-\u001f]/.test(a[0]) &&
    a.slice(1).every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 5 && n <= 3000)
  );
}

export function validateLayout(obj: unknown, version?: string): asserts obj is LayoutMap {
  if (version && version !== PLAN_VERSION) throw new Error('version');
  if (!obj || Array.isArray(obj) || typeof obj !== 'object' || Object.keys(obj).length > 600) {
    throw new Error('layout');
  }
  const map = obj as LayoutMap;
  for (const [id, row] of Object.entries(map)) {
    if (
      !/^(?:p\d{1,4}|n[a-f0-9]{16})$/.test(id) ||
      !Array.isArray(row) ||
      (row.length !== 4 && (row.length !== 5 || !validCustomSpec(row[4]))) ||
      !Number.isFinite(row[0]) ||
      !Number.isFinite(row[1]) ||
      ![0, 1, 2, 3].includes(row[2]) ||
      typeof row[3] !== 'string' ||
      !Object.prototype.hasOwnProperty.call(CATALOG, row[3])
    ) {
      throw new Error('row:' + id);
    }
  }
  for (const id of Object.keys(map)) {
    const hit = checkInvalid(map, id);
    if (hit) throw new Error(`overlap:${id}:${hit}`);
  }
}

export const CATEGORY_LABELS: { id: CatalogItem['category']; label: string }[] = [
  { id: 'table', label: '实验桌' },
  { id: 'esd', label: '电子绿台' },
  { id: 'fab', label: '3D打印' },
  { id: 'robot', label: '机器人' },
  { id: 'storage', label: '柜架' },
  { id: 'seat', label: '座椅' },
  { id: 'generic', label: '通用' },
];

export const LEGEND_ITEMS: { label: string; color: string }[] = [
  { label: '打印加工区', color: '#4589d6' },
  { label: '电子测试台', color: '#1f8a6e' },
  { label: '围栏测试场', color: '#627382' },
  { label: '机器人长桌', color: '#35937f' },
  { label: '蓝洞洞板墙', color: '#2456b5' },
  { label: '防火安全柜', color: '#e6c31c' },
];
