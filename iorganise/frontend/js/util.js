window.iOrganise = window.iOrganise || {};

iOrganise.showLoading = function (message) {
  let el = document.getElementById('global-loading-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'global-loading-overlay';
    el.className = 'loading-overlay';
    document.body.appendChild(el);
  }
  el.innerHTML = `<span class="spinner"></span><span>${iOrganise.escapeHtml(message || 'Loading…')}</span>`;
  el.style.display = 'flex';
};

iOrganise.hideLoading = function () {
  const el = document.getElementById('global-loading-overlay');
  if (el) el.style.display = 'none';
};

iOrganise.showBanner = function (elId, message) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
};

iOrganise.hideBanner = function (elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.classList.remove('show');
};

iOrganise.setupPasswordToggle = function (toggleId, inputId) {
  const toggle = document.getElementById(toggleId);
  const input = document.getElementById(inputId);
  if (!toggle || !input) return;
  toggle.addEventListener('click', () => {
    const isPw = input.type === 'password';
    input.type = isPw ? 'text' : 'password';
    toggle.textContent = isPw ? 'Hide' : 'Show';
  });
};

iOrganise.CATEGORY_ICONS = {
  'Event Organizer': '&#127881;',
  'Event Planner': '&#128203;',
  'Caterers': '&#127860;',
  'Cameraman': '&#128247;',
};
