import {
  BLOCKS,
  CATALOG,
  PLAN_VERSION,
  ROOM_BOUNDS,
  buildInitialRows,
  checkInvalid,
  getFootprint,
  getRowSpec,
  validateLayout,
} from '../data/frtlabPlan';
import type {
  FurnitureRow,
  LayerToggles,
  LayoutMap,
  PlanExportFile,
  ViewName,
} from '../data/types';

const STORAGE_KEY = 'frtlab.plan.a.v1';

export type StoreListener = () => void;
export type ToastListener = (msg: string, ms: number) => void;

function fmt(n: number): number {
  return Math.round(n * 10) / 10;
}

export class LayoutStore {
  rows: LayoutMap;
  history: LayoutMap[] = [];
  selectedId: string | null = null;
  view: ViewName = '3D 全景';
  mode: 'plan' | '3d' = '3d';
  insidePresetId = 'hall_west';
  trial = true;
  measuring = false;
  measurePoints: [number, number][] = [];
  planFlipped = false;
  layers: LayerToggles = {
    walls: true,
    labels: true,
    marks: true,
    robots: true,
    ceiling: true,
  };
  sceneDirty = true;

  /** Updated by 2D/3D engines so new added items spawn near current camera center */
  focusCenter: [number, number] = [900, 460];

  private listeners = new Set<StoreListener>();
  private toastListeners = new Set<ToastListener>();
  private storageKey = STORAGE_KEY;

  constructor() {
    this.rows = buildInitialRows();
    this.loadSaved();
  }

  private loadSaved() {
    try {
      const embedded = document.getElementById('layout')?.textContent?.trim();
      if (embedded && embedded !== 'null') {
        const parsed = JSON.parse(embedded) as Partial<PlanExportFile>;
        if (parsed.room === 'frtlab' && parsed.positions) {
          validateLayout(parsed.positions, parsed.version);
          this.rows = parsed.positions;
          if (parsed.id) this.storageKey = `${STORAGE_KEY}.${parsed.id}`;
        }
      }
      const savedRaw = localStorage.getItem(this.storageKey);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw);
        validateLayout(saved, PLAN_VERSION);
        this.rows = saved;
      }
    } catch {
      // Fall back safely to validated initial scene layout
      this.rows = buildInitialRows();
    }
  }

  subscribe(fn: StoreListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onToast(fn: ToastListener): () => void {
    this.toastListeners.add(fn);
    return () => this.toastListeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn();
  }

  toast(msg: string, ms = 2400) {
    for (const fn of this.toastListeners) fn(msg, ms);
  }

  cloneRows(): LayoutMap {
    return structuredClone(this.rows);
  }

  getTitle(id: string): string {
    const row = this.rows[id];
    if (!row) return '';
    return `${getRowSpec(row)[0]} ${id.slice(1, 6)}`;
  }

  persist() {
    this.sceneDirty = true;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.rows));
    } catch {
      this.toast('本机未能自动保存，请导出排布文件', 4000);
    }
    this.emit();
  }

  commit(before: LayoutMap, msg?: string) {
    if (JSON.stringify(before) === JSON.stringify(this.rows)) {
      this.emit();
      return;
    }
    this.history.push(before);
    if (this.history.length > 100) this.history.shift();
    this.persist();
    if (msg) this.toast(msg);
  }

  undo() {
    if (!this.history.length) return;
    this.rows = this.history.pop()!;
    this.selectedId = null;
    this.persist();
    this.toast('已撤销');
  }

  resetToInitial() {
    const before = this.cloneRows();
    this.rows = buildInitialRows();
    this.selectedId = null;
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      // ignore
    }
    this.commit(before, '已恢复 FRTLAB 实景初始排布 · 可撤销');
  }

  select(id: string | null) {
    this.selectedId = id && this.rows[id] ? id : null;
    this.emit();
  }

  setView(view: ViewName) {
    this.view = view;
    this.mode = view === '3D 全景' || view === '场内' ? '3d' : 'plan';
    this.measuring = false;
    this.measurePoints = [];
    this.trial = true;
    document.documentElement.dataset.inside = String(view === '场内');
    this.emit();
  }

  setInsidePreset(presetId: string) {
    this.insidePresetId = presetId;
    if (this.view !== '场内') {
      this.setView('场内');
    } else {
      this.emit();
    }
  }

  toggleLayer(key: keyof LayerToggles) {
    this.layers[key] = !this.layers[key];
    this.sceneDirty = true;
    this.emit();
  }

  toggleTrial() {
    this.trial = !this.trial;
    this.measuring = false;
    this.measurePoints = [];
    this.toast(this.trial ? '拖动组件试排 · 5 cm 步进（按住 Alt 精细微调）' : '已关闭拖拽试排');
    this.emit();
  }

  toggleMeasuring() {
    if (this.mode === '3d') {
      this.setView('平面');
    }
    this.measuring = !this.measuring;
    this.trial = !this.measuring;
    this.measurePoints = [];
    this.selectedId = null;
    this.toast(this.measuring ? '在 2D 平面上依次点选两点测距' : '');
    this.emit();
  }

  togglePlanFlip() {
    this.planFlipped = !this.planFlipped;
    this.toast(this.planFlipped ? '已切换至南上俯视平面' : '已切换至上北下南平面');
    this.emit();
  }

  rotateSelected(id: string): boolean {
    const row = this.rows[id];
    if (!row) return false;
    const before = this.cloneRows();
    row[2] = ((row[2] + 1) % 4) as 0 | 1 | 2 | 3;
    if (checkInvalid(this.rows, id)) {
      this.rows = before;
      this.toast('旋转后空间不足，请先移到空处');
      return false;
    }
    this.commit(before, '已旋转 90° · 可撤销');
    return true;
  }

  deleteItem(id: string) {
    if (!this.rows[id]) return;
    const before = this.cloneRows();
    delete this.rows[id];
    if (this.selectedId === id) this.selectedId = null;
    this.commit(before, '已删除 · 可撤销');
  }

  updateRow(id: string, nextRow: FurnitureRow): string {
    const testMap: LayoutMap = { ...this.rows, [id]: nextRow };
    const hit = checkInvalid(testMap, id);
    if (hit) {
      return this.rows[hit] ? this.getTitle(hit) : hit;
    }
    const before = this.cloneRows();
    this.rows[id] = nextRow;
    this.commit(before, '修改已应用 · 可撤销');
    return '';
  }

  addItem(catalogId: string, copy?: FurnitureRow): string | null {
    if (Object.keys(this.rows).length >= 600) {
      this.toast('当前排布已达到 600 件上限');
      return null;
    }
    if (!CATALOG[catalogId]) return null;
    const before = this.cloneRows();
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const id = 'n' + Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('');
    const [cx, cz] = copy ? [copy[0], copy[1]] : this.focusCenter;
    const q: 0 | 1 | 2 | 3 = copy ? copy[2] : 0;
    const item: FurnitureRow = copy ? structuredClone(copy) : [cx, cz, q, catalogId];
    const [, w, d] = getRowSpec(item);
    const [left, top, right, bottom] = ROOM_BOUNDS;
    const edges = [...BLOCKS, ...Object.values(this.rows).map(getFootprint)];

    const coords = (mid: number, lo: number, hi: number, size: number, axis: 0 | 1) => {
      const start = lo + size / 2;
      const end = hi - size / 2;
      const vals = new Set<number>();
      const ins = (v: number) => {
        if (v >= start && v <= end) vals.add(v);
      };
      ins(fmt(mid));
      ins(Math.ceil(start * 10) / 10);
      ins(Math.floor(end * 10) / 10);
      for (const r of edges) {
        ins(Math.floor((r[axis] - size / 2) * 10) / 10);
        ins(Math.ceil((r[axis] + r[axis + 2] + size / 2) * 10) / 10);
      }
      for (let v = Math.ceil(start / 15) * 15; v <= end; v += 15) ins(v);
      return [...vals].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    };

    this.rows[id] = item;
    const turns: (0 | 1 | 2 | 3)[] = copy || w === d ? [q] : [q, ((q + 1) % 4) as 0 | 1 | 2 | 3];
    for (const turn of turns) {
      const rw = turn % 2 === 1 ? d : w;
      const rd = turn % 2 === 1 ? w : d;
      const xs = coords(cx, left, right, rw, 0);
      const zs = coords(cz, top, bottom, rd, 1);
      let best: FurnitureRow | null = null;
      let bestDist = Infinity;
      item[2] = turn;
      for (const x of xs) {
        if ((x - cx) ** 2 >= bestDist) break;
        for (const z of zs) {
          const dist = (x - cx) ** 2 + (z - cz) ** 2;
          if (dist >= bestDist) break;
          item[0] = x;
          item[1] = z;
          if (!checkInvalid(this.rows, id)) {
            bestDist = dist;
            best = structuredClone(item);
            break;
          }
        }
      }
      if (best) {
        this.rows[id] = best;
        this.measuring = false;
        this.measurePoints = [];
        this.trial = true;
        this.selectedId = id;
        this.commit(before, `${copy ? '已复制' : '已添加'} · 可拖动调整`);
        return id;
      }
    }

    this.rows = before;
    this.toast('周围空间不足，请先移开其他家具');
    return null;
  }

  buildExportData(): PlanExportFile {
    return {
      room: 'frtlab',
      version: PLAN_VERSION,
      id: Date.now(),
      units: 'cm',
      positions: this.cloneRows(),
    };
  }

  importFromText(text: string): boolean {
    try {
      const raw = text.trim().startsWith('{')
        ? text
        : new DOMParser().parseFromString(text, 'text/html').getElementById('layout')?.textContent || '';
      const parsed = JSON.parse(raw) as Partial<PlanExportFile>;
      if (parsed.room !== 'frtlab' || !parsed.positions) throw new Error('room');
      validateLayout(parsed.positions, parsed.version);
      const before = this.cloneRows();
      this.rows = parsed.positions;
      this.selectedId = null;
      this.commit(before, '已导入 FRTLAB 排布 · 可撤销');
      return true;
    } catch {
      this.toast('导入失败：请检查 FRTLAB 排布文件版本、尺寸或重叠冲突', 3500);
      return false;
    }
  }
}
