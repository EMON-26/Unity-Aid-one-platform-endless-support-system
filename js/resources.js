// js/resources.js – Emergency & Community Resources UI

let resourcesCache = [];

// Called from main.js -> loadPageData('resources')
function loadResourcesPage() {
  // Bind once
  const searchBtn = document.getElementById('resourcesSearchBtn');
  if (searchBtn && !searchBtn.dataset.bound) {
    searchBtn.addEventListener('click', applyResourcesFilter);
    searchBtn.dataset.bound = '1';
  }

  const searchInput = document.getElementById('resourcesSearchInput');
  if (searchInput && !searchInput.dataset.bound) {
    searchInput.addEventListener('keyup', (e) => {
      if (e.key === 'Enter') applyResourcesFilter();
    });
    searchInput.dataset.bound = '1';
  }

  const typeFilter = document.getElementById('resourcesTypeFilter');
  if (typeFilter && !typeFilter.dataset.bound) {
    typeFilter.addEventListener('change', applyResourcesFilter);
    typeFilter.dataset.bound = '1';
  }

  const refreshBtn = document.getElementById('resourcesRefreshBtn');
  if (refreshBtn && !refreshBtn.dataset.bound) {
    refreshBtn.addEventListener('click', loadResourcesList);
    refreshBtn.dataset.bound = '1';
  }

  const mapBtn = document.getElementById('resourcesShowOnMapBtn');
  if (mapBtn && !mapBtn.dataset.bound) {
    mapBtn.addEventListener('click', () => {
      // just navigate to map page; map.js already shows markers
      showPageSection('map');
    });
    mapBtn.dataset.bound = '1';
  }

  // buttons on emergency cards (open Google Maps search)
  document
    .querySelectorAll('[data-emergency-query]')
    .forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-emergency-query');
        if (!q) return;
        const url = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
        window.open(url, '_blank');
      });
      btn.dataset.bound = '1';
    });

  // initial load
  loadResourcesList();
}

async function loadResourcesList() {
  const container = document.getElementById('resourcesList');
  const badge = document.getElementById('resourcesCountBadge');
  if (!container) return;

  container.innerHTML = '<div class="text-muted small">Loading resources...</div>';
  if (badge) badge.textContent = 'Loading...';

  try {
    // backend route: GET /api/resources
    const data = await fetchAPI('/resources');
    const rows = Array.isArray(data) ? data : (data.resources || []);
    resourcesCache = rows;

    if (badge) badge.textContent = `${rows.length} found`;

    if (!rows.length) {
      container.innerHTML =
        '<div class="text-muted small">No emergency resources have been configured yet.</div>';
      return;
    }

    // initial render with no filters
    renderResources(rows);
  } catch (err) {
    console.error('Load resources error:', err);
    container.innerHTML =
      '<div class="text-muted small">Failed to load resources. Please try again later.</div>';
    if (badge) badge.textContent = 'Error';
  }
}

function applyResourcesFilter() {
  const searchInput = document.getElementById('resourcesSearchInput');
  const typeFilter = document.getElementById('resourcesTypeFilter');

  const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : '';
  const type = typeFilter ? (typeFilter.value || '') : '';

  let filtered = resourcesCache.slice();

  if (type) {
    filtered = filtered.filter((r) => (r.type || '').toLowerCase() === type.toLowerCase());
  }

  if (searchTerm) {
    filtered = filtered.filter((r) => {
      const haystack = [
        r.name || '',
        r.type || '',
        r.address || '',
        r.hotline || '',
        r.additional_phone || ''
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(searchTerm);
    });
  }

  renderResources(filtered);
}

function renderResources(list) {
  const container = document.getElementById('resourcesList');
  if (!container) return;

  if (!list || !list.length) {
    container.innerHTML =
      '<div class="text-muted small">No resources match your search. Try clearing filters.</div>';
    return;
  }

  container.innerHTML = list.map(buildResourceCardHtml).join('');

  // bind dial buttons (if we wanted JS handlers; tel: links already work)
}

/* -------- Card builder: includes call + map links -------- */

function buildResourceCardHtml(r) {
  const name = escapeHtml(r.name || 'Unnamed resource');
  const type = escapeHtml(r.type || 'Other');
  const address = escapeHtml(r.address || 'Address not specified');
  const notes = r.notes ? escapeHtml(r.notes) : '';
  const hours = r.operating_hours ? escapeHtml(r.operating_hours) : '';
  const hotline = r.hotline || r.additional_phone || '';
  const contact = r.contact_person ? escapeHtml(r.contact_person) : '';

  const status = escapeHtml(r.status || 'Unknown');
  let statusClass = 'bg-secondary-soft';
  if (status === 'Available') statusClass = 'bg-success-soft';
  else if (status === 'Busy' || status === 'Full') statusClass = 'bg-warning-soft';
  else if (status === 'Closed') statusClass = 'bg-danger-soft';

  const phoneClean = hotline ? hotline.replace(/\s+/g, '') : '';
  const hasPhone = !!phoneClean;

  // Build Google Maps link using lat/lng if available; fallback to address/name
  let mapsUrl = 'https://www.google.com/maps/search/?api=1&query=';
  if (r.latitude != null && r.longitude != null) {
    mapsUrl += encodeURIComponent(`${r.latitude},${r.longitude} (${r.name || 'resource'})`);
  } else {
    mapsUrl += encodeURIComponent(r.address || r.name || 'emergency resource');
  }

  const rewardHoursLine =
    hours || notes
      ? `<div class="small text-muted mt-1">${
          hours ? `<i class="fas fa-clock me-1"></i>${hours}` : ''
        }${hours && notes ? ' • ' : ''}${notes || ''}</div>`
      : '';

  return `
    <div class="card-modern mb-3">
      <div class="d-flex justify-content-between align-items-start">
        <div>
          <h6 class="mb-1">${name}</h6>
          <div class="small text-muted mb-1">
            <i class="fas fa-map-marker-alt me-1"></i>${address}
          </div>
          ${contact ? `<div class="small text-muted mb-1"><i class="fas fa-user me-1"></i>${contact}</div>` : ''}
          ${rewardHoursLine}
        </div>
        <div class="text-end ms-3">
          <div class="mb-1">
            <span class="badge bg-primary-soft me-1">${type}</span>
            <span class="badge ${statusClass}">${status}</span>
          </div>
          ${
            hasPhone
              ? `<a href="tel:${encodeHtmlAttr(phoneClean)}"
                    class="btn btn-sm btn-outline-primary w-100 mb-1">
                   <i class="fas fa-phone-alt me-1"></i>Call
                 </a>`
              : ''
          }
          <a href="${mapsUrl}"
             target="_blank"
             class="btn btn-sm btn-outline-light w-100">
            <i class="fas fa-map-marked-alt me-1"></i>View on Map
          </a>
        </div>
      </div>
    </div>
  `;
}

/* -------- Small HTML helpers -------- */

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function encodeHtmlAttr(str) {
  // very similar, but we mostly care about quotes for attributes
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
