export interface CameraTransform {
  offsetX: number;
  offsetY: number;
  scale: number;
  cssWidth: number;
  cssHeight: number;
}

export class InputManager {
  public pointerCssX = -9999;
  public pointerCssY = -9999;
  public pointerInside = false;
  public worldX = -9999;
  public worldY = -9999;

  private keysHeld = new Set<string>();
  private keysJustPressed = new Set<string>();
  private canvas: HTMLCanvasElement;
  private getCamera: () => CameraTransform;
  private onPointerClick: (worldX: number, worldY: number, button: number, shiftKey: boolean) => void;
  private onContextCancel: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    getCamera: () => CameraTransform,
    onPointerClick: (worldX: number, worldY: number, button: number, shiftKey: boolean) => void,
    onContextCancel: () => void,
  ) {
    this.canvas = canvas;
    this.getCamera = getCamera;
    this.onPointerClick = onPointerClick;
    this.onContextCancel = onContextCancel;
    this.bind();
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const cssX = clientX - rect.left;
    const cssY = clientY - rect.top;
    const cam = this.getCamera();
    return {
      x: (cssX - cam.offsetX) / cam.scale,
      y: (cssY - cam.offsetY) / cam.scale,
    };
  }

  public consumeKey(code: string): boolean {
    if (this.keysJustPressed.has(code)) {
      this.keysJustPressed.delete(code);
      return true;
    }
    return false;
  }

  public clearFrameEdges(): void {
    this.keysJustPressed.clear();
  }

  public clearAll(): void {
    this.keysHeld.clear();
    this.keysJustPressed.clear();
  }

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerCssX = e.clientX - rect.left;
    this.pointerCssY = e.clientY - rect.top;
    this.pointerInside = true;
    const w = this.screenToWorld(e.clientX, e.clientY);
    this.worldX = w.x;
    this.worldY = w.y;
  };

  private handlePointerLeave = () => {
    this.pointerInside = false;
    this.worldX = -9999;
    this.worldY = -9999;
  };

  private handlePointerDown = (e: PointerEvent) => {
    const w = this.screenToWorld(e.clientX, e.clientY);
    this.worldX = w.x;
    this.worldY = w.y;
    this.onPointerClick(w.x, w.y, e.button, e.shiftKey);
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    this.onContextCancel();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (!this.keysHeld.has(e.code)) {
      this.keysJustPressed.add(e.code);
    }
    this.keysHeld.add(e.code);
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private handleBlur = () => {
    this.clearAll();
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.clearAll();
    }
  };

  private bind(): void {
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  public dispose(): void {
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }
}
