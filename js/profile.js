// js/profile.js – Profile summary + recent activity timeline

async function loadProfilePage() {
  if (!authToken) {
    showToast("Login required", "Please log in to view your profile.");
    showPageSection("home");
    return;
  }

  // show profile section
  showPageSection("profile");

  try {
    await Promise.all([
      loadProfileSummary(),
      loadRecentActivity()
    ]);
  } catch (err) {
    console.error("Profile load error:", err);
  }
}

/* ------------ Profile summary card ------------------------------------- */

async function loadProfileSummary() {
  const nameEl = document.getElementById("profileName");
  const emailEl = document.getElementById("profileEmail");
  const roleEl = document.getElementById("profileRole");

  // if your HTML doesn't have those IDs, keep existing summary JS instead.
  if (!nameEl || !emailEl || !roleEl) return;

  try {
    const data = await fetchAPI("/user/profile");
    const user = data && data.user ? data.user : currentUser;

    if (!user) return;

    nameEl.textContent = user.name || "";
    emailEl.textContent = user.email || "";
    roleEl.textContent = user.role || "User";
  } catch (err) {
    console.error("Profile summary error:", err);
  }
}

/* ------------ Recent Activity timeline --------------------------------- */

async function loadRecentActivity() {
  const listEl = document.getElementById("recentActivityList");
  const badgeEl = document.getElementById("activityCountBadge");

  if (!listEl) return;

  listEl.innerHTML =
    '<div class="text-muted small">Loading recent activity...</div>';

  try {
    const data = await fetchAPI("/notifications");
    const items = (data && data.notifications) || [];

    if (!items.length) {
      listEl.innerHTML =
        '<div class="text-muted small">No recent activity yet. As you accept requests, complete jobs, or receive updates, they will appear here.</div>';
      if (badgeEl) badgeEl.classList.add("d-none");
      return;
    }

    const unreadCount = items.filter((n) => !n.read).length;
    if (badgeEl) {
      if (unreadCount > 0) {
        badgeEl.textContent = `${unreadCount} new`;
        badgeEl.classList.remove("d-none");
      } else {
        badgeEl.classList.add("d-none");
      }
    }

    const html = items
      .slice(0, 20) // cap to 20 most recent
      .map((n) => renderActivityItem(n))
      .join("");

    listEl.innerHTML = html || '<div class="text-muted small">No activity.</div>';
  } catch (err) {
    console.error("Recent activity error:", err);
    listEl.innerHTML =
      '<div class="text-muted small">Could not load recent activity.</div>';
    if (badgeEl) badgeEl.classList.add("d-none");
  }
}

function renderActivityItem(n) {
  const createdAt = n.created_at ? new Date(n.created_at) : null;
  const timeLabel = createdAt ? formatActivityTime(createdAt) : "";

  const title = n.title || "Update";
  const body = n.body || "";

  // Choose icon based on simple keywords
  let iconClass = "fas fa-bell";
  const t = (title + " " + body).toLowerCase();
  if (t.includes("request")) iconClass = "fas fa-location-dot";
  else if (t.includes("job")) iconClass = "fas fa-briefcase";
  else if (t.includes("volunteer")) iconClass = "fas fa-hands-helping";
  else if (t.includes("chat") || t.includes("message")) iconClass = "fas fa-comment-dots";

  const unreadClass = n.read ? "" : " unread";

  return `
    <div class="activity-item${unreadClass}">
      <div class="activity-icon">
        <i class="${iconClass}"></i>
      </div>
      <div class="activity-main">
        <div class="activity-title">${escapeHtml(title)}</div>
        <div class="activity-text text-wrap">${escapeHtml(body)}</div>
        <div class="activity-meta">
          <span>${timeLabel}</span>
          ${
            n.read
              ? ""
              : '<span class="activity-new-pill">New</span>'
          }
        </div>
      </div>
    </div>
  `;
}

/* ------------ Helpers --------------------------------------------------- */

function formatActivityTime(date) {
  const now = new Date();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} hr${diffHours > 1 ? "s" : ""} ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;

  // fallback: date string
  return date.toLocaleString();
}

// very small HTML escape to avoid issues with titles/bodies
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
