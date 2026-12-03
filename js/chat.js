// js/chat.js – Simple one-to-one chat with emoji + nearby users

(function () {
  const state = {
    currentChatId: null,
    pollingTimer: null,
  };

  const EMOJIS = [
    '😀', '😁', '😂', '🤣', '😊', '😍', '😢', '😭',
    '😡', '👍', '🙏', '💪', '❤️', '🔥', '🎉', '✔️'
  ];

  // Public entry point used by main.js
  function loadChatPage() {
    if (!authToken) {
      // not logged in – show simple message
      const msgList = document.getElementById('chatMessagesList');
      const title = document.getElementById('chatCurrentTitle');
      const sub = document.getElementById('chatCurrentSubtitle');
      if (title) title.textContent = 'Please log in to use chat';
      if (sub) sub.textContent = 'Chat is available for logged-in users only.';
      if (msgList) {
        msgList.innerHTML =
          '<div class="text-muted small text-center mt-4">Log in to start chatting.</div>';
      }
      return;
    }

    bindChatEventsOnce();
    buildEmojiPanel();
    loadConversations();
    loadNearbyUsers();

    // if we had a chat already selected earlier, reload its messages
    if (state.currentChatId) {
      loadMessages(state.currentChatId);
    }
  }

  function bindChatEventsOnce() {
    const newBtn = document.getElementById('chatNewBtn');
    if (newBtn && !newBtn.dataset.bound) {
      newBtn.addEventListener('click', () => {
        // easiest: prompt for user ID or email is complex;
        // we encourage using the Nearby list to start chats.
        showToast(
          'Tip',
          'Select someone from Nearby users to start a conversation, or click an existing chat on the left.'
        );
      });
      newBtn.dataset.bound = '1';
    }

    const refreshNearby = document.getElementById('chatNearbyRefreshBtn');
    if (refreshNearby && !refreshNearby.dataset.bound) {
      refreshNearby.addEventListener('click', loadNearbyUsers);
      refreshNearby.dataset.bound = '1';
    }

    const sendBtn = document.getElementById('chatSendBtn');
    if (sendBtn && !sendBtn.dataset.bound) {
      sendBtn.addEventListener('click', sendCurrentMessage);
      sendBtn.dataset.bound = '1';
    }

    const input = document.getElementById('chatMessageInput');
    if (input && !input.dataset.bound) {
      input.addEventListener('keyup', (e) => {
        if (e.key === 'Enter') {
          sendCurrentMessage();
        }
      });
      input.dataset.bound = '1';
    }

    const emojiToggle = document.getElementById('chatEmojiToggle');
    if (emojiToggle && !emojiToggle.dataset.bound) {
      emojiToggle.addEventListener('click', () => {
        const panel = document.getElementById('chatEmojiPanel');
        if (!panel) return;
        panel.style.display = panel.style.display === 'none' ? '' : 'none';
      });
      emojiToggle.dataset.bound = '1';
    }
  }

  function buildEmojiPanel() {
    const panel = document.getElementById('chatEmojiPanel');
    if (!panel || panel.dataset.built) return;

    panel.innerHTML = EMOJIS.map(e => `
      <button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" data-emoji="${e}">
        ${e}
      </button>
    `).join('');

    panel.querySelectorAll('[data-emoji]').forEach(btn => {
      btn.addEventListener('click', () => {
        const emoji = btn.getAttribute('data-emoji');
        const input = document.getElementById('chatMessageInput');
        if (!input) return;
        input.value = (input.value || '') + emoji;
        input.focus();
      });
    });

    panel.dataset.built = '1';
  }

  /* -------------------- Conversations -------------------- */

  async function loadConversations() {
    const listEl = document.getElementById('chatConversationsList');
    if (!listEl) return;

    listEl.innerHTML = '<div class="text-muted small py-3 text-center">Loading…</div>';

    try {
      const data = await fetchAPI('/chat/conversations');
      const convs = (data && data.conversations) || [];

      if (!convs.length) {
        listEl.innerHTML =
          '<div class="text-muted small py-3 text-center">No conversations yet.</div>';
        return;
      }

      listEl.innerHTML = convs
        .map(c => `
          <button class="btn btn-outline-light btn-sm w-100 text-start mb-2"
                  data-chat-id="${c.chat_id}">
            <div class="d-flex justify-content-between">
              <span>${escapeHtml(c.title || 'Conversation')}</span>
              ${c.unread ? `<span class="badge bg-primary-soft">${c.unread}</span>` : ''}
            </div>
          </button>
        `)
        .join('');

      listEl.querySelectorAll('[data-chat-id]').forEach(btn => {
        if (btn.dataset.bound) return;
        btn.addEventListener('click', () => {
          const chatId = btn.getAttribute('data-chat-id');
          openConversation(chatId, btn.textContent.trim());
        });
        btn.dataset.bound = '1';
      });
    } catch (err) {
      console.error('Load conversations error:', err);
      listEl.innerHTML =
        '<div class="text-muted small py-3 text-center">Could not load conversations.</div>';
    }
  }

  function openConversation(chatId, title) {
    state.currentChatId = chatId;

    const titleEl = document.getElementById('chatCurrentTitle');
    const subEl = document.getElementById('chatCurrentSubtitle');
    const emptyState = document.getElementById('chatEmptyState');

    if (titleEl) titleEl.textContent = title || 'Conversation';
    if (subEl) subEl.textContent = 'Messages are private between you and the other participant.';
    if (emptyState) emptyState.style.display = 'none';

    // clear existing messages and load
    const msgList = document.getElementById('chatMessagesList');
    if (msgList) msgList.innerHTML = '<div class="text-muted small mt-3 text-center">Loading…</div>';

    loadMessages(chatId);

    // simple polling every 5 seconds
    if (state.pollingTimer) clearInterval(state.pollingTimer);
    state.pollingTimer = setInterval(() => loadMessages(chatId, true), 5000);
  }

  /* -------------------- Messages -------------------- */

  async function loadMessages(chatId, silent) {
    if (!chatId) return;
    const msgList = document.getElementById('chatMessagesList');
    if (!msgList) return;

    try {
      const data = await fetchAPI(`/chat/${encodeURIComponent(chatId)}/messages`);
      const messages = (data && data.messages) || [];

      if (!messages.length) {
        msgList.innerHTML =
          '<div class="text-muted small mt-4 text-center">No messages yet. Say hello 👋</div>';
        return;
      }

      msgList.innerHTML = messages
        .map(m => {
          const side = m.from_me ? 'end' : 'start';
          const bubbleClass = m.from_me ? 'bg-primary text-white' : 'bg-dark';
          const timeStr = m.created_at ? new Date(m.created_at).toLocaleTimeString() : '';

          return `
            <div class="d-flex justify-content-${side} mb-2">
              <div class="px-3 py-2 rounded-3 ${bubbleClass}" style="max-width:75%;">
                <div class="small">${escapeHtml(m.text || '')}</div>
                <div class="small text-muted mt-1" style="font-size:0.7rem;">${timeStr}</div>
              </div>
            </div>
          `;
        })
        .join('');

      msgList.scrollTop = msgList.scrollHeight;
    } catch (err) {
      if (!silent) {
        console.error('Load messages error:', err);
      }
    }
  }

  async function sendCurrentMessage() {
    if (!state.currentChatId) {
      showToast('No conversation', 'Select a conversation or start one from Nearby users.');
      return;
    }

    const input = document.getElementById('chatMessageInput');
    if (!input) return;

    const text = (input.value || '').trim();
    if (!text) return;

    try {
      await fetchAPI(`/chat/${encodeURIComponent(state.currentChatId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text })
      });

      input.value = '';
      loadMessages(state.currentChatId);
      loadConversations(); // refresh unread counts
    } catch (err) {
      console.error('Send message error:', err);
      showToast('Error', err.message || 'Failed to send message.');
    }
  }

  /* -------------------- Nearby users -------------------- */

  async function loadNearbyUsers() {
    const listEl = document.getElementById('chatNearbyList');
    if (!listEl) return;

    listEl.innerHTML = '<div class="text-muted small py-2">Loading nearby users…</div>';

    try {
      const data = await fetchAPI('/users/nearby?radiusKm=10');
      if (data && data.reason === 'no_location') {
        listEl.innerHTML =
          '<div class="text-muted small py-2">Your location is not set. Update it in Settings or from the Map page.</div>';
        return;
      }

      const users = (data && data.users) || [];

      if (!users.length) {
        listEl.innerHTML =
          '<div class="text-muted small py-2">No nearby users found within 10 km.</div>';
        return;
      }

      listEl.innerHTML = users
        .map(u => `
          <div class="d-flex justify-content-between align-items-center mb-2">
            <div>
              <div class="small fw-semibold">${escapeHtml(u.name || 'User')}</div>
              <div class="small text-muted">
                ${escapeHtml(u.role || 'Community member')} • ${Number.isFinite(Number(u.distance_km)) ? Number(u.distance_km).toFixed(1) + ' km away' : ''}
              </div>
            </div>
            <div class="d-flex gap-1">
              <button class="btn btn-xs btn-outline-light" data-nearby-user="${escapeHtml(u.id)}">Chat</button>
              <button class="btn btn-xs btn-outline-light" data-block-user="${escapeHtml(u.id)}" aria-label="Block ${escapeHtml(u.name || 'this person')}">
                <i class="fas fa-ban"></i>
              </button>
              <button class="btn btn-xs btn-outline-light" data-report-type="user" data-report-id="${escapeHtml(u.id)}" aria-label="Report ${escapeHtml(u.name || 'this person')}">
                <i class="fas fa-flag"></i>
              </button>
            </div>
          </div>
        `)
        .join('');

      listEl.querySelectorAll('[data-nearby-user]').forEach(btn => {
        if (btn.dataset.bound) return;
        btn.addEventListener('click', () => {
          const userId = btn.getAttribute('data-nearby-user');
          startConversationWith(userId);
        });
        btn.dataset.bound = '1';
      });
    } catch (err) {
      console.error('Load nearby users error:', err);
      listEl.innerHTML =
        '<div class="text-muted small py-2">Could not load nearby users.</div>';
    }
  }

  async function startConversationWith(userId) {
    if (!userId) return;

    try {
      const res = await fetchAPI('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ participantId: userId })
      });

      const chatId = res.chatId;
      if (!chatId) {
        showToast('Error', 'Could not start conversation.');
        return;
      }

      await loadConversations();
      openConversation(chatId, res.title || 'Conversation');
    } catch (err) {
      console.error('Start conversation error:', err);
      showToast('Error', err.message || 'Failed to start conversation.');
    }
  }

  /* -------------------- Helpers -------------------- */

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // expose for main.js
  window.chatModule = {
    load: loadChatPage,
    loadNearbyUsers,
    open: (chatId, title) => {
      if (!chatId) return;
      if (appState.currentPage !== 'chat') showPageSection('chat');
      openConversation(chatId, title || 'Conversation');
    }
  };
})();
