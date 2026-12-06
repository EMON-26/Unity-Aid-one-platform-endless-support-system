// js/jobs.js – Community Jobs & Missions

// In-memory cache of last loaded jobs to reuse on filtering
let jobsCache = [];

// Entry point called from main.js -> loadPageData('jobs')
function loadJobsPage() {
  // Bind buttons once
  const postBtn = document.getElementById('postJobBtn');
  if (postBtn && !postBtn.dataset.bound) {
    postBtn.addEventListener('click', openPostJobModal);
    postBtn.dataset.bound = '1';
  }

  const applyFilterBtn = document.getElementById('jobsFilterApplyBtn');
  if (applyFilterBtn && !applyFilterBtn.dataset.bound) {
    applyFilterBtn.addEventListener('click', applyJobsFilter);
    applyFilterBtn.dataset.bound = '1';
  }

  const clearFilterBtn = document.getElementById('jobsFilterClearBtn');
  if (clearFilterBtn && !clearFilterBtn.dataset.bound) {
    clearFilterBtn.addEventListener('click', clearJobsFilter);
    clearFilterBtn.dataset.bound = '1';
  }

  const postJobForm = document.getElementById('postJobForm');
  if (postJobForm && !postJobForm.dataset.bound) {
    postJobForm.addEventListener('submit', submitNewJob);
    postJobForm.dataset.bound = '1';
  }

  const shareCompletedJob = document.getElementById('shareCompletedJob');
  if (shareCompletedJob && !shareCompletedJob.dataset.bound) {
    shareCompletedJob.addEventListener('change', updateJobPreviousWorkSummary);
    shareCompletedJob.dataset.bound = '1';
  }
  updateJobPreviousWorkSummary();

  // Load initial jobs
  loadJobsList();
}

/* ------------------------ Load & Render Jobs ------------------------ */

async function loadJobsList() {
  const listEl = document.getElementById('jobsList');
  const badgeEl = document.getElementById('jobsCountBadge');

  if (listEl) {
    listEl.innerHTML = '<div class="text-muted small">Loading jobs...</div>';
  }

  try {
    const data = await fetchAPI('/jobs'); // -> /api/jobs
    jobsCache = Array.isArray(data) ? data : [];

    renderJobs(jobsCache);

    if (badgeEl) {
      const openCount = jobsCache.filter(j => j.status === 'Open').length;
      badgeEl.textContent = `${openCount} open`;
    }
  } catch (err) {
    console.error('Load jobs error:', err);
    if (listEl) {
      listEl.innerHTML =
        '<div class="text-muted small">Failed to load jobs. Please try again later.</div>';
    }
  }
}

function renderJobs(jobs) {
  const listEl = document.getElementById('jobsList');
  if (!listEl) return;

  if (!jobs || !jobs.length) {
    listEl.innerHTML = '<div class="text-muted small">No jobs found.</div>';
    return;
  }

  listEl.innerHTML = jobs
    .map(job => {
      const status = job.status || 'Open';
      const category = job.category || 'General';
      const locationDistance = job.distance_km == null ? null : Number(job.distance_km);
      const loc = job.is_mine || job.is_worker
        ? (job.location || 'Location shared privately')
        : Number.isFinite(locationDistance)
          ? `${locationDistance.toFixed(1)} km away`
          : 'Area shared privately';
      const val = (job.value != null && job.value !== '') ? job.value : 0;
      const duration = job.duration_estimate || '';
      const postedAt = job.posted_at ? new Date(job.posted_at) : null;
      const timeStr = postedAt ? postedAt.toLocaleString() : '';

      const isOpen = status === 'Open';
      const isMine = Boolean(job.is_mine);
      const isWorker = Boolean(job.is_worker);
      const canAccept = authToken && isOpen && !isMine;

      let statusBadgeClass = 'bg-secondary-soft';
      if (status === 'Open') statusBadgeClass = 'bg-success-soft';
      else if (status === 'Assigned' || status === 'Awaiting Confirmation') statusBadgeClass = 'bg-warning-soft';
      else if (status === 'Completed') statusBadgeClass = 'bg-primary-soft';

      const rewardLabel =
        val && Number(val) > 0 ? `Reward: ${escapeHtml(val)}` : 'Voluntary / no fixed reward';

      return `
        <div class="card-modern mb-3">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <h6 class="mb-1">${escapeHtml(job.title || 'Untitled job')}</h6>
              <div class="small text-muted mb-1">
                <i class="fas fa-map-marker-alt me-1"></i>${escapeHtml(loc)}
                ${timeStr ? ` • <i class="fas fa-clock ms-2 me-1"></i>${timeStr}` : ''}
              </div>
              <div class="small text-muted">${escapeHtml(job.description || '')}</div>
              ${duration ? `<div class="small text-muted mt-1"><i class="far fa-hourglass-half me-1"></i>${escapeHtml(duration)} commitment</div>` : ''}
              <div class="small text-muted mt-1">${rewardLabel}</div>
            </div>
            <div class="text-end ms-3">
              <div class="mb-1">
                <span class="badge bg-primary-soft me-1">${escapeHtml(category)}</span>
                <span class="badge ${statusBadgeClass}">${escapeHtml(status)}</span>
              </div>
              ${
                canAccept
                  ? `<button class="btn btn-sm btn-accent mt-1" data-job-id="${escapeHtml(job.id)}" data-job-action="accept">
                       <i class="fas fa-hand-holding-heart me-1"></i>Accept Mission
                     </button>`
                  : isWorker && status === 'Assigned'
                    ? `<button class="btn btn-sm btn-accent mt-1" data-job-id="${escapeHtml(job.id)}" data-job-action="complete">Mark complete</button>`
                    : isMine && status === 'Awaiting Confirmation'
                      ? `<button class="btn btn-sm btn-accent mt-1" data-job-id="${escapeHtml(job.id)}" data-job-action="confirm">Confirm completed</button>`
                      : isMine && status === 'Open'
                        ? `<button class="btn btn-sm btn-outline-light mt-1" data-job-id="${escapeHtml(job.id)}" data-job-action="cancel">Cancel task</button>`
                        : isMine
                          ? `<span class="small text-muted">You posted this job</span>`
                          : ''
              }
              ${job.chat_id && (isMine || isWorker) ? `<button class="btn btn-sm btn-outline-light mt-1" data-job-id="${escapeHtml(job.id)}" data-chat-id="${escapeHtml(job.chat_id)}" data-job-action="chat"><i class="fas fa-comment-dots me-1"></i>Coordinate</button>` : ''}
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-job-action]').forEach(btn => {
    if (btn.dataset.bound) return;
    btn.addEventListener('click', () => {
      const jobId = btn.getAttribute('data-job-id');
      const action = btn.getAttribute('data-job-action');
      if (action === 'accept') acceptJob(jobId);
      else if (action === 'chat' && window.chatModule) {
        window.chatModule.open(btn.dataset.chatId, `Community task ${jobId}`);
      } else {
        updateCommunityJob(jobId, action, btn);
      }
    });
    btn.dataset.bound = '1';
  });
}

/* --------------------------- Filtering --------------------------- */

function getJobsFilter() {
  const typeEl = document.getElementById('jobsFilterType');
  const statusEl = document.getElementById('jobsFilterStatus');
  const locEl = document.getElementById('jobsFilterLocation');

  return {
    category: typeEl ? (typeEl.value || '') : '',
    status: statusEl ? (statusEl.value || '') : '',
    locationContains: locEl ? (locEl.value || '').trim() : ''
  };
}

function applyJobsFilter() {
  const filter = getJobsFilter();

  let filtered = jobsCache.slice();

  if (filter.category) {
    filtered = filtered.filter(
      j => (j.category || '').toLowerCase() === filter.category.toLowerCase()
    );
  }

  if (filter.status) {
    filtered = filtered.filter(j => (j.status || '').toLowerCase() === filter.status.toLowerCase());
  }

  if (filter.locationContains) {
    const needle = filter.locationContains.toLowerCase();
    filtered = filtered.filter(j =>
      (j.location || '').toLowerCase().includes(needle)
    );
  }

  renderJobs(filtered);
}

function clearJobsFilter() {
  const typeEl = document.getElementById('jobsFilterType');
  const statusEl = document.getElementById('jobsFilterStatus');
  const locEl = document.getElementById('jobsFilterLocation');

  if (typeEl) typeEl.value = '';
  if (statusEl) statusEl.value = 'Open';
  if (locEl) locEl.value = '';

  renderJobs(jobsCache);
}

/* ----------------------- Post New Job ----------------------- */

function openPostJobModal() {
  if (!authToken) {
    showToast('Login required', 'Please log in to post a community job.');
    return;
  }

  const modalEl = document.getElementById('postJobModal');
  if (!modalEl || !window.bootstrap) {
    showToast('Not available', 'Job posting UI is not ready.');
    return;
  }

  // reset form each time
  const form = document.getElementById('postJobForm');
  if (form) form.reset();
  updateJobPreviousWorkSummary();

  const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
  modal.show();
}

function updateJobPreviousWorkSummary() {
  const shareToggle = document.getElementById('shareCompletedJob');
  const summaryField = document.getElementById('jobPublicSummaryField');
  const summaryInput = document.getElementById('jobPublicSummary');
  if (!shareToggle || !summaryField || !summaryInput) return;
  summaryField.classList.toggle('d-none', !shareToggle.checked);
  summaryInput.required = shareToggle.checked;
  if (!shareToggle.checked) summaryInput.value = '';
}

async function submitNewJob(e) {
  e.preventDefault();

  if (!authToken) {
    showToast('Login required', 'Please log in to post a community job.');
    return;
  }

  const titleEl = document.getElementById('jobTitle');
  const catEl = document.getElementById('jobCategory');
  const locEl = document.getElementById('jobLocation');
  const descEl = document.getElementById('jobDescription');
  const valEl = document.getElementById('jobValue');
  const durationEl = document.getElementById('jobDuration');
  const imageEl = document.getElementById('jobImage');
  const shareCompletedJob = document.getElementById('shareCompletedJob');
  const publicSummaryEl = document.getElementById('jobPublicSummary');

  const payload = {
    title: titleEl ? titleEl.value.trim() : '',
    category: catEl ? catEl.value.trim() : '',
    location: locEl ? locEl.value.trim() : '',
    description: descEl ? descEl.value.trim() : '',
    value: valEl && valEl.value !== '' ? Number(valEl.value) : 0,
    duration_estimate: durationEl ? durationEl.value.trim() : '',
    previous_work_summary: publicSummaryEl ? publicSummaryEl.value.trim() : ''
  };

  if (!payload.title || !payload.category || !payload.location || !payload.description) {
    showToast('Missing info', 'Please fill in all required fields.');
    return;
  }

  try {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => formData.append(key, String(value)));
    formData.append('show_in_previous_works', String(Boolean(shareCompletedJob && shareCompletedJob.checked)));
    if (imageEl && imageEl.files && imageEl.files[0]) {
      formData.append('image', imageEl.files[0]);
    }

    await fetchAPI('/jobs', {
      method: 'POST',
      body: formData
    });

    showToast('Job posted', 'Your community job has been created.');

    const modalEl = document.getElementById('postJobModal');
    if (modalEl && window.bootstrap) {
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }

    // Reload list
    loadJobsList();
  } catch (err) {
    console.error('Post job error:', err);
    showToast('Error', err.message || 'Failed to create job.');
  }
}

/* --------------------- Accept a Job --------------------- */

async function acceptJob(jobId) {
  if (!authToken) {
    showToast('Login required', 'Please log in to accept a job.');
    return;
  }
  if (!jobId) return;

  const confirmMsg = 'Do you want to accept this mission?';
  if (!confirm(confirmMsg)) return;

  try {
    const result = await fetchAPI(`/jobs/accept/${encodeURIComponent(jobId)}`, {
      method: 'PUT'
    });

    showToast('Task accepted', 'Message the poster to agree on the details and timing.');
    if (result && result.chatId && window.chatModule) {
      window.chatModule.open(result.chatId, `Community task ${jobId}`);
    }
    // Reload jobs to refresh statuses
    loadJobsList();
  } catch (err) {
    console.error('Accept job error:', err);
    showToast('Error', err.message || 'Failed to accept job.');
  }
}

async function updateCommunityJob(jobId, action, button) {
  if (!jobId || !['complete', 'confirm', 'cancel'].includes(action)) return;
  const prompts = {
    complete: 'Mark this task as done and ask the poster to confirm?',
    confirm: 'Confirm that the task was completed?',
    cancel: 'Cancel this open community task?'
  };
  if (!confirm(prompts[action])) return;

  button.disabled = true;
  try {
    await fetchAPI(`/jobs/${encodeURIComponent(jobId)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ action })
    });
    showToast(
      'Task updated',
      action === 'complete'
        ? 'The poster can now confirm the task.'
        : `Task marked ${action === 'confirm' ? 'completed' : 'cancelled'}.`
    );
    loadJobsList();
  } catch (err) {
    console.error('Update community task error:', err);
    showToast('Could not update task', err.message || 'Please try again.');
    button.disabled = false;
  }
}

/* ---------------------- Utility ---------------------- */

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
