// Выбор территории: наведение на компьютере, нажатие на сенсорном экране.
export function createSelection(globe, countries, root) {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const byKey = new Map(countries.map(country => [country.key, country]));
  let active = null;
  let pointerDown = null;

  function select(country) {
    if (country === active) return;
    active = country;
    globe.highlight(active);
    globe.controls.autoRotate = !active;
  }

  function fromLabel(event) {
    const label = event.target.closest?.('.label');
    return label ? byKey.get(label.dataset.key) ?? null : null;
  }

  if (canHover) {
    root.addEventListener('pointerover', event => {
      const label = event.target.closest?.('.label');
      if (label) select(byKey.get(label.dataset.key) ?? null);
    });
    root.addEventListener('pointerout', event => {
      const nextLabel = event.relatedTarget?.closest?.('.label');
      if (!nextLabel) select(null);
    });

    globe.canvas.addEventListener('pointermove', event => {
      if (event.buttons === 0) select(globe.pick(event.clientX, event.clientY));
    });
    globe.canvas.addEventListener('pointerleave', event => {
      if (!event.relatedTarget?.closest?.('.label')) select(null);
    });
  } else {
    globe.canvas.addEventListener('pointerdown', event => {
      if (event.isPrimary) pointerDown = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
    });
    globe.canvas.addEventListener('pointerup', event => {
      if (!pointerDown || pointerDown.id !== event.pointerId) return;
      const distance = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
      if (distance < 8) select(globe.pick(event.clientX, event.clientY));
      pointerDown = null;
    });
    globe.canvas.addEventListener('pointercancel', () => { pointerDown = null; });
    globe.canvas.addEventListener('lostpointercapture', () => { pointerDown = null; });
  }

  // Нажатие на подпись и Enter/Space работают через стандартный click кнопки.
  root.addEventListener('click', event => {
    const label = event.target.closest?.('.label');
    if (label) select(fromLabel(event));
  });

  return () => active;
}
