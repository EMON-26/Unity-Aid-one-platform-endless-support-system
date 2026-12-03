// js/settings.js – user preferences + feedback inside Settings

// Called from main.js -> loadPageData('settings')
function loadSettingsPage() {
  initSettingsPreferences();
  initSettingsFeedback();
  populateSettingsAccountSummary();
  fetchUserSettings();
  if (typeof loadBlockedUsers === 'function') loadBlockedUsers();
}

/* --------------------- Preferences --------------------- */

function initSettingsPreferences() {
  const form = document.getElementById('settingsPreferencesForm');
  if (form && !form.dataset.bound) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveUserSettings();
    });
    form.dataset.bound = '1';
  }

  const testBtn = document.getElementById('settingsTestNotificationBtn');
  if (testBtn && !testBtn.dataset.bound) {
    testBtn.addEventListener('click', () => {
      showToast('Notification test', 'This is how in-app notifications will appear.');
    });
    testBtn.dataset.bound = '1';
  }
}

function populateSettingsAccountSummary() {
  // use currentUser from main.js / localStorage if available
  const user = window.currentUser || JSON.parse(localStorage.getItem('unityAidUser') || '{}');

  const nameEl = document.getElementById('settingsUserName');
  const emailEl = document.getElementById('settingsUserEmail');
  const roleEl = document.getElementById('settingsUserRole');

  if (nameEl) nameEl.textContent = user.name || 'Guest';
  if (emailEl) emailEl.textContent = user.email || 'Not signed in';
  if (roleEl) roleEl.textContent = user.role ? `Role: ${user.role}` : '';
}

async function fetchUserSettings() {
  try {
    const res = await fetchAPI('/user/settings');
    const settings = res && res.settings ? res.settings : {};

    const showOnMap = document.getElementById('settingsShowOnMap');
    const notifyEmail = document.getElementById('settingsNotifyEmail');
    const notifyPush = document.getElementById('settingsNotifyPush');
    const themeSel = document.getElementById('settingsTheme');

    if (showOnMap) showOnMap.checked = !!settings.show_on_map;
    if (notifyEmail) notifyEmail.checked = !!settings.notify_email;
    if (notifyPush) notifyPush.checked = settings.notify_push !== 0;
    const savedTheme = settings.theme || localStorage.getItem('unityAidTheme');
    if (themeSel && savedTheme) themeSel.value = savedTheme;

    applyTheme(themeSel ? themeSel.value : 'system');
  } catch (err) {
    console.error('Get settings error:', err);
  }
}

async function saveUserSettings() {
  const showOnMap = document.getElementById('settingsShowOnMap');
  const notifyEmail = document.getElementById('settingsNotifyEmail');
  const notifyPush = document.getElementById('settingsNotifyPush');
  const themeSel = document.getElementById('settingsTheme');

  const payload = {
    show_on_map: showOnMap ? showOnMap.checked : false,
    notify_email: notifyEmail ? notifyEmail.checked : false,
    notify_push: notifyPush ? notifyPush.checked : true,
    theme: themeSel ? themeSel.value : 'system'
  };

  try {
    await fetchAPI('/user/settings', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });

    // store theme locally as well
    if (themeSel) {
      localStorage.setItem('unityAidTheme', themeSel.value);
      applyTheme(themeSel.value);
    }

    showToast('Settings saved', 'Your preferences have been updated.');
  } catch (err) {
    console.error('Save settings error:', err);
    showToast('Error', err.message || 'Failed to save settings.');
  }
}

function applyTheme(theme) {
  const root = document.documentElement;
  const body = document.body;

  let finalTheme = theme || localStorage.getItem('unityAidTheme') || 'light';
  if (finalTheme === 'system') {
    const prefersDark = window.matchMedia &&
                        window.matchMedia('(prefers-color-scheme: dark)').matches;
    finalTheme = prefersDark ? 'dark' : 'light';
  }

  body.dataset.theme = finalTheme; // your CSS can use [data-theme="dark"] if needed
  root.setAttribute('data-theme', finalTheme);
}

/* --------------------- Feedback INSIDE settings --------------------- */

function initSettingsFeedback() {
  const form = document.getElementById('settingsFeedbackForm');
  if (form && !form.dataset.bound) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await submitSettingsFeedback();
    });
    form.dataset.bound = '1';
  }

  buildFeedbackStars();
}

function buildFeedbackStars() {
  const starsContainer = document.getElementById('feedbackRatingStars');
  const labelEl = document.getElementById('feedbackRatingLabel');
  const hiddenInput = document.getElementById('feedbackRating');
  if (!starsContainer || starsContainer.dataset.built || !hiddenInput) return;

  const labels = {
    1: 'Very poor',
    2: 'Needs improvement',
    3: 'Okay',
    4: 'Good',
    5: 'Excellent'
  };

  starsContainer.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm btn-link settings-rating-star';
    btn.dataset.rating = String(i);
    btn.innerHTML = '<span class="fs-5">★</span>';
    starsContainer.appendChild(btn);
  }

  const updateStars = (value) => {
    const val = Number(value) || 5;
    hiddenInput.value = String(val);
    const stars = starsContainer.querySelectorAll('.settings-rating-star span');
    stars.forEach((el, idx) => {
      const starIndex = idx + 1;
      el.classList.toggle('text-warning', starIndex <= val);
      el.classList.toggle('text-muted', starIndex > val);
    });
    if (labelEl) labelEl.textContent = labels[val] || 'Excellent';
  };

  starsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('.settings-rating-star');
    if (!btn) return;
    const val = btn.dataset.rating || '5';
    updateStars(val);
  });

  // initial state
  updateStars(hiddenInput.value || '5');
  starsContainer.dataset.built = '1';
}

async function submitSettingsFeedback() {
  const name = document.getElementById('feedbackName')?.value.trim() || '';
  const email = document.getElementById('feedbackEmail')?.value.trim() || '';
  const message = document.getElementById('feedbackMessage')?.value.trim() || '';
  const ratingVal = parseInt(document.getElementById('feedbackRating')?.value || '5', 10);

  if (!message) {
    showToast('Feedback', 'Please write a short message before sending.');
    return;
  }

  let finalMessage = message;
  if (name || email) {
    finalMessage = `[From: ${name || 'Anonymous'}${email ? ', ' + email : ''}]\n\n` + message;
  }

  try {
    await fetchAPI('/feedback', {
      method: 'POST',
      body: JSON.stringify({
        message: finalMessage,
        rating: ratingVal || 5
      })
    });

    // reset form
    if (document.getElementById('feedbackMessage')) {
      document.getElementById('feedbackMessage').value = '';
    }
    if (document.getElementById('feedbackName')) {
      document.getElementById('feedbackName').value = '';
    }
    if (document.getElementById('feedbackEmail')) {
      document.getElementById('feedbackEmail').value = '';
    }
    if (document.getElementById('feedbackRating')) {
      document.getElementById('feedbackRating').value = '5';
    }
    buildFeedbackStars(); // refresh stars to default

    showToast('Thank you', 'Your feedback has been sent.');
  } catch (err) {
    console.error('Feedback error:', err);
    showToast('Error', err.message || 'Could not send feedback.');
  }
}
