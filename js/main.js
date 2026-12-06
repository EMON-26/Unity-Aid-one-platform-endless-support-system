// main.js – Core Application State & Navigation

const API_URL = '/api';

const appState = {
  currentPage: 'home',
  isLoading: false
};

// Global auth state
let authToken = localStorage.getItem('unityAidToken') || null;
let currentUser = null;
try {
  currentUser = JSON.parse(localStorage.getItem('unityAidUser') || 'null');
} catch {
  currentUser = null;
}

// expose on window so other scripts (notifications, chat, etc.) can see it
window.authToken = authToken;
window.currentUser = currentUser;

/* ---------------------- Generic API helper ---------------------- */
async function fetchAPI(endpoint, options = {}) {
  const config = { ...options };

  config.headers = config.headers || {};
  if (authToken) {
    config.headers['Authorization'] = `Bearer ${authToken}`;
  }

  if (
    config.method &&
    config.method.toUpperCase() !== 'GET' &&
    !(config.body instanceof FormData) &&
    !config.headers['Content-Type']
  ) {
    config.headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_URL}${endpoint}`, config);

  if (!res.ok) {
    let errBody;
    try {
      errBody = await res.json();
    } catch {
      throw new Error(`Request failed with status ${res.status}`);
    }
    throw new Error(errBody.error || errBody.message || `Request failed with status ${res.status}`);
  }

  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/* ---------------------- Toast Helper ---------------------- */
let globalToastInstance = null;

function showToast(title, body) {
  const toastEl = document.getElementById('globalToast');
  if (!toastEl) return;

  const titleEl = document.getElementById('toastTitle');
  const bodyEl = document.getElementById('toastBody');
  const timeEl = document.getElementById('toastTime');

  if (titleEl) titleEl.textContent = title || 'Notification';
  if (bodyEl) bodyEl.textContent = body || '';
  if (timeEl) timeEl.textContent = 'Just now';

  if (!globalToastInstance && window.bootstrap) {
    globalToastInstance = new bootstrap.Toast(toastEl, { delay: 3000 });
  }
  if (globalToastInstance) {
    globalToastInstance.show();
  }
}

/* ---------------------- Auth state helpers ---------------------- */
function setAuth(token, user) {
  authToken = token || null;
  currentUser = user || null;

  if (token) {
    localStorage.setItem('unityAidToken', token);
  } else {
    localStorage.removeItem('unityAidToken');
  }
  if (user) {
    localStorage.setItem('unityAidUser', JSON.stringify(user));
  } else {
    localStorage.removeItem('unityAidUser');
  }

  window.authToken = authToken;
  window.currentUser = currentUser;

  updateAuthUI();
}

function clearAuth() {
  setAuth(null, null);
}

/* ---------------------- UI: Auth + Navbar ---------------------- */
function updateAuthUI() {
  const getStartedBtn = document.getElementById('getStartedBtn');
  const profileLink = document.getElementById('profileLink');
  const adminLink = document.getElementById('adminLink');
  const notifyWrapper = document.getElementById('notifyWrapper');
  const logoutNavItem = document.getElementById('logoutNavItem');
  const logoutBtn = document.getElementById('logoutBtn');

  const isLoggedIn = !!authToken && !!currentUser;

  if (getStartedBtn) {
    getStartedBtn.style.display = isLoggedIn ? 'none' : 'inline-flex';
  }
  if (profileLink) {
    profileLink.style.display = isLoggedIn ? '' : 'none';
  }

  if (adminLink) {
    const isAdmin = isLoggedIn && currentUser.role === 'Admin';
    adminLink.style.display = isAdmin ? '' : 'none';
  }

  if (notifyWrapper) {
    notifyWrapper.classList.toggle('d-none', !isLoggedIn);
  }

  // show/hide logout
  if (logoutNavItem) {
    logoutNavItem.style.display = isLoggedIn ? '' : 'none';
  }
  if (logoutBtn) {
    logoutBtn.disabled = !isLoggedIn;
  }
}

/* ---------------------- Auth Modal Handlers ---------------------- */
function initAuthModal() {
  const authForm = document.getElementById('authForm');
  const registerSwitch = document.getElementById('registerSwitch');
  const loginButton = document.getElementById('loginButton');
  const nameField = document.getElementById('authNameField');
  const nameInput = document.getElementById('authName');
  const passwordInput = document.getElementById('authPassword');
  const passwordVisibilityToggle = document.getElementById('authShowPassword');
  const approvalNotice = document.getElementById('authApprovalNotice');

  if (!authForm) return;

  let mode = 'login'; // 'login' or 'register'

  function renderMode() {
    const title = authForm.closest('.modal-content').querySelector('h5');
    const rememberCheckbox = authForm.querySelector('#rememberMe');
    const rememberWrap = rememberCheckbox ? rememberCheckbox.closest('.form-check') : null;
    const forgotLink = authForm.querySelector('.d-flex a.small');
    if (passwordVisibilityToggle) passwordVisibilityToggle.checked = false;
    if (passwordInput) passwordInput.type = 'password';
    if (mode === 'login') {
      if (title) title.textContent = 'Welcome back';
      loginButton.innerHTML = '<i class="fas fa-sign-in-alt me-1"></i>Log In';
      if (registerSwitch) registerSwitch.innerHTML = '<i class="fas fa-user-plus me-1"></i>Create new account';
      if (rememberWrap) rememberWrap.style.display = '';
      if (forgotLink) forgotLink.style.display = '';
      if (nameField) nameField.classList.add('d-none');
      if (nameInput) nameInput.required = false;
      if (passwordInput) {
        passwordInput.minLength = 0;
        passwordInput.maxLength = 1024;
        passwordInput.autocomplete = 'current-password';
        passwordInput.placeholder = 'Your password';
      }
      if (approvalNotice) {
        approvalNotice.textContent = 'Explore UNITY AID freely. Creating an account requires administrator approval; the pilot is limited to 50 active members.';
      }
    } else {
      if (title) title.textContent = 'Apply for pilot access';
      loginButton.innerHTML = '<i class="fas fa-paper-plane me-1"></i>Submit application';
      if (registerSwitch) registerSwitch.innerHTML = '<i class="fas fa-arrow-left me-1"></i>Back to login';
      if (rememberWrap) rememberWrap.style.display = 'none';
      if (forgotLink) forgotLink.style.display = 'none';
      if (nameField) nameField.classList.remove('d-none');
      if (nameInput) nameInput.required = true;
      if (passwordInput) {
        passwordInput.minLength = 12;
        passwordInput.maxLength = 128;
        passwordInput.autocomplete = 'new-password';
        passwordInput.placeholder = 'At least 12 characters';
      }
      if (approvalNotice) {
        approvalNotice.textContent = 'Your application will be reviewed by an administrator. You can sign in after approval. Pilot capacity is limited to 50 active members.';
      }
    }
  }

  renderMode();

  if (passwordVisibilityToggle && !passwordVisibilityToggle.dataset.bound) {
    passwordVisibilityToggle.addEventListener('change', () => {
      if (passwordInput) {
        passwordInput.type = passwordVisibilityToggle.checked ? 'text' : 'password';
      }
    });
    passwordVisibilityToggle.dataset.bound = '1';
  }

  const passwordHelp = document.getElementById('authPasswordHelp');
  if (passwordHelp && !passwordHelp.dataset.bound) {
    passwordHelp.addEventListener('click', (event) => {
      event.preventDefault();
      showToast(
        'Password reset',
        'Contact an administrator to set a new password. Existing passwords cannot be viewed.'
      );
    });
    passwordHelp.dataset.bound = '1';
  }

  if (registerSwitch) {
    registerSwitch.addEventListener('click', () => {
      mode = mode === 'login' ? 'register' : 'login';
      renderMode();
    });
  }

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailEl = document.getElementById('authEmail');
    const passEl = document.getElementById('authPassword');
    if (!emailEl || !passEl) return;

    const email = emailEl.value.trim();
    const password = passEl.value;
    const nameEl = document.getElementById('authName');
    const name = nameEl ? nameEl.value.trim() : '';

    if (!email || !password) {
      showToast('Error', 'Email and password are required.');
      return;
    }
    if (mode === 'register' && (!name || password.length < 12)) {
      showToast('Application incomplete', 'Enter your name and choose a password with at least 12 characters.');
      return;
    }

    try {
      if (mode === 'login') {
        const data = await fetchAPI('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });
        setAuth(data.token, data.user);
        showToast('Welcome', `Logged in as ${data.user.name}`);
      } else {
        const result = await fetchAPI('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password })
        });
        showToast('Application submitted', result.message || 'An administrator will review your request.');
        mode = 'login';
        renderMode();
        authForm.reset();
        if (passwordVisibilityToggle) passwordVisibilityToggle.checked = false;
        if (passwordInput) passwordInput.type = 'password';
      }

      const modalEl = document.getElementById('authModal');
      if (modalEl && window.bootstrap) {
        const modalInstance = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modalInstance.hide();
      }

      loadPageData(appState.currentPage);
    } catch (err) {
      console.error(err);
      showToast('Error', err.message || 'Authentication failed');
    }
  });
}

/* ---------------------- Navigation & Page Switching ---------------------- */

// simple helper so we can reuse the logic
function isAdminUser() {
  return !!authToken &&
         !!currentUser &&
         currentUser.role === 'Admin';
}

function showPageSection(pageId, options = {}) {
  let redirectToHome = false;

  // 1) Guard the admin dashboard route
  if (pageId === 'admin-dashboard' && !isAdminUser()) {
    // non-admin trying to open admin – send them home instead
    showToast('Access denied', 'The admin panel is only available for admin accounts.');
    pageId = 'home';
    redirectToHome = true;
  }

  // Keep the hash route without triggering the browser's fragment scroll.
  if ((options.updateHistory !== false || redirectToHome) && window.location.hash !== `#${pageId}`) {
    window.history.pushState({ pageId }, '', `#${pageId}`);
  }

  // 3) show only the selected main section
  const sections = document.querySelectorAll('.page-section');
  sections.forEach(sec => {
    sec.style.display = (sec.id === pageId) ? '' : 'none';
  });
  window.scrollTo(0, 0);
  window.setTimeout(() => window.scrollTo(0, 0), 0);

  appState.currentPage = pageId;

  // 4) update navbar active state
  updateActiveNav(pageId);
  updateWorkspaceHeading(pageId);

  const navCollapse = document.getElementById('navbarNav');
  if (window.innerWidth < 1200 && navCollapse && navCollapse.classList.contains('show') && window.bootstrap) {
    bootstrap.Collapse.getOrCreateInstance(navCollapse).hide();
  }

  // 5) load page-specific data
  loadPageData(pageId);
}

// keep old code that calls showPage() working (e.g. logout -> showPage('home'))
function showPage(pageId) {
  showPageSection(pageId || 'home');
}

function updateActiveNav(pageId) {
  const links = document.querySelectorAll('.nav-link.nav-link-modern');
  links.forEach(link => {
    const href = link.getAttribute('href') || '';
    const hash = href.startsWith('#') ? href.slice(1) : '';
    const isActive = hash === pageId;
    link.classList.toggle('active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function updateWorkspaceHeading(pageId) {
  const pageLabels = {
    home: ['OVERVIEW', 'Community, together.'],
    'request-help': ['ASK FOR HELP', 'Let your community know what you need.'],
    'offer-help': ['GIVE HELP', 'Your time and skills can make a difference.'],
    jobs: ['COMMUNITY TASKS', 'Find a practical way to show up.'],
    resources: ['LOCAL RESOURCES', 'Useful support, close to home.'],
    profile: ['MY ACTIVITY', 'Your community impact, all in one place.'],
    'admin-dashboard': ['ADMIN WORKSPACE', 'Community operations and safety.'],
    chat: ['MESSAGES', 'Coordinate support with your community.'],
    feedback: ['FEEDBACK', 'Help us make this community better.'],
    settings: ['SETTINGS', 'Make UNITY AID work for you.']
  };
  const [breadcrumb, title] = pageLabels[pageId] || pageLabels.home;
  const breadcrumbEl = document.getElementById('workspaceBreadcrumb');
  const titleEl = document.getElementById('workspaceTitle');

  if (breadcrumbEl) breadcrumbEl.textContent = breadcrumb;
  if (titleEl) titleEl.textContent = title;
}

function loadPageData(pageId) {
  switch (pageId) {
    case 'home':
      if (typeof loadHomeData === 'function') loadHomeData();
      break;
    case 'request-help':
      if (typeof loadRequestHelpPage === 'function') loadRequestHelpPage();
      break;
    case 'offer-help':
      if (typeof loadOfferHelpPage === 'function') loadOfferHelpPage();
      break;
    case 'jobs':
      if (typeof loadJobsPage === 'function') loadJobsPage();
      break;
    case 'profile':
      if (typeof loadProfilePage === 'function') loadProfilePage();
      break;

    // IMPORTANT: admin route uses the section id / hash "admin-dashboard"
    case 'admin-dashboard':
      if (typeof loadAdminPage === 'function') loadAdminPage();
      break;

    case 'resources':
      if (typeof loadResourcesPage === 'function') loadResourcesPage();
      break;
    case 'map':
      if (typeof loadMapPage === 'function') loadMapPage();
      break;
    case 'chat':
      if (window.chatModule && typeof window.chatModule.load === 'function') {
        window.chatModule.load();
      }
      break;
    case 'feedback':
      if (typeof loadFeedbackPage === 'function') loadFeedbackPage();
      break;
    case 'settings':
      if (typeof loadSettingsPage === 'function') loadSettingsPage();
      break;
  }
}

/* ---------------------- Hash-based routing ---------------------- */
function handleInitialRoute() {
  const hash = window.location.hash || '#home';
  const pageId = hash.replace('#', '') || 'home';
  showPageSection(pageId);
}

function bindNavLinks() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a.nav-link, a.navbar-brand.logo');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (!href.startsWith('#')) return;
    e.preventDefault();
    const id = href.slice(1);
    showPageSection(id);
  });

  window.addEventListener('hashchange', () => {
    const hash = window.location.hash || '#home';
    const id = hash.replace('#', '') || 'home';
    if (id !== appState.currentPage) showPageSection(id, { updateHistory: false });
  });

  window.addEventListener('popstate', () => {
    const hash = window.location.hash || '#home';
    const id = hash.replace('#', '') || 'home';
    if (id !== appState.currentPage) showPageSection(id, { updateHistory: false });
  });
}

/* ---------------------- Init on DOM ready ---------------------- */
document.addEventListener('DOMContentLoaded', () => {
  authToken = localStorage.getItem('unityAidToken') || null;
  try {
    currentUser = JSON.parse(localStorage.getItem('unityAidUser') || 'null');
  } catch {
    currentUser = null;
  }
  window.authToken = authToken;
  window.currentUser = currentUser;

  updateAuthUI();
  initAuthModal();
  bindNavLinks();
  handleInitialRoute();
  window.addEventListener('load', () => window.scrollTo(0, 0), { once: true });

  // bind logout button
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn && !logoutBtn.dataset.bound) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      clearAuth();
      showToast('Logged out', 'You have been logged out.');
      window.location.hash = '#home';
    });
    logoutBtn.dataset.bound = '1';
  }

  if (window.notifications && typeof window.notifications.start === 'function') {
    window.notifications.start();
  }
});
