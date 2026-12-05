// js/profile.js – Profile summary + recent activity timeline

let profileUser = null;
let profileImagePreviewUrl = null;

async function loadProfilePage() {
  if (!authToken) {
    showToast("Login required", "Please log in to view your profile.");
    showPageSection("home");
    return;
  }

  profileUser = profileUser || currentUser;
  initProfileEditor();
  if (profileUser) {
    renderProfileSummary(profileUser);
    populateProfileForm(profileUser);
  }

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

    profileUser = user;
    renderProfileSummary(user);
    populateProfileForm(user);
  } catch (err) {
    console.error("Profile summary error:", err);
  }
}

function renderProfileSummary(user) {
  const name = user.name || "";
  const nameEl = document.getElementById("profileName");
  const emailEl = document.getElementById("profileEmail");
  const roleEl = document.getElementById("profileRole");
  const initialsEl = document.getElementById("profileInitials");
  const imageEl = document.getElementById("profileAvatarImage");

  if (nameEl) nameEl.textContent = name;
  if (emailEl) emailEl.textContent = user.email || "";
  if (roleEl) roleEl.textContent = user.role || "User";

  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "U";
  if (initialsEl) initialsEl.textContent = initials;

  const image = user.profile_image || user.profileImage;
  if (imageEl) {
    if (image) {
      imageEl.src = image;
      imageEl.classList.remove("d-none");
      if (initialsEl) initialsEl.classList.add("d-none");
    } else {
      imageEl.removeAttribute("src");
      imageEl.classList.add("d-none");
      if (initialsEl) initialsEl.classList.remove("d-none");
    }
    imageEl.onerror = () => {
      imageEl.classList.add("d-none");
      if (initialsEl) initialsEl.classList.remove("d-none");
    };
  }
}

function populateProfileForm(user) {
  const fields = {
    profileNameInput: user.name,
    profilePhoneInput: user.phone,
    profileSkillsInput: user.skills,
    profileAvailabilityInput: user.availability
  };

  Object.entries(fields).forEach(([id, value]) => {
    const input = document.getElementById(id);
    if (input) input.value = value || "";
  });
}

function initProfileEditor() {
  const form = document.getElementById("profileEditForm");
  const wrapper = document.getElementById("profileEditWrapper");
  const editButton = document.getElementById("editProfileBtn");
  const cancelButton = document.getElementById("cancelProfileEditBtn");
  const imageInput = document.getElementById("profileImageInput");
  const message = document.getElementById("profileEditMessage");

  if (!form || !wrapper) return;

  if (editButton && !editButton.dataset.bound) {
    editButton.addEventListener("click", () => {
      populateProfileForm(profileUser || currentUser || {});
      if (imageInput) imageInput.value = "";
      clearProfileImagePreview();
      if (message) message.textContent = "";
      wrapper.classList.remove("d-none");
      document.getElementById("profileNameInput")?.focus();
    });
    editButton.dataset.bound = "1";
  }

  if (cancelButton && !cancelButton.dataset.bound) {
    cancelButton.addEventListener("click", () => {
      form.reset();
      clearProfileImagePreview();
      if (message) message.textContent = "";
      wrapper.classList.add("d-none");
    });
    cancelButton.dataset.bound = "1";
  }

  if (imageInput && !imageInput.dataset.bound) {
    imageInput.addEventListener("change", () => {
      const file = imageInput.files && imageInput.files[0];
      const imagePreview = document.getElementById("profileImagePreview");
      const imagePreviewImg = document.getElementById("profileImagePreviewImg");
      if (!file || !imagePreview || !imagePreviewImg) {
        clearProfileImagePreview();
        return;
      }

      clearProfileImagePreview();
      profileImagePreviewUrl = URL.createObjectURL(file);
      imagePreviewImg.src = profileImagePreviewUrl;
      imagePreview.classList.remove("d-none");
    });
    imageInput.dataset.bound = "1";
  }

  if (!form.dataset.bound) {
    form.addEventListener("submit", saveProfile);
    form.dataset.bound = "1";
  }
}

function clearProfileImagePreview() {
  const imagePreview = document.getElementById("profileImagePreview");
  const imagePreviewImg = document.getElementById("profileImagePreviewImg");
  if (profileImagePreviewUrl) URL.revokeObjectURL(profileImagePreviewUrl);
  profileImagePreviewUrl = null;
  if (imagePreviewImg) imagePreviewImg.removeAttribute("src");
  if (imagePreview) imagePreview.classList.add("d-none");
}

async function saveProfile(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const message = document.getElementById("profileEditMessage");
  const name = document.getElementById("profileNameInput")?.value.trim() || "";

  if (!name) {
    if (message) {
      message.textContent = "Please enter your name.";
      message.className = "small text-danger mt-3";
    }
    document.getElementById("profileNameInput")?.focus();
    return;
  }

  const formData = new FormData();
  formData.append("name", name);
  formData.append("phone", document.getElementById("profilePhoneInput")?.value.trim() || "");
  formData.append("skills", document.getElementById("profileSkillsInput")?.value.trim() || "");
  formData.append("availability", document.getElementById("profileAvailabilityInput")?.value.trim() || "");

  const image = document.getElementById("profileImageInput")?.files?.[0];
  if (image) formData.append("profile_image", image);

  if (submitButton) submitButton.disabled = true;
  if (message) {
    message.textContent = "Saving your profile…";
    message.className = "small text-muted mt-3";
  }

  try {
    const response = await fetchAPI("/user/profile", { method: "PUT", body: formData });
    if (!response || !response.user) throw new Error("The server did not return the updated profile.");

    profileUser = response.user;
    const updatedUser = {
      ...(window.currentUser || currentUser || {}),
      ...response.user,
      profileImage: response.user.profile_image || response.user.profileImage
    };
    if (typeof setAuth === "function") setAuth(authToken, updatedUser);
    else {
      currentUser = updatedUser;
      window.currentUser = updatedUser;
      localStorage.setItem("unityAidUser", JSON.stringify(updatedUser));
    }

    renderProfileSummary(profileUser);
    populateProfileForm(profileUser);
    clearProfileImagePreview();
    if (message) {
      message.textContent = "Your profile has been updated.";
      message.className = "small text-success mt-3";
    }
    if (typeof populateSettingsAccountSummary === "function") populateSettingsAccountSummary();
    showToast("Profile updated", "Your profile changes have been saved.");
  } catch (error) {
    console.error("Profile update error:", error);
    if (message) {
      message.textContent = error.message || "Could not save your profile. Please try again.";
      message.className = "small text-danger mt-3";
    }
  } finally {
    if (submitButton) submitButton.disabled = false;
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
