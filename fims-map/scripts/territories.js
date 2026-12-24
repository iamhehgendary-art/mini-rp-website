// Разбор SVG-карты: территории, их центры, базовая текстура и попадание по точке.
export const MAP_W = 3600;
export const MAP_H = 1800;
const BASE_COLOR = '#555555';

export async function loadTerritories(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Не удалось загрузить ${url}: ${response.status}`);

  const source = await response.text();
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) throw new Error(`Некорректный SVG-карты: ${parseError.textContent}`);

  const countries = new Map();
  const parts = [];
  const territoryElements = doc.querySelectorAll('#territories path, #shared path');

  territoryElements.forEach((element, index) => {
    const key = element.dataset.people || element.id || `untitled-${index}`;
    let country = countries.get(key);
    if (!country) {
      country = {
        key,
        color: element.dataset.color || '#ffffff',
        parts: [],
      };
      countries.set(key, country);
    }

    let name = (element.dataset.name || '').replace(/\s*\(на территории:.*\)$/, '').trim();
    if (!name || name === 'Без названия' || key.startsWith('unnamed')) name = 'untitled';
    country.name = name;

    const pathData = element.getAttribute('d');
    if (!pathData) return;

    const patternId = element.getAttribute('fill')?.match(/^url\(#(.+)\)$/)?.[1];
    const pattern = patternId ? doc.getElementById(patternId)?.querySelector('path') : null;
    const part = { country, path: new Path2D(pathData), pattern };
    country.parts.push(part);
    parts.push(part);

    // Базовая карта всегда нейтрально-серая; цвет территории появляется только при выборе.
    element.setAttribute('fill', BASE_COLOR);
    element.setAttribute('fill-opacity', '1');
  });

  for (const country of countries.values()) {
    country.center = findCenter(country);
  }

  const baseMapSource = new XMLSerializer().serializeToString(doc);
  const image = await loadImage(baseMapSource);
  const visibleCountries = [...countries.values()].filter(country => country.center);

  if (!visibleCountries.length) throw new Error('В SVG не найдено ни одной корректной территории');
  return { countries: visibleCountries, parts, image };
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Не удалось отрисовать SVG-карту'));
    };
    image.src = objectUrl;
  });
}

// Центр крупнейшего связного фрагмента страны, гарантированно внутри её контура.
function findCenter(country) {
  const width = 720;
  const height = 360;
  const surface = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement('canvas'), { width, height });
  const context = surface.getContext('2d', { willReadFrequently: true });
  if (!context) return null;

  context.scale(width / MAP_W, height / MAP_H);
  for (const part of country.parts) context.fill(part.path, 'evenodd');

  const pixels = context.getImageData(0, 0, width, height).data;
  const pixelCount = width * height;
  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  const isFilled = index => pixels[index * 4 + 3] > 100;

  let bestLength = 0;
  let bestCenter = null;

  for (let start = 0; start < pixelCount; start++) {
    if (visited[start] || !isFilled(start)) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;

    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = (index / width) | 0;
      const longitude = ((x + 0.5) / width) * Math.PI * 2;
      const latitude = ((y + 0.5) / height) * Math.PI;
      const weight = Math.sin(latitude);

      sumX += -Math.cos(longitude) * weight * weight;
      sumY += Math.cos(latitude) * weight;
      sumZ += Math.sin(longitude) * weight * weight;

      const add = neighbour => {
        if (!visited[neighbour] && isFilled(neighbour)) {
          visited[neighbour] = 1;
          queue[tail++] = neighbour;
        }
      };

      // Горизонтальная координата циклическая: края карты соприкасаются на глобусе.
      add(y * width + ((x + 1) % width));
      add(y * width + ((x + width - 1) % width));
      if (y > 0) add(index - width);
      if (y < height - 1) add(index + width);
    }

    if (tail <= bestLength) continue;
    bestLength = tail;

    const length = Math.hypot(sumX, sumY, sumZ) || 1;
    const centerDirection = [sumX / length, sumY / length, sumZ / length];
    let bestDot = -Infinity;
    let center = null;

    for (let i = 0; i < tail; i++) {
      const index = queue[i];
      const x = index % width;
      const y = (index / width) | 0;
      const longitude = ((x + 0.5) / width) * Math.PI * 2;
      const latitude = ((y + 0.5) / height) * Math.PI;
      const candidate = [
        -Math.cos(longitude) * Math.sin(latitude),
        Math.cos(latitude),
        Math.sin(longitude) * Math.sin(latitude),
      ];
      const dot = candidate[0] * centerDirection[0]
        + candidate[1] * centerDirection[1]
        + candidate[2] * centerDirection[2];
      if (dot > bestDot) {
        bestDot = dot;
        center = candidate;
      }
    }
    bestCenter = center;
  }

  return bestCenter;
}
