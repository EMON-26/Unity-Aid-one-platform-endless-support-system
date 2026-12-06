// js/admin.js – simplified Admin dashboard

function loadAdminPage() {
  console.log('Loading admin page. Current user:', currentUser);

  const refreshBtn = document.getElementById('adminRefreshBtn');
  if (refreshBtn && !refreshBtn.dataset.bound) {
    refreshBtn.addEventListener('click', () => {
      refreshAdminData();
    });
    refreshBtn.dataset.bound = '1';
  }

  const typeSelect = document.getElementById('adminManageType');
  if (typeSelect && !typeSelect.dataset.bound) {
    typeSelect.addEventListener('change', renderAdminManagement);
    typeSelect.dataset.bound = '1';
  }
  const searchInput = document.getElementById('adminManageSearch');
  if (searchInput && !searchInput.dataset.bound) {
    searchInput.addEventListener('input', renderAdminManagement);
    searchInput.dataset.bound = '1';
  }
  const refreshManagementBtn = document.getElementById('adminManageRefreshBtn');
  if (refreshManagementBtn && !refreshManagementBtn.dataset.bound) {
    refreshManagementBtn.addEventListener('click', loadAdminManagement);
    refreshManagementBtn.dataset.bound = '1';
  }
  const addManagementBtn = document.getElementById('adminManageAddBtn');
  if (addManagementBtn && !addManagementBtn.dataset.bound) {
    addManagementBtn.addEventListener('click', () => openAdminManagementDialog());
    addManagementBtn.dataset.bound = '1';
  }
  const managementForm = document.getElementById('adminManageForm');
  if (managementForm && !managementForm.dataset.bound) {
    managementForm.addEventListener('submit', saveAdminManagementRecord);
    managementForm.dataset.bound = '1';
  }
  ['adminManageCloseBtn', 'adminManageCancelBtn'].forEach((id) => {
    const button = document.getElementById(id);
    if (button && !button.dataset.bound) {
      button.addEventListener('click', () => {
        document.getElementById('adminManageDialog').close();
      });
      button.dataset.bound = '1';
    }
  });
  const managementBody = document.getElementById('adminManageTableBody');
  if (managementBody && !managementBody.dataset.bound) {
    managementBody.addEventListener('click', handleAdminManagementAction);
    managementBody.dataset.bound = '1';
  }

  refreshAdminData();
}

function refreshAdminData() {
  loadAdminSummary();
  loadAdminIncomingRequests();
  loadAdminVolunteerApplications();
  loadAdminAccountApplications();
  loadAdminUserAnalytics();
  loadAdminModerationReports();
  loadAdminManagement();
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function escapeAdminHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* -------- SUMMARY CARDS -------- */
async function loadAdminSummary() {
  try {
    const data = await fetchAPI('/admin/dashboard'); // -> /api/admin/dashboard

    setText('adminOpenCasesCount', data.pendingRequests ?? 0);
    setText('adminResourcesDeployedCount', data.openJobs ?? 0);

    const qa = document.getElementById('adminQuickAnalyticsBody');
    if (qa) {
      qa.innerHTML = `
        <div class="mb-1">Total users: <strong>${data.totalUsers ?? 0}</strong></div>
        <div class="mb-1">Pilot capacity: <strong>${data.totalUsers ?? 0} / ${data.maxPilotMembers ?? 50}</strong></div>
        <div class="mb-1">Pending emergency requests: <strong>${data.pendingRequests ?? 0}</strong></div>
        <div class="mb-1">Open community jobs: <strong>${data.openJobs ?? 0}</strong></div>
        <div class="mb-1">Pending volunteer applications: <strong>${data.pendingApplications ?? 0}</strong></div>
        <div class="mb-1">Pilot access applications: <strong>${data.pendingAccountApplications ?? 0}</strong></div>
      `;
    }
  } catch (err) {
    console.error('Admin summary error', err);
    const qa = document.getElementById('adminQuickAnalyticsBody');
    if (qa) {
      qa.innerHTML =
        '<div class="text-muted small">Failed to load dashboard summary (are you logged in as Admin?).</div>';
    }
  }
}

async function loadAdminAccountApplications() {
  const container = document.getElementById('adminPilotApplicationsList');
  if (!container) return;
  container.textContent = 'Loading pilot applications…';
  try {
    const data = await fetchAPI('/admin/account-applications');
    const applications = Array.isArray(data.applications) ? data.applications : [];
    const pilot = data.pilot || {};
    const active = Number(pilot.approved_members) || 0;
    const cap = Number(pilot.max_members) || 50;
    const pending = Number(pilot.pending_applications) || 0;

    container.replaceChildren();
    const capacity = document.createElement('p');
    capacity.className = 'mb-2';
    capacity.textContent = `${active} of ${cap} pilot places approved · ${pending} application${pending === 1 ? '' : 's'} awaiting review.`;
    container.appendChild(capacity);

    if (!applications.length) {
      const empty = document.createElement('div');
      empty.className = 'text-muted';
      empty.textContent = 'No pending account applications.';
      container.appendChild(empty);
      return;
    }

    applications.forEach((application) => {
      const card = document.createElement('article');
      card.className = 'moderation-report-item';
      const name = document.createElement('strong');
      name.textContent = application.name || 'New applicant';
      const email = document.createElement('div');
      email.className = 'small text-muted';
      email.textContent = application.email || '';
      const submitted = document.createElement('div');
      submitted.className = 'small text-muted mb-2';
      submitted.textContent = application.created_at
        ? `Applied ${new Date(application.created_at).toLocaleString()}`
        : 'Application date unavailable';
      const actions = document.createElement('div');
      actions.className = 'd-flex gap-2';
      [['approve', 'Approve access'], ['reject', 'Reject']].forEach(([action, label]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = action === 'approve' ? 'btn btn-sm btn-success' : 'btn btn-sm btn-outline-light';
        button.textContent = label;
        button.addEventListener('click', () =>
          reviewPilotApplication(application.user_id, action, button)
        );
        actions.appendChild(button);
      });
      card.append(name, email, submitted, actions);
      container.appendChild(card);
    });
  } catch (err) {
    console.error('Load pilot applications error:', err);
    container.textContent = 'Could not load pilot applications. Check Admin permissions and try again.';
  }
}

async function reviewPilotApplication(userId, action, button) {
  if (!userId || !['approve', 'reject'].includes(action)) return;
  if (!confirm(action === 'approve'
    ? 'Approve this account? It will count toward the 50-member pilot cap.'
    : 'Reject this pilot account application?')) return;

  button.disabled = true;
  try {
    await fetchAPI(`/admin/account-applications/${encodeURIComponent(userId)}/review`, {
      method: 'PUT',
      body: JSON.stringify({ action })
    });
    showToast('Application reviewed', action === 'approve' ? 'Pilot access approved.' : 'Application rejected.');
    loadAdminAccountApplications();
    loadAdminSummary();
  } catch (err) {
    console.error('Review pilot application error:', err);
    showToast('Could not update application', err.message || 'Please try again.');
    button.disabled = false;
  }
}

/* -------- USERS / VOLUNTEERS ANALYTICS -------- */
async function loadAdminUserAnalytics() {
  try {
    const result = await fetchAPI('/admin/users?limit=200');
    const users = result.users || [];
    const total = result.total ?? users.length;

    const volunteers = users.filter(
      (u) => (u.role === 'Volunteer' || u.role === 'Worker') && u.approval_status === 'Approved'
    );

    setText('adminActiveVolunteersCount', volunteers.length);

    const qa = document.getElementById('adminQuickAnalyticsBody');
    if (qa) {
      const html = qa.innerHTML;
      qa.innerHTML =
        html +
        `
        <hr class="my-2">
        <div class="mb-1">Registered volunteers: <strong>${volunteers.length}</strong></div>
        <div class="mb-1">Total registered users: <strong>${total}</strong></div>
      `;
    }
  } catch (err) {
    console.error('Admin user analytics error', err);
  }
}

/* -------- INCOMING REQUESTS TABLE -------- */
async function loadAdminIncomingRequests() {
  const tbody = document.getElementById('adminIncomingRequestsBody');
  if (!tbody) return;

  tbody.innerHTML =
    '<tr><td colspan="6" class="text-muted small">Loading...</td></tr>';

  try {
    const data = await fetchAPI('/admin/requests?scope=active');
    const list = Array.isArray(data.requests) ? data.requests : [];

    if (!list || !list.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="text-muted small">No open requests right now.</td></tr>';
      setText('adminCriticalAlertsCount', 0);
      return;
    }

    let criticalCount = 0;
    const rowsHtml = list
      .map((r) => {
        const sev = r.urgency_level || r.severity || '';
        const loc = r.location || r.location_text || 'Unknown location';
        const status = r.status || 'Pending';
        const assigned = r.volunteer_id ? 'Assigned' : 'Unassigned';

        if ((sev || '').toLowerCase() === 'critical' && status !== 'Resolved') {
          criticalCount += 1;
        }

        return `
          <tr>
            <td class="small">${escapeAdminHtml(r.id)}</td>
            <td class="small">${escapeAdminHtml(r.category || 'Emergency')}</td>
            <td class="small">${escapeAdminHtml(sev)}</td>
            <td class="small text-truncate" style="max-width: 220px;">${escapeAdminHtml(loc)}</td>
            <td class="small">${assigned}</td>
            <td class="small">${escapeAdminHtml(status)}</td>
          </tr>
        `;
      })
      .join('');

    tbody.innerHTML = rowsHtml;
    setText('adminCriticalAlertsCount', criticalCount);
  } catch (err) {
    console.error('Admin incoming requests error', err);
    tbody.innerHTML =
      '<tr><td colspan="6" class="text-muted small">Failed to load requests (check if logged in as Admin).</td></tr>';
  }
}

/* -------- VOLUNTEER APPLICATIONS (System Alerts) -------- */
async function loadAdminVolunteerApplications() {
  const container = document.getElementById('adminSystemAlertsList');
  if (!container) return;

  container.innerHTML =
    '<div class="text-muted small">Loading pending volunteer applications...</div>';

  try {
    const data = await fetchAPI('/admin/volunteer-applications?status=Pending');
    const apps = data.applications || [];

    if (!apps.length) {
      container.innerHTML =
        '<div class="text-muted small">No pending volunteer applications.</div>';
      return;
    }

    container.innerHTML = apps
      .map((a) => {
        const t = a.created_at ? new Date(a.created_at).toLocaleString() : '';
        const name = a.contact_name || a.applicant_name || a.user_id;
        const email = a.applicant_email || '';
        const role = a.desired_role || 'Volunteer';

        return `
          <article class="border-start ps-3 pb-3 mb-3 volunteer-application-card">
            <div class="d-flex justify-content-between">
              <div>
                <strong>${escapeAdminHtml(name)}</strong>
                ${a.organization_name ? `<div class="small">${escapeAdminHtml(a.organization_name)}</div>` : ''}
                ${email ? `<br><span class="small text-muted">${escapeAdminHtml(email)}</span>` : ''}
              </div>
              <span class="badge bg-warning text-dark">${escapeAdminHtml(a.status)}</span>
            </div>
            <div class="small text-muted mb-2">
              Application type: ${escapeAdminHtml(role)}${a.location_text ? ` · Service area: ${escapeAdminHtml(a.location_text)}` : ''}${t ? ' · ' + escapeAdminHtml(t) : ''}
            </div>
            <details class="small mb-2">
              <summary>Read application details</summary>
              <div class="mt-2"><strong>Skills / resources:</strong> ${escapeAdminHtml(a.skills || 'Not provided')}</div>
              <div><strong>Availability:</strong> ${escapeAdminHtml(a.availability || 'Not provided')}</div>
              <div class="mt-1"><strong>Experience:</strong><br>${escapeAdminHtml(a.experience || 'Not provided').replace(/\n/g, '<br>')}</div>
              <div class="mt-1"><strong>Motivation:</strong><br>${escapeAdminHtml(a.motivation || 'Not provided').replace(/\n/g, '<br>')}</div>
            </details>
            <label class="form-label small mb-1" for="application-review-${escapeAdminHtml(a.app_id)}">
              Review note <span class="text-muted">(required to reject)</span>
            </label>
            <textarea class="form-control form-control-sm mb-2" id="application-review-${escapeAdminHtml(a.app_id)}"
                      rows="2" maxlength="1000" placeholder="Share helpful feedback with the applicant"></textarea>
            <div class="d-flex gap-2">
              <button class="btn btn-success btn-xs me-2"
                      data-app-id="${escapeAdminHtml(a.app_id)}"
                      data-app-action="approve">
                <i class="fas fa-check me-1"></i>Approve
              </button>
              <button class="btn btn-outline-light btn-xs"
                      data-app-id="${escapeAdminHtml(a.app_id)}"
                      data-app-action="reject">
                <i class="fas fa-times me-1"></i>Reject
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('[data-app-action]').forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.addEventListener('click', () => {
        const appId = btn.getAttribute('data-app-id');
        const action = btn.getAttribute('data-app-action');
        const note = btn.closest('.volunteer-application-card')
          .querySelector('textarea')
          .value;
        handleVolunteerApplicationAction(appId, action, note, btn);
      });
      btn.dataset.bound = '1';
    });
  } catch (err) {
    console.error('Admin volunteer applications error', err);
    container.innerHTML =
      '<div class="text-muted small">Failed to load volunteer applications (check Admin permissions).</div>';
  }
}

async function handleVolunteerApplicationAction(appId, action, note, button) {
  if (!['approve', 'reject'].includes(action)) return;
  const reviewNote = String(note || '').trim();
  if (action === 'reject' && !reviewNote) {
    showToast('Review note needed', 'Add a short, constructive note before rejecting this application.');
    return;
  }

  const confirmText =
    action === 'approve'
      ? 'Approve this volunteer application?'
      : 'Reject this volunteer application?';

  if (!confirm(confirmText)) return;

  if (button) button.disabled = true;
  try {
    await fetchAPI(`/admin/volunteer-applications/${appId}/review`, {
      method: 'PUT',
      body: JSON.stringify({ action, note: reviewNote })
    });

    showToast('Updated', action === 'approve' ? 'Application approved.' : 'Application rejected.');
    loadAdminVolunteerApplications();
    loadAdminUserAnalytics();
  } catch (err) {
    console.error('Review application error', err);
    showToast('Error', err.message || 'Failed to update application.');
    if (button) button.disabled = false;
  }
}

async function loadAdminModerationReports() {
  const container = document.getElementById('adminModerationReportsList');
  if (!container) return;
  container.textContent = 'Loading reports…';
  try {
    const data = await fetchAPI('/admin/reports');
    const reports = data && Array.isArray(data.reports) ? data.reports : [];
    container.replaceChildren();
    if (!reports.length) {
      container.textContent = 'No reports waiting for review.';
      return;
    }

    reports.forEach((report) => {
      const card = document.createElement('article');
      card.className = 'moderation-report-item';
      const title = document.createElement('strong');
      title.textContent = `${report.reason} · ${report.target_type}`;
      const summary = document.createElement('p');
      summary.className = 'small text-muted mb-1';
      summary.textContent = report.target_summary || 'The reported item is no longer available.';
      const details = document.createElement('p');
      details.className = 'small mb-2';
      details.textContent = report.details || 'No additional details provided.';
      const reporter = document.createElement('div');
      reporter.className = 'small text-muted mb-2';
      reporter.textContent = `Reported by ${report.reporter_name || 'community member'} · ${new Date(report.created_at).toLocaleString()}`;
      const actions = document.createElement('div');
      actions.className = 'd-flex gap-2';
      [['reviewed', 'Mark reviewed'], ['actioned', 'Record action taken']].forEach(([action, label]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = action === 'actioned' ? 'btn btn-sm btn-warning' : 'btn btn-sm btn-outline-light';
        button.textContent = label;
        button.addEventListener('click', () => reviewModerationReport(report.report_id, action, button));
        actions.appendChild(button);
      });
      card.append(title, summary, details, reporter, actions);
      container.appendChild(card);
    });
  } catch (err) {
    console.error('Load moderation reports error:', err);
    container.textContent = 'Could not load reports. Check Admin permissions and try again.';
  }
}

async function reviewModerationReport(reportId, action, button) {
  if (!reportId) return;
  button.disabled = true;
  try {
    await fetchAPI(`/admin/reports/${encodeURIComponent(reportId)}`, {
      method: 'PUT',
      body: JSON.stringify({ action })
    });
    showToast('Report reviewed', action === 'actioned' ? 'Action recorded for this report.' : 'Report marked reviewed.');
    loadAdminModerationReports();
  } catch (err) {
    console.error('Review moderation report error:', err);
    showToast('Could not update report', err.message || 'Please try again.');
    button.disabled = false;
  }
}

const adminManagementConfig = {
  users: {
    title: 'Member',
    collection: 'users',
    columns: [
      ['name', 'Name'], ['email', 'Email'], ['role', 'Role'],
      ['approval_status', 'Account status'], ['is_verified', 'Verified']
    ],
    fields: [
      { key: 'name', label: 'Full name', required: true, maxLength: 120 },
      { key: 'email', label: 'Email', type: 'email', required: true, maxLength: 191 },
      { key: 'password', label: 'Password', type: 'password', requiredOnCreate: true, minLength: 12, maxLength: 128 },
      { key: 'role', label: 'Role', type: 'select', required: true,
        options: ['User', 'Volunteer', 'Worker', 'NGO', 'Donor', 'Government', 'Admin'] },
      { key: 'approval_status', label: 'Account status', type: 'select', required: true,
        options: ['Pending', 'Approved', 'Rejected', 'Suspended'] },
      { key: 'phone', label: 'Phone', maxLength: 32 },
      { key: 'skills', label: 'Skills', type: 'textarea', maxLength: 5000 },
      { key: 'availability', label: 'Availability', maxLength: 100 },
      { key: 'is_verified', label: 'Verified member', type: 'checkbox' }
    ]
  },
  requests: {
    title: 'Help request',
    collection: 'requests',
    columns: [
      ['category', 'Type'], ['requester_name', 'Requester'], ['urgency_level', 'Urgency'],
      ['status', 'Status'], ['location_text', 'Location'], ['show_in_previous_works', 'Public story']
    ],
    fields: [
      { key: 'user_id', label: 'Requester', type: 'user-select', required: true },
      { key: 'volunteer_id', label: 'Assigned volunteer', type: 'volunteer-select' },
      { key: 'category', label: 'Need / category', required: true, maxLength: 100 },
      { key: 'description', label: 'Description', type: 'textarea', required: true, maxLength: 5000 },
      { key: 'location_text', label: 'Location', maxLength: 255 },
      { key: 'urgency_level', label: 'Urgency', type: 'select', required: true,
        options: ['Critical', 'High', 'Medium', 'Low'] },
      { key: 'status', label: 'Status', type: 'select', required: true,
        options: ['Pending', 'Assigned', 'Awaiting Confirmation', 'Resolved', 'Cancelled'] },
      { key: 'contact_number', label: 'Contact number', maxLength: 32 },
      { key: 'share_contact', label: 'Allow assigned helper to see this number', type: 'checkbox' },
      { key: 'previous_work_summary', label: 'Public story summary', type: 'textarea', maxLength: 500 },
      { key: 'show_in_previous_works', label: 'Public story sharing approved', type: 'checkbox' },
      { key: 'image_url', label: 'Image URL', maxLength: 2000 }
    ]
  },
  jobs: {
    title: 'Community task',
    collection: 'jobs',
    columns: [
      ['title', 'Title'], ['poster_name', 'Posted by'], ['category', 'Category'],
      ['status', 'Status'], ['worker_name', 'Assigned worker'],
      ['show_in_previous_works', 'Public story']
    ],
    fields: [
      { key: 'poster_id', label: 'Task poster', type: 'user-select', required: true },
      { key: 'worker_id', label: 'Assigned worker', type: 'volunteer-select' },
      { key: 'title', label: 'Title', required: true, maxLength: 255 },
      { key: 'description', label: 'Description', type: 'textarea', required: true, maxLength: 5000 },
      { key: 'category', label: 'Category', required: true, maxLength: 100 },
      { key: 'value_amount', label: 'Reward / value', maxLength: 100 },
      { key: 'location_text', label: 'Location', maxLength: 255 },
      { key: 'duration_estimate', label: 'Estimated duration', maxLength: 100 },
      { key: 'status', label: 'Status', type: 'select', required: true,
        options: ['Open', 'Assigned', 'Awaiting Confirmation', 'Completed', 'Cancelled'] },
      { key: 'previous_work_summary', label: 'Public story summary', type: 'textarea', maxLength: 500 },
      { key: 'show_in_previous_works', label: 'Public story sharing approved', type: 'checkbox' },
      { key: 'image_url', label: 'Image URL', maxLength: 2000 }
    ]
  },
  resources: {
    title: 'Resource',
    collection: 'resources',
    columns: [
      ['name', 'Name'], ['type', 'Type'], ['hotline', 'Hotline'],
      ['address', 'Address'], ['status', 'Status']
    ],
    fields: [
      { key: 'name', label: 'Name', required: true, maxLength: 200 },
      { key: 'type', label: 'Type', required: true, maxLength: 100 },
      { key: 'hotline', label: 'Hotline', maxLength: 64 },
      { key: 'address', label: 'Address', maxLength: 255 },
      { key: 'latitude', label: 'Latitude', type: 'number', min: -90, max: 90, step: 'any' },
      { key: 'longitude', label: 'Longitude', type: 'number', min: -180, max: 180, step: 'any' },
      { key: 'contact_person', label: 'Contact person', maxLength: 120 },
      { key: 'additional_phone', label: 'Additional phone', maxLength: 64 },
      { key: 'status', label: 'Status', type: 'select', required: true,
        options: ['Available', 'Busy', 'Full', 'Closed'] },
      { key: 'operating_hours', label: 'Operating hours', maxLength: 255 },
      { key: 'notes', label: 'Notes', type: 'textarea', maxLength: 5000 }
    ]
  }
};

let adminManagementCache = { users: [], requests: [], jobs: [], resources: [] };
let adminManagementEntity = 'users';
let adminManagementRecord = null;

async function loadAdminManagement() {
  const body = document.getElementById('adminManageTableBody');
  if (!body) return;
  body.innerHTML = '<tr><td class="text-muted small">Loading platform records…</td></tr>';
  try {
    const [users, requests, jobs, resources] = await Promise.all([
      fetchAPI('/admin/users?limit=500'),
      fetchAPI('/admin/requests'),
      fetchAPI('/admin/jobs'),
      fetchAPI('/admin/resources')
    ]);
    adminManagementCache = {
      users: Array.isArray(users.users) ? users.users : [],
      requests: Array.isArray(requests.requests) ? requests.requests : [],
      jobs: Array.isArray(jobs.jobs) ? jobs.jobs : [],
      resources: Array.isArray(resources.resources) ? resources.resources : []
    };
    renderAdminManagement();
  } catch (err) {
    console.error('Load admin management records error:', err);
    const head = document.getElementById('adminManageTableHead');
    if (head) head.replaceChildren();
    body.innerHTML = '<tr><td class="text-danger small">Could not load management records. Check administrator access and refresh.</td></tr>';
  }
}

function adminManagementId(entity, record) {
  if (entity === 'users') return record.user_id;
  return record.id || record.resource_id || record.req_id || record.job_id;
}

function renderAdminManagement() {
  const entitySelect = document.getElementById('adminManageType');
  const searchInput = document.getElementById('adminManageSearch');
  const head = document.getElementById('adminManageTableHead');
  const body = document.getElementById('adminManageTableBody');
  if (!entitySelect || !head || !body) return;

  adminManagementEntity = entitySelect.value;
  const config = adminManagementConfig[adminManagementEntity];
  if (!config) return;
  head.innerHTML = `<tr>${config.columns.map(([, label]) => `<th scope="col">${escapeAdminHtml(label)}</th>`).join('')}<th scope="col">Actions</th></tr>`;

  const search = (searchInput ? searchInput.value : '').trim().toLowerCase();
  const records = adminManagementCache[adminManagementEntity] || [];
  const filtered = search
    ? records.filter((record) => JSON.stringify(record).toLowerCase().includes(search))
    : records;
  if (!filtered.length) {
    body.innerHTML = `<tr><td colspan="${config.columns.length + 1}" class="text-muted small">${records.length ? 'No records match your search.' : `No ${escapeAdminHtml(config.title.toLowerCase())} records found.`}</td></tr>`;
    return;
  }

  body.innerHTML = filtered.map((record) => {
    const cells = config.columns.map(([key]) => {
      let value = record[key];
      if (key === 'is_verified' || key === 'show_in_previous_works') value = Number(value) ? 'Yes' : 'No';
      if (value == null || value === '') value = '—';
      const text = String(value);
      return `<td class="small" title="${escapeAdminHtml(text)}">${escapeAdminHtml(text.length > 100 ? `${text.slice(0, 97)}…` : text)}</td>`;
    }).join('');
    const id = adminManagementId(adminManagementEntity, record);
    return `<tr>${cells}<td class="admin-manage-actions">
      <button type="button" class="btn btn-outline-primary btn-sm me-1" data-admin-manage-action="edit" data-record-id="${escapeAdminHtml(id)}" aria-label="Edit ${escapeAdminHtml(config.title)}">
        <i class="fas fa-pen" aria-hidden="true"></i><span class="visually-hidden">Edit</span>
      </button>
      <button type="button" class="btn btn-outline-danger btn-sm" data-admin-manage-action="delete" data-record-id="${escapeAdminHtml(id)}" aria-label="Delete ${escapeAdminHtml(config.title)}">
        <i class="fas fa-trash" aria-hidden="true"></i><span class="visually-hidden">Delete</span>
      </button>
    </td></tr>`;
  }).join('');
}

function appendAdminManagementField(container, field, record, isEditing) {
  const wrapper = document.createElement('div');
  wrapper.className = `admin-manage-field${field.type === 'textarea' ? ' admin-manage-field-full' : ''}`;
  const label = document.createElement('label');
  label.htmlFor = `admin-manage-${field.key}`;
  label.textContent = field.key === 'password' && isEditing
    ? 'New password (optional reset)'
    : field.label;
  wrapper.appendChild(label);

  let input;
  if (field.type === 'textarea') {
    input = document.createElement('textarea');
    input.rows = 3;
  } else if (field.type === 'select' || field.type === 'user-select' || field.type === 'volunteer-select') {
    input = document.createElement('select');
    input.className = 'form-select';
    const choices = field.type === 'user-select'
      ? adminManagementCache.users.map((user) => ({
          value: user.user_id,
          label: `${user.name} · ${user.email}`
        }))
      : field.type === 'volunteer-select'
        ? adminManagementCache.users
            .filter((user) => ['Volunteer', 'Worker'].includes(user.role))
            .map((user) => ({ value: user.user_id, label: `${user.name} · ${user.role}` }))
        : field.options.map((value) => ({ value, label: value }));

    if (field.type === 'volunteer-select') {
      input.add(new Option('Not assigned', ''));
    }
    choices.forEach((choice) => input.add(new Option(choice.label, choice.value)));
  } else {
    input = document.createElement('input');
    input.type = field.type || 'text';
    input.className = 'form-control';
    if (field.type === 'checkbox') {
      input.className = 'form-check-input';
    }
  }

  input.id = `admin-manage-${field.key}`;
  input.name = field.key;
  if (field.type !== 'select' && field.type !== 'user-select' &&
      field.type !== 'volunteer-select' && field.type !== 'checkbox') {
    input.classList.add('form-control');
  }
  if (field.required || (!isEditing && field.requiredOnCreate)) input.required = true;
  if (field.maxLength) input.maxLength = field.maxLength;
  if (field.minLength) input.minLength = field.minLength;
  if (field.min != null) input.min = field.min;
  if (field.max != null) input.max = field.max;
  if (field.step) input.step = field.step;

  if (field.type === 'checkbox') {
    input.checked = Boolean(Number(record && record[field.key]));
    const checkboxWrap = document.createElement('div');
    checkboxWrap.className = 'admin-manage-checkbox';
    checkboxWrap.append(input);
    const checkboxLabel = document.createElement('label');
    checkboxLabel.htmlFor = input.id;
    checkboxLabel.textContent = field.label;
    checkboxWrap.appendChild(checkboxLabel);
    wrapper.replaceChildren(checkboxWrap);
  } else {
    const value = record && record[field.key] != null ? record[field.key] : '';
    input.value = value;
    wrapper.appendChild(input);
    if (field.key === 'password') {
      input.autocomplete = 'new-password';
      input.placeholder = isEditing ? 'Leave blank to keep the current password' : 'At least 12 characters';
      const help = document.createElement('small');
      help.className = 'form-text text-muted d-block mt-1';
      help.textContent = isEditing
        ? 'Enter a new password of at least 12 characters to reset it. Leave blank to keep the current password.'
        : 'Use at least 12 characters. Passwords are never displayed or retrievable.';
      wrapper.appendChild(help);

      const visibilityWrap = document.createElement('div');
      visibilityWrap.className = 'form-check mt-2';
      const visibilityToggle = document.createElement('input');
      visibilityToggle.type = 'checkbox';
      visibilityToggle.className = 'form-check-input';
      visibilityToggle.id = `${input.id}-show`;
      visibilityToggle.addEventListener('change', () => {
        input.type = visibilityToggle.checked ? 'text' : 'password';
      });
      const visibilityLabel = document.createElement('label');
      visibilityLabel.className = 'form-check-label small';
      visibilityLabel.htmlFor = visibilityToggle.id;
      visibilityLabel.textContent = 'Show password';
      visibilityWrap.append(visibilityToggle, visibilityLabel);
      wrapper.appendChild(visibilityWrap);
    }
  }
  container.appendChild(wrapper);
}

function openAdminManagementDialog(record) {
  const entity = document.getElementById('adminManageType').value;
  const config = adminManagementConfig[entity];
  const dialog = document.getElementById('adminManageDialog');
  const fields = document.getElementById('adminManageFormFields');
  const title = document.getElementById('adminManageDialogTitle');
  if (!config || !dialog || !fields) return;

  adminManagementEntity = entity;
  adminManagementRecord = record || null;
  title.textContent = `${record ? 'Edit' : 'Add'} ${config.title.toLowerCase()}`;
  fields.replaceChildren();
  config.fields.forEach((field) => appendAdminManagementField(fields, field, record, Boolean(record)));
  document.getElementById('adminManageSaveBtn').textContent = record ? 'Save changes' : `Add ${config.title.toLowerCase()}`;
  dialog.showModal();
}

async function saveAdminManagementRecord(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const config = adminManagementConfig[adminManagementEntity];
  const body = {};
  config.fields.forEach((field) => {
    const input = form.elements.namedItem(field.key);
    if (!input) return;
    if (field.key === 'password' && adminManagementRecord && !input.value) return;
    body[field.key] = field.type === 'checkbox' ? input.checked : input.value;
  });

  const saveButton = document.getElementById('adminManageSaveBtn');
  saveButton.disabled = true;
  try {
    const recordId = adminManagementRecord
      ? adminManagementId(adminManagementEntity, adminManagementRecord)
      : null;
    await fetchAPI(`/admin/${config.collection}${recordId ? `/${encodeURIComponent(recordId)}` : ''}`, {
      method: recordId ? 'PUT' : 'POST',
      body: JSON.stringify(body)
    });
    document.getElementById('adminManageDialog').close();
    showToast('Saved', `${config.title} ${recordId ? 'updated' : 'added'} successfully.`);
    await loadAdminManagement();
    loadAdminSummary();
  } catch (err) {
    console.error('Save admin management record error:', err);
    showToast('Could not save changes', err.message || 'Please review the fields and try again.');
  } finally {
    saveButton.disabled = false;
  }
}

async function handleAdminManagementAction(event) {
  const button = event.target.closest('[data-admin-manage-action]');
  if (!button) return;
  const action = button.dataset.adminManageAction;
  const recordId = button.dataset.recordId;
  const record = (adminManagementCache[adminManagementEntity] || []).find(
    (item) => String(adminManagementId(adminManagementEntity, item)) === recordId
  );
  if (!record) return;
  if (action === 'edit') {
    openAdminManagementDialog(record);
    return;
  }
  if (action !== 'delete') return;

  const config = adminManagementConfig[adminManagementEntity];
  const label = record.name || record.title || record.category || record.resource_id || recordId;
  const warning = adminManagementEntity === 'users'
    ? `Permanently delete ${label} and all related account records? This cannot be undone.`
    : `Permanently delete ${label}? This cannot be undone.`;
  if (!confirm(warning)) return;

  button.disabled = true;
  try {
    await fetchAPI(`/admin/${config.collection}/${encodeURIComponent(recordId)}`, { method: 'DELETE' });
    showToast('Deleted', `${config.title} deleted successfully.`);
    await loadAdminManagement();
    loadAdminSummary();
  } catch (err) {
    console.error('Delete admin management record error:', err);
    showToast('Could not delete record', err.message || 'Please try again.');
    button.disabled = false;
  }
}
