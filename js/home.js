// Home page community board and profile-based neighbor matching.

let communityFeedItems = [];
let communitySkills = [];
let activeCommunityFilter = 'all';
let communityFeedFailed = false;
let communityFeedPartiallyFailed = false;
let communityViewerHasLocation = false;
const SAVED_COMMUNITY_POSTS_KEY = 'unityAidSavedPosts';
const COMMUNITY_PAGE_SIZE = 8;
let savedCommunityPosts = loadSavedCommunityPosts();
let visibleCommunityCount = COMMUNITY_PAGE_SIZE;

function loadSavedCommunityPosts() {
  try {
    const stored = JSON.parse(localStorage.getItem(SAVED_COMMUNITY_POSTS_KEY) || '[]');
    return new Set(Array.isArray(stored) ? stored.filter((key) => typeof key === 'string') : []);
  } catch (error) {
    console.warn('Could not load saved community posts:', error);
    showToast('Saved list unavailable', 'This browser could not load your saved opportunities.');
    return new Set();
  }
}

function communityPostKey(item) {
  return item.id == null || item.id === '' ? '' : `${item.type}:${item.id}`;
}

function persistSavedCommunityPosts(posts) {
  try {
    localStorage.setItem(SAVED_COMMUNITY_POSTS_KEY, JSON.stringify([...posts]));
    return true;
  } catch (error) {
    console.error('Could not save community post:', error);
    showToast('Could not save this post', 'Browser storage is unavailable. Check your browser settings and try again.');
    return false;
  }
}

function updateSavedCommunityCount() {
  const count = document.getElementById('savedCommunityCount');
  if (!count) return;
  const activeCount = communityFeedItems.filter((item) => savedCommunityPosts.has(communityPostKey(item))).length;
  count.textContent = String(activeCount);
}

function toggleSavedCommunityPost(item) {
  const key = communityPostKey(item);
  if (!key) return;

  const nextSavedPosts = new Set(savedCommunityPosts);
  const isSaved = nextSavedPosts.has(key);
  if (isSaved) nextSavedPosts.delete(key);
  else nextSavedPosts.add(key);

  if (!persistSavedCommunityPosts(nextSavedPosts)) return;
  savedCommunityPosts = nextSavedPosts;
  updateSavedCommunityCount();
  renderCommunityFeed();
  showToast(isSaved ? 'Removed from saved' : 'Saved for later', isSaved
    ? 'This opportunity was removed from your saved list.'
    : 'Find it again any time with the Saved filter.');
}

async function loadHomeData() {
  const emergenciesEl = document.getElementById('homeActiveEmergencies');
  const volunteersEl = document.getElementById('homeActiveVolunteers');
  const resourcesEl = document.getElementById('homeNearbyResources');
  const jobsEl = document.getElementById('homeOpenJobs');
  const welcomeNameEl = document.getElementById('homeWelcomeName');
  const snapshotStatus = document.getElementById('homeSnapshotStatus');
  const snapshotStatusText = document.getElementById('homeSnapshotStatusText');
  const searchInput = document.getElementById('communitySearchInput');
  const actionButton = document.getElementById('neighborSkillAction');
  const nearbyFilter = document.getElementById('communityNearbyFilter');
  const sortSelect = document.getElementById('communitySortSelect');

  if (welcomeNameEl && window.currentUser && window.currentUser.name) {
    welcomeNameEl.textContent = window.currentUser.name;
  }

  bindCommunityBoard();
  visibleCommunityCount = COMMUNITY_PAGE_SIZE;
  communitySkills = [];
  updateNeighborMatch(null);
  if (actionButton && !actionButton.dataset.bound) {
    actionButton.addEventListener('click', () => {
      if (communitySkills.length) {
        setCommunityFilter('matches');
        const board = document.getElementById('communityBoard');
        if (board) board.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      if (window.authToken) {
        showPageSection('profile');
      } else {
        const getStarted = document.getElementById('getStartedBtn');
        if (getStarted) getStarted.click();
      }
    });
    actionButton.dataset.bound = '1';
  }

  if (searchInput) searchInput.value = '';
  if (sortSelect) sortSelect.value = 'recommended';
  activeCommunityFilter = 'all';
  updateCommunityFilterButtons();

  const profileRequest = window.authToken
    ? fetchAPI('/user/profile').catch((err) => {
        console.warn('Could not load profile skills for neighbor matching:', err);
        return null;
      })
    : Promise.resolve(null);

  const [requestResult, jobResult, mapData, profileData, previousWorksResult] = await Promise.all([
    fetchAPI('/requests')
      .then((items) => ({ items, failed: false }))
      .catch((err) => {
        console.error('Could not load community requests:', err);
        return { items: [], failed: true };
      }),
    fetchAPI('/jobs')
      .then((items) => ({ items, failed: false }))
      .catch((err) => {
        console.error('Could not load community jobs:', err);
        return { items: [], failed: true };
      }),
    fetchAPI('/map/data')
      .then((data) => ({ data, failed: false }))
      .catch((err) => {
        console.error('Could not load community map summary:', err);
        return { data: { requests: [], resources: [], volunteers: [] }, failed: true };
      }),
    profileRequest,
    fetchAPI('/community/previous-works')
      .then((data) => ({
        works: Array.isArray(data && data.works) ? data.works : [],
        failed: false
      }))
      .catch((err) => {
        console.error('Could not load previous community work:', err);
        return { works: [], failed: true };
      })
  ]);

  const allRequests = Array.isArray(requestResult.items) ? requestResult.items : [];
  const allJobs = Array.isArray(jobResult.items) ? jobResult.items : [];
  communityFeedFailed = requestResult.failed && jobResult.failed;
  communityFeedPartiallyFailed = requestResult.failed !== jobResult.failed;
  const mapResources = Array.isArray(mapData.data && mapData.data.resources) ? mapData.data.resources : [];
  const mapVolunteers = Array.isArray(mapData.data && mapData.data.volunteers) ? mapData.data.volunteers : [];

  const openRequests = allRequests.filter((item) => {
    const status = (item.status || '').toLowerCase();
    return status === 'pending' || status === 'open';
  });
  const openJobs = allJobs.filter((item) => (item.status || '').toLowerCase() === 'open');

  if (emergenciesEl) emergenciesEl.textContent = requestResult.failed ? '—' : String(openRequests.length);
  if (volunteersEl) volunteersEl.textContent = mapData.failed ? '—' : String(mapVolunteers.length);
  if (resourcesEl) resourcesEl.textContent = mapData.failed ? '—' : String(mapResources.length);
  if (jobsEl) jobsEl.textContent = jobResult.failed ? '—' : String(openJobs.length);

  const allDataFailed = requestResult.failed && jobResult.failed && mapData.failed;
  const someDataFailed = requestResult.failed || jobResult.failed || mapData.failed;
  if (snapshotStatus) {
    snapshotStatus.classList.toggle('is-offline', allDataFailed);
    snapshotStatus.classList.toggle('is-partial', someDataFailed && !allDataFailed);
  }
  if (snapshotStatusText) {
    snapshotStatusText.textContent = allDataFailed ? 'OFFLINE' : someDataFailed ? 'PARTIAL' : 'LIVE';
  }

  const profile = profileData && profileData.user ? profileData.user : null;
  communitySkills = parseCommunitySkills(profile && profile.skills);
  communityViewerHasLocation = Boolean(profile && profile.latitude != null && profile.longitude != null);
  updateNeighborMatch(profile);
  if (nearbyFilter) nearbyFilter.hidden = !communityViewerHasLocation;

  communityFeedItems = [
    ...openRequests.map((item) => normalizeCommunityItem(item, 'request')),
    ...openJobs.map((item) => normalizeCommunityItem(item, 'job'))
  ].sort((a, b) => {
    const matchDifference = Number(Boolean(b.matchedSkill)) - Number(Boolean(a.matchedSkill));
    if (matchDifference) return matchDifference;
    const urgencyDifference = urgencyRank(a.urgency) - urgencyRank(b.urgency);
    if (urgencyDifference) return urgencyDifference;
    return (b.createdAt ? b.createdAt.getTime() : 0) - (a.createdAt ? a.createdAt.getTime() : 0);
  });

  renderPreviousWorks(previousWorksResult);
  renderCommunityFeed();
}

function renderPreviousWorks(result) {
  const grid = document.getElementById('previousWorksGrid');
  if (!grid) return;
  grid.replaceChildren();

  if (!result || result.failed) {
    const message = document.createElement('p');
    message.className = 'previous-work-empty';
    message.textContent = 'Community stories are temporarily unavailable. Please try again later.';
    grid.appendChild(message);
    return;
  }

  if (!result.works.length) {
    const message = document.createElement('p');
    message.className = 'previous-work-empty';
    message.textContent = 'No community stories have been shared yet. Opted-in requests and tasks will appear here after completion.';
    grid.appendChild(message);
    return;
  }

  result.works.forEach((work) => {
    const card = document.createElement('article');
    card.className = 'previous-work-card';

    const media = document.createElement('div');
    media.className = 'previous-work-media';
    const imageUrl = getPreviousWorkImageUrl(work.image_url);
    if (imageUrl) {
      const image = document.createElement('img');
      image.src = imageUrl;
      image.alt = 'Community work photo';
      image.loading = 'lazy';
      image.onerror = () => {
        image.remove();
        media.classList.add('previous-work-media-empty');
        media.appendChild(createPreviousWorkPlaceholder());
      };
      media.appendChild(image);
    } else {
      media.classList.add('previous-work-media-empty');
      media.appendChild(createPreviousWorkPlaceholder());
    }

    const content = document.createElement('div');
    content.className = 'previous-work-content';
    const type = document.createElement('span');
    type.className = 'previous-work-type';
    type.textContent = work.work_type === 'request' ? 'Resolved help request' : 'Completed community task';
    const title = document.createElement('h3');
    title.textContent = work.title || 'Community work';
    const description = document.createElement('p');
    const detailText = String(work.description || '').trim();
    description.textContent = detailText.length > 280 ? `${detailText.slice(0, 277)}…` : detailText;
    content.append(type, title, description);

    if (work.completed_at) {
      const date = new Date(work.completed_at);
      if (!Number.isNaN(date.getTime())) {
        const dateLabel = document.createElement('time');
        dateLabel.className = 'previous-work-date';
        dateLabel.dateTime = date.toISOString();
        const completedLabel = document.createElement('span');
        completedLabel.textContent = 'Completed';
        const locale = document.documentElement.lang === 'bn' ? 'bn-BD' : undefined;
        dateLabel.append(completedLabel, ` ${date.toLocaleDateString(locale)}`);
        content.appendChild(dateLabel);
      }
    }

    card.append(media, content);
    grid.appendChild(card);
  });
}

function getPreviousWorkImageUrl(value) {
  const imageUrl = typeof value === 'string' ? value : '';
  return /^\/uploads\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp|gif)$/i.test(imageUrl)
    ? imageUrl
    : '';
}

function createPreviousWorkPlaceholder() {
  const icon = document.createElement('i');
  icon.className = 'fas fa-hands-holding-circle';
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function bindCommunityBoard() {
  const feed = document.getElementById('homeUrgentList');
  if (feed && !feed.dataset.bound) {
    feed.dataset.bound = '1';
    const filters = document.querySelectorAll('[data-community-filter]');
    filters.forEach((button) => {
      if (button.dataset.bound) return;
      button.addEventListener('click', () => setCommunityFilter(button.dataset.communityFilter));
      button.dataset.bound = '1';
    });

    const searchInput = document.getElementById('communitySearchInput');
    if (searchInput && !searchInput.dataset.bound) {
      searchInput.addEventListener('input', () => {
        visibleCommunityCount = COMMUNITY_PAGE_SIZE;
        renderCommunityFeed();
      });
      searchInput.dataset.bound = '1';
    }

    const sortSelect = document.getElementById('communitySortSelect');
    if (sortSelect && !sortSelect.dataset.bound) {
      sortSelect.addEventListener('change', () => {
        visibleCommunityCount = COMMUNITY_PAGE_SIZE;
        renderCommunityFeed();
      });
      sortSelect.dataset.bound = '1';
    }

    const loadMoreButton = document.getElementById('communityLoadMoreBtn');
    if (loadMoreButton && !loadMoreButton.dataset.bound) {
      loadMoreButton.addEventListener('click', () => {
        visibleCommunityCount += COMMUNITY_PAGE_SIZE;
        renderCommunityFeed();
      });
      loadMoreButton.dataset.bound = '1';
    }

    feed.addEventListener('click', (event) => {
      const saveButton = event.target.closest('[data-save-community-post]');
      if (!saveButton) return;
      const item = communityFeedItems.find((post) => communityPostKey(post) === saveButton.dataset.saveCommunityPost);
      if (item) toggleSavedCommunityPost(item);
    });
  }
}

function setCommunityFilter(filter) {
  visibleCommunityCount = COMMUNITY_PAGE_SIZE;
  activeCommunityFilter = filter;
  updateCommunityFilterButtons();
  renderCommunityFeed();
}

function updateCommunityFilterButtons() {
  document.querySelectorAll('[data-community-filter]').forEach((button) => {
    const isActive = button.dataset.communityFilter === activeCommunityFilter;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
}

function parseCommunitySkills(skills) {
  if (!skills) return [];
  return String(skills)
    .split(/[,;\n|]+/)
    .map((skill) => skill.trim())
    .filter((skill) => skill.length > 1)
    .slice(0, 12);
}

function updateNeighborMatch(profile) {
  const summary = document.getElementById('neighborMatchSummary');
  const skillsContainer = document.getElementById('neighborMatchSkills');
  const actionButton = document.getElementById('neighborSkillAction');
  const matchFilter = document.getElementById('communityMatchFilter');

  if (skillsContainer) skillsContainer.replaceChildren();

  if (!window.authToken || !profile) {
    if (summary) summary.textContent = 'Add your skills to your profile and we’ll highlight community posts that could use them.';
    if (actionButton) actionButton.innerHTML = '<i class="fas fa-user-pen me-1"></i>Set up my skills';
    if (matchFilter) matchFilter.hidden = true;
    return;
  }

  if (!communitySkills.length) {
    if (summary) summary.textContent = 'Add a few skills to your profile and we’ll surface requests and jobs that fit what you can do.';
    if (actionButton) actionButton.innerHTML = '<i class="fas fa-user-pen me-1"></i>Add skills to my profile';
    if (matchFilter) matchFilter.hidden = true;
    return;
  }

  if (summary) {
    summary.textContent = 'We’ll compare these profile skills with open community requests and jobs. Matches are suggestions, not assignments.';
  }

  if (skillsContainer) {
    communitySkills.slice(0, 4).forEach((skill) => {
      const tag = document.createElement('span');
      tag.className = 'neighbor-skill-tag';
      tag.textContent = skill;
      skillsContainer.appendChild(tag);
    });
    if (communitySkills.length > 4) {
      const more = document.createElement('span');
      more.className = 'neighbor-skill-tag neighbor-skill-more';
      more.textContent = `+${communitySkills.length - 4}`;
      skillsContainer.appendChild(more);
    }
  }

  if (actionButton) actionButton.innerHTML = '<i class="fas fa-wand-magic-sparkles me-1"></i>Show my matches';
  if (matchFilter) matchFilter.hidden = false;
}

function normalizeCommunityItem(item, type) {
  const description = item.description || '';
  const category = item.category || (type === 'request' ? 'Help request' : 'Community job');
  const location = item.location || item.location_text || '';
  const urgency = type === 'request' ? (item.urgency_level || '') : '';
  const textToMatch = `${category} ${description} ${location}`.toLowerCase();
  const matchedSkill = communitySkills.find((skill) => {
    const normalized = skill.toLowerCase();
    if (normalized.length < 2) return false;
    if (textToMatch.includes(normalized)) return true;
    const words = normalized.split(/\s+/).filter((word) => word.length > 3);
    return words.some((word) => textToMatch.includes(word));
  }) || '';

  return {
    id: item.id || item.req_id || item.job_id || '',
    type,
    title: item.title || category,
    category,
    description,
    location,
    urgency,
    createdAt: item.created_at || item.posted_at ? new Date(item.created_at || item.posted_at) : null,
    distanceKm: item.distance_km == null ? null : Number(item.distance_km),
    matchedSkill
  };
}

function urgencyRank(urgency) {
  const value = (urgency || '').toLowerCase();
  if (value === 'critical') return 0;
  if (value === 'high') return 1;
  if (value === 'medium') return 2;
  return 3;
}

function renderCommunityFeed() {
  const feed = document.getElementById('homeUrgentList');
  const summary = document.getElementById('communityFeedSummary');
  if (!feed) return;

  const searchInput = document.getElementById('communitySearchInput');
  const search = searchInput ? searchInput.value.trim().toLowerCase() : '';
  const sortSelect = document.getElementById('communitySortSelect');
  const sortMode = sortSelect ? sortSelect.value : 'recommended';
  const filtered = communityFeedItems.filter((item) => {
    if (activeCommunityFilter === 'requests' && item.type !== 'request') return false;
    if (activeCommunityFilter === 'jobs' && item.type !== 'job') return false;
    if (activeCommunityFilter === 'urgent' && !['critical', 'high'].includes((item.urgency || '').toLowerCase())) return false;
    if (activeCommunityFilter === 'nearby' && (!communityViewerHasLocation || item.distanceKm == null || item.distanceKm > 10)) return false;
    if (activeCommunityFilter === 'matches' && !item.matchedSkill) return false;
    if (activeCommunityFilter === 'saved' && !savedCommunityPosts.has(communityPostKey(item))) return false;
    const searchable = `${item.title} ${item.category} ${item.description} ${item.location}`.toLowerCase();
    return !search || searchable.includes(search);
  });
  if (sortMode === 'urgent') {
    filtered.sort((a, b) => urgencyRank(a.urgency) - urgencyRank(b.urgency) || getCommunityPostTime(b) - getCommunityPostTime(a));
  } else if (sortMode === 'newest') {
    filtered.sort((a, b) => getCommunityPostTime(b) - getCommunityPostTime(a) || urgencyRank(a.urgency) - urgencyRank(b.urgency));
  }
  updateSavedCommunityCount();

  if (summary) {
    if (communityFeedFailed) {
      summary.textContent = 'The community board is temporarily unavailable.';
    } else if (communityFeedPartiallyFailed) {
      summary.textContent = `Showing ${filtered.length} available ${filtered.length === 1 ? 'opportunity' : 'opportunities'}; some posts could not be loaded.`;
    } else if (!communityFeedItems.length) {
      summary.textContent = 'No open requests or community jobs yet.';
    } else {
      const visibleCount = Math.min(visibleCommunityCount, filtered.length);
      summary.textContent = `Showing ${visibleCount} of ${filtered.length} matching ${filtered.length === 1 ? 'opportunity' : 'opportunities'} (${communityFeedItems.length} open total).`;
    }
  }

  const loadMoreButton = document.getElementById('communityLoadMoreBtn');
  if (loadMoreButton) {
    const remaining = Math.max(0, filtered.length - visibleCommunityCount);
    loadMoreButton.hidden = remaining === 0;
    loadMoreButton.innerHTML = `Show ${Math.min(COMMUNITY_PAGE_SIZE, remaining)} more opportunities <i class="fas fa-arrow-down" aria-hidden="true"></i>`;
  }

  feed.replaceChildren();
  if (!filtered.length && (communityFeedFailed || communityFeedPartiallyFailed)) {
    const error = document.createElement('div');
    error.className = 'community-feed-empty community-feed-error';
    const icon = document.createElement('i');
    icon.className = 'fas fa-cloud-arrow-down';
    const title = document.createElement('strong');
    title.textContent = communityFeedFailed ? 'Could not load the community board.' : 'Some community posts are unavailable.';
    const message = document.createElement('span');
    message.textContent = 'Check your connection and try again.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'community-retry-button';
    retry.textContent = 'Try again';
    retry.addEventListener('click', loadHomeData);
    error.append(icon, title, message, retry);
    feed.appendChild(error);
    return;
  }

  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'community-feed-empty';
    const icon = document.createElement('i');
    icon.className = 'fas fa-seedling';
    const title = document.createElement('strong');
    title.textContent = communityFeedItems.length ? 'Nothing in this view just yet.' : 'Your community board is ready.';
    const message = document.createElement('span');
    message.textContent = activeCommunityFilter === 'nearby' && !communityViewerHasLocation
      ? 'Save your location in Settings to see opportunities near you.'
      : activeCommunityFilter === 'matches' && !communitySkills.length
        ? 'Add skills to your profile to get better-fit suggestions.'
        : activeCommunityFilter === 'saved'
          ? 'Save a request or community job with the bookmark button to keep it close.'
        : communityFeedItems.length
          ? 'Try another filter or search, or check back soon.'
          : 'Be the first to ask for help or share a community job.';
    empty.append(icon, title, message);
    if (communityFeedItems.length && (activeCommunityFilter !== 'all' || search)) {
      const clearButton = document.createElement('button');
      clearButton.type = 'button';
      clearButton.className = 'community-clear-filters';
      clearButton.textContent = 'Clear filters and search';
      clearButton.addEventListener('click', () => {
        activeCommunityFilter = 'all';
        visibleCommunityCount = COMMUNITY_PAGE_SIZE;
        if (searchInput) searchInput.value = '';
        updateCommunityFilterButtons();
        renderCommunityFeed();
      });
      empty.appendChild(clearButton);
    }
    feed.appendChild(empty);
    return;
  }

  filtered.slice(0, visibleCommunityCount).forEach((item) => feed.appendChild(createCommunityCard(item)));
}

function getCommunityPostTime(item) {
  return item.createdAt && !Number.isNaN(item.createdAt.getTime()) ? item.createdAt.getTime() : 0;
}

function createCommunityCard(item) {
  const card = document.createElement('article');
  card.className = `community-feed-card${item.matchedSkill ? ' is-matched' : ''}`;

  const icon = document.createElement('div');
  icon.className = `community-feed-icon ${item.type === 'request' ? 'is-request' : 'is-job'}`;
  const iconElement = document.createElement('i');
  iconElement.className = item.type === 'request' ? 'fas fa-hand-holding-medical' : 'fas fa-people-carry-box';
  icon.appendChild(iconElement);

  const body = document.createElement('div');
  body.className = 'community-feed-content';
  const top = document.createElement('div');
  top.className = 'community-feed-topline';

  const typeBadge = document.createElement('span');
  typeBadge.className = `community-type-badge ${item.type === 'request' ? 'is-request' : 'is-job'}`;
  typeBadge.textContent = item.type === 'request' ? 'HELP REQUEST' : 'COMMUNITY JOB';
  top.appendChild(typeBadge);

  if (item.urgency) {
    const urgencyBadge = document.createElement('span');
    urgencyBadge.className = `community-urgency-badge is-${item.urgency.toLowerCase()}`;
    urgencyBadge.textContent = item.urgency;
    top.appendChild(urgencyBadge);
  }

  if (item.matchedSkill) {
    const matchBadge = document.createElement('span');
    matchBadge.className = 'community-match-badge';
    matchBadge.innerHTML = '<i class="fas fa-sparkles"></i>';
    matchBadge.appendChild(document.createTextNode(` Fits: ${item.matchedSkill}`));
    top.appendChild(matchBadge);
  }

  const title = document.createElement('h3');
  title.className = 'community-feed-title';
  title.textContent = item.title;

  const meta = document.createElement('div');
  meta.className = 'community-feed-meta';
  if (item.location) {
    const place = document.createElement('span');
    place.innerHTML = '<i class="fas fa-location-dot"></i>';
    place.appendChild(document.createTextNode(` ${item.location}`));
    meta.appendChild(place);
  }
  if (item.createdAt && !Number.isNaN(item.createdAt.getTime())) {
    const time = document.createElement('span');
    time.innerHTML = '<i class="far fa-clock"></i>';
    time.appendChild(document.createTextNode(` ${item.createdAt.toLocaleDateString()}`));
    meta.appendChild(time);
  }
  if (Number.isFinite(item.distanceKm)) {
    const distance = document.createElement('span');
    distance.innerHTML = '<i class="fas fa-route"></i>';
    distance.appendChild(document.createTextNode(` ${item.distanceKm.toFixed(1)} km away`));
    meta.appendChild(distance);
  }

  body.append(top, title, meta);
  if (item.description) {
    const description = document.createElement('p');
    description.className = 'community-feed-description';
    description.textContent = item.description;
    body.appendChild(description);
  }

  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'community-card-action';
  action.innerHTML = item.type === 'request'
    ? 'See how to help <i class="fas fa-arrow-right"></i>'
    : 'Explore community jobs <i class="fas fa-arrow-right"></i>';
  action.addEventListener('click', () => showPageSection(item.type === 'request' ? 'offer-help' : 'jobs'));
  const actions = document.createElement('div');
  actions.className = 'community-feed-actions';
  if (item.id) {
    const key = communityPostKey(item);
    const isSaved = savedCommunityPosts.has(key);
    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.className = `community-save-action${isSaved ? ' is-saved' : ''}`;
    saveButton.dataset.saveCommunityPost = key;
    saveButton.setAttribute('aria-pressed', String(isSaved));
    saveButton.setAttribute('aria-label', isSaved ? 'Remove from saved opportunities' : 'Save opportunity for later');
    saveButton.title = isSaved ? 'Remove from saved' : 'Save for later';
    saveButton.innerHTML = `<i class="${isSaved ? 'fas' : 'far'} fa-bookmark" aria-hidden="true"></i>`;
    actions.appendChild(saveButton);
  }
  actions.appendChild(action);
  if (item.type === 'request' && item.id) {
    const report = document.createElement('button');
    report.type = 'button';
    report.className = 'community-report-action';
    report.dataset.reportType = 'request';
    report.dataset.reportId = item.id;
    report.textContent = 'Report';
    actions.appendChild(report);
  }
  body.appendChild(actions);

  card.append(icon, body);
  return card;
}
