import {
  BLUE_PEGBOARD_WALL,
  CATALOG,
  COLUMNS,
  DOORS,
  FLOOR_ZONES,
  SHELL_POLYGON,
  SOLID_WALLS,
  WINDOWS,
  checkInvalid,
  getFootprint,
  getRowSpec,
} from '../data/frtlabPlan';
import type { CatalogItem, FurnitureRow, LayoutMap, Rect } from '../data/types';
import type { LayoutStore } from '../state/layoutStore';

export interface Plan2DCallbacks {
  onInspect: (id: string) => void;
  onClearInspect: () => void;
}

interface DragState {
  id: string | null;
  target: string | null;
  startX: number;
  startY: number;
  startCx: number;
  startCz: number;
  before: LayoutMap;
  pointerId: number;
  moved: boolean;
}

function fmt1(v: number): number {
  return Math.round(v * 10) / 10;
}

export class Plan2DRenderer {
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private store: LayoutStore;
  private callbacks: Plan2DCallbacks;

  private cx = 900;
  private cz = 615;
  private zoom = 1;
  private scale = 1;
  private ox = 0;
  private oy = 0;

  private raf = 0;
  private visible = false;
  private pointers = new Map<number, [number, number]>();
  private drag: DragState | null = null;
  private unsubscribe: () => void;

  private readonly onResize = () => {
    if (this.visible) this.draw();
  };

  constructor(container: HTMLElement, store: LayoutStore, callbacks: Plan2DCallbacks) {
    this.store = store;
    this.callbacks = callbacks;

    this.cv = document.createElement('canvas');
    this.cv.id = 'planCanvas';
    this.cv.setAttribute('aria-label', 'FRTLAB L型建筑平面 · 可拖动组件、缩放与测距');
    this.cv.hidden = true;
    container.append(this.cv);

    const ctx = this.cv.getContext('2d');
    if (!ctx) throw new Error('Unable to initialize 2D Canvas context');
    this.ctx = ctx;

    this.bindEvents();
    window.addEventListener('resize', this.onResize);
    this.unsubscribe = this.store.subscribe(() => {
      if (this.visible) this.draw();
    });
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.cv.hidden = !visible;
    if (visible) this.draw();
  }

  focusArea(area: 'all' | 'fab' | 'hall' | { x: number; z: number; zoom?: number }): void {
    if (area === 'all') {
      this.cx = 900;
      this.cz = 615;
      this.zoom = 1;
    } else if (area === 'fab') {
      this.cx = 270;
      this.cz = 1040;
      this.zoom = 2.05;
    } else if (area === 'hall') {
      this.cx = 900;
      this.cz = 400;
      this.zoom = 1.28;
    } else {
      this.cx = area.x;
      this.cz = area.z;
      this.zoom = area.zoom ?? 3.2;
    }
    this.store.focusCenter = [this.cx, this.cz];
    this.draw();
  }

  zoomBy(factor: number, clientX = innerWidth / 2, clientY = innerHeight / 2): void {
    this.fit();
    const [wx0, wz0] = this.screenToWorld(clientX, clientY);
    this.zoom = Math.max(0.55, Math.min(12, this.zoom * factor));
    this.fit();
    const [wx1, wz1] = this.screenToWorld(clientX, clientY);
    this.cx += wx0 - wx1;
    this.cz += wz0 - wz1;
    this.store.focusCenter = [this.cx, this.cz];
    this.draw();
  }

  cancelDrag(): void {
    if (!this.drag) return;
    if (this.drag.id && this.drag.moved) {
      this.store.rows = this.drag.before;
      this.store.sceneDirty = true;
    }
    this.drag = null;
    this.store.toast('', 0);
    this.draw();
  }

  captureDataUrl(): string {
    this.renderNow();
    return this.cv.toDataURL('image/png');
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.unsubscribe();
    this.cv.remove();
  }

  draw(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.renderNow();
    });
  }

  private fit(): void {
    const mobile = innerWidth <= 820;
    const land = innerHeight <= 600;
    const padX = land ? 60 : mobile ? 14 : 112;
    const top = land ? 56 : mobile ? 178 : 138;
    const bottom = innerHeight - (land ? 56 : mobile ? 120 : 148);
    const availW = Math.max(200, innerWidth - 2 * padX);
    const availH = Math.max(180, bottom - top);
    this.scale = Math.max(0.04, Math.min(availW / 2120, availH / 1600)) * this.zoom;
    this.ox = innerWidth / 2;
    this.oy = (top + bottom) / 2;
  }

  private screenToWorld(sx: number, sy: number): [number, number] {
    const dx = (sx - this.ox) / this.scale;
    const dy = (sy - this.oy) / this.scale;
    if (this.store.planFlipped) {
      return [this.cx - dx, this.cz - dy];
    }
    return [this.cx + dx, this.cz + dy];
  }

  private bindEvents(): void {
    const cv = this.cv;

    cv.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      cv.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pointers.size > 1) {
        this.cancelDrag();
        return;
      }
      this.fit();
      const [wx, wz] = this.screenToWorld(e.clientX, e.clientY);
      const hitId = this.pickItem(wx, wz);

      this.drag = {
        id: this.store.trial && !this.store.measuring ? hitId : null,
        target: hitId,
        startX: e.clientX,
        startY: e.clientY,
        startCx: this.cx,
        startCz: this.cz,
        before: this.store.cloneRows(),
        pointerId: e.pointerId,
        moved: false,
      };
      if (this.store.trial && !this.store.measuring && hitId) {
        this.store.selectedId = hitId;
        this.draw();
      }
    });

    cv.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const dist2 = () => {
        const pts = [...this.pointers.values()];
        return Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
      };
      const prevDist = this.pointers.size === 2 ? dist2() : 0;
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (prevDist > 1 && this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        this.zoomBy(dist2() / prevDist, (pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
        return;
      }
      if (!this.drag || this.drag.pointerId !== e.pointerId) return;
      const dxPx = e.clientX - this.drag.startX;
      const dyPx = e.clientY - this.drag.startY;
      if (!this.drag.moved && Math.hypot(dxPx, dyPx) < 4) return;
      this.drag.moved = true;

      const sign = this.store.planFlipped ? -1 : 1;
      const dxWorld = (dxPx / this.scale) * sign;
      const dyWorld = (dyPx / this.scale) * sign;

      if (this.drag.id) {
        this.shiftItem(e, this.drag.id, dxWorld, dyWorld);
      } else {
        this.cx = this.drag.startCx - dxWorld;
        this.cz = this.drag.startCz - dyWorld;
        this.store.focusCenter = [this.cx, this.cz];
      }
      this.draw();
    });

    const release = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      if (!this.drag || this.drag.pointerId !== e.pointerId) return;
      if (e.type !== 'pointerup') {
        this.cancelDrag();
        return;
      }
      const d = this.drag;
      this.drag = null;

      if (d.moved) {
        if (!d.id) return;
        const bad = checkInvalid(this.store.rows, d.id);
        if (bad) {
          this.store.rows = d.before;
          this.store.sceneDirty = true;
          this.store.toast('与墙柱、门扇、L型边界或其他家具冲突，已退回');
          this.draw();
        } else {
          this.store.toast('', 0);
          this.store.commit(d.before, '位置已更新 · 可撤销');
        }
        return;
      }

      if (this.store.measuring) {
        this.fit();
        const pt = this.screenToWorld(e.clientX, e.clientY);
        if (this.store.measurePoints.length >= 2) this.store.measurePoints = [];
        this.store.measurePoints.push([fmt1(pt[0]), fmt1(pt[1])]);
        this.store.toast(
          this.store.measurePoints.length === 1 ? '请点选第二个测量点' : '再次点选可重新测量',
        );
        this.draw();
        return;
      }

      if (d.target) {
        this.callbacks.onInspect(d.target);
      } else {
        this.callbacks.onClearInspect();
      }
    };

    for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      cv.addEventListener(evt, release);
    }

    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomBy(Math.exp(-e.deltaY * 0.0017), e.clientX, e.clientY);
      },
      { passive: false },
    );
  }

  private pickItem(wx: number, wz: number): string | null {
    const keys = Object.keys(this.store.rows).reverse();
    for (const k of keys) {
      const row = this.store.rows[k];
      const item = CATALOG[row[3]];
      if (!this.store.layers.robots && item?.category === 'robot') continue;
      const [x, z, w, d] = getFootprint(row);
      if (wx >= x && wz >= z && wx <= x + w && wz <= z + d) return k;
    }
    return null;
  }

  private shiftItem(e: PointerEvent, id: string, dx: number, dz: number): void {
    if (!this.drag) return;
    const base = this.drag.before[id];
    const row = this.store.rows[id];
    if (!base || !row) return;
    const snap = (v: number, delta: number) =>
      e.altKey ? fmt1(v + delta) : Math.abs(delta) < 2.5 ? v : Math.round((v + delta) / 5) * 5;
    row[0] = snap(base[0], dx);
    row[1] = snap(base[1], dz);
    const bad = checkInvalid(this.store.rows, id);
    this.store.toast(
      bad ? '位置冲突，松手将退回' : `${this.store.getTitle(id)} · ${row[0]}，${row[1]} cm`,
      0,
    );
  }

  private renderNow(): void {
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) {
      this.cv.width = Math.round(w * dpr);
      this.cv.height = Math.round(h * dpr);
    }
    this.fit();

    const ctx = this.ctx;
    const flipped = this.store.planFlipped;
    const unit = 1 / this.scale;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(this.ox, this.oy);
    ctx.scale(this.scale, this.scale);
    if (flipped) ctx.rotate(Math.PI);
    ctx.translate(-this.cx, -this.cz);

    const box = ([x, z, bw, bd]: Rect, fill: string | null, stroke?: string | null, r = 0, lw = 1) => {
      ctx.beginPath();
      if (r > 0) ctx.roundRect(x, z, bw, bd, r);
      else ctx.rect(x, z, bw, bd);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = unit * lw;
        ctx.stroke();
      }
    };

    const line = (x1: number, z1: number, x2: number, z2: number, color: string, lw = 1) => {
      ctx.beginPath();
      ctx.moveTo(x1, z1);
      ctx.lineTo(x2, z2);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw * unit;
      ctx.stroke();
    };

    const caption = (
      x: number,
      z: number,
      text: string,
      size: number,
      color: string,
      pill = false,
      extraRot = 0,
    ) => {
      ctx.save();
      ctx.translate(x, z);
      if (flipped) ctx.rotate(Math.PI);
      if (extraRot) ctx.rotate(extraRot);
      ctx.scale(unit, unit);
      ctx.font = `600 ${size}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (pill) {
        const tw = ctx.measureText(text).width + 12;
        ctx.fillStyle = '#fffffff0';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -size / 2 - 4, tw, size + 8, 6);
        ctx.fill();
      }
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0.5);
      ctx.restore();
    };

    // 1. L 型建筑外壳阴影与暖白图纸底板
    ctx.beginPath();
    SHELL_POLYGON.forEach(([px, pz], i) => (i === 0 ? ctx.moveTo(px, pz) : ctx.lineTo(px, pz)));
    ctx.closePath();
    ctx.save();
    ctx.shadowColor = '#1d414928';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#fbfaf5';
    ctx.fill();
    ctx.restore();

    // 2. 室内 50 cm 建筑底网格 + 地面功能分区
    ctx.save();
    ctx.clip();
    if (this.scale > 0.16) {
      for (let gx = 0; gx <= 1800; gx += 50) line(gx, 0, gx, 1350, '#839ca418', 0.65);
      for (let gz = 0; gz <= 1350; gz += 50) line(0, gz, 1800, gz, '#839ca418', 0.65);
    }
    if (this.store.layers.marks) {
      for (const zone of FLOOR_ZONES) {
        ctx.save();
        ctx.setLineDash([12 * unit, 8 * unit]);
        box(zone.rect, zone.fill2d, zone.stroke2d, 4, 1.05);
        ctx.restore();
      }
    }
    ctx.restore();

    // 3. 墙体、柱子、落地幕墙+护栏、蓝洞洞板工具墙、木双开门
    if (this.store.layers.walls) {
      for (const r of SOLID_WALLS) box(r, '#789097', '#587179', 0, 0.8);
      for (const r of COLUMNS) box(r, '#364f59', '#263f49', 0, 0.7);

      // 落地玻璃幕墙与百叶隔断
      for (const win of WINDOWS) {
        const [wx, wz, wl, wd] = win.rect;
        const horiz = wl > wd;
        box(win.rect, win.blindStyle === 'venetian' ? '#d4e2e5' : '#bee3eb', '#4592a0', 0, 0.9);
        const segs = Math.max(2, Math.round(Math.max(wl, wd) / 115));
        for (let j = 1; j < segs; j++) {
          if (horiz) line(wx + (j * wl) / segs, wz, wx + (j * wl) / segs, wz + wd, '#508995', 0.9);
          else line(wx, wz + (j * wd) / segs, wx + wl, wz + (j * wd) / segs, '#508995', 0.9);
        }
        // 内侧白色安全护栏标线
        if (win.guardrail) {
          const off = 9;
          if (win.insideDir === 'S') line(wx, wz + wd + off, wx + wl, wz + wd + off, '#7d9aa3', 1.4);
          if (win.insideDir === 'N') line(wx, wz - off, wx + wl, wz - off, '#7d9aa3', 1.4);
          if (win.insideDir === 'E') line(wx + wl + off, wz, wx + wl + off, wz + wd, '#7d9aa3', 1.4);
          if (win.insideDir === 'W') line(wx - off, wz, wx - off, wz + wd, '#7d9aa3', 1.4);
        }
      }

      // 东端标志性皇家蓝「未来科创工坊」洞洞板墙
      box(
        [
          BLUE_PEGBOARD_WALL.x - 8,
          BLUE_PEGBOARD_WALL.zStart,
          12,
          BLUE_PEGBOARD_WALL.zEnd - BLUE_PEGBOARD_WALL.zStart,
        ],
        '#2254b8',
        '#143882',
        2,
        1,
      );

      // 浅木色双开门及开启弧线
      for (const [hx, hz, r, closedAngle, sign] of DOORS) {
        const end = closedAngle + sign * (Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(hx, hz);
        ctx.arc(hx, hz, r, closedAngle, end, sign < 0);
        ctx.closePath();
        ctx.fillStyle = '#2563eb14';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(hx, hz, r, closedAngle, end, sign < 0);
        ctx.strokeStyle = '#3b76db';
        ctx.lineWidth = unit;
        ctx.stroke();
        line(hx, hz, hx + Math.cos(end) * r, hz + Math.sin(end) * r, '#1d56b8', 1.8);
      }
    }

    // 4. 所有设备与家具图例
    const placedLabels: [number, number][] = [];
    for (const [id, row] of Object.entries(this.store.rows)) {
      const item = CATALOG[row[3]];
      if (!item) continue;
      if (!this.store.layers.robots && item.category === 'robot') continue;

      const [x, z, q] = row;
      const [label, a, b] = getRowSpec(row);
      const active = this.store.selectedId === id;
      const bad = active && !!this.drag?.id && !!checkInvalid(this.store.rows, id);

      ctx.save();
      ctx.translate(x, z);
      ctx.rotate((-q * Math.PI) / 2);
      this.drawItemSymbol(ctx, item, a, b, active, bad, box, line);
      ctx.restore();

      // 重点地标与缩放细节标注（带屏幕像素防重叠检测）
      if (this.store.layers.labels) {
        const keyLandmark =
          item.style === 'arena' ||
          item.style === 'yellow_cab' ||
          item.style === 'dual_arm_robot' ||
          item.style === 'purple_pillar' ||
          item.style === 'go2_case' ||
          item.style === 'chiller' ||
          item.style === 'yellow_table';
        const drawCleanCaption = (cxp: number, czp: number, txt: string, fs: number, col: string) => {
          const sx = cxp * this.scale;
          const sz = czp * this.scale;
          if (placedLabels.some(([px, pz]) => Math.abs(px - sx) < 88 && Math.abs(pz - sz) < 20)) return;
          placedLabels.push([sx, sz]);
          caption(cxp, czp, txt, fs, col, true);
        };
        if (item.style === 'arena' && this.scale > 0.22) {
          drawCleanCaption(x, z, '围栏测试场', this.scale > 0.38 ? 11 : 9.5, '#354b5c');
        } else if (item.style === 'dual_arm_robot' && this.scale > 0.34) {
          drawCleanCaption(x - 16, z - 44, '双臂机器人', 10, '#20424e');
        } else if (item.style === 'purple_pillar' && this.scale > 0.34) {
          drawCleanCaption(x + 24, z + 42, '紫色立柱', 10, '#492fa8');
        } else if (item.style === 'yellow_cab' && this.scale > 0.34) {
          drawCleanCaption(x, z, '防火安全柜', 10, '#6e5800');
        } else if (item.style === 'yellow_table' && this.scale > 0.34) {
          drawCleanCaption(x, z, '浅黄协作桌', 10, '#20424e');
        } else if (item.style === 'chiller' && this.scale > 0.34) {
          drawCleanCaption(x, z, '工业冷水机', 10, '#1e508c');
        } else if (keyLandmark && this.scale > 0.34) {
          drawCleanCaption(x, z, label.replace(/\(.*?\)/g, ''), 10, '#20424e');
        } else if (this.scale > 0.92 && item.category !== 'seat' && a * this.scale > 62) {
          drawCleanCaption(x, z, label, 10, '#294952');
        }
      }
    }

    // 5. 区域标牌、外围尺寸标注线与指北针
    if (this.store.layers.labels) {
      const small = this.scale < 0.27;
      if (this.store.layers.marks) {
        for (const zone of FLOOR_ZONES) {
          const [zx, zz, zw, zd] = zone.rect;
          if (zone.id === 'arena') continue;
          const lx = zone.id === 'esd' ? zx + zw / 2 + 24 : zx + zw / 2;
          const ly =
            zone.id === 'robot_corridor'
              ? zz + zd + 20
              : zone.id === 'esd'
                ? zz + 30
                : zz + 18;
          caption(lx, ly, zone.label, small ? 9.5 : 11, zone.labelColor, true);
        }
      }

      // 东墙「未来科创工坊」竖牌
      caption(1752, 400, '未来科创工坊', small ? 10 : 12, '#1d4ba6', true, -Math.PI / 2);

      // 东南空白区指北针
      this.drawCompass(ctx, 1180, 1085, unit, flipped);
    }

    // 6. 两点测距工具叠加层
    const pts = this.store.measurePoints;
    if (pts.length > 0) {
      const [a, b] = pts[0];
      const [tx, tz] = pts[1] ?? pts[0];
      line(a, b, tx, tz, '#cc5828', 2.2);
      for (const [px, pz] of pts) {
        box([px - 5 * unit, pz - 5 * unit, 10 * unit, 10 * unit], '#d46832', '#fff', 5 * unit, 1.2);
      }
      if (pts.length === 2) {
        const dist = Math.hypot(tx - a, tz - b);
        caption(
          (a + tx) / 2,
          (b + tz) / 2 - 18 * unit,
          `${fmt1(dist)} cm (${(dist / 100).toFixed(2)} m)`,
          13,
          '#a74715',
          true,
        );
      }
    }

    ctx.restore();
  }

  private drawCompass(
    ctx: CanvasRenderingContext2D,
    x: number,
    z: number,
    unit: number,
    flipped: boolean,
  ): void {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(unit, unit);

    // 外圈底盘
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fillStyle = '#fffffff0';
    ctx.fill();
    ctx.strokeStyle = '#c8d7dc';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // 北向箭头（随世界坐标指向 -Z）
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(7, 4);
    ctx.lineTo(0, -1);
    ctx.lineTo(-7, 4);
    ctx.closePath();
    ctx.fillStyle = '#1d56b8';
    ctx.fill();

    // 保持文字始终正向可读
    ctx.save();
    if (flipped) ctx.rotate(Math.PI);
    ctx.font = '700 11px -apple-system, "PingFang SC", sans-serif';
    ctx.fillStyle = '#173847';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(flipped ? '北 N ↓' : '北 N ↑', 0, 44);
    ctx.font = '500 10.5px -apple-system, "PingFang SC", sans-serif';
    ctx.fillStyle = '#5c7582';
    ctx.fillText(flipped ? '南上俯视' : '上北下南', 0, 60);
    ctx.restore();

    ctx.restore();
  }

  private drawItemSymbol(
    ctx: CanvasRenderingContext2D,
    item: CatalogItem,
    a: number,
    b: number,
    active: boolean,
    bad: boolean,
    box: (r: Rect, fill: string | null, stroke?: string | null, rad?: number, lw?: number) => void,
    line: (x1: number, z1: number, x2: number, z2: number, c: string, lw?: number) => void,
  ): void {
    const rect: Rect = [-a / 2, -b / 2, a, b];
    const fill = bad ? '#fdd6c9' : active ? '#bad6ff' : `${item.color}38`;
    const stroke = bad ? '#bc442b' : active ? '#1d56b8' : item.color;
    const lw = active ? 2.1 : 1.05;

    switch (item.style) {
      case 'arena': {
        box(rect, bad ? '#fdd6c9' : active ? '#d4e6ff' : '#f7f9fa', '#55616d', 4, active ? 2.5 : 3.2);
        // 3×3 白色地垫拼缝
        for (let i = 1; i < 3; i++) {
          line(-a / 2 + (a * i) / 3, -b / 2, -a / 2 + (a * i) / 3, b / 2, '#d5dde2', 0.8);
          line(-a / 2, -b / 2 + (b * i) / 3, a / 2, -b / 2 + (b * i) / 3, '#d5dde2', 0.8);
        }
        // 西南入口开口缺口高亮
        line(-a / 2 + 12, b / 2, -a / 2 + 82, b / 2, '#fbfaf5', 4.5);
        // 两块皇家蓝定位垫
        box([-a / 2 + 16, -b / 2 + 16, 46, 46], '#2d3cb3');
        box([a / 2 - 62, b / 2 - 62, 46, 46], '#2d3cb3');
        // 堆叠纸箱障碍与入口白箱
        box([a / 2 - 68, -b / 2 + 24, 48, 42], '#c59e6b', '#8d6b3f', 2, 0.8);
        box([-a / 2 + 84, b / 2 - 44, 38, 38], '#e5e9ee', '#7e8c96', 2, 0.8);
        break;
      }

      case 'esd_bench': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#1e8a6b48', stroke, 2, lw);
        // 靠墙侧 (-Z) 白色双层上架投影
        box([-a / 2 + 3, -b / 2 + 3, a - 6, b * 0.3], '#eef4f5', '#6b858d', 1, 0.7);
        if (item.prop === 'orange_bins') {
          box([-a * 0.38, -b * 0.12, a * 0.24, b * 0.36], '#e48332');
        } else if (item.prop === 'vise_scale') {
          box([-a * 0.14, 2, 18, 16], '#3458b0');
          box([a * 0.08, -b * 0.1, 24, 22], '#d8e3e8', '#4d6575', 2, 0.7);
        }
        break;
      }

      case 'printer_table_1':
      case 'printer_table_2': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#ece7d5', stroke, 2, lw);
        // 两台 3D 打印机俯视轮廓
        box([-a * 0.42, -b * 0.34, a * 0.36, b * 0.68], '#ffffff', '#374854', 3, 1);
        box([a * 0.05, -b * 0.36, a * 0.38, b * 0.72], item.style === 'printer_table_2' ? '#273038' : '#3a4652', '#172026', 3, 1);
        break;
      }

      case 'chiller': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#5394de55', '#2a6bb8', 4, lw);
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(a, b) * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = '#25313a';
        ctx.fill();
        break;
      }

      case 'yellow_cab': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#f2d521', '#a88b00', 3, lw + 0.5);
        // 警示三角形
        ctx.beginPath();
        ctx.moveTo(0, -b * 0.24);
        ctx.lineTo(a * 0.14, b * 0.22);
        ctx.lineTo(-a * 0.14, b * 0.22);
        ctx.closePath();
        ctx.fillStyle = '#e05a24';
        ctx.fill();
        break;
      }

      case 'purple_pillar': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#5a3db8', '#331d7a', 4, lw + 0.4);
        // 顶部棋盘格标定板
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            box(
              [-a * 0.32 + i * a * 0.16, -b * 0.32 + j * b * 0.16, a * 0.16, b * 0.16],
              (i + j) % 2 === 0 ? '#ffffff' : '#1b1d24',
            );
          }
        }
        break;
      }

      case 'go2_case': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#586169cc', '#2c353d', 8, lw);
        box([-a * 0.3, -b * 0.22, a * 0.6, b * 0.44], '#c9d2d8', '#45545e', 4, 0.8);
        break;
      }

      case 'dual_arm_robot': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#eff3f5', '#2a4d5c', 12, lw + 0.3);
        box([-a * 0.34, -b * 0.14, a * 0.68, b * 0.28], '#2b3942', null, 4);
        break;
      }

      case 'folding_screen': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#262c33', '#12161a', 2, lw);
        line(-a * 0.46, 0, a * 0.46, 0, '#788591', 1);
        break;
      }

      case 'mesh_chair':
      case 'white_chair':
      case 'beige_chair':
      case 'gray_swivel':
      case 'stool': {
        const rad = item.style === 'stool' ? Math.min(a, b) / 2 : 12;
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : `${item.color}90`, stroke, rad, lw);
        // 靠背位于 -Z 侧（与 3D 严格一致：正面 +Z）
        if (item.style !== 'stool') {
          box([-a * 0.44, -b * 0.46, a * 0.88, b * 0.17], item.style === 'mesh_chair' ? '#25313a' : '#5e7682', null, 4);
        }
        break;
      }

      case 'yellow_table': {
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : '#efe295', '#a69438', 10, lw);
        box([-22, -14, 34, 24], '#394650', null, 2);
        break;
      }

      case 'wood_desk':
      case 'white_desk':
      case 'folding_table': {
        const topFill =
          item.style === 'wood_desk'
            ? '#e5d4b3'
            : item.style === 'white_desk'
              ? '#f4f8f9'
              : '#eef5f6';
        box(rect, bad ? '#fdd6c9' : active ? '#bad6ff' : topFill, stroke, 3, lw);
        // -Z 边线提示前/后方向
        box([-a * 0.46, -b * 0.46, a * 0.92, Math.min(b * 0.09, 5)], `${item.color}99`);
        if (item.prop === 'lidar') {
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fillStyle = '#31424c';
          ctx.fill();
        } else if (item.prop === 'hexapod') {
          box([-26, -18, 52, 36], '#2e8a57', '#1a422b', 6, 0.9);
        } else if (item.prop === 'mini_rover') {
          box([-24, -15, 48, 30], '#e0a524', '#6d5010', 4, 0.9);
        } else if (item.prop === 'drone_frame') {
          line(-28, -16, 28, 16, '#222b32', 2);
          line(-28, 16, 28, -16, '#222b32', 2);
        }
        break;
      }

      default: {
        box(rect, fill, stroke, 3, lw);
        if (item.category === 'storage') {
          const divs = Math.max(2, Math.round(a / 55));
          for (let i = 1; i < divs; i++) {
            line(-a / 2 + (a * i) / divs, -b / 2, -a / 2 + (a * i) / divs, b / 2, stroke, 0.7);
          }
        }
      }
    }
  }
}
