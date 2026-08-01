// Renders the authenticated app shell (sidebar / topbar / bottom-nav / drawer)
// based on the logged-in user's role, and guards dashboard-style pages.
window.iOrganise = window.iOrganise || {};

(function () {
  const NAV = {
    customer: [
      { key: 'dashboard', label: 'Dashboard', icon: '&#9635;', href: '/pages/customer/dashboard.html' },
      { key: 'services', label: 'Services', icon: '&#9733;', href: '/pages/customer/categories.html' },
      { key: 'bookings', label: 'Bookings', icon: '&#128197;', href: '/pages/customer/history.html' },
      { key: 'payments', label: 'Payments', icon: '&#128179;', href: '/pages/customer/history.html#payments' },
      { key: 'profile', label: 'Profile', icon: '&#128100;', href: '/pages/customer/profile.html' },
    ],
    organizer: [
      { key: 'dashboard', label: 'Dashboard', icon: '&#9635;', href: '/pages/organizer/dashboard.html' },
      { key: 'services', label: 'My Services', icon: '&#9733;', href: '/pages/organizer/my-services.html' },
      { key: 'bookings', label: 'Requests', icon: '&#128197;', href: '/pages/organizer/requests.html' },
      { key: 'payments', label: 'Payments', icon: '&#128179;', href: '/pages/organizer/payments.html' },
      { key: 'profile', label: 'Company', icon: '&#127970;', href: '/pages/organizer/profile.html' },
    ],
  };
  const BOTTOM_KEYS = ['dashboard', 'services', 'bookings', 'payments'];

  function initials(name) {
    if (!name) return '?';
    return name.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  }

  function navItemHtml(item, active, mobile) {
    const cls = mobile ? 'bottom-nav-item' : 'nav-item';
    return `<${mobile ? 'button' : 'div'} class="${cls}${active ? ' active' : ''}" data-href="${item.href}">
      <span class="nav-icon">${item.icon}</span><span>${item.label}</span>
    </${mobile ? 'button' : 'div'}>`;
  }

  async function init({ active, role: requiredRole } = {}) {
    let me;
    try {
      const data = await iOrganise.api('/auth/me');
      me = data.user;
    } catch (e) {
      window.location.href = '/pages/auth/login.html';
      return null;
    }

    if (requiredRole && me.role !== requiredRole) {
      window.location.href = me.role === 'customer'
        ? '/pages/customer/dashboard.html'
        : '/pages/organizer/dashboard.html';
      return null;
    }

    const items = NAV[me.role];

    // Sidebar
    const sidebarSlot = document.getElementById('sidebar-slot');
    if (sidebarSlot) {
      sidebarSlot.innerHTML = `
        <aside class="sidebar">
          <div class="brand">
            <div class="logo-mark">i</div>
            <span><span class="brand-word">i</span>Organise</span>
          </div>
          <ul class="nav-list">
            ${items.map(it => `<li>${navItemHtml(it, it.key === active, false)}</li>`).join('')}
          </ul>
          <div class="sidebar-footer">
            <div class="user-chip">
              <div class="user-avatar">${initials(me.name)}</div>
              <div>
                <div class="name">${iOrganise.escapeHtml(me.name)}</div>
                <div class="role">${me.role}</div>
              </div>
            </div>
            <button class="btn btn-ghost btn-block" id="logout-btn-sidebar" style="margin-top: 8px;">Log out</button>
          </div>
        </aside>`;
    }

    // Topbar (mobile)
    const topbarSlot = document.getElementById('topbar-slot');
    if (topbarSlot) {
      topbarSlot.innerHTML = `
        <header class="app-topbar">
          <div class="brand"><div class="logo-mark">i</div><span><span class="brand-word">i</span>Organise</span></div>
          <button class="hamburger-btn" id="drawer-open-btn" aria-label="Open menu">&#9776;</button>
        </header>`;
    }

    // Bottom nav (mobile)
    const bottomSlot = document.getElementById('bottomnav-slot');
    if (bottomSlot) {
      const bottomItems = items.filter(it => BOTTOM_KEYS.includes(it.key));
      bottomSlot.innerHTML = `
        <nav class="bottom-nav">
          ${bottomItems.map(it => navItemHtml(it, it.key === active, true)).join('')}
        </nav>`;
    }

    // Drawer (mobile extra menu)
    const drawerSlot = document.getElementById('drawer-slot');
    if (drawerSlot) {
      drawerSlot.innerHTML = `
        <div class="drawer-backdrop" id="drawer-backdrop"></div>
        <aside class="drawer" id="drawer">
          <button class="drawer-close" id="drawer-close-btn" aria-label="Close menu">&times;</button>
          <div class="user-chip" style="margin-bottom: 16px;">
            <div class="user-avatar">${initials(me.name)}</div>
            <div>
              <div class="name">${iOrganise.escapeHtml(me.name)}</div>
              <div class="role">${me.role}</div>
            </div>
          </div>
          <ul class="nav-list">
            ${items.map(it => `<li>${navItemHtml(it, it.key === active, false)}</li>`).join('')}
          </ul>
          <button class="btn btn-ghost btn-block" id="logout-btn-drawer">Log out</button>
        </aside>`;
    }

    // Wire navigation clicks
    document.querySelectorAll('[data-href]').forEach(el => {
      el.addEventListener('click', () => { window.location.href = el.getAttribute('data-href'); });
    });

    // Wire drawer open/close
    const openBtn = document.getElementById('drawer-open-btn');
    const closeBtn = document.getElementById('drawer-close-btn');
    const backdrop = document.getElementById('drawer-backdrop');
    const drawer = document.getElementById('drawer');
    const openDrawer = () => { drawer && drawer.classList.add('open'); backdrop && backdrop.classList.add('open'); };
    const closeDrawer = () => { drawer && drawer.classList.remove('open'); backdrop && backdrop.classList.remove('open'); };
    if (openBtn) openBtn.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    if (backdrop) backdrop.addEventListener('click', closeDrawer);

    // Wire logout
    async function logout() {
      try { await iOrganise.api('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
      window.location.href = '/index.html';
    }
    const lb1 = document.getElementById('logout-btn-sidebar');
    const lb2 = document.getElementById('logout-btn-drawer');
    if (lb1) lb1.addEventListener('click', logout);
    if (lb2) lb2.addEventListener('click', logout);

    return me;
  }

  iOrganise.Shell = { init };
})();
