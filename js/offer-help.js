// js/offer-help.js – Offer Help / volunteer registration + open requests

// Called from main.js -> loadPageData('offer-help')
function loadOfferHelpPage() {
  const form = document.getElementById("offerHelpForm");
  const msg = document.getElementById("offerHelpMessage");
  const ngoBtn = document.getElementById("ngoOnboardingBtn");
  const helperType = document.getElementById("helperType");
  const helperName = document.getElementById("helperName");

  // bind form once
  if (form && !form.dataset.bound) {
    form.addEventListener("submit", submitOfferHelp);
    form.dataset.bound = "1";
  }
  if (helperType && !helperType.dataset.bound) {
    helperType.addEventListener("change", updateVolunteerOrganizationField);
    helperType.dataset.bound = "1";
  }
  if (helperName && currentUser && !helperName.value) {
    helperName.value = currentUser.name || "";
  }
  updateVolunteerOrganizationField();

  if (msg) {
    msg.classList.add("d-none");
    msg.textContent = "";
  }

  if (ngoBtn && !ngoBtn.dataset.bound) {
    ngoBtn.addEventListener("click", openNgoOnboardingModal);
    ngoBtn.dataset.bound = "1";
  }

  // 1) check current volunteer status (show banner if approved)
  refreshVolunteerStatusBanner().catch(console.error);

  // 2) always try to load open requests
  loadAvailableHelps().catch(console.error);
  loadMyCommitments().catch(console.error);
}

function updateVolunteerOrganizationField() {
  const helperType = document.getElementById("helperType");
  const wrapper = document.getElementById("helperOrganizationField");
  const input = document.getElementById("helperOrganizationName");
  if (!helperType || !wrapper || !input) return;
  const isOrganization = helperType.value === "NGO / Organization";
  const isDonor = helperType.value === "Donor";
  wrapper.classList.toggle("d-none", !isOrganization && !isDonor);
  input.required = isOrganization;
  if (!isOrganization && !isDonor) input.value = "";
  const label = wrapper.querySelector("label");
  if (label) {
    label.textContent = isDonor ? "Donor group or organization (optional)" : "Organization name";
  }
}

function normalizeVolunteerApplicationType(value) {
  const legacyTypes = {
    Volunteer: "Individual Volunteer",
    NGO: "NGO / Organization"
  };
  const normalized = legacyTypes[value] || value;
  return ["Individual Volunteer", "NGO / Organization", "Donor"].includes(normalized)
    ? normalized
    : "Individual Volunteer";
}

/* --------------------- Volunteer application submit ---------------------- */

async function submitOfferHelp(e) {
  e.preventDefault();

  const msg = document.getElementById("offerHelpMessage");
  const form = document.getElementById("offerHelpForm");
  const submitButton = document.getElementById("offerHelpSubmit");

  if (!authToken) {
    if (msg) {
      msg.className = "alert alert-warning mt-2";
      msg.textContent = "Please log in before registering as a helper.";
      msg.classList.remove("d-none");
    }
    showToast("Login required", "Please log in first.");
    return;
  }

  const payload = {
    helper_type: document.getElementById("helperType").value,
    contact_name: document.getElementById("helperName").value.trim(),
    organization_name: document.getElementById("helperOrganizationName").value.trim(),
    location: document.getElementById("helperLocation").value.trim(),
    skills: document.getElementById("helperSkills").value.trim(),
    availability: document.getElementById("helperAvailability").value,
    experience: document.getElementById("helperExperience").value.trim(),
    motivation: document.getElementById("helperMotivation").value.trim(),
    consent: document.getElementById("helperConsent").checked
  };

  if (
    !payload.helper_type ||
    !payload.contact_name ||
    !payload.location ||
    !payload.skills ||
    !payload.availability ||
    payload.motivation.length < 20 ||
    !payload.consent ||
    (payload.helper_type === "NGO / Organization" && !payload.organization_name)
  ) {
    if (msg) {
      msg.className = "alert alert-warning mt-2";
      msg.textContent = "Please fill in all required fields.";
      msg.classList.remove("d-none");
    }
    return;
  }

  if (form && !form.reportValidity()) return;
  if (msg) msg.classList.add("d-none");
  if (submitButton) submitButton.disabled = true;

  try {
    await fetchAPI("/volunteer/apply", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    if (msg) {
      msg.className = "alert alert-success mt-2";
      msg.textContent = "Application submitted. You can track its status here.";
      msg.classList.remove("d-none");
    }
    showToast(
      "Application submitted",
      "Admin will review your request shortly."
    );

    if (form) form.reset();
    if (document.getElementById("helperName") && currentUser) {
      document.getElementById("helperName").value = currentUser.name || "";
    }
    updateVolunteerOrganizationField();
    await refreshVolunteerStatusBanner();
  } catch (err) {
    console.error("Offer help error:", err);
    if (msg) {
      msg.className = "alert alert-danger mt-2";
      msg.textContent =
        "Failed to register: " + (err.message || "Unknown error");
      msg.classList.remove("d-none");
    }
    showToast("Error", err.message || "Failed to register as helper.");
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

/* ------------------------ Volunteer status banner ------------------------- */

// Shows the "You are an approved volunteer" / pending panel
async function refreshVolunteerStatusBanner() {
  const form = document.getElementById("offerHelpForm");
  const container = form ? form.parentElement : null;
  if (!authToken || !currentUser || !container) return;

  const prevBanner = container.querySelector("#volunteerStatusBanner");
  if (prevBanner) prevBanner.remove();
  form.style.display = "";

  const insertBanner = (html, hideForm = false) => {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = html.trim();
    const node = wrapper.firstElementChild;
    if (!node) return;
    container.insertBefore(node, form);
    form.style.display = hideForm ? "none" : "";
  };

  if (currentUser.role === "Admin") {
    insertBanner(`
      <div id="volunteerStatusBanner" class="card-modern mb-3">
        <h5 class="mb-2"><i class="fas fa-shield-halved me-2"></i>Administrator account</h5>
        <p class="mb-0">Administrator accounts do not need a helper application.</p>
      </div>
    `, true);
    return;
  }

  const userName = escapeHtmlOffer(currentUser.name || "volunteer");
  const role = (currentUser.role || "").toLowerCase();

  if (["volunteer", "worker", "ngo", "donor"].includes(role)) {
    const roleLabel = role === "ngo" ? "organization partner"
      : role === "donor" ? "community donor"
        : "approved volunteer";
    const bannerHtml = `
      <div id="volunteerStatusBanner" class="card-modern mb-3">
        <h5 class="mb-2">
          <i class="fas fa-check-circle text-success me-2"></i>
          Your ${roleLabel} access is active
        </h5>
        <p class="mb-2">
          Thank you, <strong>${userName}</strong>. You do not need to submit another application.
        </p>
        ${role === "volunteer" || role === "worker" ? `
          <ul class="small mb-0">
            <li>Accept tasks from the <strong>Community Jobs</strong> page.</li>
            <li>Respond to requests from the <strong>Offer Help</strong> page or map.</li>
          </ul>` : `
          <p class="small mb-0">Sign out and back in to refresh your account permissions.</p>`}
      </div>
    `;
    insertBanner(bannerHtml, true);
    return;
  }

  try {
    const result = await fetchAPI("/volunteer/my-application");
    const app = result && result.application;
    if (!app || !app.status) {
      if (currentUser.name) {
        document.getElementById("helperName").value = currentUser.name;
      }
      form.style.display = "";
      return;
    }

    const status = (app.status || "").toLowerCase();
    const applicationRole = normalizeVolunteerApplicationType(
      app.desired_role || "Individual Volunteer"
    );
    const submittedAt = app.created_at
      ? new Date(app.created_at).toLocaleString()
      : "";

    if (status === "pending") {
      const bannerHtml = `
        <div id="volunteerStatusBanner" class="card-modern mb-3 volunteer-application-status">
          <h5 class="mb-2">
            <i class="fas fa-hourglass-half text-warning me-2"></i>
            Application under review
          </h5>
          <p class="mb-2">
            Thank you, <strong>${userName}</strong>. Your ${escapeHtmlOffer(applicationRole.toLowerCase())}
            application is safely submitted. We’ll notify you when it’s reviewed.
          </p>
          <div class="volunteer-application-progress" aria-label="Application status">
            <span class="is-complete"><i class="fas fa-check-circle" aria-hidden="true"></i> Submitted</span>
            <span class="is-current"><i class="fas fa-hourglass-half" aria-hidden="true"></i> In review</span>
            <span><i class="far fa-circle" aria-hidden="true"></i> Decision</span>
          </div>
          ${submittedAt ? `<p class="small text-muted mb-0">Submitted: ${escapeHtmlOffer(submittedAt)}</p>` : ""}
        </div>
      `;
      insertBanner(bannerHtml, true);
    } else if (status === "rejected") {
      document.getElementById("helperType").value = applicationRole;
      document.getElementById("helperName").value = app.contact_name || currentUser.name || "";
      document.getElementById("helperOrganizationName").value = app.organization_name || "";
      document.getElementById("helperLocation").value = app.location_text || "";
      document.getElementById("helperSkills").value = app.skills || "";
      document.getElementById("helperAvailability").value = app.availability || "";
      document.getElementById("helperExperience").value = app.experience || "";
      document.getElementById("helperMotivation").value = app.motivation || "";
      updateVolunteerOrganizationField();
      const reason = app.review_note || "";
      const bannerHtml = `
        <div id="volunteerStatusBanner" class="card-modern mb-3 volunteer-application-status">
          <h5 class="mb-2">
            <i class="fas fa-exclamation-circle text-danger me-2"></i>
            Application needs an update
          </h5>
          <p class="mb-2">
            Your previous ${escapeHtmlOffer(applicationRole.toLowerCase())} application was not approved.
            Your answers are restored below so you can update them and apply again.
          </p>
          ${
            reason
              ? `<p class="small mb-0 text-soft"><strong>Review note:</strong> ${escapeHtmlOffer(reason)}</p>`
              : ""
          }
        </div>
      `;
      insertBanner(bannerHtml, false);
    } else if (status === "approved") {
      const bannerHtml = `
        <div id="volunteerStatusBanner" class="card-modern mb-3 volunteer-application-status">
          <h5 class="mb-2">
            <i class="fas fa-check-circle text-success me-2"></i>
            Application approved
          </h5>
          <p class="mb-2">
            Your ${escapeHtmlOffer(applicationRole.toLowerCase())} application is approved.
            Sign out and back in to refresh your account permissions.
          </p>
        </div>
      `;
      insertBanner(bannerHtml, true);
    } else {
      form.style.display = "";
    }
  } catch (err) {
    console.warn("Could not load volunteer application status", err);
    // On error just let the form behave normally
    form.style.display = "";
  }
}

/* ----------------------- NGO onboarding helper --------------------------- */

function openNgoOnboardingModal() {
  const modalEl = document.getElementById("ngoOnboardingModal");
  if (!modalEl || !window.bootstrap) {
    showToast(
      "NGO onboarding",
      "NGOs can create an official account so they can invite their team and coordinate volunteers."
    );
    return;
  }
  const modal =
    bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
  modal.show();
}

/* ------------------------- Load open requests ----------------------------- */

async function loadAvailableHelps() {
  const container = document.getElementById("availableHelpsList");
  if (!container) return;

  // Not logged in
  if (!authToken) {
    container.innerHTML =
      '<div class="text-muted small">Log in and register as a helper to see open requests.</div>';
    return;
  }

  // Logged in but not a Volunteer yet
  if (!currentUser || !["Volunteer", "Worker"].includes(currentUser.role)) {
    container.innerHTML =
      '<div class="text-muted small">Once your volunteer application is approved, you will see requests you can accept here.</div>';
    return;
  }

  container.innerHTML =
    '<div class="text-muted small">Loading open requests...</div>';

  try {
    // GET /api/requests – your backend already returns emergency_request rows
    const data = await fetchAPI("/requests");
    const arr = Array.isArray(data) ? data : data.requests || [];

    // Show only Pending/Open
    const items = arr.filter(
      (r) => (r.status || "").toLowerCase() === "pending" ||
             (r.status || "").toLowerCase() === "open"
    );

    if (!items.length) {
      container.innerHTML =
        '<div class="text-muted small">No open requests needing help right now.</div>';
      return;
    }

    // build HTML with Accept buttons
    const html = items
      .map((r) => {
        const t = r.created_at ? new Date(r.created_at) : null;
        const timeStr = t ? t.toLocaleString() : "";
        const sev = r.urgency_level || r.severity || "—";
        const loc = r.location || r.location_text || "Unknown location";
        const cat = r.category || "Community request";
        const status = r.status || "Pending";
        const distance = Number.isFinite(Number(r.distance_km))
          ? `${Number(r.distance_km).toFixed(1)} km away`
          : "";

        return `
          <div class="border-start ps-3 pb-2 mb-2">
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <strong>${escapeHtmlOffer(cat)}</strong>
                <div class="small text-muted">${escapeHtmlOffer(loc)}</div>
                <div class="small text-muted">
                  Help needed: ${escapeHtmlOffer(sev)}${distance ? ` • ${distance}` : ""}${timeStr ? " • " + escapeHtmlOffer(timeStr) : ""}
                </div>
                <div class="small text-muted">The requester's identity and exact map location stay private until you accept.</div>
              </div>
              <div class="text-end">
                <span class="badge bg-secondary-soft mb-2">${status}</span>
                <button 
                  type="button"
                  class="btn btn-sm btn-outline-light accept-request-btn"
                  data-id="${escapeHtmlOffer(r.id)}">
                  Accept
                </button>
                <button type="button" class="btn btn-link btn-sm text-muted request-report-link"
                        data-report-type="request" data-report-id="${escapeHtmlOffer(r.id)}">Report</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = html;

    // bind click handlers
    container
      .querySelectorAll(".accept-request-btn")
      .forEach((btn) => {
        if (!btn.dataset.bound) {
          btn.addEventListener("click", () =>
            acceptRequest(btn.dataset.id)
          );
          btn.dataset.bound = "1";
        }
      });
    container.querySelectorAll("[data-report-type]").forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.addEventListener("click", () => openSafetyReport(btn.dataset.reportType, btn.dataset.reportId));
      btn.dataset.bound = "1";
    });
  } catch (err) {
    console.error("Available helps error:", err);
    container.innerHTML =
      '<div class="text-muted small">Could not load open requests (API error).</div>';
  }
}

/* --------------------------- Accept a request ----------------------------- */

async function acceptRequest(requestId) {
  if (!requestId) return;
  if (!authToken || !currentUser || !["Volunteer", "Worker"].includes(currentUser.role)) {
    showToast("Not allowed", "Only approved volunteers can accept emergency requests.");
    return;
  }

  try {
    await fetchAPI(`/requests/accept/${encodeURIComponent(requestId)}`, {
      method: "PUT"
    });

    showToast("Request accepted", "The request has been assigned to you.");
    // Reload list so status / button updates
    loadAvailableHelps();
    loadMyCommitments();
    if (typeof loadHomeData === "function") loadHomeData();
  } catch (err) {
    console.error("Accept request error:", err);
    showToast(
      "Error",
      err.message || "Failed to accept this request. Please try again."
    );
  }
}

async function loadMyCommitments() {
  const container = document.getElementById("myVolunteerCommitmentsList");
  const count = document.getElementById("myCommitmentsCount");
  if (!container) return;
  if (!authToken || !currentUser) {
    container.textContent = "Sign in as an approved volunteer to see your accepted requests.";
    if (count) count.textContent = "0";
    return;
  }
  if (!["Volunteer", "Worker"].includes(currentUser.role)) {
    container.textContent = "Approved volunteers will find their active commitments here.";
    if (count) count.textContent = "0";
    return;
  }

  container.textContent = "Loading your commitments…";
  try {
    const data = await fetchAPI("/requests/mine");
    const requests = (data && Array.isArray(data.requests) ? data.requests : [])
      .filter((request) => request.is_helper &&
        ["Assigned", "Awaiting Confirmation"].includes(request.status));
    if (count) count.textContent = String(requests.length);
    container.replaceChildren();
    if (!requests.length) {
      container.textContent = "No active commitments. Accepted requests will stay here until they’re resolved.";
      return;
    }

    requests.forEach((request) => {
      const card = document.createElement("article");
      card.className = "commitment-item";
      const header = document.createElement("div");
      header.className = "d-flex justify-content-between align-items-start gap-2";
      const title = document.createElement("strong");
      title.textContent = request.category || "Help request";
      const status = document.createElement("span");
      status.className = "request-status-pill";
      status.textContent = request.status;
      header.append(title, status);
      card.appendChild(header);

      const location = document.createElement("p");
      location.className = "small text-muted mb-2";
      location.textContent = request.location || "Location shared privately";
      card.appendChild(location);

      const safePhone = request.contact_number
        ? String(request.contact_number).replace(/[^\d+().\-\s]/g, "")
        : "";
      if (safePhone) {
        const contact = document.createElement("a");
        contact.className = "small d-block mb-2";
        contact.href = `tel:${safePhone}`;
        contact.textContent = "Call requester (shared with you)";
        card.appendChild(contact);
      }

      const actions = document.createElement("div");
      actions.className = "request-timeline-actions";
      if (request.status === "Assigned") {
        const done = document.createElement("button");
        done.type = "button";
        done.className = "btn btn-accent btn-sm";
        done.textContent = "Mark help complete";
        done.addEventListener("click", () => updateCommitmentStatus(request.id, "complete", done));
        actions.appendChild(done);
      } else {
        const confirmation = document.createElement("span");
        confirmation.className = "small text-muted";
        confirmation.textContent = "Waiting for the requester to confirm the outcome.";
        actions.appendChild(confirmation);
      }
      if (request.chat_id && window.chatModule) {
        const chat = document.createElement("button");
        chat.type = "button";
        chat.className = "btn btn-outline-light btn-sm";
        chat.innerHTML = '<i class="fas fa-comment-dots me-1"></i>Message requester';
        chat.addEventListener("click", () => window.chatModule.open(request.chat_id, `Request ${request.id}`));
        actions.appendChild(chat);
      }
      card.appendChild(actions);
      container.appendChild(card);
    });
  } catch (err) {
    console.error("Load volunteer commitments error:", err);
    container.textContent = "Could not load your commitments. Please try again.";
  }
}

async function updateCommitmentStatus(requestId, action, button) {
  if (button) button.disabled = true;
  try {
    await fetchAPI(`/requests/${encodeURIComponent(requestId)}/status`, {
      method: "PUT",
      body: JSON.stringify({ action })
    });
    showToast("Marked complete", "The requester has been asked to confirm the outcome.");
    loadMyCommitments();
    if (typeof loadRequestTimeline === "function") loadRequestTimeline();
  } catch (err) {
    console.error("Update volunteer commitment error:", err);
    showToast("Could not update", err.message || "Please try again.");
    if (button) button.disabled = false;
  }
}

function escapeHtmlOffer(value) {
  if (value == null) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
