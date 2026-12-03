// js/feedback.js – Feedback page now just redirects into Settings

function loadFeedbackPage() {
  // show the Settings section
  if (typeof showPageSection === 'function') {
    showPageSection('settings');
  }

  // ensure settings logic runs
  if (typeof loadSettingsPage === 'function') {
    loadSettingsPage();
  }

  // if user came from the old /feedback nav, scroll to feedback card
  const feedbackForm = document.getElementById('settingsFeedbackForm');
  if (feedbackForm) {
    setTimeout(() => {
      feedbackForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }

  // also wire the "Open Settings" button on the tiny feedback section (for safety)
  const btn = document.getElementById('openSettingsFeedbackBtn');
  if (btn && !btn.dataset.bound) {
    btn.addEventListener('click', () => {
      if (typeof showPageSection === 'function') {
        showPageSection('settings');
      }
      if (typeof loadSettingsPage === 'function') {
        loadSettingsPage();
      }
      const form = document.getElementById('settingsFeedbackForm');
      if (form) {
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    btn.dataset.bound = '1';
  }
}
