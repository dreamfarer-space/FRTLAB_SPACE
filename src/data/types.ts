/** [x, z, w, d] in cm. +X = East, +Z = South */
export type Rect = [number, number, number, number];

/** [hingeX, hingeZ, radiusCm, closedAngleRad, swingSign(+1|-1), label?] */
export type DoorSpec = [number, number, number, number, number, string?];

/** Window segment with orientation metadata */
export interface WindowSpec {
  rect: Rect;
  /** Whether the window has a white 4-bar safety guardrail in front */
  guardrail?: boolean;
  /** Side of the window facing inside the room ('N' | 'S' | 'E' | 'W') for guardrail offset */
  insideDir: 'N' | 'S' | 'E' | 'W';
  /** Exterior gray roller blind vs interior Venetian blind */
  blindStyle: 'roller' | 'venetian';
}

export type ItemCategory =
  | 'table'     // 实验桌与工位
  | 'esd'       // 电子测试与绿台
  | 'fab'       // 3D打印与加工设备
  | 'robot'     // 机器人与测试场
  | 'storage'   // 柜架与安全设施
  | 'seat'      // 座椅
  | 'generic';  // 通用方块

export type ModelStyle =
  | 'esd_bench'
  | 'motor_cab'
  | 'printer_table_1'
  | 'printer_table_2'
  | 'chiller'
  | 'chamber'
  | 'folding_screen'
  | 'rack_steel'
  | 'filament_cart'
  | 'cnc_crate'
  | 'purifier'
  | 'router_table'
  | 'leaning_board'
  | 'yellow_table'
  | 'wood_desk'
  | 'white_desk'
  | 'folding_table'
  | 'arena'
  | 'tv_stand'
  | 'yellow_cab'
  | 'blue_step_rack'
  | 'go2_case'
  | 'wheel_rover'
  | 'dual_arm_robot'
  | 'purple_pillar'
  | 'gantry_stand'
  | 'flight_cases'
  | 'black_cart'
  | 'easel'
  | 'narrow_shelf'
  | 'white_cab'
  | 'drawer_unit'
  | 'hand_truck'
  | 'folded_table_stack'
  | 'wrapped_pallet'
  | 'extinguisher'
  | 'mesh_chair'
  | 'white_chair'
  | 'beige_chair'
  | 'gray_swivel'
  | 'stool'
  | 'block';

export interface CatalogItem {
  id: string;
  label: string;
  w: number;
  d: number;
  h: number;
  category: ItemCategory;
  style: ModelStyle;
  /** Default 2D fill/accent hex color */
  color: string;
  /** Optional tabletop prop identifier (e.g., 'hexapod', 'lidar', 'mini_rover', 'arm', 'laptop', 'monitor') */
  prop?: string;
}

/** Custom override spec [label, w, d, h] */
export type CustomSpec = [string, number, number, number];

/** [centerX, centerZ, rotQuarter(0|1|2|3), catalogId, optionalCustomSpec?] */
export type FurnitureRow = [number, number, 0 | 1 | 2 | 3, string, CustomSpec?];

export type LayoutMap = Record<string, FurnitureRow>;

export interface FloorZone {
  id: string;
  label: string;
  rect: Rect;
  fill2d: string;
  stroke2d: string;
  color3d: number;
  labelColor: string;
}

export interface ZoneSign3D {
  x: number;
  y: number;
  z: number;
  text: string;
  layer?: 'marks' | 'robots';
}

export interface InsideCameraPreset {
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
  note: string;
}

export type ViewName = '3D 全景' | '场内' | '平面' | '加工打印区' | '主实验大厅';

export interface LayerToggles {
  walls: boolean;
  labels: boolean;
  marks: boolean;
  robots: boolean;
  ceiling: boolean;
}

export interface PlanExportFile {
  room: 'frtlab';
  version: string;
  id: number;
  units: 'cm';
  positions: LayoutMap;
}
