// Анимации. Правила: только transform/opacity, ease-out, 200–400 мс, один раз на элемент.
// Всё отключается настройкой «Анимации» и prefers-reduced-motion.
import { animate } from 'motion';
import { motionOn } from './state.svelte';

export const EASE_OUT = [0.23, 1, 0.32, 1] as const;

type RiseOptions = { i?: number; y?: number };

/** Появление блока: сдвиг на 12px и fade, со ступенчатой задержкой по индексу. */
export function rise(node: HTMLElement, { i = 0, y = 12 }: RiseOptions = {}) {
  if (!motionOn()) return;
  const controls = animate(
    node,
    { opacity: [0, 1], transform: [`translateY(${y}px)`, 'translateY(0px)'] },
    { duration: 0.36, delay: Math.min(i, 10) * 0.045, ease: EASE_OUT },
  );
  return { destroy: () => controls.cancel() };
}

/** Число с отсчётом от нуля. Возвращает отменяющую функцию. */
export function countTo(input: number | null | undefined, onUpdate: (v: number) => void, duration = 0.8): () => void {
  const to = typeof input === 'number' && Number.isFinite(input) ? input : 0;
  if (!motionOn()) {
    onUpdate(to);
    return () => {};
  }
  const controls = animate(0, to, { duration, ease: EASE_OUT, onUpdate: (v) => onUpdate(v ?? 0) });
  return () => controls.cancel();
}

/** Рисует SVG-путь слева направо через stroke-dashoffset. */
export function draw(node: SVGPathElement, _key?: unknown) {
  const run = () => {
    if (!motionOn()) return;
    const length = node.getTotalLength();
    if (!length) return;
    node.style.strokeDasharray = `${length}`;
    const controls = animate(node, { strokeDashoffset: [length, 0] }, { duration: 0.9, delay: 0.12, ease: EASE_OUT });
    void controls.finished.then(() => {
      node.style.strokeDasharray = '';
      node.style.strokeDashoffset = '';
    });
  };
  run();
  return { update: run };
}

/** Заливка под линией графика появляется вместе с линией. */
export function fadeIn(node: SVGElement, delay = 0.35) {
  if (!motionOn()) return;
  const controls = animate(node, { opacity: [0, 1] }, { duration: 0.6, delay, ease: 'easeOut' });
  return { destroy: () => controls.cancel() };
}
