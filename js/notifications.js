// notifications.js – In-app notification bell + dropdown

window.notifications = (function () {
  let pollTimer = null;

  async function fetchNotifications() {
    if (!window.authToken) return;
    try {
      const data = await fetchAPI('/notifications');
      renderNotifications(data.notifications || []);
    } catch (err) {
      console.warn('Failed to load notifications', err);
    }
  }

  function renderNotifications(items) {
    const wrapper = document.getElementById('notifyWrapper');
    const countBadge = document.getElementById('notificationsCount');
    const list = document.getElementById('notificationsList');

    if (!wrapper || !list || !countBadge) return;

    const unread = items.filter(n => !n.read).length;
    if (unread > 0) {
      countBadge.textContent = unread > 9 ? '9+' : String(unread);
      countBadge.classList.remove('d-none');
    } else {
      countBadge.classList.add('d-none');
    }

    list.innerHTML = '';

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'text-muted small text-center py-2';
      empty.textContent = 'No notifications yet.';
      list.appendChild(empty);
      return;
    }

    items.forEach((n) => {
      const item = document.createElement('div');
      item.className = 'notification-item' + (n.read ? '' : ' unread');
      item.dataset.id = n.id;

      const icon = document.createElement('div');
      icon.className = 'icon';
      icon.innerHTML = '<i class="fas fa-bell"></i>';

      const text = document.createElement('div');
      text.className = 'text';
      text.textContent = n.title || 'Notification';

      const meta = document.createElement('div');
      meta.className = 'time';
      const t = new Date(n.created_at);
      meta.textContent = t.toLocaleString();

      const bodyEl = document.createElement('div');
      bodyEl.className = 'text';
      bodyEl.style.fontSize = '0.75rem';
      bodyEl.style.opacity = '0.9';
      bodyEl.textContent = n.body || '';

      const content = document.createElement('div');
      content.style.display = 'flex';
      content.style.flexDirection = 'column';
      content.appendChild(text);
      if (n.body) content.appendChild(bodyEl);
      content.appendChild(meta);

      item.appendChild(icon);
      item.appendChild(content);

      item.addEventListener('click', () => markRead(n.id));

      list.appendChild(item);
    });
  }

  async function markRead(id) {
    try {
      await fetchAPI(`/notifications/${id}/read`, { method: 'PUT' });
      fetchNotifications();
    } catch (err) {
      console.warn('Failed to mark notification as read', err);
    }
  }

  async function markAllRead() {
    try {
      await fetchAPI('/notifications/mark-all-read', { method: 'PUT' });
      fetchNotifications();
    } catch (err) {
      console.warn('Failed to mark all as read', err);
    }
  }

  function bindEvents() {
    const markAllBtn = document.getElementById('markAllReadBtn');
    if (markAllBtn && !markAllBtn.dataset.bound) {
      markAllBtn.addEventListener('click', (e) => {
        e.preventDefault();
        markAllRead();
      });
      markAllBtn.dataset.bound = '1';
    }
  }

  function start() {
    bindEvents();
    fetchNotifications();
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(fetchNotifications, 30000); // 30s
  }

  function stop() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  return { start, stop, refresh: fetchNotifications };
})();
