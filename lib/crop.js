// Drag-to-select on the preview image. Converts the on-screen selection
// into natural (full-resolution) pixel coordinates.

const MIN_SIZE = 4;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createCropper(stage, img) {
  const box = document.createElement('div');
  box.className = 'crop-box';
  box.hidden = true;
  stage.append(box);
  stage.classList.add('cropping');

  let start = null;
  let rect = null;

  const point = (e) => {
    const b = img.getBoundingClientRect();
    return { x: clamp(e.clientX - b.left, 0, b.width), y: clamp(e.clientY - b.top, 0, b.height) };
  };

  const draw = (r) => {
    box.hidden = false;
    Object.assign(box.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  };

  const onDown = (e) => {
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    start = point(e);
    rect = { ...start, w: 0, h: 0 };
    draw(rect);
  };

  const onMove = (e) => {
    if (!start) return;
    const p = point(e);
    rect = {
      x: Math.min(p.x, start.x),
      y: Math.min(p.y, start.y),
      w: Math.abs(p.x - start.x),
      h: Math.abs(p.y - start.y),
    };
    draw(rect);
  };

  const onUp = () => {
    start = null;
  };

  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);

  return {
    /** The selection in natural pixels, or null if nothing usable is selected. */
    getRect() {
      if (!rect || rect.w < MIN_SIZE || rect.h < MIN_SIZE) return null;
      const scale = img.naturalWidth / img.getBoundingClientRect().width;
      const x = Math.round(rect.x * scale);
      const y = Math.round(rect.y * scale);
      return {
        x,
        y,
        width: Math.min(Math.round(rect.w * scale), img.naturalWidth - x),
        height: Math.min(Math.round(rect.h * scale), img.naturalHeight - y),
      };
    },
    destroy() {
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.classList.remove('cropping');
      box.remove();
    },
  };
}
