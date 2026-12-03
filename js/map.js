// map.js – Live Map with Google Maps integration + resource focus support
// Requires a Google Maps browser key in GOOGLE_MAPS_API_KEY on the server.

let unityMap = null;
let unityMapMarkers = []; // { marker, type, data }
let unityMapBounds = null;

// Load Google Maps script once, reuse for future
function ensureGoogleMapsLoaded() {
  if (window.google && window.google.maps) {
    return Promise.resolve();
  }
  if (window._unityGoogleMapsLoading) {
    return window._unityGoogleMapsLoading;
  }

  window._unityGoogleMapsLoading = new Promise((resolve, reject) => {
    fetchAPI('/config/maps')
      .then((config) => {
        if (!config || !config.mapsApiKey) {
          throw new Error('Google Maps is not configured. Add GOOGLE_MAPS_API_KEY to the server environment.');
        }
        const script = document.createElement('script');
        const query = new URLSearchParams({
          key: config.mapsApiKey,
          libraries: 'places'
        });
        script.src = `https://maps.googleapis.com/maps/api/js?${query.toString()}`;
        script.async = true;
        script.defer = true;
        script.onload = () => {
          if (window.google && window.google.maps) {
            resolve();
          } else {
            reject(new Error('Google Maps loaded but google.maps is missing.'));
          }
        };
        script.onerror = () => reject(new Error('Failed to load Google Maps script.'));
        document.head.appendChild(script);
      })
      .catch((err) => {
        window._unityGoogleMapsLoading = null;
        reject(err);
      });
  });

  return window._unityGoogleMapsLoading;
}

async function loadMapPage() {
  const container = document.getElementById('liveMap') || document.getElementById('map');
  if (!container) {
    console.warn('No map container found. Add <div id="liveMap"></div> inside the Map page.');
    return;
  }

  container.innerHTML = ''; // Clear any previous fallback text

  try {
    await ensureGoogleMapsLoaded();

    if (!unityMap) {
      // Default center: Dhaka (you can change if needed)
      const center = { lat: 23.8103, lng: 90.4125 };

      unityMap = new google.maps.Map(container, {
        center,
        zoom: 11,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        gestureHandling: 'greedy'
      });
    } else {
      google.maps.event.trigger(unityMap, 'resize');
    }

    await reloadMapMarkers();
  } catch (err) {
    console.error('Map init error:', err);
    container.textContent = `Map unavailable. ${err.message}`;
  }
}

async function reloadMapMarkers() {
  if (!unityMap) return;

  clearMapMarkers();
  unityMapBounds = new google.maps.LatLngBounds();

  let data;
  try {
    data = await fetchAPI('/map/data');
  } catch (err) {
    console.error('Failed to fetch map data', err);
    return;
  }

  const requests = Array.isArray(data.requests) ? data.requests : [];
  const resources = Array.isArray(data.resources) ? data.resources : [];
  const volunteers = Array.isArray(data.volunteers) ? data.volunteers : [];

  // 1) Emergency requests (E)
  requests.forEach((r) => {
    if (r.lat == null || r.lng == null) return;
    const pos = { lat: Number(r.lat), lng: Number(r.lng) };

    const marker = new google.maps.Marker({
      position: pos,
      map: unityMap,
      label: {
        text: 'E',
        color: '#ffffff',
        fontSize: '12px',
        fontWeight: 'bold'
      },
      title: r.category || 'Emergency'
    });

    const info = new google.maps.InfoWindow({
      content: `
        <div style="max-width:240px">
          <strong>${escapeHtml(r.category || 'Emergency')}</strong><br/>
          <small>${escapeHtml(r.location || '')}</small><br/>
          <small>Status: ${escapeHtml(r.status || '')} | Severity: ${escapeHtml(
        r.urgency_level || ''
      )}</small>
          <p style="margin-top:4px">${escapeHtml(r.description || '')}</p>
        </div>
      `
    });

    marker.addListener('click', () => {
      info.open(unityMap, marker);
    });

    unityMapMarkers.push({ marker, type: 'request', data: r });
    unityMapBounds.extend(pos);
  });

  // 2) Resources (R)
  resources.forEach((res) => {
    if (res.lat == null || res.lng == null) return;
    const pos = { lat: Number(res.lat), lng: Number(res.lng) };

    const marker = new google.maps.Marker({
      position: pos,
      map: unityMap,
      label: {
        text: 'R',
        color: '#ffffff',
        fontSize: '12px',
        fontWeight: 'bold'
      },
      title: res.name || 'Resource'
    });

    const info = new google.maps.InfoWindow({
      content: `
        <div style="max-width:240px">
          <strong>${escapeHtml(res.name || 'Resource')}</strong><br/>
          <small>Type: ${escapeHtml(res.type || '')}</small><br/>
          <small>${escapeHtml(res.address || '')}</small><br/>
          <small>Hotline: ${escapeHtml(res.hotline || '')}</small>
        </div>
      `
    });

    marker.addListener('click', () => {
      info.open(unityMap, marker);
    });

    unityMapMarkers.push({ marker, type: 'resource', data: res, info });
    unityMapBounds.extend(pos);
  });

  // 3) Volunteers (V)
  volunteers.forEach((v) => {
    if (v.lat == null || v.lng == null) return;
    const pos = { lat: Number(v.lat), lng: Number(v.lng) };

    const marker = new google.maps.Marker({
      position: pos,
      map: unityMap,
      label: {
        text: 'V',
        color: '#ffffff',
        fontSize: '12px',
        fontWeight: 'bold'
      },
      title: v.name || 'Volunteer'
    });

    const info = new google.maps.InfoWindow({
      content: `
        <div style="max-width:240px">
          <strong>${escapeHtml(v.name || 'Volunteer')}</strong><br/>
          <small>Role: ${escapeHtml(v.role || '')}</small>
        </div>
      `
    });

    marker.addListener('click', () => {
      info.open(unityMap, marker);
    });

    unityMapMarkers.push({ marker, type: 'volunteer', data: v, info });
    unityMapBounds.extend(pos);
  });

  // Fit bounds if we added at least one marker
  if (!unityMapBounds.isEmpty()) {
    unityMap.fitBounds(unityMapBounds);
  }

  // If resources.js asked us to focus a specific target
  focusOnTargetIfAny();
}

function clearMapMarkers() {
  unityMapMarkers.forEach((m) => m.marker.setMap(null));
  unityMapMarkers = [];
}

// Try to focus on window._unityMapTarget if set by resources.js
function focusOnTargetIfAny() {
  const target = window._unityMapTarget;
  if (!target || !unityMap) return;

  // Consume it so it only happens once
  delete window._unityMapTarget;

  const targetLat = Number(target.lat);
  const targetLng = Number(target.lng);
  const title = target.title || 'Location';

  if (isNaN(targetLat) || isNaN(targetLng)) return;

  // Find the nearest marker (especially resource markers)
  let nearest = null;
  let bestDist = Infinity;

  unityMapMarkers.forEach((entry) => {
    const pos = entry.marker.getPosition();
    if (!pos) return;
    const dLat = pos.lat() - targetLat;
    const dLng = pos.lng() - targetLng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDist) {
      bestDist = distSq;
      nearest = entry;
    }
  });

  const center = { lat: targetLat, lng: targetLng };
  unityMap.setCenter(center);
  unityMap.setZoom(15);

  if (nearest) {
    // Open existing InfoWindow if present, else create one
    if (nearest.info) {
      nearest.info.open(unityMap, nearest.marker);
    } else {
      const info = new google.maps.InfoWindow({
        content: `<div style="max-width:240px"><strong>${escapeHtml(
          nearest.marker.getTitle() || title
        )}</strong></div>`
      });
      info.open(unityMap, nearest.marker);
      nearest.info = info;
    }
  } else {
    // If no marker exists at that location, create a temporary marker
    const marker = new google.maps.Marker({
      position: center,
      map: unityMap,
      label: {
        text: 'R',
        color: '#ffffff',
        fontSize: '12px',
        fontWeight: 'bold'
      },
      title: title
    });
    const info = new google.maps.InfoWindow({
      content: `<div style="max-width:240px"><strong>${escapeHtml(title)}</strong></div>`
    });
    marker.addListener('click', () => info.open(unityMap, marker));
    info.open(unityMap, marker);
    unityMapMarkers.push({ marker, type: 'target', data: { title }, info });
  }
}

// Simple HTML escaping to avoid injecting raw strings into InfoWindow
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
