const state = {
  data: null,
  left: null,
  right: null,
  overlay: 'both',
  hotspots: [],
  selectedHotspotId: null,
};

const leftSelect = document.getElementById('leftSelect');
const rightSelect = document.getElementById('rightSelect');
const overlayToggle = document.getElementById('overlayToggle');
const overlaySvg = document.getElementById('overlaySvg');
const inspectBody = document.getElementById('inspectBody');
const winnerBadge = document.getElementById('winnerBadge');
const pageImage = document.getElementById('pageImage');
const hotspotBody = document.getElementById('hotspotBody');
const hotspotSummary = document.getElementById('hotspotSummary');

fetch('../data/demo.json')
  .then((response) => response.json())
  .then((data) => {
    state.data = data;
    state.left = data.models[0].id;
    state.right = data.models[1].id;
    pageImage.src = data.page.sourceImage;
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

  state.hotspots = computeHotspots(left, right);
  state.selectedHotspotId = state.hotspots[0]?.id || null;

  const winner = left.score >= right.score ? left : right;
  winnerBadge.textContent = `Current edge: ${winner.label} (${winner.score})`;

  inspectBody.innerHTML = `
    <div class="legend-row">
      <div><span class="legend-swatch" style="background:#5eead4"></span>${left.label}</div>
      <div><span class="legend-swatch" style="background:#ff7a90"></span>${right.label}</div>
    </div>
    <div class="inspect-empty">Click the page or a hotspot below to inspect the exact disagreement.</div>
  `;

  renderHotspots();
  renderOverlay();
  if (state.hotspots[0]) {
    showHotspot(state.hotspots[0].id, false);
  }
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

function renderHotspots() {
  if (!state.hotspots.length) {
    hotspotSummary.textContent = 'No disagreement hotspots surfaced for this pairing.';
    hotspotBody.innerHTML = '<div class="inspect-empty">No hotspots found.</div>';
    return;
  }

  const highest = Math.max(...state.hotspots.map((item) => item.score));
  const avg = (state.hotspots.reduce((sum, item) => sum + item.score, 0) / state.hotspots.length).toFixed(1);
  hotspotSummary.textContent = `${state.hotspots.length} disagreement hotspots found · avg tension ${avg}/100 · strongest ${highest.toFixed(0)}/100`;

  hotspotBody.innerHTML = state.hotspots.map((spot, index) => `
    <button class="hotspot-item ${spot.id === state.selectedHotspotId ? 'is-active' : ''}" data-hotspot-id="${spot.id}">
      <div class="hotspot-rank">#${index + 1}</div>
      <div class="hotspot-main">
        <div class="hotspot-title">${escapeHtml(spot.label)}</div>
        <div class="hotspot-meta">${escapeHtml(spot.reason)} · tension ${spot.score.toFixed(0)}/100</div>
      </div>
    </button>
  `).join('');

  hotspotBody.querySelectorAll('[data-hotspot-id]').forEach((button) => {
    button.addEventListener('click', () => showHotspot(button.dataset.hotspotId, true));
  });
}

function computeHotspots(left, right) {
  const raw = left.items.map((item, index) => {
    const match = nearestItem(right.items, item.x + item.width / 2, item.y + item.height / 2);
    if (!match) return null;
    const distance = centerDistance(item, match);
    const textPenalty = similarityPenalty(item.text, match.text);
    const sizePenalty = Math.min(1, Math.abs(item.width - match.width) / Math.max(item.width, match.width, 1));
    const verticalPenalty = Math.min(1, Math.abs(item.y - match.y) / 20);
    const score = Math.min(100, (textPenalty * 55) + (Math.min(distance, 36) / 36 * 30) + (sizePenalty * 8) + (verticalPenalty * 7));
    return {
      id: `hotspot-${index}`,
      score,
      leftItem: item,
      rightItem: match,
      focus: mergeBounds(item, match),
      label: summarizeTexts(item.text, match.text),
      reason: classifyReason(textPenalty, distance, verticalPenalty),
    };
  }).filter(Boolean);

  return raw
    .sort((a, b) => b.score - a.score)
    .filter((spot, index, arr) => {
      return !arr.slice(0, index).some((other) => centerDistance(spot.focus, other.focus) < 30);
    })
    .slice(0, 6);
}

function summarizeTexts(leftText, rightText) {
  if (leftText === rightText) return leftText;
  return `${truncate(leftText, 34)} ⇄ ${truncate(rightText, 34)}`;
}

function classifyReason(textPenalty, distance, verticalPenalty) {
  if (textPenalty > 0.45) return 'text mismatch';
  if (distance > 18 || verticalPenalty > 0.5) return 'grounding drift';
  return 'structure split';
}

function similarityPenalty(a, b) {
  const left = normalizeText(a);
  const right = normalizeText(b);
  if (!left && !right) return 0;
  if (left === right) return 0;
  const leftSet = new Set(left.split(''));
  const rightSet = new Set(right.split(''));
  let overlap = 0;
  for (const char of leftSet) {
    if (rightSet.has(char)) overlap += 1;
  }
  const union = new Set([...leftSet, ...rightSet]).size || 1;
  return 1 - (overlap / union);
}

function normalizeText(text) {
  return (text || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function mergeBounds(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const right = Math.max(a.x + a.width, b.x + b.width);
  const bottom = Math.max(a.y + a.height, b.y + b.height);
  return { x, y, width: right - x, height: bottom - y };
}

function centerDistance(a, b) {
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;
  return Math.sqrt(((ax - bx) ** 2) + ((ay - by) ** 2));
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

  const active = state.hotspots.find((spot) => spot.id === state.selectedHotspotId);
  if (active) {
    boxes.push(focusRect(active.focus, '#ffcb6b', 'rgba(255,203,107,0.10)'));
    boxes.push(focusRect(active.leftItem, '#5eead4', 'rgba(94,234,212,0.08)'));
    boxes.push(focusRect(active.rightItem, '#ff7a90', 'rgba(255,122,144,0.08)'));
  }

  overlaySvg.innerHTML = boxes.join('');
}

function rect(item, color, strokeWidth, opacity = 1) {
  return `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" opacity="${opacity}" rx="2" />`;
}

function showHotspot(id, updateList = true) {
  const hotspot = state.hotspots.find((item) => item.id === id);
  if (!hotspot) return;
  state.selectedHotspotId = hotspot.id;
  if (updateList) renderHotspots();
  inspectBody.innerHTML = `
    <div class="legend-row">
      <div><span class="legend-swatch" style="background:#5eead4"></span>${getModel(state.left).label}</div>
      <div><span class="legend-swatch" style="background:#ff7a90"></span>${getModel(state.right).label}</div>
    </div>
    <div class="inspect-grid">
      ${renderInspectModel(getModel(state.left).label, hotspot.leftItem)}
      ${renderInspectModel(getModel(state.right).label, hotspot.rightItem)}
    </div>
    <div class="hotspot-detail">Why this matters: ${escapeHtml(hotspot.reason)} · tension ${hotspot.score.toFixed(0)}/100</div>
  `;
  renderOverlay();
}

function handleStageClick(event) {
  const bounds = pageImage.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * state.data.page.width;
  const y = ((event.clientY - bounds.top) / bounds.height) * state.data.page.height;
  const left = getModel(state.left);
  const right = getModel(state.right);
  const leftMatch = nearestItem(left.items, x, y);
  const rightMatch = nearestItem(right.items, x, y);

  state.selectedHotspotId = null;
  renderHotspots();
  inspectBody.innerHTML = `
    <div class="legend-row">
      <div><span class="legend-swatch" style="background:#5eead4"></span>${left.label}</div>
      <div><span class="legend-swatch" style="background:#ff7a90"></span>${right.label}</div>
    </div>
    <div class="inspect-grid">
      ${renderInspectModel(left.label, leftMatch)}
      ${renderInspectModel(right.label, rightMatch)}
    </div>
    <div class="hotspot-detail">Manual inspection view from page click.</div>
  `;
  overlaySvg.innerHTML = [
    ...((state.overlay === 'none') ? [] : overlaySvg.innerHTML ? [] : []),
  ].join('');
  state.selectedHotspotId = {
    id: 'manual-focus',
    leftItem: leftMatch,
    rightItem: rightMatch,
    focus: leftMatch && rightMatch ? mergeBounds(leftMatch, rightMatch) : (leftMatch || rightMatch),
  }.id;
  renderOverlayForManual(leftMatch, rightMatch);
}

function renderOverlayForManual(leftMatch, rightMatch) {
  const left = getModel(state.left);
  const right = getModel(state.right);
  const boxes = [];
  if (state.overlay === 'both' || state.overlay === 'left') {
    boxes.push(...left.items.slice(0, 55).map((item) => rect(item, '#5eead4', 1.9)));
  }
  if (state.overlay === 'both' || state.overlay === 'right') {
    boxes.push(...right.items.slice(0, 55).map((item) => rect(item, '#ff7a90', 1.9, state.overlay === 'both' ? 0.72 : 1)));
  }
  const focus = leftMatch && rightMatch ? mergeBounds(leftMatch, rightMatch) : (leftMatch || rightMatch);
  if (focus) boxes.push(focusRect(focus, '#ffcb6b', 'rgba(255,203,107,0.10)'));
  if (leftMatch) boxes.push(focusRect(leftMatch, '#5eead4', 'rgba(94,234,212,0.08)'));
  if (rightMatch) boxes.push(focusRect(rightMatch, '#ff7a90', 'rgba(255,122,144,0.08)'));
  overlaySvg.innerHTML = boxes.join('');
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

function focusRect(item, color, fill = 'rgba(255,203,107,0.08)') {
  if (!item) return '';
  return `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}" fill="${fill}" stroke="${color}" stroke-width="3.5" rx="3" />`;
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
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
