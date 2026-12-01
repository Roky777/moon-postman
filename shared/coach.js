export const coachHand = new URL('../games/clock-calendar/portrait-assets/hand.png', import.meta.url).href;

export function createCoach(game) {
  const prefix = `little-world:coach:${game}:`;
  const completed = new Set();
  const layer = document.createElement('div');
  layer.className = 'game-coach';
  layer.hidden = true;
  layer.innerHTML = `<span class="coach-ring" aria-hidden="true"></span>
    <img class="coach-hand" src="${coachHand}" alt="" draggable="false">
    <div class="coach-tip"><span role="status"></span><button type="button">Skip</button></div>`;
  document.body.append(layer);
  const [ring, hand, tip] = layer.children;
  const [message, skip] = tip.children;
  let target, lesson, point;

  function position() {
    if (layer.hidden) return;
    const box = target?.getBoundingClientRect();
    if (!box?.width || !box.height || box.bottom <= 0 || box.top >= innerHeight) return hide();
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const center = box.x + box.width / 2;
    const labelWidth = tip.offsetWidth;
    const labelHeight = tip.offsetHeight;
    const above = box.top - labelHeight - 14;
    const below = box.bottom + 26;
    const fitsBelow = below + labelHeight <= innerHeight - 6;
    let left = center - labelWidth / 2;
    let top = above < 6 || (fitsBelow && box.top > innerHeight * .5) ? below : above;
    if (innerWidth > innerHeight && above >= 6 && above < 56 && box.left >= labelWidth + 20) {
      left = box.left - labelWidth - 12;
      top = box.top + (box.height - labelHeight) / 2;
    }
    ring.style.cssText = `left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px`;
    hand.style.left = clamp(center + Math.min(box.width * .24, 54), 14, innerWidth - 44) + 'px';
    hand.style.top = clamp(box.bottom - Math.min(14, box.height * .22), 4, innerHeight - 50) + 'px';
    tip.style.left = clamp(left, 8, innerWidth - labelWidth - 8) + 'px';
    tip.style.top = clamp(top, 6, innerHeight - labelHeight - 6) + 'px';
  }
  const observer = new ResizeObserver(position);
  window.addEventListener('resize', position);
  window.addEventListener('scroll', position, {passive: true});
  function hide() {
    observer.disconnect();
    target = null;
    lesson = null;
    layer.hidden = true;
  }
  function done(id) {
    if (completed.has(id)) return true;
    try { if (localStorage.getItem(prefix + id)) { completed.add(id); return true; } } catch {}
    return false;
  }
  function complete(id) {
    if (!id || done(id)) return;
    completed.add(id);
    try { localStorage.setItem(prefix + id, '1'); } catch {}
    if (id === lesson) hide();
  }
  skip.addEventListener('click', () => {
    const control = target;
    complete(lesson);
    if (skip.matches(':focus-visible')) control?.focus({preventScroll: true});
  });
  return {
    done, complete, hide,
    show(id, element, text, highlight = true) {
      if (!element || done(id)) return hide();
      if (target === element && lesson === id && message.textContent === text && point === highlight) return;
      observer.disconnect();
      target = element;
      lesson = id;
      point = highlight;
      if (message.textContent !== text) message.textContent = text;
      ring.hidden = hand.hidden = !highlight;
      layer.hidden = false;
      position();
      if (target) observer.observe(target);
    }
  };
}
