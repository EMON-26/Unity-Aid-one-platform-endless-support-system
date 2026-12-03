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

  refreshAdminData();
}

function refreshAdminData() {
  loadAdminSummary();
  loadAdminIncomingRequests();
  loadAdminVolunteerApplications();
  loadAdminAccountApplications();
  loadAdminUserAnalytics();
  loadAdminModerationReports();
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
      (u) => u.role === 'Volunteer' || u.role === 'Worker'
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
    const data = await fetchAPI('/admin/requests');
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
      .slice(0, 5)
      .map((a) => {
        const t = a.created_at ? new Date(a.created_at).toLocaleString() : '';
        const name = a.applicant_name || a.user_id;
        const email = a.applicant_email || '';
        const role = a.desired_role || 'Volunteer';

        return `
          <div class="border-start ps-3 pb-2 mb-2">
            <div class="d-flex justify-content-between">
              <div>
                <strong>${escapeAdminHtml(name)}</strong>
                ${email ? `<br><span class="small text-muted">${escapeAdminHtml(email)}</span>` : ''}
              </div>
              <span class="badge bg-warning text-dark">${escapeAdminHtml(a.status)}</span>
            </div>
            <div class="small text-muted">
              Role: ${escapeAdminHtml(role)}${t ? ' • ' + escapeAdminHtml(t) : ''}
            </div>
            <div class="mt-1">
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
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-app-action]').forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.addEventListener('click', () => {
        const appId = btn.getAttribute('data-app-id');
        const action = btn.getAttribute('data-app-action');
        handleVolunteerApplicationAction(appId, action);
      });
      btn.dataset.bound = '1';
    });
  } catch (err) {
    console.error('Admin volunteer applications error', err);
    container.innerHTML =
      '<div class="text-muted small">Failed to load volunteer applications (check Admin permissions).</div>';
  }
}

async function handleVolunteerApplicationAction(appId, action) {
  if (!['approve', 'reject'].includes(action)) return;

  const confirmText =
    action === 'approve'
      ? 'Approve this volunteer application?'
      : 'Reject this volunteer application?';

  if (!confirm(confirmText)) return;

  try {
    await fetchAPI(`/admin/volunteer-applications/${appId}/review`, {
      method: 'PUT',
      body: JSON.stringify({ action, note: '' })
    });

    showToast('Updated', `Application ${action}d.`);
    loadAdminVolunteerApplications();
    loadAdminUserAnalytics();
  } catch (err) {
    console.error('Review application error', err);
    showToast('Error', err.message || 'Failed to update application.');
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
