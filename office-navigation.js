/*
 * LORHAN OFFICE NAVIGATION
 * 1) Fill in SUPABASE_URL, SUPABASE_ANON_KEY and GOOGLE_MAPS_API_KEY in index.html.
 * 2) Match the employee table/column names below to your existing Supabase schema.
 * 3) Never put a Supabase service_role key in browser code.
 */

const APP_CONFIG = {
  supabaseUrl: "https://spugcjfgyhrxkdtefjdn.supabase.co",
  supabaseAnonKey: "sb_publishable_Ed2Ka1kGLbyjizQlfUyitw_TtXwGRpZ",
  googleMapsApiKey: "YOUR_GOOGLE_MAPS_API_KEY",


  // Change these names to match your existing Employee Master table.
  employeeTable: "employee_master",
  employeeIdColumn: "employee_id",
  activeColumn: "is_active",       // Set to null if your table has no active flag.
  activeValue: true,               // Use true, "Y", or "ACTIVE" to match your data.

  // Optional journey log table. Leave null until you create/configure it.
  journeyTable: null,              // Example: "office_journey_logs"
  journeyColumns: {
    employeeId: "employee_id",
    startedAt: "started_at",
    arrivedAt: "arrived_at",
    durationSeconds: "duration_seconds",
    distanceMeters: "distance_meters",
    estimatedDurationSeconds: "estimated_duration_seconds"
  },

  officeAddress: "Lorhan IT Services Private Limited, Western Aqua, Ground Floor - Office 2, Plot No. 1, 2, 3 & 4/Part, Survey No. 08, Kondapur Village, Serilingampally Mandal, Hyderabad, Ranga Reddy District, Telangana 500084, India",
  officeLocation: { lat: 17.4658, lng: 78.3568 }, // Approximate map centre only; geocoding resolves the address.
  arrivalRadiusMeters: 120,
  locationRefreshMs: 15000
};

let supabaseClient = null;
let map = null;
let officeMarker = null;
let routePolylines = [];
let officePosition = null;
let employee = null;
let currentPosition = null;
let currentRoute = null;
let journeyStartedAt = null;
let journeyTimer = null;
let locationWatchId = null;
let activeJourneyLogId = null;

const $ = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", () => {
  $("year").textContent = new Date().getFullYear();
  $("employeeForm").addEventListener("submit", verifyEmployee);
  $("startBtn").addEventListener("click", startJourney);
  $("recalculateBtn").addEventListener("click", calculateRoute);
  $("arrivedBtn").addEventListener("click", completeJourney);
  initializeSupabase();
  loadGoogleMaps();
});

function loadGoogleMaps() {
  if (APP_CONFIG.googleMapsApiKey === "YOUR_GOOGLE_MAPS_API_KEY") {
    $("mapStatus").textContent = "MAP API KEY REQUIRED";
    $("locationMessage").textContent = "Add your Google Maps API key in office-navigation.js to load the map.";
    return;
  }
  window.initLorhanMap = initLorhanMap;
  const script = document.createElement("script");
  script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(APP_CONFIG.googleMapsApiKey)}&v=weekly&loading=async&callback=initLorhanMap`;
  script.async = true;
  script.onerror = () => {
    $("mapStatus").textContent = "MAP LOAD FAILED";
    $("locationMessage").textContent = "Google Maps failed to load. Check your API key, API restrictions and billing.";
  };
  document.head.appendChild(script);
}

function initializeSupabase() {
  const configured = APP_CONFIG.supabaseUrl.startsWith("https://") &&
    APP_CONFIG.supabaseAnonKey !== "YOUR_SUPABASE_ANON_KEY";

  if (!configured || !window.supabase?.createClient) {
    setVerifyMessage("Add your Supabase project URL and anon key in office-navigation.js.", false);
    return;
  }

  supabaseClient = window.supabase.createClient(
    APP_CONFIG.supabaseUrl,
    APP_CONFIG.supabaseAnonKey
  );
}

window.initLorhanMap = async function () {
  try {
    const { Map, Geocoder } = await google.maps.importLibrary("maps");
    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");

    map = new Map($("map"), {
      center: APP_CONFIG.officeLocation,
      zoom: 15,
      mapId: "DEMO_MAP_ID",
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      clickableIcons: false
    });

    const geocoder = new Geocoder();
    const result = await geocoder.geocode({ address: APP_CONFIG.officeAddress });
    if (!result.results?.length) throw new Error("Google Maps could not find the office address.");

    officePosition = result.results[0].geometry.location;
    map.setCenter(officePosition);
    officeMarker = new AdvancedMarkerElement({
      map,
      position: officePosition,
      title: "Lorhan IT Services Private Limited"
    });
    $("mapStatus").innerHTML = "<span></span> OFFICE PIN READY";
    $("locationMessage").textContent = "Verify your employee ID, then allow location access to calculate your route.";
  } catch (error) {
    console.error("Google Maps initialization:", error);
    $("mapStatus").textContent = "MAP ERROR";
    $("locationMessage").textContent = "Google Maps could not load the office location. Check your API key, enabled APIs and billing.";
  }
};

async function verifyEmployee(event) {
  event.preventDefault();
  const employeeId = $("employeeId").value.trim();
  if (!employeeId) return;

  if (!supabaseClient) {
    setVerifyMessage("Supabase is not configured. Add your project URL and anon key first.", false);
    return;
  }

  setBusy($("verifyBtn"), true, "Verifying...");
  setVerifyMessage("");

  try {
    let query = supabaseClient
      .from(APP_CONFIG.employeeTable)
      .select(APP_CONFIG.activeColumn
        ? `${APP_CONFIG.employeeIdColumn},${APP_CONFIG.activeColumn}`
        : APP_CONFIG.employeeIdColumn)
      .eq(APP_CONFIG.employeeIdColumn, employeeId)
      .limit(1);

    const { data, error } = await query;
    if (error) throw error;
    if (!data?.length) {
      employee = null;
      $("startBtn").disabled = true;
      $("recalculateBtn").disabled = true;
      setVerifyMessage("Employee ID was not found. Please check the ID or contact your administrator.", false);
      return;
    }

    const row = data[0];
    if (APP_CONFIG.activeColumn && row[APP_CONFIG.activeColumn] !== APP_CONFIG.activeValue) {
      employee = null;
      setVerifyMessage("This employee account is inactive. Please contact your administrator.", false);
      return;
    }

    employee = { id: row[APP_CONFIG.employeeIdColumn] };
    setVerifyMessage(`Employee ${employee.id} verified successfully.`, true);
    $("locationMessage").textContent = "Now allow location access to calculate your route to the office.";
    $("recalculateBtn").disabled = false;
    await getCurrentLocationAndRoute();
  } catch (error) {
    console.error("Employee verification:", error);
    setVerifyMessage(error.message || "Unable to verify employee. Check your Supabase table and Row Level Security (RLS) permissions.", false);
  } finally {
    setBusy($("verifyBtn"), false, "Verify employee");
  }
}

function getCurrentLocationAndRoute() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      $("locationMessage").textContent = "Your browser does not support location services.";
      resolve(false);
      return;
    }

    $("locationMessage").textContent = "Requesting your current location. Please allow location access.";
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        currentPosition = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        try {
          await calculateRoute();
          resolve(true);
        } catch (_) {
          resolve(false);
        }
      },
      (error) => {
        const messages = {
          1: "Location permission was denied. Enable location access in your browser to calculate directions.",
          2: "Your current location is unavailable. Please try again in an area with GPS/network coverage.",
          3: "Location request timed out. Please try again."
        };
        $("locationMessage").textContent = messages[error.code] || "Unable to access your location.";
        resolve(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }
    );
  });
}

async function calculateRoute() {
  if (!employee) {
    $("locationMessage").textContent = "Verify your employee ID first.";
    return;
  }
  if (!officePosition) {
    $("locationMessage").textContent = "The office map is not ready. Check Google Maps configuration.";
    return;
  }
  if (!currentPosition) {
    await getCurrentLocationOnly();
    if (!currentPosition) return;
  }

  $("locationMessage").textContent = "Calculating the best driving route...";
  $("startBtn").disabled = true;

  try {
    const { Route } = await google.maps.importLibrary("routes");
    const { routes } = await Route.computeRoutes({
      origin: currentPosition,
      destination: officePosition,
      travelMode: "DRIVING",
      routingPreference: "TRAFFIC_AWARE",
      fields: ["path", "durationMillis", "distanceMeters", "viewport"]
    });

    if (!routes?.length) throw new Error("No driving route was found for your current location.");

    currentRoute = routes[0];
    clearRouteLines();
    routePolylines = currentRoute.createPolylines();
    routePolylines.forEach(polyline => polyline.setMap(map));

    if (currentRoute.viewport) map.fitBounds(currentRoute.viewport, 55);

    const durationMs = currentRoute.durationMillis;
    const distanceMeters = currentRoute.distanceMeters;
    $("etaValue").textContent = formatDuration(durationMs / 1000);
    $("distanceValue").textContent = formatDistance(distanceMeters);
    $("arrivalValue").textContent = formatClock(new Date(Date.now() + durationMs));
    $("locationMessage").textContent = "Route calculated. Select Start Journey when you are ready.";
    $("startBtn").disabled = false;
    $("recalculateBtn").disabled = false;
    $("mapStatus").innerHTML = "<span></span> ROUTE READY";
    updateGoogleMapsLink();
  } catch (error) {
    console.error("Route calculation:", error);
    $("locationMessage").textContent = error.message || "Unable to calculate the route. Check your Google Routes API setup.";
    $("startBtn").disabled = true;
  }
}

function getCurrentLocationOnly() {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      p => {
        currentPosition = { lat: p.coords.latitude, lng: p.coords.longitude };
        resolve(true);
      },
      () => {
        $("locationMessage").textContent = "Location permission is required. Please enable it and try again.";
        resolve(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }
    );
  });
}

function startJourney() {
  if (!employee || !currentRoute || journeyStartedAt) return;

  journeyStartedAt = new Date();
  $("trackingPanel").hidden = false;
  $("arrivalCard").hidden = true;
  $("startBtn").disabled = true;
  $("recalculateBtn").disabled = true;
  $("trackingMessage").textContent = `Journey started at ${formatClock(journeyStartedAt)}. Keep this page open for live elapsed-time tracking.`;
  updateElapsedTime();
  journeyTimer = setInterval(updateElapsedTime, 1000);

  if (navigator.geolocation) {
    locationWatchId = navigator.geolocation.watchPosition(
      async (position) => {
        currentPosition = { lat: position.coords.latitude, lng: position.coords.longitude };
        const remaining = haversineMeters(currentPosition, {
          lat: officePosition.lat(), lng: officePosition.lng()
        });
        if (remaining <= APP_CONFIG.arrivalRadiusMeters) {
          $("trackingMessage").textContent = "You appear to be near the office. Confirm arrival below.";
        }
      },
      error => console.warn("Journey location update:", error.message),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
  }

  saveJourneyStart();
}

async function saveJourneyStart() {
  if (!APP_CONFIG.journeyTable || !supabaseClient) return;
  const c = APP_CONFIG.journeyColumns;
  const payload = {
    [c.employeeId]: employee.id,
    [c.startedAt]: journeyStartedAt.toISOString(),
    [c.distanceMeters]: currentRoute?.distanceMeters ?? null,
    [c.estimatedDurationSeconds]: currentRoute?.durationMillis
      ? Math.round(currentRoute.durationMillis / 1000) : null
  };
  const { data, error } = await supabaseClient
    .from(APP_CONFIG.journeyTable).insert(payload).select("id").maybeSingle();
  if (error) {
    console.warn("Journey start was not saved:", error.message);
    $("trackingMessage").textContent = "Timer is running. Journey could not be saved to the database; check journey table permissions.";
  } else {
    activeJourneyLogId = data?.id ?? null;
  }
}

function updateElapsedTime() {
  if (!journeyStartedAt) return;
  const seconds = Math.max(0, Math.floor((Date.now() - journeyStartedAt.getTime()) / 1000));
  const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  $("elapsedValue").textContent = `${h}:${m}:${s}`;
}

async function completeJourney() {
  if (!journeyStartedAt || !employee) return;
  const arrivedAt = new Date();
  const durationSeconds = Math.max(0, Math.floor((arrivedAt - journeyStartedAt) / 1000));

  clearInterval(journeyTimer);
  journeyTimer = null;
  if (locationWatchId !== null) navigator.geolocation.clearWatch(locationWatchId);
  locationWatchId = null;

  $("trackingPanel").hidden = true;
  $("arrivalCard").hidden = false;
  $("arrivalSummary").textContent = `Started ${formatClock(journeyStartedAt)} · Arrived ${formatClock(arrivedAt)} · Total travel time ${formatDuration(durationSeconds)}.`;
  $("locationMessage").textContent = "Journey completed. Have a great day!";
  $("mapStatus").innerHTML = "<span></span> ARRIVED";

  await saveJourneyArrival(arrivedAt, durationSeconds);
  journeyStartedAt = null;
  $("startBtn").disabled = false;
  $("recalculateBtn").disabled = false;
}

async function saveJourneyArrival(arrivedAt, durationSeconds) {
  if (!APP_CONFIG.journeyTable || !supabaseClient || !activeJourneyLogId) return;
  const c = APP_CONFIG.journeyColumns;
  const { error } = await supabaseClient
    .from(APP_CONFIG.journeyTable)
    .update({
      [c.arrivedAt]: arrivedAt.toISOString(),
      [c.durationSeconds]: durationSeconds
    })
    .eq("id", activeJourneyLogId);
  if (error) console.warn("Journey arrival was not saved:", error.message);
  activeJourneyLogId = null;
}

function updateGoogleMapsLink() {
  if (!currentPosition) return;
  const origin = `${currentPosition.lat},${currentPosition.lng}`;
  const destination = encodeURIComponent(APP_CONFIG.officeAddress);
  $("googleMapsLink").href = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${destination}&travelmode=driving`;
}

function clearRouteLines() {
  routePolylines.forEach(line => line.setMap(null));
  routePolylines = [];
}

function setVerifyMessage(message, success = false) {
  const el = $("verifyMessage");
  el.textContent = message;
  el.classList.toggle("success", Boolean(success));
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.innerHTML = busy
    ? '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Please wait...'
    : `${label} <i class="bi bi-arrow-right"></i>`;
}

function formatDuration(seconds) {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remaining = mins % 60;
  return remaining ? `${hours} hr ${remaining} min` : `${hours} hr`;
}

function formatDistance(meters) {
  if (meters == null) return "--";
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function formatClock(date) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit", minute: "2-digit", hour12: true
  }).format(date);
}

function haversineMeters(a, b) {
  const toRad = value => value * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const x = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
