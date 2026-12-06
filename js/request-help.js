// js/request-help.js – Request Help page with GPS, Google Maps picker & timeline

let reqLocationAutocompleteInitialized = false;
let reqLocationAutocomplete = null;
let reqLocationPickerMap = null;
let reqLocationPickerMarker = null;
let reqGeoCoder = null;

/* ---------- Google Maps loader (reuses global if present) ---------- */
function requestEnsureGoogleMapsLoaded() {
    if (typeof ensureGoogleMapsLoaded === 'function') {
        return ensureGoogleMapsLoaded();
    }
    return Promise.reject(new Error('Map features are not available on this page.'));
}

/* ---------- Init when navigating to Request Help ---------- */

function loadRequestHelpPage() {
    const form = document.getElementById('requestHelpForm');

    if (form && !form.dataset.bound) {
        form.addEventListener('submit', submitEmergencyRequest);
        form.dataset.bound = '1';
    }

    const shareResolvedWork = document.getElementById('shareResolvedWork');
    if (shareResolvedWork && !shareResolvedWork.dataset.bound) {
        shareResolvedWork.addEventListener('change', updateRequestPreviousWorkSummary);
        shareResolvedWork.dataset.bound = '1';
    }
    updateRequestPreviousWorkSummary();

    const contactsBtn = document.getElementById('viewEmergencyContactsBtn');
    if (contactsBtn && !contactsBtn.dataset.bound) {
        contactsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openEmergencyContactsModal();
        });
        contactsBtn.dataset.bound = '1';
    }

    const useMyLocBtn = document.getElementById('useMyLocationBtn');
    if (useMyLocBtn && !useMyLocBtn.dataset.bound) {
        useMyLocBtn.addEventListener('click', handleUseMyLocation);
        useMyLocBtn.dataset.bound = '1';
    }

    const pickOnMapBtn = document.getElementById('pickOnMapBtn');
    if (pickOnMapBtn && !pickOnMapBtn.dataset.bound) {
        pickOnMapBtn.addEventListener('click', openLocationPickerModal);
        pickOnMapBtn.dataset.bound = '1';
    }

    const msg = document.getElementById('requestMessage');
    if (msg) {
        msg.classList.add('d-none');
        msg.textContent = '';
    }

    const urgencySelect = document.getElementById('emergencySeverity');
    const dangerNotice = document.getElementById('immediateDangerNotice');
    if (urgencySelect && dangerNotice && !urgencySelect.dataset.boundDangerNotice) {
        urgencySelect.addEventListener('change', () => {
            dangerNotice.classList.toggle('d-none', urgencySelect.value !== 'Critical');
        });
        urgencySelect.dataset.boundDangerNotice = '1';
    }

    initLocationAutocomplete();
    loadRequestTimeline();
}

function updateRequestPreviousWorkSummary() {
    const shareToggle = document.getElementById('shareResolvedWork');
    const summaryField = document.getElementById('resolvedWorkSummaryField');
    const summaryInput = document.getElementById('resolvedWorkSummary');
    if (!shareToggle || !summaryField || !summaryInput) return;
    summaryField.classList.toggle('d-none', !shareToggle.checked);
    summaryInput.required = shareToggle.checked;
    if (!shareToggle.checked) summaryInput.value = '';
}

/* ---------- Submit emergency request ---------- */

async function submitEmergencyRequest(e) {
    e.preventDefault();

    const msg = document.getElementById('requestMessage');

    if (!authToken) {
        msg.className = 'alert alert-warning mt-2';
        msg.textContent = 'Please log in to submit a request.';
        msg.classList.remove('d-none');
        return;
    }

    msg.classList.add('d-none');

    try {
        const category = document.getElementById('emergencyType').value;
        const urgency = document.getElementById('emergencySeverity').value;
        const location = document.getElementById('emergencyLocation').value;
        const description = document.getElementById('emergencyDescription').value;
        const people = document.getElementById('peopleAffected').value || 0;
        const phone = document.getElementById('emergencyPhone').value;
        const shareContact = document.getElementById('shareRequestContact').checked;
        const shareResolvedWork = document.getElementById('shareResolvedWork').checked;
        const previousWorkSummary = document.getElementById('resolvedWorkSummary').value.trim();

        const latVal = document.getElementById('emergencyLat').value;
        const lngVal = document.getElementById('emergencyLng').value;

        const files = document.getElementById('emergencyFiles').files;

        const formData = new FormData();
        formData.append('category', category);
        formData.append('urgency_level', urgency);
        formData.append('location', location);
        formData.append('description', description);
        formData.append('people_affected', people);
        formData.append('contact_number', phone);
        formData.append('share_contact', String(shareContact));
        formData.append('show_in_previous_works', String(shareResolvedWork));
        formData.append('previous_work_summary', previousWorkSummary);

        if (latVal && lngVal) {
            formData.append('lat', latVal);
            formData.append('lng', lngVal);
        }

        if (files.length > 0) {
            formData.append('image', files[0]);
        }

        const result = await fetchAPI('/requests', {
            method: 'POST',
            body: formData
        });

        const id = result?.reqId || result?.id || 'N/A';

        msg.className = 'alert alert-success mt-2';
        msg.textContent = 'Your request is on the community board. Case ID: ' + id;
        msg.classList.remove('d-none');

        showToast('Request shared', 'You can follow updates and manage this request below.');

        document.getElementById('requestHelpForm').reset();
        updateRequestPreviousWorkSummary();
        document.getElementById('emergencyLat').value = '';
        document.getElementById('emergencyLng').value = '';

        // refresh timeline with new case
        loadRequestTimeline();
    } catch (err) {
        console.error(err);
        msg.className = 'alert alert-danger mt-2';
        msg.textContent = 'Error submitting request: ' + (err.message || 'Unknown error');
        msg.classList.remove('d-none');
        showToast('Error', err.message || 'Failed to submit emergency request.');
    }
}

/* ---------- Auto-detect GPS location ---------- */

async function handleUseMyLocation(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('emergencyLocation');
    const latEl = document.getElementById('emergencyLat');
    const lngEl = document.getElementById('emergencyLng');
    const msg = document.getElementById('requestMessage');

    if (!navigator.geolocation) {
        msg.className = 'alert alert-warning mt-2';
        msg.textContent = 'Geolocation is not supported by this browser.';
        msg.classList.remove('d-none');
        return;
    }

    msg.classList.add('d-none');

    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            if (latEl) latEl.value = lat;
            if (lngEl) lngEl.value = lng;

            try {
                await initLocationAutocomplete(); // also sets reqGeoCoder
                if (reqGeoCoder) {
                    reqGeoCoder.geocode({ location: { lat, lng } }, (results, status) => {
                        if (status === 'OK' && results && results[0] && input) {
                            input.value = results[0].formatted_address;
                        }
                    });
                }
            } catch (err) {
                console.warn('Reverse geocode failed', err);
            }

            showToast('Location detected', 'Your current GPS location has been filled in.');
        },
        (err) => {
            console.warn('Geolocation error', err);
            msg.className = 'alert alert-warning mt-2';
            msg.textContent = 'Could not get GPS location: ' + err.message;
            msg.classList.remove('d-none');
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

/* ---------- Google Places Autocomplete on the address field ---------- */

async function initLocationAutocomplete() {
    if (reqLocationAutocompleteInitialized) return;

    await requestEnsureGoogleMapsLoaded();

    const input = document.getElementById('emergencyLocation');
    if (!input) return;

    reqLocationAutocomplete = new google.maps.places.Autocomplete(input, {
        componentRestrictions: { country: 'bd' } // Bangladesh; change if needed
    });

    reqLocationAutocomplete.addListener('place_changed', () => {
        const place = reqLocationAutocomplete.getPlace();
        if (!place || !place.geometry || !place.geometry.location) return;

        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();

        const latEl = document.getElementById('emergencyLat');
        const lngEl = document.getElementById('emergencyLng');

        if (latEl) latEl.value = lat;
        if (lngEl) lngEl.value = lng;
    });

    reqGeoCoder = new google.maps.Geocoder();
    reqLocationAutocompleteInitialized = true;
}

/* ---------- Map-based location picker ---------- */

async function openLocationPickerModal(e) {
    if (e) e.preventDefault();

    await requestEnsureGoogleMapsLoaded();

    const modalEl = document.getElementById('locationPickerModal');
    const mapEl = document.getElementById('locationPickerMap');
    if (!modalEl || !mapEl) return;

    const latEl = document.getElementById('emergencyLat');
    const lngEl = document.getElementById('emergencyLng');

    let center = { lat: 23.8103, lng: 90.4125 }; // Dhaka default
    if (latEl && lngEl && latEl.value && lngEl.value) {
        center = { lat: Number(latEl.value), lng: Number(lngEl.value) };
    }

    if (!reqLocationPickerMap) {
        reqLocationPickerMap = new google.maps.Map(mapEl, {
            center,
            zoom: 14,
            streetViewControl: false,
            mapTypeControl: false
        });

        reqLocationPickerMap.addListener('click', (ev) => {
            setPickerMarker(ev.latLng);
        });
    } else {
        google.maps.event.trigger(reqLocationPickerMap, 'resize');
        reqLocationPickerMap.setCenter(center);
    }

    setPickerMarker(new google.maps.LatLng(center.lat, center.lng));

    const confirmBtn = document.getElementById('locationPickerConfirmBtn');
    if (confirmBtn && !confirmBtn.dataset.bound) {
        confirmBtn.addEventListener('click', async () => {
            if (!reqLocationPickerMarker) return;
            const pos = reqLocationPickerMarker.getPosition();
            const lat = pos.lat();
            const lng = pos.lng();
            if (latEl) latEl.value = lat;
            if (lngEl) lngEl.value = lng;

            const input = document.getElementById('emergencyLocation');
            try {
                await initLocationAutocomplete();
                if (reqGeoCoder && input) {
                    reqGeoCoder.geocode({ location: { lat, lng } }, (results, status) => {
                        if (status === 'OK' && results && results[0]) {
                            input.value = results[0].formatted_address;
                        }
                    });
                }
            } catch (err) {
                console.warn('Reverse geocode from picker failed', err);
            }

            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        });
        confirmBtn.dataset.bound = '1';
    }

    const modal = new bootstrap.Modal(modalEl);
    modal.show();
}

function setPickerMarker(latLng) {
    if (!reqLocationPickerMap) return;
    if (!reqLocationPickerMarker) {
        reqLocationPickerMarker = new google.maps.Marker({
            position: latLng,
            map: reqLocationPickerMap,
            draggable: true
        });
        reqLocationPickerMarker.addListener('dragend', (ev) => {
            setPickerMarker(ev.latLng);
        });
    } else {
        reqLocationPickerMarker.setPosition(latLng);
    }
}

/* ---------- Emergency contacts (same as before) ---------- */

function openEmergencyContactsModal() {
    const list = document.getElementById('emergencyContactsList');
    if (!list) return;

    list.innerHTML = '';

    const contacts = [
        { name: 'National Emergency Service', number: '999', desc: 'Police, Fire, Ambulance' },
        { name: 'Fire Service & Civil Defence', number: '16163', desc: 'Fire emergencies' },
        { name: 'Women & Children Helpline', number: '109', desc: 'Protection & support' },
        { name: 'Health Hotline', number: '16263', desc: 'Medical guidance' }
    ];

    contacts.forEach((c) => {
        const li = document.createElement('li');
        li.className = 'list-group-item d-flex justify-content-between align-items-center';

        const info = document.createElement('div');
        info.innerHTML = `<strong>${c.name}</strong><br><small class="text-muted">${c.desc}</small>`;

        const btn = document.createElement('button');
        btn.className = 'btn btn-outline-primary btn-sm';
        btn.innerHTML = `<i class="fas fa-phone me-1"></i>${c.number}`;
        btn.addEventListener('click', () => {
            window.location.href = 'tel:' + c.number;
        });

        li.appendChild(info);
        li.appendChild(btn);
        list.appendChild(li);
    });

    const modalEl = document.getElementById('emergencyContactsModal');
    if (modalEl && window.bootstrap) {
        const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modal.show();
    }
}

/* ---------- Request timeline UI ---------- */

async function loadRequestTimeline() {
    const container = document.getElementById('requestTimeline');
    if (!container) return;

    if (!authToken) {
        container.innerHTML =
            '<div class="text-muted small">Log in to see your previous requests.</div>';
        return;
    }

    container.innerHTML = '<div class="text-muted small">Loading...</div>';

    try {
        const data = await fetchAPI('/requests/mine');
        const arr = (data && Array.isArray(data.requests) ? data.requests : [])
            .filter((request) => request.is_owner);

        if (!arr.length) {
            container.innerHTML =
                '<div class="text-muted small">No previous requests yet.</div>';
            return;
        }

        const items = arr
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .slice(0, 8);
        const histories = await Promise.all(items.map((request) =>
            fetchAPI(`/requests/${encodeURIComponent(request.id)}/updates`)
                .then((result) => result && Array.isArray(result.updates) ? result.updates : [])
                .catch((err) => {
                    console.error('Request update history error:', err);
                    return [];
                })
        ));

        container.replaceChildren(...items.map((request, index) => renderRequestTimelineCard(request, histories[index])));
    } catch (err) {
        console.error('Timeline error', err);
        container.innerHTML =
            '<div class="text-muted small">Failed to load previous requests.</div>';
    }

    function renderRequestTimelineCard(request, updates) {
        const card = document.createElement('article');
        card.className = 'request-timeline-card';

        const heading = document.createElement('div');
        heading.className = 'request-timeline-heading';
        const title = document.createElement('strong');
        title.textContent = request.category || 'Help request';
        const status = document.createElement('span');
        status.className = `request-status-pill status-${(request.status || 'Pending').toLowerCase().replace(/\s+/g, '-')}`;
        status.textContent = request.status || 'Pending';
        heading.append(title, status);
        card.appendChild(heading);

        const detail = document.createElement('p');
        detail.className = 'small text-muted mb-2';
        detail.textContent = `${request.location || 'Location shared privately'} · ${request.urgency_level || 'Timing not specified'}`;
        card.appendChild(detail);

        const timeline = document.createElement('ol');
        timeline.className = 'request-update-list';
        updates.forEach((update) => {
            const entry = document.createElement('li');
            const eventText = document.createElement('span');
            eventText.textContent = update.status || 'Update';
            const eventTime = document.createElement('time');
            eventTime.textContent = update.created_at ? new Date(update.created_at).toLocaleString() : '';
            entry.append(eventText, eventTime);
            if (update.note) {
                const note = document.createElement('small');
                note.textContent = update.note;
                entry.appendChild(note);
            }
            timeline.appendChild(entry);
        });
        card.appendChild(timeline);

        const actions = document.createElement('div');
        actions.className = 'request-timeline-actions';
        if (request.status === 'Pending') {
            actions.appendChild(createRequestAction('Cancel request', 'cancel', request.id, 'btn-outline-light'));
        }
        if (request.status === 'Awaiting Confirmation') {
            actions.appendChild(createRequestAction('Confirm resolved', 'resolve', request.id, 'btn-accent'));
        }
        if (request.chat_id && window.chatModule) {
            const chatButton = document.createElement('button');
            chatButton.type = 'button';
            chatButton.className = 'btn btn-outline-light btn-sm';
            chatButton.innerHTML = '<i class="fas fa-comment-dots me-1"></i>Message helper';
            chatButton.addEventListener('click', () => {
                window.chatModule.open(request.chat_id, `Request ${request.id}`);
            });
            actions.appendChild(chatButton);
        }
        if (actions.childElementCount) card.appendChild(actions);
        return card;
    }

    function createRequestAction(label, action, requestId, buttonClass) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `btn ${buttonClass} btn-sm`;
        button.textContent = label;
        button.addEventListener('click', async () => {
            if (action === 'cancel' && !confirm('Cancel this open help request?')) return;
            if (action === 'resolve' && !confirm('Confirm that the help you needed has been provided?')) return;
            button.disabled = true;
            try {
                await fetchAPI(`/requests/${encodeURIComponent(requestId)}/status`, {
                    method: 'PUT',
                    body: JSON.stringify({ action })
                });
                showToast('Request updated', action === 'resolve' ? 'Thank you for confirming the outcome.' : 'Your request was cancelled.');
                loadRequestTimeline();
                if (typeof loadHomeData === 'function') loadHomeData();
            } catch (err) {
                console.error('Request status action failed:', err);
                showToast('Could not update request', err.message || 'Please try again.');
                button.disabled = false;
            }
        });
        return button;
    }
}
