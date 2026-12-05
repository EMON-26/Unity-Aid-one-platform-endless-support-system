// One-to-one community messaging with conversation search and polling.

(function () {
  const state = {
    currentChatId: null,
    currentTitle: '',
    conversations: [],
    drafts: new Map(),
    activeFilter: 'all',
    search: '',
    pollingTimer: null,
    messageRequest: 0,
    messageKeys: null,
    sending: false
  };

  const EMOJIS = [
    '😀', '😁', '😂', '🤣', '😊', '😍', '😢', '😭',
    '😡', '👍', '🙏', '💪', '❤️', '🔥', '🎉', '✔️'
  ];
  const MAX_MESSAGE_LENGTH = 4000;

  function loadChatPage() {
    bindChatEventsOnce();
    buildEmojiPanel();
    updateComposer();

    if (!authToken) {
      stopMessagePolling();
      state.currentChatId = null;
      state.messageKeys = null;
      state.conversations = [];
      renderConversations();
      renderChatNotice('Sign in to message your community', 'Chat is available to signed-in members.');
      setThreadHeader('Sign in required', 'Sign in to start or continue a conversation.');
      setComposerEnabled(false);
      const nearbyList = document.getElementById('chatNearbyList');
      const refreshNearby = document.getElementById('chatNearbyRefreshBtn');
      const messageList = document.getElementById('chatMessagesList');
      if (nearbyList) nearbyList.innerHTML = '<div class="chat-list-state">Sign in to discover community members nearby.</div>';
      if (refreshNearby) refreshNearby.disabled = true;
      if (messageList) {
        messageList.innerHTML = `
          <div class="chat-thread-empty">
            <span class="chat-thread-empty-icon"><i class="fas fa-lock" aria-hidden="true"></i></span>
            <strong>Sign in to start messaging.</strong>
            <span>Private conversations are available to signed-in community members.</span>
          </div>
        `;
      }
      return;
    }

    const refreshNearby = document.getElementById('chatNearbyRefreshBtn');
    if (refreshNearby) refreshNearby.disabled = false;
    loadConversations();
    loadNearbyUsers();
    if (state.currentChatId) {
      loadMessages(state.currentChatId);
      startMessagePolling(state.currentChatId);
    }
  }

  function bindChatEventsOnce() {
    const newButton = document.getElementById('chatNewBtn');
    const emptyNewButton = document.getElementById('chatEmptyNewBtn');
    [newButton, emptyNewButton].forEach((button) => {
      if (!button || button.dataset.bound) return;
      button.addEventListener('click', focusNearbyPeople);
      button.dataset.bound = '1';
    });

    bindSettingsLink(document);

    const refreshNearby = document.getElementById('chatNearbyRefreshBtn');
    if (refreshNearby && !refreshNearby.dataset.bound) {
      refreshNearby.addEventListener('click', loadNearbyUsers);
      refreshNearby.dataset.bound = '1';
    }

    const sendButton = document.getElementById('chatSendBtn');
    if (sendButton && !sendButton.dataset.bound) {
      sendButton.addEventListener('click', sendCurrentMessage);
      sendButton.dataset.bound = '1';
    }

    const input = document.getElementById('chatMessageInput');
    if (input && !input.dataset.bound) {
      input.addEventListener('input', handleComposerInput);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          sendCurrentMessage();
        }
      });
      input.dataset.bound = '1';
    }

    const searchInput = document.getElementById('chatConversationSearch');
    if (searchInput && !searchInput.dataset.bound) {
      searchInput.addEventListener('input', () => {
        state.search = searchInput.value.trim().toLocaleLowerCase();
        renderConversations();
      });
      searchInput.dataset.bound = '1';
    }

    const conversationList = document.getElementById('chatConversationsList');
    if (conversationList && !conversationList.dataset.bound) {
      conversationList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-chat-id]');
        if (!button) return;
        const conversation = state.conversations.find((item) => String(item.chat_id) === button.dataset.chatId);
        if (conversation) openConversation(conversation.chat_id, conversation.title || 'Conversation');
      });
      conversationList.dataset.bound = '1';
    }

    document.querySelectorAll('[data-chat-filter]').forEach((button) => {
      if (button.dataset.bound) return;
      button.addEventListener('click', () => {
        state.activeFilter = button.dataset.chatFilter;
        updateConversationFilters();
        renderConversations();
      });
      button.dataset.bound = '1';
    });

    const emojiToggle = document.getElementById('chatEmojiToggle');
    if (emojiToggle && !emojiToggle.dataset.bound) {
      emojiToggle.addEventListener('click', () => {
        const panel = document.getElementById('chatEmojiPanel');
        if (!panel) return;
        panel.hidden = !panel.hidden;
        emojiToggle.setAttribute('aria-expanded', String(!panel.hidden));
      });
      emojiToggle.dataset.bound = '1';
    }

    if (!document.documentElement.dataset.chatEmojiBound) {
      document.addEventListener('click', (event) => {
        const panel = document.getElementById('chatEmojiPanel');
        const toggle = document.getElementById('chatEmojiToggle');
        if (!panel || panel.hidden || panel.contains(event.target) || (toggle && toggle.contains(event.target))) return;
        panel.hidden = true;
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      });
      document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        const panel = document.getElementById('chatEmojiPanel');
        const toggle = document.getElementById('chatEmojiToggle');
        if (!panel || panel.hidden) return;
        panel.hidden = true;
        if (toggle) {
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        }
      });
      document.documentElement.dataset.chatEmojiBound = 'true';
    }
  }

  function focusNearbyPeople() {
    const nearby = document.getElementById('chatNearbyHeading');
    if (nearby) {
      nearby.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const refreshButton = document.getElementById('chatNearbyRefreshBtn');
      if (refreshButton) refreshButton.focus({ preventScroll: true });
    }
    showToast('Start a conversation', 'Choose a nearby community member to open a private chat.');
  }

  function buildEmojiPanel() {
    const panel = document.getElementById('chatEmojiPanel');
    if (!panel || panel.dataset.built) return;

    panel.replaceChildren();
    EMOJIS.forEach((emoji) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chat-emoji-option';
      button.textContent = emoji;
      button.setAttribute('aria-label', `Add ${emoji}`);
      button.addEventListener('click', () => {
        const input = document.getElementById('chatMessageInput');
        if (!input || input.disabled) return;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        input.setRangeText(emoji, start, end, 'end');
        updateComposer();
        panel.hidden = true;
        const toggle = document.getElementById('chatEmojiToggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
        input.focus();
      });
      panel.appendChild(button);
    });
    panel.dataset.built = 'true';
  }

  async function loadConversations() {
    const list = document.getElementById('chatConversationsList');
    if (!list) return;

    list.innerHTML = '<div class="chat-list-state"><span class="chat-loader"></span> Loading conversations…</div>';
    try {
      const data = await fetchAPI('/chat/conversations');
      state.conversations = Array.isArray(data && data.conversations) ? data.conversations : [];
      renderConversations();
    } catch (error) {
      console.error('Load conversations error:', error);
      state.conversations = [];
      renderChatNotice('Could not load conversations', 'Check your connection and try again.', true);
    }
  }

  function renderConversations() {
    const list = document.getElementById('chatConversationsList');
    if (!list) return;

    const unreadTotal = state.conversations.reduce((total, item) => total + Math.max(0, Number(item.unread) || 0), 0);
    const unreadCount = document.getElementById('chatUnreadTotal');
    if (unreadCount) unreadCount.textContent = unreadTotal > 99 ? '99+' : String(unreadTotal);
    updateConversationFilters();

    const filtered = state.conversations.filter((conversation) => {
      const title = String(conversation.title || 'Conversation');
      const matchesSearch = !state.search || title.toLocaleLowerCase().includes(state.search);
      const matchesFilter = state.activeFilter !== 'unread' || Number(conversation.unread) > 0;
      return matchesSearch && matchesFilter;
    });

    if (!filtered.length) {
      const message = state.conversations.length
        ? state.activeFilter === 'unread' && !state.search
          ? 'You’re all caught up. No unread conversations.'
          : 'No conversations match that search.'
        : 'Your conversations will appear here when you connect with someone.';
      list.innerHTML = `<div class="chat-list-state">${escapeHtml(message)}</div>`;
      return;
    }

    list.innerHTML = filtered.map((conversation) => {
      const chatId = String(conversation.chat_id);
      const title = String(conversation.title || 'Conversation');
      const unread = Math.max(0, Number(conversation.unread) || 0);
      const initials = getInitials(title);
      const lastMessage = String(conversation.last_message || '').replace(/\s+/g, ' ').trim();
      const preview = lastMessage || (unread ? 'Unread messages waiting' : 'Private conversation');
      const time = formatConversationTime(conversation.last_message_at);
      const selected = String(state.currentChatId) === chatId;
      return `
        <button type="button" class="chat-conversation-item${selected ? ' is-active' : ''}${unread ? ' has-unread' : ''}"
                data-chat-id="${escapeHtml(chatId)}" data-chat-title="${escapeHtml(title)}"
                aria-current="${selected ? 'true' : 'false'}">
          <span class="chat-conversation-avatar" aria-hidden="true">${escapeHtml(initials)}</span>
          <span class="chat-conversation-copy">
            <span class="chat-conversation-heading">
              <span class="chat-conversation-title">${escapeHtml(title)}</span>
              ${time ? `<time class="chat-conversation-time">${escapeHtml(time)}</time>` : ''}
            </span>
            <span class="chat-conversation-preview">${escapeHtml(preview)}</span>
          </span>
          ${unread ? `<span class="chat-conversation-unread" aria-label="${unread} unread messages">${unread > 99 ? '99+' : unread}</span>` : ''}
        </button>
      `;
    }).join('');
  }

  function updateConversationFilters() {
    document.querySelectorAll('[data-chat-filter]').forEach((button) => {
      const selected = button.dataset.chatFilter === state.activeFilter;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  function openConversation(chatId, title) {
    if (!chatId) return;
    const conversationChanged = String(state.currentChatId) !== String(chatId);
    const input = document.getElementById('chatMessageInput');
    if (input && state.currentChatId && String(state.currentChatId) !== String(chatId)) {
      state.drafts.set(String(state.currentChatId), input.value);
    }
    state.currentChatId = String(chatId);
    state.currentTitle = title || 'Conversation';
    if (conversationChanged) state.messageKeys = null;
    setThreadHeader(state.currentTitle, 'Private one-to-one conversation', true);
    if (input) input.value = state.drafts.get(state.currentChatId) || '';
    setComposerEnabled(true);
    renderConversations();

    const messageList = document.getElementById('chatMessagesList');
    if (messageList && conversationChanged) {
      messageList.innerHTML = '<div class="chat-list-state"><span class="chat-loader"></span> Loading messages…</div>';
    }
    loadMessages(state.currentChatId);
    startMessagePolling(state.currentChatId);
  }

  function startMessagePolling(chatId) {
    stopMessagePolling();
    state.pollingTimer = setInterval(() => {
      if (appState.currentPage === 'chat' && String(state.currentChatId) === String(chatId)) {
        loadMessages(chatId, true);
      }
    }, 5000);
  }

  function stopMessagePolling() {
    if (!state.pollingTimer) return;
    clearInterval(state.pollingTimer);
    state.pollingTimer = null;
  }

  async function loadMessages(chatId, silent) {
    if (!chatId) return;
    const list = document.getElementById('chatMessagesList');
    if (!list) return;
    const requestId = ++state.messageRequest;
    const wasNearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 100;

    try {
      const data = await fetchAPI(`/chat/${encodeURIComponent(chatId)}/messages`);
      if (requestId !== state.messageRequest || String(state.currentChatId) !== String(chatId)) return;
      const messages = Array.isArray(data && data.messages) ? data.messages : [];
      setThreadHeader(state.currentTitle || 'Conversation', 'Private one-to-one conversation', true);
      const messageKeys = messages.map((message) => JSON.stringify([
        message.id || '',
        message.created_at || '',
        Boolean(message.from_me),
        message.text || ''
      ]));
      const changed = !state.messageKeys || messageKeys.length !== state.messageKeys.length ||
        messageKeys.some((key, index) => key !== state.messageKeys[index]);
      if (changed) {
        const previousKeys = state.messageKeys || [];
        const appended = previousKeys.length > 0 && messageKeys.length > previousKeys.length &&
          previousKeys.every((key, index) => key === messageKeys[index]);
        renderMessages(messages);
        state.messageKeys = messageKeys;
        if (silent && appended) announceIncomingMessages(messages.slice(previousKeys.length));
        if (wasNearBottom || !silent) list.scrollTop = list.scrollHeight;
      }
      if (!silent) loadConversations();
    } catch (error) {
      if (!silent) {
        console.error('Load messages error:', error);
        list.innerHTML = `<div class="chat-list-state chat-list-error">${escapeHtml(error.message || 'Could not load messages. Try again.')}</div>`;
      } else if (String(state.currentChatId) === String(chatId)) {
        const subtitle = document.getElementById('chatCurrentSubtitle');
        if (subtitle) subtitle.textContent = 'Connection interrupted. Retrying…';
      }
    }
  }

  function announceIncomingMessages(messages) {
    const incoming = messages.filter((message) => !message.from_me);
    if (!incoming.length) return;
    const latest = incoming[incoming.length - 1];
    const announcement = document.getElementById('chatMessageAnnouncement');
    if (announcement) {
      announcement.textContent = `New message from ${state.currentTitle || 'your neighbor'}: ${latest.text || ''}`;
    }
  }

  function renderMessages(messages) {
    const list = document.getElementById('chatMessagesList');
    if (!list) return;

    if (!messages.length) {
      list.innerHTML = `
        <div class="chat-thread-empty">
          <span class="chat-thread-empty-icon"><i class="fas fa-handshake-angle" aria-hidden="true"></i></span>
          <strong>This is the start of your conversation.</strong>
          <span>Send a friendly message to coordinate with your neighbor.</span>
        </div>
      `;
      return;
    }

    let previousDay = '';
    list.innerHTML = messages.map((message) => {
      const timestamp = message.created_at ? new Date(message.created_at) : null;
      const validTimestamp = timestamp && !Number.isNaN(timestamp.getTime());
      const day = validTimestamp ? timestamp.toLocaleDateString() : '';
      const separator = day && day !== previousDay
        ? `<div class="chat-date-divider"><span>${escapeHtml(day)}</span></div>`
        : '';
      previousDay = day || previousDay;
      const own = Boolean(message.from_me);
      const time = validTimestamp
        ? timestamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : '';
      return `
        ${separator}
        <article class="chat-message-row${own ? ' is-mine' : ' is-theirs'}">
          <div class="chat-message-bubble">
            <p>${escapeHtml(message.text || '')}</p>
            ${time ? `<time datetime="${timestamp.toISOString()}">${escapeHtml(time)}</time>` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  function setThreadHeader(title, subtitle, titleIsUserGenerated = false) {
    const titleElement = document.getElementById('chatCurrentTitle');
    const subtitleElement = document.getElementById('chatCurrentSubtitle');
    if (titleElement) {
      if (titleIsUserGenerated) titleElement.setAttribute('data-no-translate', '');
      else titleElement.removeAttribute('data-no-translate');
      titleElement.textContent = title;
    }
    if (subtitleElement) subtitleElement.textContent = subtitle;
    const avatar = document.getElementById('chatThreadAvatar');
    if (avatar) avatar.textContent = getInitials(title);
  }

  function setComposerEnabled(enabled) {
    const input = document.getElementById('chatMessageInput');
    const sendButton = document.getElementById('chatSendBtn');
    const emojiButton = document.getElementById('chatEmojiToggle');
    if (input) input.disabled = !enabled;
    if (sendButton) sendButton.disabled = !enabled;
    if (emojiButton) emojiButton.disabled = !enabled;
    updateComposer();
  }

  function updateComposer() {
    const input = document.getElementById('chatMessageInput');
    const sendButton = document.getElementById('chatSendBtn');
    const characterCount = document.getElementById('chatCharacterCount');
    if (!input) return;
    const length = input.value.length;
    if (characterCount) characterCount.textContent = `${length.toLocaleString()} / ${MAX_MESSAGE_LENGTH.toLocaleString()}`;
    if (sendButton) sendButton.disabled = input.disabled || state.sending || !input.value.trim();
  }

  function handleComposerInput() {
    const input = document.getElementById('chatMessageInput');
    if (input && state.currentChatId) state.drafts.set(String(state.currentChatId), input.value);
    updateComposer();
  }

  async function sendCurrentMessage() {
    if (!state.currentChatId) {
      showToast('Choose a conversation', 'Select a conversation or start one with someone nearby.');
      return;
    }

    const input = document.getElementById('chatMessageInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text || state.sending) return;

    state.sending = true;
    updateComposer();
    const chatId = state.currentChatId;
    try {
      await fetchAPI(`/chat/${encodeURIComponent(chatId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text })
      });
      if (String(state.currentChatId) === String(chatId)) {
        input.value = '';
        state.drafts.delete(String(chatId));
        updateComposer();
        await loadMessages(chatId);
      } else {
        state.drafts.delete(String(chatId));
      }
      await loadConversations();
    } catch (error) {
      console.error('Send message error:', error);
      showToast('Message not sent', error.message || 'Check your connection and try again.');
    } finally {
      state.sending = false;
      updateComposer();
    }
  }

  async function loadNearbyUsers() {
    const list = document.getElementById('chatNearbyList');
    const refreshButton = document.getElementById('chatNearbyRefreshBtn');
    if (!list) return;

    if (refreshButton) refreshButton.classList.add('is-loading');
    list.innerHTML = '<div class="chat-list-state"><span class="chat-loader"></span> Finding community members nearby…</div>';
    try {
      const data = await fetchAPI('/users/nearby?radiusKm=10');
      if (data && data.reason === 'no_location') {
        list.innerHTML = `
          <div class="chat-nearby-empty">
            <i class="fas fa-location-dot" aria-hidden="true"></i>
            <strong>Add your location to find neighbors.</strong>
            <span>Your exact location is not shown to other members.</span>
            <button type="button" class="chat-nearby-location" data-chat-open-settings>Open settings</button>
          </div>
        `;
        bindSettingsLink(list);
        return;
      }

      const users = Array.isArray(data && data.users) ? data.users : [];
      if (!users.length) {
        list.innerHTML = '<div class="chat-list-state">No nearby members found within 10 km.</div>';
        return;
      }

      list.innerHTML = users.map((user) => {
        const name = String(user.name || 'Community member');
        const distance = Number(user.distance_km);
        const distanceLabel = Number.isFinite(distance) ? `${distance.toFixed(1)} km away` : 'Nearby';
        const userId = String(user.id || '');
        return `
          <article class="chat-nearby-person">
            <span class="chat-nearby-avatar" aria-hidden="true">${escapeHtml(getInitials(name))}</span>
            <span class="chat-nearby-copy">
              <strong>${escapeHtml(name)}</strong>
              <span>${escapeHtml(user.role || 'Community member')} <i aria-hidden="true">·</i> ${escapeHtml(distanceLabel)}</span>
            </span>
            <button type="button" class="chat-nearby-start" data-nearby-user="${escapeHtml(userId)}" aria-label="Message ${escapeHtml(name)}">
              <i class="fas fa-message" aria-hidden="true"></i>
            </button>
            <button type="button" class="chat-nearby-more" data-chat-user-menu="${escapeHtml(userId)}" aria-label="Safety options for ${escapeHtml(name)}" title="Safety options">
              <i class="fas fa-ellipsis" aria-hidden="true"></i>
            </button>
            <span class="chat-nearby-safety" hidden>
              <button type="button" data-block-user="${escapeHtml(userId)}" aria-label="Block ${escapeHtml(name)}">Block</button>
              <button type="button" data-report-type="user" data-report-id="${escapeHtml(userId)}" aria-label="Report ${escapeHtml(name)}">Report</button>
            </span>
          </article>
        `;
      }).join('');

      list.querySelectorAll('[data-nearby-user]').forEach((button) => {
        button.addEventListener('click', () => startConversationWith(button.dataset.nearbyUser));
      });
      list.querySelectorAll('[data-chat-user-menu]').forEach((button) => {
        button.addEventListener('click', () => {
          const menu = button.parentElement.querySelector('.chat-nearby-safety');
          if (!menu) return;
          menu.hidden = !menu.hidden;
          button.setAttribute('aria-expanded', String(!menu.hidden));
        });
      });
    } catch (error) {
      console.error('Load nearby users error:', error);
      list.innerHTML = `<div class="chat-list-state chat-list-error">${escapeHtml(error.message || 'Could not load nearby members. Try again.')}</div>`;
    } finally {
      if (refreshButton) refreshButton.classList.remove('is-loading');
    }
  }

  async function startConversationWith(userId) {
    if (!userId) return;
    try {
      const response = await fetchAPI('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ participantId: userId })
      });
      if (!response || !response.chatId) {
        showToast('Could not start conversation', 'This person may no longer be available.');
        return;
      }

      await loadConversations();
      const existing = state.conversations.find((item) => String(item.chat_id) === String(response.chatId));
      openConversation(response.chatId, response.title || (existing && existing.title) || 'Conversation');
      const list = document.getElementById('chatNearbyList');
      const menu = list && Array.from(list.querySelectorAll('[data-chat-user-menu]'))
        .find((button) => button.dataset.chatUserMenu === String(userId));
      if (menu) {
        const safety = menu.parentElement.querySelector('.chat-nearby-safety');
        if (safety) safety.hidden = true;
      }
    } catch (error) {
      console.error('Start conversation error:', error);
      showToast('Could not start conversation', error.message || 'Please try again.');
    }
  }

  function renderChatNotice(title, message, isError) {
    const list = document.getElementById('chatConversationsList');
    if (!list) return;
    list.innerHTML = `
      <div class="chat-list-state${isError ? ' chat-list-error' : ''}">
        <strong>${escapeHtml(title)}</strong>
        <span>${escapeHtml(message)}</span>
      </div>
    `;
  }

  function bindSettingsLink(container) {
    container.querySelectorAll('[data-chat-open-settings]').forEach((button) => {
      if (button.dataset.bound) return;
      button.addEventListener('click', () => showPageSection('settings'));
      button.dataset.bound = '1';
    });
  }

  function getInitials(value) {
    const words = String(value || '').trim().split(/\s+/).filter(Boolean);
    return words.slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('') || 'C';
  }

  function formatConversationTime(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return 'Today';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  function escapeHtml(value) {
    if (value == null) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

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
