import { loadTerritories } from './territories.js';
import { createGlobe } from './globe.js';
import { createLabels } from './labels.js';
import { createSelection } from './interaction.js';

async function start() {
  const map = await loadTerritories('map.svg');
  const root = document.getElementById('labels');
  const globe = createGlobe(document.getElementById('canvas-container'), map);
  const updateLabels = createLabels(map.countries, root, document.getElementById('lines'));
  const getActive = createSelection(globe, map.countries, root);

  function animate() {
    globe.render();
    updateLabels(globe.project, getActive());
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

start().catch(error => {
  console.error(error);
  const message = document.createElement('div');
  message.className = 'error';
  message.setAttribute('role', 'alert');
  message.textContent = `Не удалось загрузить глобус: ${error.message}`;
  document.body.appendChild(message);
});
