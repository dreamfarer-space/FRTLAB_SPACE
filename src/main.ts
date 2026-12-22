import './styles.css';
import { Plan2DRenderer } from './render2d/plan2d';
import { Scene3DRenderer } from './render3d/scene3d';
import { LayoutStore } from './state/layoutStore';
import { UIController } from './ui/uiController';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function bootstrap(): void {
  // Capture pristine page HTML BEFORE mounting UI or canvases so "下载交互网页" exports cleanly
  const initialPageHtml = '<!DOCTYPE html>' + document.documentElement.outerHTML;
  const errorEl = document.getElementById('error');

  try {
    const mainEl = document.querySelector<HTMLElement>('main');
    if (!mainEl) {
      throw new Error('缺少 <main> 渲染容器');
    }

    const store = new LayoutStore();
    let ui: UIController | null = null;

    const callbacks = {
      onInspect: (id: string) => ui?.inspect(id),
      onClearInspect: () => ui?.closeInfo(false),
    };

    const plan2d = new Plan2DRenderer(mainEl, store, callbacks);
    const scene3d = new Scene3DRenderer(mainEl, store, callbacks);
    ui = new UIController(store, plan2d, scene3d, initialPageHtml);

    // Apply initial URL hash (#plan | #3d | #inside | #inside=<presetId>, default 3D 全景)
    ui.applyHash(window.location.hash, true);

    window.addEventListener('hashchange', () => {
      ui?.applyHash(window.location.hash, false);
    });

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        ui?.handleEscape();
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'z' &&
        !isTypingTarget(e.target)
      ) {
        e.preventDefault();
        store.undo();
      }
    });

    window.addEventListener('beforeunload', () => {
      ui?.dispose();
      plan2d.dispose();
      scene3d.dispose();
    });

    if (errorEl) {
      errorEl.hidden = true;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (errorEl) {
      errorEl.hidden = false;
      errorEl.textContent = `FRTLAB 空间初始化失败：${msg}`;
    }
    console.error(err);
  }
}

bootstrap();
