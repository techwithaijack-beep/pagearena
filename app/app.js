const state = {
  data: null,
  left: null,
  right: null,
  overlay: 'both',
};

const leftSelect = document.getElementById('leftSelect');
const rightSelect = document.getElementById('rightSelect');
const overlayToggle = document.getElementById('overlayToggle');
const overlaySvg = document.getElementById('overlaySvg');
const inspectBody = document.getElementById('inspectBody');
const winnerBadge = document.getElementById('winnerBadge');
const pageImage = document.getElementById('pageImage');

fetch('../data/demo.json')
  .then((response) => response.json())
  .then((data) => {
    state.data = data;
    state.left = data.models[0].id;
    state.right = data.models[1].id;
    hydrateControls();
    render();
  });

function hydrateControls() {
  const options = state.data.models.map((model) => `<option value="${model.id}">${model.label}</option>`).join('');
  leftSelect.innerHTML = options;
  rightSelect.innerHTML = options;
  leftSelect.value = state.left;
  rightSelect.value = state.right;
  overlayToggle.value = state.overlay;

  leftSelect.addEventListener('change', () => {
    state.left = leftSelect.value;
    if (state.left === state.right) {
      const fallback = state.data.models.find((model) => model.id !== state.left);
      state.right = fallback.id;
      rightSelect.value = state.right;
    }
    render();
  });

  rightSelect.addEventListener('change', () => {
    state.right = rightSelect.value;
    if (state.left === state.right) {
      const fallback = state.data.models.find((model) => model.id !== state.right);
      state.left = fallback.id;
      leftSelect.value = state.left;
    }
    render();
  });

  overlayToggle.addEventListener('change', () => {
    state.overlay = overlayToggle.value;
    renderOverlay();
  });

  pageImage.addEventListener('click', handleStageClick);
}

function getModel(id) {
  return state.data.models.find((model) => model.id === id);
}

function render() {
  const left = getModel(state.left);
  const right = getModel(state.right);
  renderMetrics('leftMetrics', left, '#5eead4');
  renderMetrics('rightMetrics', right, '#ff7a90');
  renderOverlay();

  const winner = left.score >= right.score ? left : right;
  winnerBadge.textContent = `Current edge: ${winner.label} (${winner.score})`;

  inspectBody.innerHTML = `
    <div class="legend-row">
      <div><span class="legend-swatch" style="background:#5eead4"></span>${left.label}</div>
      <div><span class="legend-swatch" style="background:#ff7a90"></span>${right.label}</div>
    </div>
  `;
}

function renderMetrics(targetId, model, accent) {
  const el = document.getElementById(targetId);
  el.innerHTML = `
    <div class="metric-head">
      <div>
        <div class="metric-name">${model.label}</div>
        <div style="color: var(--muted)">${model.tagline}</div>
      </div>
      <div class="metric-score" style="color:${accent}">${model.score}</div>
    </div>
    <div class="metrics">
      ${Object.entries(model.metrics).map(([key, value]) => `
        <div class="metric-chip">
          <div>${prettyMetric(key)}</div>
          <strong>${value}</strong>
        </div>
      `).join('')}
    </div>
  `;
}

function prettyMetric(key) {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
}

function renderOverlay() {
  const left = getModel(state.left);
  const right = getModel(state.right);
  const boxes = [];

  if (state.overlay === 'both' || state.overlay === 'left') {
    boxes.push(...left.items.slice(0, 55).map((item) => rect(item, '#5eead4', 1.9)));
  }
  if (state.overlay === 'both' || state.overlay === 'right') {
    boxes.push(...right.items.slice(0, 55).map((item) => rect(item, '#ff7a90', 1.9, state.overlay === 'both' ? 0.72 : 1)));
  }
  overlaySvg.innerHTML = boxes.join('');
}

function rect(item, color, strokeWidth, opacity = 1) {
  return `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" opacity="${opacity}" rx="2" />`;
}

function handleStageClick(event) {
  const bounds = pageImage.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * state.data.page.width;
  const y = ((event.clientY - bounds.top) / bounds.height) * state.data.page.height;
  const left = getModel(state.left);
  const right = getModel(state.right);
  const leftMatch = nearestItem(left.items, x, y);
  const rightMatch = nearestItem(right.items, x, y);

  renderOverlay();
  inspectBody.innerHTML = `
    <div class="legend-row">
      <div><span class="legend-swatch" style="background:#5eead4"></span>${left.label}</div>
      <div><span class="legend-swatch" style="background:#ff7a90"></span>${right.label}</div>
    </div>
    <div class="inspect-grid">
      ${renderInspectModel(left.label, leftMatch)}
      ${renderInspectModel(right.label, rightMatch)}
    </div>
  `;
  overlaySvg.innerHTML += [focusRect(leftMatch, '#5eead4'), focusRect(rightMatch, '#ffcb6b')].join('');
}

function renderInspectModel(label, item) {
  if (!item) {
    return `<div class="inspect-model"><div class="inspect-label">${label}</div><div class="inspect-text">No nearby region found.</div></div>`;
  }
  return `
    <div class="inspect-model">
      <div class="inspect-label">${label}</div>
      <div class="inspect-text">${escapeHtml(item.text)}</div>
      <div class="inspect-box">x=${item.x.toFixed(1)}, y=${item.y.toFixed(1)}, w=${item.width.toFixed(1)}, h=${item.height.toFixed(1)}</div>
    </div>
  `;
}

function focusRect(item, color) {
  if (!item) return '';
  return `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}" fill="rgba(255,203,107,0.08)" stroke="${color}" stroke-width="3.5" rx="3" />`;
}

function nearestItem(items, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const item of items) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const dx = cx - x;
    const dy = cy - y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = item;
    }
  }
  return best;
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
