import {
  CATALOG,
  CATEGORY_LABELS,
  INSIDE_PRESETS,
  LEGEND_ITEMS,
  checkInvalid,
  getRowSpec,
  validCustomSpec,
} from '../data/frtlabPlan';
import type {
  CustomSpec,
  FurnitureRow,
  ItemCategory,
  LayerToggles,
  ViewName,
} from '../data/types';
import type { LayoutStore } from '../state/layoutStore';

export type Plan2DFocusTarget =
  | 'all'
  | 'fab'
  | 'hall'
  | { x: number; z: number; zoom?: number };

export interface Plan2DHandle {
  setVisible(visible: boolean): void;
  focusArea(area: Plan2DFocusTarget): void;
  zoomBy(factor: number, clientX?: number, clientY?: number): void;
  cancelDrag(): void;
  draw(): void;
  captureDataUrl(): string;
  dispose(): void;
}

export interface Scene3DHandle {
  setVisible(visible: boolean): void;
  syncMode(): void;
  applyInsidePreset(presetId: string): void;
  zoomBy(factor: number): void;
  resetCamera(): void;
  cancelDrag(): void;
  render(): void;
  captureDataUrl(): string;
  dispose(): void;
}

type PanelKind = 'inspect' | 'edit' | 'list' | 'add' | 'save' | null;

const FACING_LABELS = ['朝南 (0°)', '朝东 (90°)', '朝北 (180°)', '朝西 (270°)'] as const;

const ICONS = {
  download:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  list:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
  tag:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4a1 1 0 0 1 1-1h9l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>',
  wall:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v10h-9v6H4V4Z"/><path d="M11 4v5m0 5h4"/></svg>',
  ruler:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 7 7 21 3 17 17 3l4 4Z"/><path d="m14 6 2 2m-5 1 2 2m-5 1 2 2"/></svg>',
  move:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>',
  deskPlus:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11h14v3H3zM5 14v6M15 14v6M19 5v6M16 8h6"/></svg>',
  undo:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 1 1 0 12h-3"/></svg>',
  cube3d:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M12 12 20 7.5M12 12 4 7.5M12 12v9"/></svg>',
  eye:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  plan:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M10 4v10h10M10 14H3.5"/></svg>',
  printer:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M5 9h14M12 9v4M9.5 16.5h5"/></svg>',
  hall:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14M3 12h18"/></svg>',
  doc:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6V3Z"/><path d="M15 3v4h4M9 12h6M9 16h6"/></svg>',
  plus:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  fit:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/></svg>',
} as const;

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function downloadUrl(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  downloadUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function setUrlHashQuietly(hash: string): void {
  if (window.location.hash === hash) return;
  try {
    window.history.replaceState(null, '', hash);
  } catch {
    // Ignore SecurityError when opened from local file:// origins
  }
}

export class UIController {
  private readonly store: LayoutStore;
  private readonly plan2d: Plan2DHandle;
  private readonly scene3d: Scene3DHandle;
  private readonly initialPageHtml: string;

  private readonly headerEl: HTMLElement;
  private readonly roomsEl: HTMLElement;
  private readonly toolsEl: HTMLElement;
  private readonly navEl: HTMLElement;
  private readonly insideBarEl: HTMLElement;
  private readonly legendEl: HTMLElement;
  private readonly msgEl: HTMLElement;
  private readonly infoEl: HTMLElement;
  private readonly zoomDockEl: HTMLElement;

  private readonly roomButtons = new Map<'3d' | 'inside' | 'plan', HTMLButtonElement>();
  private readonly toolButtons = new Map<string, HTMLButtonElement>();
  private readonly navButtons = new Map<string, HTMLButtonElement>();
  private readonly insideButtons = new Map<string, HTMLButtonElement>();

  private panel: PanelKind = null;
  private inspectId: string | null = null;
  private activeAddCat: ItemCategory = CATEGORY_LABELS[0]?.id ?? 'table';
  private listQuery = '';
  private toastTimer: number | null = null;

  private lastMode: 'plan' | '3d' | null = null;
  private lastView: ViewName | null = null;
  private lastPresetId: string | null = null;
  private suppressAutoFocus = false;

  private readonly unsubStore: () => void;
  private readonly unsubToast: () => void;
  private readonly onResizeBound: () => void;

  constructor(
    store: LayoutStore,
    plan2d: Plan2DHandle,
    scene3d: Scene3DHandle,
    initialPageHtml: string,
  ) {
    this.store = store;
    this.plan2d = plan2d;
    this.scene3d = scene3d;
    this.initialPageHtml = initialPageHtml;

    const appEl = document.getElementById('app');
    const headerEl = document.querySelector<HTMLElement>('header');
    const roomsEl = document.getElementById('rooms');
    const toolsEl = document.getElementById('tools');
    const navEl = document.getElementById('nav');
    const insideBarEl = document.getElementById('insideBar');
    const legendEl = document.getElementById('legend');
    const msgEl = document.getElementById('msg');
    const infoEl = document.getElementById('info');

    if (
      !appEl ||
      !headerEl ||
      !roomsEl ||
      !toolsEl ||
      !navEl ||
      !insideBarEl ||
      !legendEl ||
      !msgEl ||
      !infoEl
    ) {
      throw new Error('FRTLAB UI 挂载节点缺失');
    }

    this.headerEl = headerEl;
    this.roomsEl = roomsEl;
    this.toolsEl = toolsEl;
    this.navEl = navEl;
    this.insideBarEl = insideBarEl;
    this.legendEl = legendEl;
    this.msgEl = msgEl;
    this.infoEl = infoEl;

    const existingZoom = document.getElementById('zoomDock');
    if (existingZoom) {
      this.zoomDockEl = existingZoom;
    } else {
      this.zoomDockEl = document.createElement('div');
      this.zoomDockEl.id = 'zoomDock';
      appEl.appendChild(this.zoomDockEl);
    }

    this.buildHeader();
    this.buildTools();
    this.buildNav();
    this.buildInsideBar();
    this.buildLegend();
    this.buildZoomDock();

    this.unsubStore = this.store.subscribe(() => this.onStoreChange());
    this.unsubToast = this.store.onToast((msg, ms) => this.showToast(msg, ms));
    this.onResizeBound = () => this.syncLegendVisibility();
    window.addEventListener('resize', this.onResizeBound);
  }

  private buildHeader(): void {
    this.roomsEl.replaceChildren();
    const presets: { key: '3d' | 'inside' | 'plan'; label: string; view: ViewName }[] = [
      { key: '3d', label: '3D 实景', view: '3D 全景' },
      { key: 'inside', label: '场内漫游', view: '场内' },
      { key: 'plan', label: '建筑平面', view: '平面' },
    ];

    for (const item of presets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = item.label;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        this.switchView(item.view, {
          focus: item.view === '平面' ? 'all' : undefined,
          updateHash: true,
        });
      });
      this.roomsEl.appendChild(btn);
      this.roomButtons.set(item.key, btn);
    }

    // Remove existing save button if re-mounted
    document.getElementById('statusPill')?.remove();
    document.getElementById('saveBtn')?.remove();

    const saveBtn = document.createElement('button');
    saveBtn.id = 'saveBtn';
    saveBtn.type = 'button';
    saveBtn.innerHTML = `${ICONS.download}<span>保存</span>`;
    saveBtn.title = '导出 JSON、独立网页或视图 PNG';
    saveBtn.addEventListener('click', () => {
      if (this.panel === 'save') {
        this.closeInfo(true);
      } else {
        this.openSavePanel();
      }
    });

    this.headerEl.append(saveBtn);
  }

  private buildTools(): void {
    this.toolsEl.replaceChildren();
    const defs: {
      key: string;
      label: string;
      title: string;
      icon: string;
      onClick: () => void;
    }[] = [
      {
        key: 'list',
        label: '清单',
        title: '搜索与查看全部设备与家具清单',
        icon: ICONS.list,
        onClick: () => {
          if (this.panel === 'list') this.closeInfo(true);
          else this.openListPanel();
        },
      },
      {
        key: 'labels',
        label: '标注',
        title: '切换空间与设备文字标注',
        icon: ICONS.tag,
        onClick: () => this.store.toggleLayer('labels'),
      },
      {
        key: 'walls',
        label: '墙体',
        title: '切换外墙与幕墙显示',
        icon: ICONS.wall,
        onClick: () => this.store.toggleLayer('walls'),
      },
      {
        key: 'measure',
        label: '测距',
        title: '在 2D 建筑平面上两点测距',
        icon: ICONS.ruler,
        onClick: () => {
          if (!this.store.measuring) {
            this.closeInfo(false);
          }
          this.store.toggleMeasuring();
        },
      },
      {
        key: 'trial',
        label: '试排',
        title: '开启或关闭拖拽试排（5 cm 步进，Alt 精细微调）',
        icon: ICONS.move,
        onClick: () => this.store.toggleTrial(),
      },
      {
        key: 'add',
        label: '家具',
        title: '从分类组件库添加设备、机器人或桌椅',
        icon: ICONS.deskPlus,
        onClick: () => {
          if (this.panel === 'add') this.closeInfo(true);
          else this.openAddPanel();
        },
      },
      {
        key: 'undo',
        label: '撤销',
        title: '撤销上一步排布修改 (Ctrl+Z)',
        icon: ICONS.undo,
        onClick: () => this.store.undo(),
      },
    ];

    for (const def of defs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = def.title;
      btn.innerHTML = `${def.icon}<span>${def.label}</span>`;
      btn.addEventListener('click', def.onClick);
      this.toolsEl.appendChild(btn);
      this.toolButtons.set(def.key, btn);
    }
  }

  private buildNav(): void {
    this.navEl.replaceChildren();
    const defs: { key: string; label: string; icon: string; onClick: () => void }[] = [
      {
        key: '3D 全景',
        label: '3D 全景',
        icon: ICONS.cube3d,
        onClick: () => this.switchView('3D 全景', { updateHash: true }),
      },
      {
        key: '场内',
        label: '场内',
        icon: ICONS.eye,
        onClick: () => this.switchView('场内', { updateHash: true }),
      },
      {
        key: '平面',
        label: '平面',
        icon: ICONS.plan,
        onClick: () => this.switchView('平面', { focus: 'all', updateHash: true }),
      },
    ];

    for (const def of defs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = `${def.icon}<span>${def.label}</span>`;
      btn.addEventListener('click', def.onClick);
      this.navEl.appendChild(btn);
      this.navButtons.set(def.key, btn);
    }
  }

  private buildInsideBar(): void {
    this.insideBarEl.replaceChildren();
    for (const preset of INSIDE_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = preset.label;
      btn.title = preset.label;
      btn.addEventListener('click', () => {
        this.selectInsidePreset(preset.id, { updateHash: true });
      });
      this.insideBarEl.appendChild(btn);
      this.insideButtons.set(preset.id, btn);
    }
  }

  private buildLegend(): void {
    this.legendEl.innerHTML = LEGEND_ITEMS.map(
      (item) =>
        `<span><i style="background:${escHtml(item.color)}"></i>${escHtml(item.label)}</span>`,
    ).join('');
  }

  private buildZoomDock(): void {
    this.zoomDockEl.replaceChildren();

    const zoomInBtn = document.createElement('button');
    zoomInBtn.type = 'button';
    zoomInBtn.title = '放大';
    zoomInBtn.setAttribute('aria-label', '放大');
    zoomInBtn.innerHTML = ICONS.plus;
    zoomInBtn.addEventListener('click', () => {
      if (this.store.mode === 'plan') {
        this.plan2d.zoomBy(1.25);
      } else {
        this.scene3d.zoomBy(1.25);
      }
    });

    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.type = 'button';
    zoomOutBtn.title = '缩小';
    zoomOutBtn.setAttribute('aria-label', '缩小');
    zoomOutBtn.innerHTML = ICONS.minus;
    zoomOutBtn.addEventListener('click', () => {
      if (this.store.mode === 'plan') {
        this.plan2d.zoomBy(0.8);
      } else {
        this.scene3d.zoomBy(0.8);
      }
    });

    const fitBtn = document.createElement('button');
    fitBtn.type = 'button';
    fitBtn.title = '适应画面';
    fitBtn.setAttribute('aria-label', '适应画面');
    fitBtn.innerHTML = ICONS.fit;
    fitBtn.addEventListener('click', () => {
      if (this.store.mode === 'plan') {
        this.plan2d.focusArea('all');
      } else {
        this.scene3d.resetCamera();
      }
    });

    this.zoomDockEl.append(zoomInBtn, zoomOutBtn, fitBtn);
  }

  switchView(
    view: ViewName,
    options: {
      focus?: Plan2DFocusTarget;
      presetId?: string;
      updateHash?: boolean;
      silent?: boolean;
    } = {},
  ): void {
    if (options.presetId && INSIDE_PRESETS.some((p) => p.id === options.presetId)) {
      this.store.insidePresetId = options.presetId;
    }

    const explicitFocus =
      options.focus ??
      (view === '加工打印区' ? 'fab' : view === '主实验大厅' ? 'hall' : view === '平面' ? 'all' : undefined);

    this.suppressAutoFocus = explicitFocus !== undefined;
    try {
      this.store.setView(view);
    } finally {
      this.suppressAutoFocus = false;
    }

    if (this.store.mode === 'plan' && explicitFocus !== undefined) {
      this.plan2d.focusArea(explicitFocus);
      this.plan2d.draw();
    }

    if (view === '场内') {
      const preset = INSIDE_PRESETS.find((p) => p.id === this.store.insidePresetId);
      if (preset && !options.silent) {
        this.store.toast(preset.label, 2400);
      }
    }

    if (options.updateHash) {
      if (view === '3D 全景') {
        setUrlHashQuietly('#3d');
      } else if (view === '场内') {
        setUrlHashQuietly(`#inside=${encodeURIComponent(this.store.insidePresetId)}`);
      } else {
        setUrlHashQuietly('#plan');
      }
    }
  }

  selectInsidePreset(
    presetId: string,
    options: { updateHash?: boolean; silent?: boolean } = {},
  ): void {
    const preset = INSIDE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    const alreadyActive =
      this.store.view === '场内' && this.store.insidePresetId === preset.id;

    this.store.setInsidePreset(preset.id);

    if (alreadyActive) {
      this.scene3d.applyInsidePreset(preset.id);
      this.scene3d.render();
    }

    if (!options.silent) {
      this.store.toast(preset.label, 2400);
    }

    if (options.updateHash) {
      setUrlHashQuietly(`#inside=${encodeURIComponent(preset.id)}`);
    }
  }

  applyHash(hash: string, initial = false): void {
    const raw = hash.replace(/^#/, '').trim();
    if (!raw || raw === '3d') {
      this.switchView('3D 全景', { updateHash: false, silent: initial });
      return;
    }
    if (raw === 'plan') {
      this.switchView('平面', { focus: 'all', updateHash: false, silent: initial });
      return;
    }
    if (raw === 'inside' || raw.startsWith('inside=')) {
      let presetId = this.store.insidePresetId;
      let hasExplicitPreset = false;
      if (raw.startsWith('inside=')) {
        try {
          const decoded = decodeURIComponent(raw.slice('inside='.length)).trim();
          if (INSIDE_PRESETS.some((p) => p.id === decoded)) {
            presetId = decoded;
            hasExplicitPreset = true;
          }
        } catch {
          // Malformed URI component; keep default preset
        }
      }
      this.switchView('场内', {
        presetId,
        updateHash: false,
        silent: initial && !hasExplicitPreset,
      });
      return;
    }

    // Fallback default view: 3D 全景
    this.switchView('3D 全景', { updateHash: false, silent: initial });
  }

  private onStoreChange(): void {
    const modeChanged = this.lastMode !== this.store.mode;
    const viewChanged = this.lastView !== this.store.view;
    const presetChanged = this.lastPresetId !== this.store.insidePresetId;

    this.lastMode = this.store.mode;
    this.lastView = this.store.view;
    this.lastPresetId = this.store.insidePresetId;

    if (modeChanged) {
      this.plan2d.setVisible(this.store.mode === 'plan');
      this.scene3d.setVisible(this.store.mode === '3d');
      if (this.store.mode === 'plan' && !this.suppressAutoFocus) {
        this.plan2d.focusArea('all');
      }
    }

    if (this.store.mode === '3d') {
      if (modeChanged || viewChanged) {
        this.scene3d.syncMode();
      }
      if (this.store.view === '场内' && (modeChanged || viewChanged || presetChanged)) {
        this.scene3d.applyInsidePreset(this.store.insidePresetId);
      }
      this.scene3d.render();
    } else {
      this.plan2d.draw();
    }

    // Keep open #info drawer synced with store mutations
    if (this.panel === 'inspect') {
      if (
        this.inspectId &&
        this.store.selectedId === this.inspectId &&
        this.store.rows[this.inspectId]
      ) {
        this.renderInspectPanel(this.inspectId);
      } else {
        this.panel = null;
        this.inspectId = null;
        this.infoEl.replaceChildren();
      }
    } else if (this.panel === 'edit') {
      if (
        !this.inspectId ||
        this.store.selectedId !== this.inspectId ||
        !this.store.rows[this.inspectId]
      ) {
        this.panel = null;
        this.inspectId = null;
        this.infoEl.replaceChildren();
      }
    } else if (this.panel === 'list') {
      this.refreshListPanelItems();
    } else if (this.panel === 'save') {
      this.refreshSavePanelSummary();
    }

    this.syncChrome();
  }

  private syncChrome(): void {
    // Header segmented switcher
    this.roomButtons
      .get('3d')
      ?.setAttribute('aria-pressed', String(this.store.view === '3D 全景'));
    this.roomButtons
      .get('inside')
      ?.setAttribute('aria-pressed', String(this.store.view === '场内'));
    this.roomButtons
      .get('plan')
      ?.setAttribute('aria-pressed', String(this.store.mode === 'plan'));

    // Left vertical toolbar states
    this.toolButtons.get('list')?.classList.toggle('on', this.panel === 'list');
    this.toolButtons.get('labels')?.classList.toggle('on', this.store.layers.labels);
    this.toolButtons.get('walls')?.classList.toggle('on', this.store.layers.walls);
    this.toolButtons.get('measure')?.classList.toggle('on', this.store.measuring);
    this.toolButtons.get('trial')?.classList.toggle('on', this.store.trial);
    this.toolButtons.get('add')?.classList.toggle('on', this.panel === 'add');

    const undoBtn = this.toolButtons.get('undo');
    if (undoBtn) {
      undoBtn.disabled = this.store.history.length === 0;
    }

    // Bottom dark capsule nav states (mobile)
    this.navButtons.get('3D 全景')?.classList.toggle('on', this.store.view === '3D 全景');
    this.navButtons.get('场内')?.classList.toggle('on', this.store.view === '场内');
    this.navButtons.get('平面')?.classList.toggle('on', this.store.view === '平面');

    // Indoor camera preset bar (visible ONLY when view === '场内')
    const inInside = this.store.view === '场内';
    this.insideBarEl.hidden = !inInside;
    for (const [id, btn] of this.insideButtons) {
      btn.classList.toggle('on', inInside && id === this.store.insidePresetId);
    }

    this.syncLegendVisibility();
  }

  private syncLegendVisibility(): void {
    const infoOpen = this.panel !== null;
    const narrowWithInfo = infoOpen && window.innerWidth <= 1120;
    this.legendEl.hidden =
      this.store.view === '场内' ||
      this.store.measuring ||
      !this.store.layers.marks ||
      narrowWithInfo;
  }

  private showToast(msg: string, ms: number): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (!msg) {
      this.msgEl.textContent = '';
      return;
    }
    this.msgEl.textContent = msg;
    if (ms > 0) {
      this.toastTimer = window.setTimeout(() => {
        this.msgEl.textContent = '';
        this.toastTimer = null;
      }, ms);
    }
  }

  closeInfo(keepSelection = false): void {
    this.panel = null;
    this.inspectId = null;
    this.infoEl.replaceChildren();
    if (!keepSelection && this.store.selectedId !== null) {
      this.store.select(null);
    } else {
      this.syncChrome();
    }
  }

  handleEscape(): void {
    this.plan2d.cancelDrag();
    this.scene3d.cancelDrag();
    if (this.store.measuring) {
      this.store.measuring = false;
      this.store.measurePoints = [];
      this.store.trial = true;
      this.store.toast('');
    }
    this.store.selectedId = null;
    this.panel = null;
    this.inspectId = null;
    this.infoEl.replaceChildren();
    this.store.emit();
  }

  private createCloseButton(keepSelection = false): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'x';
    btn.type = 'button';
    btn.setAttribute('aria-label', '关闭面板');
    btn.textContent = '×';
    btn.addEventListener('click', () => this.closeInfo(keepSelection));
    return btn;
  }

  inspect(id: string): void {
    if (!this.store.rows[id]) {
      this.closeInfo(false);
      return;
    }
    this.panel = 'inspect';
    this.inspectId = id;
    if (this.store.selectedId !== id) {
      this.store.select(id);
    } else {
      this.renderInspectPanel(id);
      this.syncChrome();
    }
  }

  private renderInspectPanel(id: string): void {
    const row = this.store.rows[id];
    if (!row) {
      this.closeInfo(false);
      return;
    }
    const [, w, d, h] = getRowSpec(row);
    const catItem = CATALOG[row[3]];
    const catLabel =
      CATEGORY_LABELS.find((c) => c.id === catItem?.category)?.label ?? '组件';
    const facing = FACING_LABELS[row[2]] ?? FACING_LABELS[0];
    const customTag = row[4] ? ' · 自定义规格' : '';

    this.infoEl.replaceChildren();
    this.infoEl.appendChild(this.createCloseButton(false));

    const titleEl = document.createElement('b');
    titleEl.textContent = this.store.getTitle(id);
    this.infoEl.appendChild(titleEl);

    const metaEl = document.createElement('p');
    metaEl.innerHTML = `分类：${escHtml(catLabel)}${customTag} · 朝向 ${facing}`;
    this.infoEl.appendChild(metaEl);

    const grid = document.createElement('div');
    grid.className = 'row actionsGrid';

    const actions: { act: string; label: string; handler: () => void }[] = [
      {
        act: 'edit',
        label: '编辑',
        handler: () => this.openEditForm(id),
      },
      {
        act: 'move',
        label: '移动',
        handler: () => {
          if (this.store.view === '场内') {
            this.switchView('3D 全景', { updateHash: true, silent: true });
          }
          this.store.measuring = false;
          this.store.measurePoints = [];
          this.store.trial = true;
          this.store.select(id);
          this.closeInfo(true);
          this.store.toast('试排已开启 · 直接拖动该组件（5 cm 步进，按住 Alt 精细微调）', 3200);
        },
      },
      {
        act: 'copy',
        label: '复制',
        handler: () => {
          const current = this.store.rows[id];
          if (!current) return;
          const newId = this.store.addItem(current[3], current);
          if (newId) this.inspect(newId);
        },
      },
      {
        act: 'rot',
        label: '旋转 90°',
        handler: () => {
          this.store.rotateSelected(id);
        },
      },
      {
        act: 'locate',
        label: '定位',
        handler: () => {
          const current = this.store.rows[id];
          if (!current) return;
          this.store.select(id);
          this.switchView('平面', {
            focus: { x: current[0], z: current[1], zoom: 3.5 },
            updateHash: true,
            silent: true,
          });
          this.store.toast(`已定位至 ${this.store.getTitle(id)}`, 2000);
        },
      },
      {
        act: 'delete',
        label: '删除',
        handler: () => {
          this.store.deleteItem(id);
          this.closeInfo(false);
        },
      },
    ];

    for (const action of actions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.act = action.act;
      btn.textContent = action.label;
      btn.addEventListener('click', action.handler);
      grid.appendChild(btn);
    }

    this.infoEl.appendChild(grid);
  }

  openEditForm(id: string): void {
    const row = this.store.rows[id];
    if (!row) {
      this.closeInfo(false);
      return;
    }

    this.panel = 'edit';
    this.inspectId = id;
    if (this.store.selectedId !== id) {
      this.store.selectedId = id;
    }
    const [label, w, d, h] = getRowSpec(row);
    const catalogDefault = CATALOG[row[3]];

    this.infoEl.replaceChildren();
    this.infoEl.appendChild(this.createCloseButton(false));

    const titleEl = document.createElement('b');
    titleEl.textContent = `编辑 · ${this.store.getTitle(id)}`;
    this.infoEl.appendChild(titleEl);

    const form = document.createElement('form');
    form.id = 'editorForm';
    form.noValidate = true;
    form.innerHTML = `
      <label>
        名称
        <input name="label" type="text" maxlength="32" value="${escHtml(label)}" required />
      </label>
      <div class="grid3">
        <label>
          宽 W (cm)
          <input name="w" type="number" min="5" max="3000" step="1" value="${w}" required />
        </label>
        <label>
          深 D (cm)
          <input name="d" type="number" min="5" max="3000" step="1" value="${d}" required />
        </label>
        <label>
          高 H (cm)
          <input name="h" type="number" min="5" max="3000" step="1" value="${h}" required />
        </label>
      </div>
      <div class="grid3">
        <label>
          中心 X (cm)
          <input name="x" type="number" min="20" max="1780" step="5" value="${row[0]}" required />
        </label>
        <label>
          中心 Z (cm)
          <input name="z" type="number" min="20" max="1330" step="5" value="${row[1]}" required />
        </label>
        <label>
          朝向
          <select name="q">
            <option value="0"${row[2] === 0 ? ' selected' : ''}>0° 朝南</option>
            <option value="1"${row[2] === 1 ? ' selected' : ''}>90° 朝东</option>
            <option value="2"${row[2] === 2 ? ' selected' : ''}>180° 朝北</option>
            <option value="3"${row[2] === 3 ? ' selected' : ''}>270° 朝西</option>
          </select>
        </label>
      </div>
      <small id="editHint"></small>
      <div class="row">
        <button type="button" data-act="back">返回</button>
        <button type="submit" data-act="apply">应用修改</button>
      </div>
    `;

    const labelInput = form.querySelector<HTMLInputElement>('input[name="label"]')!;
    const wInput = form.querySelector<HTMLInputElement>('input[name="w"]')!;
    const dInput = form.querySelector<HTMLInputElement>('input[name="d"]')!;
    const hInput = form.querySelector<HTMLInputElement>('input[name="h"]')!;
    const xInput = form.querySelector<HTMLInputElement>('input[name="x"]')!;
    const zInput = form.querySelector<HTMLInputElement>('input[name="z"]')!;
    const qSelect = form.querySelector<HTMLSelectElement>('select[name="q"]')!;
    const hintEl = form.querySelector<HTMLElement>('#editHint')!;
    const applyBtn = form.querySelector<HTMLButtonElement>('button[data-act="apply"]')!;
    const backBtn = form.querySelector<HTMLButtonElement>('button[data-act="back"]')!;

    const buildCandidate = (): { row?: FurnitureRow; error?: string } => {
      const nextLabel = labelInput.value.trim();
      if (!nextLabel || nextLabel.length > 32 || /[<>\u0000-\u001f]/.test(nextLabel)) {
        return { error: '名称需为 1–32 个有效字符（不可含 < 或 >）' };
      }

      const nw = Number(wInput.value);
      const nd = Number(dInput.value);
      const nh = Number(hInput.value);
      if (
        !Number.isFinite(nw) ||
        !Number.isFinite(nd) ||
        !Number.isFinite(nh) ||
        nw < 5 ||
        nw > 3000 ||
        nd < 5 ||
        nd > 3000 ||
        nh < 5 ||
        nh > 3000
      ) {
        return { error: '宽、深、高需在 5–3000 cm 范围内' };
      }

      const nx = Number(xInput.value);
      const nz = Number(zInput.value);
      if (!Number.isFinite(nx) || !Number.isFinite(nz)) {
        return { error: '请输入有效的中心坐标 X / Z' };
      }

      const nq = Number(qSelect.value);
      if (nq !== 0 && nq !== 1 && nq !== 2 && nq !== 3) {
        return { error: '朝向无效' };
      }

      const rw = round1(nw);
      const rd = round1(nd);
      const rh = round1(nh);
      const rx = round1(nx);
      const rz = round1(nz);

      const isCatalogDefault =
        catalogDefault &&
        nextLabel === catalogDefault.label &&
        rw === catalogDefault.w &&
        rd === catalogDefault.d &&
        rh === catalogDefault.h;

      let candidate: FurnitureRow;
      if (isCatalogDefault) {
        candidate = [rx, rz, nq, row[3]];
      } else {
        const spec: CustomSpec = [nextLabel, rw, rd, rh];
        if (!validCustomSpec(spec)) {
          return { error: '规格参数无效，请检查名称与尺寸' };
        }
        candidate = [rx, rz, nq, row[3], spec];
      }

      const hit = checkInvalid({ ...this.store.rows, [id]: candidate }, id);
      if (hit) {
        const targetName = this.store.rows[hit] ? this.store.getTitle(hit) : hit;
        return { error: `空间冲突：与「${targetName}」重叠或超出边界` };
      }

      return { row: candidate };
    };

    const validateLive = () => {
      const res = buildCandidate();
      if (res.error || !res.row) {
        hintEl.textContent = res.error ?? '参数无效';
        hintEl.classList.add('warn');
        applyBtn.disabled = true;
      } else {
        const [, rw, rd, rh] = getRowSpec(res.row);
        hintEl.textContent = `尺寸 ${rw} × ${rd} × ${rh} cm · 位置合法，可应用`;
        hintEl.classList.remove('warn');
        applyBtn.disabled = false;
      }
    };

    form.addEventListener('input', validateLive);
    form.addEventListener('change', validateLive);
    backBtn.addEventListener('click', () => this.inspect(id));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = buildCandidate();
      if (res.error || !res.row) {
        validateLive();
        return;
      }
      const err = this.store.updateRow(id, res.row);
      if (err) {
        hintEl.textContent = `空间冲突：与「${err}」重叠或超出边界`;
        hintEl.classList.add('warn');
        applyBtn.disabled = true;
        return;
      }
      this.inspect(id);
    });

    this.infoEl.appendChild(form);
    validateLive();
    this.syncChrome();
  }

  openListPanel(): void {
    this.panel = 'list';
    this.inspectId = null;

    this.infoEl.replaceChildren();
    this.infoEl.appendChild(this.createCloseButton(true));

    const titleEl = document.createElement('b');
    titleEl.id = 'listTitle';
    this.infoEl.appendChild(titleEl);

    const searchInput = document.createElement('input');
    searchInput.className = 'searchBox';
    searchInput.type = 'search';
    searchInput.placeholder = '搜索名称、编号或分类…';
    searchInput.value = this.listQuery;
    searchInput.addEventListener('input', () => {
      this.listQuery = searchInput.value;
      this.refreshListPanelItems();
    });
    this.infoEl.appendChild(searchInput);

    const container = document.createElement('div');
    container.id = 'listItems';
    this.infoEl.appendChild(container);

    this.refreshListPanelItems();
    this.syncChrome();
  }

  private refreshListPanelItems(): void {
    const titleEl = this.infoEl.querySelector<HTMLElement>('#listTitle');
    const container = this.infoEl.querySelector<HTMLElement>('#listItems');
    if (!titleEl || !container) return;

    const entries = Object.entries(this.store.rows);
    const q = this.listQuery.trim().toLowerCase();

    const catNameMap = new Map(CATEGORY_LABELS.map((c) => [c.id, c.label]));
    const filtered = entries.filter(([id, row]) => {
      if (!q) return true;
      const [label] = getRowSpec(row);
      const catItem = CATALOG[row[3]];
      const catLabel = catItem ? catNameMap.get(catItem.category) ?? '' : '';
      return (
        label.toLowerCase().includes(q) ||
        id.toLowerCase().includes(q) ||
        row[3].toLowerCase().includes(q) ||
        catLabel.toLowerCase().includes(q)
      );
    });

    titleEl.textContent = q
      ? `设备与家具清单（${filtered.length} / ${entries.length} 件）`
      : `设备与家具清单（${entries.length} 件）`;

    container.replaceChildren();

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = '未找到匹配的设备或家具';
      container.appendChild(empty);
      return;
    }

    for (const [id, row] of filtered) {
      const [label] = getRowSpec(row);
      const catItem = CATALOG[row[3]];
      const catLabel =
        CATEGORY_LABELS.find((c) => c.id === catItem?.category)?.label ?? '组件';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'list';
      if (this.store.selectedId === id) {
        btn.style.borderColor = '#1d56b8';
        btn.style.background = '#e6effc';
      }
      btn.innerHTML = `<span>${escHtml(label)}</span><small>${escHtml(catLabel)}</small>`;
      btn.addEventListener('click', () => {
        this.inspect(id);
      });
      container.appendChild(btn);
    }
  }

  openAddPanel(): void {
    this.panel = 'add';
    this.inspectId = null;

    this.infoEl.replaceChildren();
    this.infoEl.appendChild(this.createCloseButton(true));

    const titleEl = document.createElement('b');
    titleEl.textContent = '添加设备 / 家具';
    this.infoEl.appendChild(titleEl);

    const descEl = document.createElement('p');
    descEl.textContent = '按分类选择组件，点击即自动避开墙柱与现有设备落位。';
    this.infoEl.appendChild(descEl);

    const tabsEl = document.createElement('div');
    tabsEl.className = 'catTabs';

    const gridEl = document.createElement('div');
    gridEl.className = 'deskTypes';

    const renderCategoryItems = () => {
      for (const tab of tabsEl.querySelectorAll<HTMLButtonElement>('button')) {
        tab.setAttribute('aria-pressed', String(tab.dataset.cat === this.activeAddCat));
      }
      gridEl.replaceChildren();
      const items = Object.values(CATALOG).filter(
        (item) => item.category === this.activeAddCat,
      );
      for (const item of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.innerHTML =
          `<span class="swatch" style="background:${escHtml(item.color)}"></span>` +
          `<span>${escHtml(item.label)}</span>`;
        btn.addEventListener('click', () => {
          const newId = this.store.addItem(item.id);
          if (newId) {
            this.inspect(newId);
          }
        });
        gridEl.appendChild(btn);
      }
    };

    for (const cat of CATEGORY_LABELS) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.dataset.cat = cat.id;
      tab.textContent = cat.label;
      tab.addEventListener('click', () => {
        this.activeAddCat = cat.id;
        renderCategoryItems();
      });
      tabsEl.appendChild(tab);
    }

    this.infoEl.append(tabsEl, gridEl);
    renderCategoryItems();
    this.syncChrome();
  }

  openSavePanel(): void {
    this.panel = 'save';
    this.inspectId = null;

    this.infoEl.replaceChildren();
    this.infoEl.appendChild(this.createCloseButton(true));

    const titleEl = document.createElement('b');
    titleEl.textContent = '保存与导出';
    this.infoEl.appendChild(titleEl);

    const summaryEl = document.createElement('div');
    summaryEl.id = 'saveSummary';
    summaryEl.className = 'saveMeta';
    this.infoEl.appendChild(summaryEl);

    const wrap = document.createElement('div');
    wrap.className = 'savePanel';

    const iconHtml =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';
    const iconImg =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/></svg>';
    const iconJson =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H6a2 2 0 0 0-2 2v3a2 2 0 0 1-1.5 2A2 2 0 0 1 4 13v3a2 2 0 0 0 2 2h2m8-14h2a2 2 0 0 1 2 2v3a2 2 0 0 0 1.5 2A2 2 0 0 0 20 13v3a2 2 0 0 1-2 2h-2"/></svg>';
    const iconUpload =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0-4 4m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';
    const iconReset =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6L4 9m0-5v5h5"/></svg>';

    // 1. Primary Hero CTA: Download Standalone Interactive HTML
    const btnHtml = document.createElement('button');
    btnHtml.type = 'button';
    btnHtml.className = 'savePrimary';
    btnHtml.innerHTML =
      `<span class="saveIcon">${iconHtml}</span>` +
      `<span class="saveText"><strong>下载交互网页</strong><small>内嵌当前排布，离线打开与分享</small></span>` +
      `<span class="saveBadge">HTML</span>`;
    btnHtml.addEventListener('click', () => {
      const jsonText = JSON.stringify(this.store.buildExportData()).replace(/</g, '\\u003c');
      const pattern = /(<script\b[^>]*\bid=["']layout["'][^>]*>)[\s\S]*?(<\/script>)/i;
      const html = pattern.test(this.initialPageHtml)
        ? this.initialPageHtml.replace(
            pattern,
            (_m, open: string, close: string) => `${open}${jsonText}${close}`,
          )
        : this.initialPageHtml;
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      downloadBlob(blob, 'frtlab-交互排布.html');
      this.store.toast('已下载 frtlab-交互排布.html', 2800);
    });

    // 2. Symmetric 2-Column Grid: Save PNG & Export JSON
    const grid = document.createElement('div');
    grid.className = 'saveGrid';

    const btnPng = document.createElement('button');
    btnPng.type = 'button';
    btnPng.className = 'saveTile';
    btnPng.innerHTML =
      `<span class="saveIcon">${iconImg}</span>` +
      `<strong>保存视图</strong>` +
      `<small>PNG 高清截图</small>`;
    btnPng.addEventListener('click', () => {
      if (this.store.mode === 'plan') {
        this.plan2d.draw();
      } else {
        this.scene3d.render();
      }
      const dataUrl =
        this.store.mode === 'plan'
          ? this.plan2d.captureDataUrl()
          : this.scene3d.captureDataUrl();
      if (!dataUrl) {
        this.store.toast('未能截取当前视图，请重试');
        return;
      }
      const filename = `frtlab-${this.store.view}.png`;
      downloadUrl(dataUrl, filename);
      this.store.toast(`已保存 ${filename}`);
    });

    const btnJson = document.createElement('button');
    btnJson.type = 'button';
    btnJson.className = 'saveTile';
    btnJson.innerHTML =
      `<span class="saveIcon">${iconJson}</span>` +
      `<strong>导出数据</strong>` +
      `<small>JSON 排布文件</small>`;
    btnJson.addEventListener('click', () => {
      const data = this.store.buildExportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      downloadBlob(blob, 'frtlab-排布.json');
      this.store.toast('已导出 frtlab-排布.json');
    });

    grid.append(btnPng, btnJson);

    // 3. Full-width Import Action
    const btnImport = document.createElement('button');
    btnImport.type = 'button';
    btnImport.className = 'saveRowBtn';
    btnImport.innerHTML =
      `<span class="saveIcon">${iconUpload}</span>` +
      `<span class="saveText"><strong>导入排布文件</strong></span>` +
      `<span class="saveHint">JSON / HTML</span>`;
    btnImport.addEventListener('click', () => {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = '.json,.html,application/json,text/html';
      picker.addEventListener('change', async () => {
        const file = picker.files?.[0];
        if (!file) return;
        const text = await file.text();
        if (this.store.importFromText(text)) {
          this.refreshSavePanelSummary();
        }
      });
      picker.click();
    });

    // 4. Clean Divider + Subtle Reset Action
    const divider = document.createElement('div');
    divider.className = 'saveDivider';

    const btnReset = document.createElement('button');
    btnReset.type = 'button';
    btnReset.className = 'saveResetBtn';
    btnReset.innerHTML = `${iconReset}<span>恢复实景初始排布</span>`;
    btnReset.addEventListener('click', () => {
      this.store.resetToInitial();
      this.refreshSavePanelSummary();
    });

    const footnote = document.createElement('div');
    footnote.className = 'saveFootnote';
    footnote.textContent = '修改自动暂存于当前浏览器，导出后可跨设备恢复';

    wrap.append(btnHtml, grid, btnImport, divider, btnReset, footnote);
    this.infoEl.appendChild(wrap);

    this.refreshSavePanelSummary();
    this.syncChrome();
  }

  private refreshSavePanelSummary(): void {
    const summaryEl = this.infoEl.querySelector<HTMLElement>('#saveSummary');
    if (!summaryEl) return;
    const count = Object.keys(this.store.rows).length;
    summaryEl.textContent = `${this.store.view} · 共 ${count} 件设备`;
  }

  dispose(): void {
    this.unsubStore();
    this.unsubToast();
    window.removeEventListener('resize', this.onResizeBound);
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }
}
