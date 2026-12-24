// Подписи по углам и линии от центров стран к ним
const MARGIN = 12, STICKY = 30;

export function createLabels(countries, root, svg) {
  const items = countries.map(country => {
    const el = document.createElement('button');
    el.className = 'label';
    el.textContent = country.name;
    el.dataset.key = country.key;
    el.hidden = true;
    root.appendChild(el);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.style.stroke = country.color;
    svg.appendChild(line);
    return { country, el, line };
  });

  return function update(project, active) {
    const corners = { tl: [], tr: [], bl: [], br: [] };

    for (const item of items) {
      const p = item.point = project(item.country.center);
      const isActive = item.country === active;
      const shown = p.visible || isActive;
      item.el.hidden = !shown;
      item.el.classList.toggle('active', isActive);
      item.el.classList.toggle('dim', !!active && !isActive);
      item.line.classList.toggle('active', isActive);
      item.line.style.display = p.visible && (!active || isActive) ? '' : 'none';
      if (!shown) continue;

      // запас у середины экрана, чтобы подпись не скакала между углами
      const side = (old, value, mid) =>
        old === undefined || Math.abs(value - mid) > STICKY ? value < mid : old;
      item.left = side(item.left, p.x, innerWidth / 2);
      item.top = side(item.top, p.y, innerHeight / 2);
      corners[(item.top ? 't' : 'b') + (item.left ? 'l' : 'r')].push(item);
    }

    for (const [key, list] of Object.entries(corners)) {
      const top = key[0] === 't', left = key[1] === 'l';
      list.sort((a, b) => a.point.y - b.point.y);
      if (!top) list.reverse();
      const step = Math.min(30, (innerHeight / 2 - MARGIN) / (list.length || 1));

      list.forEach((item, i) => {
        const w = item.el.offsetWidth, h = item.el.offsetHeight;
        const x = left ? MARGIN : innerWidth - MARGIN - w;
        const y = top ? MARGIN + i * step : innerHeight - MARGIN - h - i * step;
        item.el.style.transform = `translate(${x}px, ${y}px)`;

        // одна ломаная: центр страны → край черты → черта под названием
        const near = left ? x + w : x, far = left ? x : x + w;
        item.line.setAttribute('d', `M${item.point.x} ${item.point.y}L${near} ${y + h}H${far}`);
        // когда центр за шаром, остаётся только черта под названием
        if (item.country === active && !item.point.visible) {
          item.line.setAttribute('d', `M${near} ${y + h}H${far}`);
          item.line.style.display = '';
        }
      });
    }
  };
}
