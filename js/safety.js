// Privacy, reporting, and blocking controls shared across the app.

let safetyReportTarget = null;

document.addEventListener('DOMContentLoaded', initializeSafetyTools);

function initializeSafetyTools() {
  const form = document.getElementById('safetyReportForm');
  if (form && !form.dataset.bound) {
    form.addEventListener('submit', submitSafetyReport);
    form.dataset.bound = '1';
  }

  document.addEventListener('click', (event) => {
    const reportButton = event.target.closest('[data-report-type][data-report-id]');
    if (reportButton) {
      openSafetyReport(reportButton.dataset.reportType, reportButton.dataset.reportId);
      return;
    }

    const blockButton = event.target.closest('[data-block-user]');
    if (blockButton) blockSafetyUser(blockButton.dataset.blockUser);

    const unblockButton = event.target.closest('[data-unblock-user]');
    if (unblockButton) unblockSafetyUser(unblockButton.dataset.unblockUser);
  });

  const saveLocationButton = document.getElementById('saveMyLocationBtn');
  if (saveLocationButton && !saveLocationButton.dataset.bound) {
    saveLocationButton.addEventListener('click', saveCurrentLocation);
    saveLocationButton.dataset.bound = '1';
  }

  const clearLocationButton = document.getElementById('clearMyLocationBtn');
  if (clearLocationButton && !clearLocationButton.dataset.bound) {
    clearLocationButton.addEventListener('click', clearSavedLocation);
    clearLocationButton.dataset.bound = '1';
  }
}

function openSafetyReport(targetType, targetId) {
  if (!window.authToken) {
    showToast('Sign in required', 'Please sign in before sending a safety report.');
    return;
  }
  if (!['request', 'user'].includes(targetType) || !targetId) return;

  safetyReportTarget = { targetType, targetId };
  const form = document.getElementById('safetyReportForm');
  const message = document.getElementById('safetyReportMessage');
  if (form) form.reset();
  if (message) message.textContent = '';

  const modalElement = document.getElementById('safetyReportModal');
  if (modalElement && window.bootstrap) {
    const modal = bootstrap.Modal.getOrCreateInstance
      ? bootstrap.Modal.getOrCreateInstance(modalElement)
      : new bootstrap.Modal(modalElement);
    modal.show();
  }
}

async function submitSafetyReport(event) {
  event.preventDefault();
  if (!safetyReportTarget) return;

  const submitButton = document.getElementById('safetyReportSubmitBtn');
  const message = document.getElementById('safetyReportMessage');
  const reason = document.getElementById('safetyReportReason');
  const details = document.getElementById('safetyReportDetails');
  if (submitButton) submitButton.disabled = true;
  if (message) message.textContent = '';

  try {
    await fetchAPI('/reports', {
      method: 'POST',
      body: JSON.stringify({
        ...safetyReportTarget,
        reason: reason ? reason.value : '',
        details: details ? details.value.trim() : ''
      })
    });
    const modalElement = document.getElementById('safetyReportModal');
    if (modalElement && window.bootstrap) {
      const modal = bootstrap.Modal.getInstance(modalElement);
      if (modal) modal.hide();
    }
    showToast('Report sent', 'Thank you. The moderation team will review it.');
    safetyReportTarget = null;
  } catch (err) {
    console.error('Safety report submission error:', err);
    if (message) {
      message.textContent = err.message || 'Could not send your report.';
      message.className = 'small mt-2 text-danger';
    }
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

async function blockSafetyUser(userId) {
  if (!userId || !window.authToken || !confirm('Block this person? They will not be able to start new chats with you.')) return;
  try {
    await fetchAPI(`/users/${encodeURIComponent(userId)}/block`, { method: 'POST' });
    showToast('Person blocked', 'You can manage blocked people in Settings.');
    if (window.chatModule && typeof window.chatModule.load === 'function') window.chatModule.load();
    loadBlockedUsers();
  } catch (err) {
    console.error('Block user error:', err);
    showToast('Could not block', err.message || 'Please try again.');
  }
}

async function unblockSafetyUser(userId) {
  if (!userId) return;
  try {
    await fetchAPI(`/users/${encodeURIComponent(userId)}/block`, { method: 'DELETE' });
    showToast('Person unblocked', 'They may now appear in your nearby list again.');
    loadBlockedUsers();
    if (window.chatModule && typeof window.chatModule.loadNearbyUsers === 'function') window.chatModule.loadNearbyUsers();
  } catch (err) {
    console.error('Unblock user error:', err);
    showToast('Could not unblock', err.message || 'Please try again.');
  }
}

async function loadBlockedUsers() {
  const container = document.getElementById('blockedUsersList');
  if (!container) return;
  if (!window.authToken) {
    container.textContent = 'Sign in to manage blocked people.';
    return;
  }
  container.textContent = 'Loading…';
  try {
    const result = await fetchAPI('/users/blocked');
    const users = result && Array.isArray(result.users) ? result.users : [];
    container.replaceChildren();
    if (!users.length) {
      container.textContent = 'You have not blocked anyone.';
      return;
    }

    users.forEach((user) => {
      const row = document.createElement('div');
      row.className = 'd-flex justify-content-between align-items-center gap-2 py-2 border-bottom border-secondary';
      const name = document.createElement('span');
      name.textContent = user.name || 'Community member';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-outline-light btn-sm';
      button.textContent = 'Unblock';
      button.dataset.unblockUser = user.id;
      row.append(name, button);
      container.appendChild(row);
    });
  } catch (err) {
    console.error('Load blocked people error:', err);
    container.textContent = 'Could not load blocked people. Please try again.';
  }
}

async function saveCurrentLocation() {
  const message = document.getElementById('settingsLocationMessage');
  if (!window.authToken) {
    showToast('Sign in required', 'Sign in to save a private location for matching.');
    return;
  }
  if (!navigator.geolocation) {
    if (message) message.textContent = 'Location services are not available in this browser.';
    return;
  }

  const button = document.getElementById('saveMyLocationBtn');
  if (button) button.disabled = true;
  if (message) message.textContent = 'Waiting for location permission…';

  navigator.geolocation.getCurrentPosition(async (position) => {
    try {
      await fetchAPI('/user/location', {
        method: 'PUT',
        body: JSON.stringify({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        })
      });
      if (message) message.textContent = 'Location saved privately. Nearby opportunities now show approximate distances.';
      showToast('Location saved', 'Your exact coordinates are private to your account.');
    } catch (err) {
      console.error('Save location error:', err);
      if (message) message.textContent = err.message || 'Could not save your location.';
    } finally {
      if (button) button.disabled = false;
    }
  }, (error) => {
    if (message) message.textContent = error.message || 'Location permission was not granted.';
    if (button) button.disabled = false;
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
}

async function clearSavedLocation() {
  const message = document.getElementById('settingsLocationMessage');
  if (!window.authToken) {
    showToast('Sign in required', 'Sign in to manage your saved location.');
    return;
  }
  try {
    await fetchAPI('/user/location', { method: 'DELETE' });
    if (message) message.textContent = 'Saved location removed. Nearby distance matching is now off.';
    showToast('Location removed', 'Your saved coordinates have been deleted.');
  } catch (err) {
    console.error('Remove location error:', err);
    if (message) message.textContent = err.message || 'Could not remove your location.';
  }
}

window.openSafetyReport = openSafetyReport;
window.loadBlockedUsers = loadBlockedUsers;
