/* ===================== GLOBAL STATE ===================== */
let currentData = {
  residents: [],
  vehicles: [],
  employees: [],
  visitors: [],
  contractors: [],
  deliveries: [],
  pickupdrops: [],
  total_res_rec: [],
  total_res_wt_rec: [],
  total_vis_w_rec: [],
  total_vis_wt_rec: [],
  people_occupant_alerts: [],
  unauthorized_parking: [],
  contractor_overstay: [],
  visitor_overstay: [],
  delivery_overstay: [],
  counts: {},
};

let currentSite = "";
let currentPage = 1;
let fromDatePicker = null;
let toDatePicker = null;

/* ===================== INITIALIZE FLATPICKR ===================== */
document.addEventListener("DOMContentLoaded", () => {
  // Check login status
  checkLoginStatus();

  // Initialize logout button
  document.getElementById("logoutBtn").addEventListener("click", handleLogout);

  // Initialize site selection from logic (use whatever was last saved, or fallback to dropdown default)
  /*
  const savedSite = localStorage.getItem("selectedSite");
  if (savedSite) {
    const siteSelect = document.getElementById("siteSelect");
    if (siteSelect) {
      siteSelect.value = savedSite;
      currentSite = savedSite;
    }
  }
  */

  // Initialize date pickers with animation
  setTimeout(() => {
    fromDatePicker = flatpickr("#frmmydate", {
      enableTime: true,
      dateFormat: "Y-m-d H:i",
      time_24hr: true,
      altInput: true,
      altFormat: "F j, Y H:i",
      defaultDate: null,
      animate: true,
      disableMobile: "true",
    });

    toDatePicker = flatpickr("#tomydate", {
      enableTime: true,
      dateFormat: "Y-m-d H:i",
      time_24hr: true,
      altInput: true,
      altFormat: "F j, Y H:i",
      defaultDate: null,
      animate: true,
      disableMobile: "true",
    });

    // Load data from DB if available
    loadDataFromDB();

    // Fade out initial loader
    const initialLoader = document.getElementById("initial-loader");
    if (initialLoader) {
      setTimeout(() => {
        initialLoader.classList.add("fade-out");
      }, 2000);
    }
  }, 100);

  // Add pageshow backup for BFCache resumes
  window.addEventListener('pageshow', (event) => {
    const isBackNavigation = event.persisted || (performance.getEntriesByType("navigation")[0]?.type === "back_forward");
    if (isBackNavigation) {
      const initialLoader = document.getElementById("initial-loader");
      if (initialLoader) {
        initialLoader.classList.remove("fade-out");
        setTimeout(() => {
          initialLoader.classList.add("fade-out");
        }, 2000);
      }
    }
  });

  // Add animation on page load
  animateOnLoad();
});

function checkLoginStatus() {
  const userName = sessionStorage.getItem('user_name');
  const userPass = sessionStorage.getItem('user_pass');
  if (!userName || !userPass) {
    window.location.replace("index.html");
  }
}

async function handleLogout() {
  await dbapi.clear();
  sessionStorage.clear();
  localStorage.removeItem("isLoggedIn");
  document.cookie = "auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
  localStorage.removeItem("selectedSite");
  window.location.replace("index.html");
}

/* ===================== ANIMATIONS ===================== */
function animateOnLoad() {
  const header = document.querySelector(".dashboard-header");
  const filters = document.querySelector(".filters-section");
  const emptyState = document.querySelector(".empty-state");

  setTimeout(() => {
    header?.classList.add("loaded");
    filters?.classList.add("loaded");
    emptyState?.classList.add("loaded");
  }, 100);
}

function animateMetricCards() {
  const cards = document.querySelectorAll(".metric-card");
  cards.forEach((card, index) => {
    setTimeout(() => {
      card.style.opacity = "0";
      card.style.transform = "translateY(20px)";
      setTimeout(() => {
        card.style.transition = "all 0.5s ease-out";
        card.style.opacity = "1";
        card.style.transform = "translateY(0)";
      }, 50);
    }, index * 50);
  });
}

function animateNumber(element, target) {
  const duration = 1000;
  const start = 0;
  const range = target - start;
  const increment = Math.ceil(target / (duration / 16));
  let current = start;

  const timer = setInterval(() => {
    current += increment;
    if (current >= target) {
      current = target;
      clearInterval(timer);
    }
    element.textContent = current;
  }, 16);
}

/* ===================== UTILITY FUNCTIONS ===================== */
function toUTCISOString(localDateTime) {
  const localDate = new Date(localDateTime);
  return localDate.toISOString().slice(0, 19) + "Z";
}

function showLoader() {
  const loader = document.getElementById("pageLoader");
  if (!loader) return;
  loader.style.display = "flex";
  loader.classList.remove("fade-out");
  loader.classList.remove("hidden"); // For backward compatibility
}

function hideLoader() {
  const loader = document.getElementById("pageLoader");
  if (!loader) return;
  loader.classList.add("fade-out");
  // Optional: fully remove from display after transition
  setTimeout(() => {
    if (loader.classList.contains("fade-out")) {
      loader.style.display = "none";
    }
  }, 800);
}



/* ===================== MOBILE INTERACTION ===================== */
function toggleFilters() {
  // Only activate on mobile/tablet
  if (window.innerWidth > 768) return;

  const filtersGrid = document.querySelector('.filters-grid');
  const icon = document.getElementById('filterToggleIcon');

  if (filtersGrid.classList.contains('mobile-hidden')) {
    filtersGrid.classList.remove('mobile-hidden');
    icon.style.transform = 'rotate(180deg)';
  } else {
    filtersGrid.classList.add('mobile-hidden');
    icon.style.transform = 'rotate(0deg)';
  }
}

/* ===================== SAVE DATA TO SESSION ===================== */
// These are populated during handleFetchDetails and used by saveDataToDB
let _baseUrl = "";
let _isoFrom = "";
let _isoTo = "";
let _fetchStartTime = 0; // timestamp when fetch begins (for minimum loader duration)


async function saveDataToDB() {
  const dataToSave = {
    currentData: currentData,
    currentSite: currentSite,
    baseUrl: _baseUrl,
    isoFrom: _isoFrom,
    isoTo: _isoTo,
    fromDate: document.getElementById("frmmydate").value,
    toDate: document.getElementById("tomydate").value,
  };
  try {
    await dbapi.setItem("dashboardData", dataToSave);
    console.log("Data saved to IndexedDB:", dataToSave);
  } catch (error) {
    console.error("Error saving to IndexedDB:", error);
    showNotification("Error saving data to database", "error");
  }
}

async function loadDataFromDB() {
  try {
    // Safety Check: If session is new (flag missing), ensure DB is cleared
    if (!sessionStorage.getItem("IDB_SESSION_ACTIVE")) {
      console.log("proj.js: New session detected. ensuring DB is clear.");
      await dbapi.clear();
      sessionStorage.setItem("IDB_SESSION_ACTIVE", "true");
      return; // Nothing to load
    }

    const parsedData = await dbapi.getItem("dashboardData");
    if (!parsedData) return;

    // Restore inputs
    if (parsedData.currentSite) {
      const siteSelect = document.getElementById("siteSelect");
      if (siteSelect) {
        siteSelect.value = parsedData.currentSite;
        currentSite = parsedData.currentSite;
      }
    }

    if (parsedData.fromDate && fromDatePicker) {
      fromDatePicker.setDate(parsedData.fromDate);
    }

    if (parsedData.toDate && toDatePicker) {
      toDatePicker.setDate(parsedData.toDate);
    }

    // Restore data
    if (
      parsedData.currentData &&
      Object.keys(parsedData.currentData).length > 0
    ) {
      currentData = parsedData.currentData;
      if (!currentData.counts) currentData.counts = {};

      // Check if we actually have data to show
      const hasData = Object.values(currentData).some(
        (val) => Array.isArray(val) && val.length > 0,
      );

      if (hasData) {
        // Update UI without re-fetching
        document.getElementById("emptyState")?.classList.add("hidden");
        document.getElementById("metricsContainer")?.classList.remove("hidden");
        document.getElementById("chartSection")?.classList.remove("hidden");
        animateMetricCards();
        updateDashboardMetrics();
        renderPieChart();
        renderBarChart();

        // Restore Download Button if we have data
        const dlBtnDesktop = document.getElementById('downloadReportBtn_desktop');
        if (dlBtnDesktop) dlBtnDesktop.style.display = 'flex';

        console.log("Restored data from IndexedDB");
      }
    }
  } catch (e) {
    console.error("Error loading DB data:", e);
  }
}

function updateDashboardMetrics() {
  // Ensure counts generic object exists
  if (!currentData.counts) currentData.counts = {};

  // Helper to update numbers with animation
  const updateVal = (id, count) => {
    const el = document.getElementById(id);
    if (el) animateNumber(el, count);
  };

  updateVal(
    "visitorCount",
    currentData.counts.visitors ?? currentData.visitors?.length ?? 0,
  );
  updateVal(
    "contractorCount",
    currentData.counts.contractors ?? currentData.contractors?.length ?? 0,
  );
  updateVal(
    "deliveryCount",
    currentData.counts.deliveries ?? currentData.deliveries?.length ?? 0,
  );
  updateVal(
    "pickupDropCount",
    currentData.counts.pickupdrops ?? currentData.pickupdrops?.length ?? 0,
  );

  updateVal(
    "resLaneCount",
    currentData.counts.total_res_rec ?? currentData.total_res_rec?.length ?? 0,
  );
  updateVal(
    "resLaneCountWte",
    currentData.counts.total_res_wt_rec ??
    currentData.total_res_wt_rec?.length ??
    0,
  );

  // --- DYNAMIC CALCULATIONS ---
  // Ensure we have the base values
  const val_res_lane = currentData.counts.total_res_rec ?? currentData.total_res_rec?.length ?? 0;
  const val_res_lane_wt = currentData.counts.total_res_wt_rec ?? currentData.total_res_wt_rec?.length ?? 0;
  const val_vis_lane_w = currentData.counts.total_vis_w_rec ?? currentData.total_vis_w_rec?.length ?? 0;
  const val_vis_lane_wt = currentData.counts.total_vis_wt_rec ?? currentData.total_vis_wt_rec?.length ?? 0;

  // 1. Original Resident Lane
  const calcOriginalResLane = val_res_lane - val_res_lane_wt;

  // 2. Total Lane Count
  const calcTotalLaneCount = calcOriginalResLane + val_res_lane_wt + val_vis_lane_w + val_vis_lane_wt;

  updateVal(
    "originalResLaneCount",
    calcOriginalResLane,
  );

  updateVal(
    "totalLaneCount",
    calcTotalLaneCount,
  );

  // Update hidden resident lane value (small number on card)
  const hiddenResLaneVal = currentData.counts.total_res_rec ?? currentData.total_res_rec?.length ?? 0;
  const hiddenResLaneEl = document.getElementById("hiddenResLaneValue");
  if (hiddenResLaneEl) {
    hiddenResLaneEl.textContent = hiddenResLaneVal;
  }

  updateVal(
    "visLaneCountW",
    currentData.counts.total_vis_w_rec ??
    currentData.total_vis_w_rec?.length ??
    0,
  );
  updateVal(
    "visLaneCountWte",
    currentData.counts.total_vis_wt_rec ??
    currentData.total_vis_wt_rec?.length ??
    0,
  );

  updateVal(
    "peopleOccupantCount",
    currentData.counts.people_occupant_alerts ??
    currentData.people_occupant_alerts?.length ??
    0,
  );
  updateVal(
    "unauthorizedParkingCount",
    currentData.counts.unauthorized_parking ??
    currentData.unauthorized_parking?.length ??
    0,
  );

  updateVal(
    "contractorOverstayCount",
    currentData.counts.contractor_overstay ??
    currentData.contractor_overstay?.length ??
    0,
  );
  updateVal(
    "visitorOverstayCount",
    currentData.counts.visitor_overstay ??
    currentData.visitor_overstay?.length ??
    0,
  );
  updateVal(
    "deliveryOverstayCount",
    currentData.counts.delivery_overstay ??
    currentData.delivery_overstay?.length ??
    0,
  );

  // Update TRUE Overstay Badges
  const updateTrueOverstayBadge = (id, data, countId) => {
    const el = document.getElementById(id);
    if (!el) return;

    const totalCount = data?.length || 0;
    if (totalCount === 0) {
      el.textContent = "";
      return;
    }

    const trueCount = data.filter(checkIsOverstay).length;
    el.textContent = trueCount; // Display the true count in the badge
  };

  updateTrueOverstayBadge("trueContractorOverstayVal", currentData.contractor_overstay);
  updateTrueOverstayBadge("trueVisitorOverstayVal", currentData.visitor_overstay);
  updateTrueOverstayBadge("trueDeliveryOverstayVal", currentData.delivery_overstay);
}

const entryKeywords = [
  "visitor camera",
  "visitor entry",
  "visitor entry camera",
  "entry camera",
  "contractor car park entry",
  "visitor car park entry",
  "contractor visitor entry camera",
  "b2 car park lane",
  "motorbike entry",
  "b1a car park lane",
  "entry",
  "entrance",
];

const exitKeywords = ["exit camera", "main exit", "back gate exit", "exit", "resident exit lane 2", "resident exit lane 1"];

function checkIsOverstay(alert) {
  // Debug logging to understand why alerts pass/fail
  const cam_tracks =
    alert.entity?.vehicle_entry?.vehicle_trackings?.map((item) =>
      item.camera_name.toLowerCase().trim(),
    ) || [];

  // Use partial matching instead of exact match
  // e.g., if track is "main entry 1" and keyword is "entry", this checks if "main entry 1".includes("entry")
  const hasEntry = cam_tracks.some((track) =>
    entryKeywords.some(keyword => track.includes(keyword))
  );

  const hasExit = cam_tracks.some((track) =>
    exitKeywords.some(keyword => track.includes(keyword))
  );

  // Logic update: Ensure we count ALL verified overstays (entry + exit)
  // Regardless of image presence or remarks
  if (cam_tracks.length >= 2 && hasEntry && hasExit) {
    return true;
  }

  // console.log("Filtered out overstay:", { id: alert.id, tracks: cam_tracks, hasEntry, hasExit });
  return false;
}

/* ===================== API KEYS ===================== */
// API keys removed. Using JWT authentication token instead.

/* ===================== API FETCH FUNCTIONS ===================== */
async function apiFetchVisits(site, endpoint) {
  // INTERCEPT: If requesting 10000 records, automatically paginate to bypass server limits
  if (endpoint.includes("per_page=10000")) {
    const BATCH_SIZE = 250;
    // Replace 10000 with 250 for the actual calls
    let initialEndpoint = endpoint.replace("per_page=10000", `per_page=${BATCH_SIZE}`);

    // Fetch first page using the standard logic (recursive call, but won't match the if condition)
    let firstPage;
    try {
      firstPage = await apiFetchVisits(site, initialEndpoint);
    } catch (e) {
      console.error("Error fetching first page of batch:", e);
      throw e;
    }

    if (!firstPage.data || !Array.isArray(firstPage.data) || firstPage.total_entries <= BATCH_SIZE) {
      return firstPage;
    }

    const totalPages = Math.ceil(firstPage.total_entries / BATCH_SIZE);
    console.log(`Auto-paginating: Fetching ${totalPages - 1} additional pages for ${site}...`);

    const promises = [];
    for (let i = 2; i <= totalPages; i++) {
      // Replace page=1 with page=i. Assumes page=1 is always present in valid endpoints.
      const pageEndpoint = initialEndpoint.replace("page=1", `page=${i}`);
      promises.push(apiFetchVisits(site, pageEndpoint));
    }

    try {
      const results = await Promise.all(promises);
      results.forEach(res => {
        if (res.data && Array.isArray(res.data)) {
          firstPage.data = firstPage.data.concat(res.data);
        }
      });
      console.log(`Auto-pagination complete. Total records: ${firstPage.data.length}`);
    } catch (err) {
      console.error("Error fetching batched pages:", err);
      // Return what we have so far (first page) rather than failing completely, 
      // or rethrow depending on desired strictness. Let's return what we have.
      return firstPage;
    }

    return firstPage;
  }

  // STANDARD FETCH LOGIC
  // Add timestamp to prevent caching
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `https://${site}.api.biomex.app${endpoint}${separator}_t=${Date.now()}`;

  // Fetch data using JWT token
  const getCookie = (name) => {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
    return null;
  };
  const authToken = getCookie('auth_token');
  if (!authToken) throw new Error("No authentication token found. Please log in again.");

  const res = await fetch(url, {
    method: "GET",
    headers: {
      "Authorization": `JWT ${authToken}`,
      "Content-Type": "application/json",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0"
    },
  });
  if (!res.ok) {
    throw new Error(`API Error ${res.status}`);
  }
  return res.json();
}

/* ===================== ENHANCED NOTIFICATIONS ===================== */
function showNotification(message, type = "info") {
  const notification = document.createElement("div");
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <i class="fas ${type === "success"
      ? "fa-check-circle"
      : type === "error"
        ? "fa-exclamation-circle"
        : "fa-info-circle"
    }"></i>
    <span>${message}</span>
  `;

  notification.style.cssText = `
    position: fixed;
    top: 100px;
    right: 20px;
    padding: 16px 24px;
    background: ${type === "success" ? "#10b981" : type === "error" ? "#ef4444" : "#6366f1"
    };
    color: white;
    border-radius: 12px;
    box-shadow: 0 10px 40px rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    gap: 12px;
    font-weight: 600;
    z-index: 10001;
    animation: slideInRight 0.3s ease-out;
  `;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = "slideOutRight 0.3s ease-out";
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}



const generateReportData = () => {
  const siteSelect = document.getElementById("siteSelect");
  const siteName = siteSelect.options[siteSelect.selectedIndex].text;
  const siteValue = siteSelect.value;

  console.log("DEBUG: Site Name:", siteName, "Site Value:", siteValue);

  const fromTime = new Date(document.getElementById("frmmydate").value);
  const toTime = new Date(document.getElementById("tomydate").value);

  // Format Dates
  const formatDate = (date) => {
    const formatted = date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    // Replace slashes with dashes
    return formatted.replace(/\//g, '-');
  };

  const formatDateTime = (date) => {
    const formatted = date.toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    }).toUpperCase();
    // Replace slashes with dashes
    return formatted.replace(/\//g, '-');
  };

  const dateRange = `${formatDateTime(fromTime)} TO ${formatDateTime(toTime)}`;
  const coverDate = formatDate(fromTime); // Assuming start date is the report date

  // Hourly Traffic Calculation
  const hours = [
    "12AM", "1AM", "2AM", "3AM", "4AM", "5AM", "6AM", "7AM", "8AM", "9AM", "10AM", "11AM",
    "12PM", "1PM", "2PM", "3PM", "4PM", "5PM", "6PM", "7PM", "8PM", "9PM", "10PM", "11PM"
  ];

  const initHourlyCounts = () => new Array(24).fill(0);
  const visitorHourly = initHourlyCounts();
  const contractorHourly = initHourlyCounts();
  const deliveryHourly = initHourlyCounts();

  const processHourly = (data, targetArray) => {
    if (!data) return;
    data.forEach(item => {
      const entryTime = new Date(item.entry_time);
      const hour = entryTime.getHours();
      if (!isNaN(hour)) {
        targetArray[hour]++;
      }
    });
  };

  processHourly(currentData.visitors, visitorHourly);
  processHourly(currentData.contractors, contractorHourly);
  processHourly(currentData.deliveries, deliveryHourly);

  // Filter True Overstays
  const trueContractorOverstay = (currentData.contractor_overstay || []).filter(checkIsOverstay);
  const trueVisitorOverstay = (currentData.visitor_overstay || []).filter(checkIsOverstay);
  const trueDeliveryOverstay = (currentData.delivery_overstay || []).filter(checkIsOverstay);

  // Map Overstay Details by Type
  const mapOverstayDetails = (items, typeLabel) => {
    return items.map((item, index) => {
      // Structure based on display.js handling of overstay alerts
      const entity = item.entity || {};
      const visitor = entity.visitors?.[0] || {};
      const ve = entity.vehicle_entry || {};

      // Phone: Matches display.js logic (Delivery uses entity.visitor.phone, Visitor uses entity.visitors[0].phone)
      // Also adding fallbacks for robustness
      const phone = entity.visitor?.phone || visitor.phone || ve.mobile_number || ve.param1 || "-";

      // Vehicle: matches display.js (number_plate) or fallback to vehicle_entry
      const vehicle = entity.number_plate || ve.lnpr_vehicle_number || "-";

      // Block: matches display.js (block) or fallback
      const block = entity.block || ve.unit_no || "-";

      // Times
      // In Time: entity.in_time (display.js) or ve.entry_time
      const inTimeRaw = entity.in_time || ve.entry_time;
      const entryTime = inTimeRaw ? formatDateTime(new Date(inTimeRaw)) : "-";

      const alertTime = item.from_time ? formatDateTime(new Date(item.from_time)) :
        (item.created_at ? formatDateTime(new Date(item.created_at)) : "-");

      const exitTime = item.resolved_at ? formatDateTime(new Date(item.resolved_at)) : "-";

      // Action Taken (Dynamic based on type with line breaks)
      const actionTaken = `RMT reached the ${typeLabel} and<br>asked them to leave the premises.<br><br>RMT confirmed the vehicle had left and<br>resolved the alerts.`;

      return {
        sno: index + 1,
        vehicleNumber: vehicle,
        blockUnit: block,
        phone: phone,
        entryTime: entryTime,
        alertTime: alertTime,
        action: actionTaken,
        exitTime: exitTime
      };
    });
  };

  const mapPeopleAlertDetails = (items) => {
    return items.map((item, index) => {
      // Location: Camera Name or Info
      const location = item.camera_name || item.info || "Unknown Location";

      // Time
      const alertTime = item.cur_date || item.created_at || new Date().toISOString();
      const formattedTime = formatDateTime(new Date(alertTime));

      // Remarks
      const remarks = item.details || item.description || item.message || "-";

      // Action Taken (Standard placeholder from existing static HTML)
      const actionTaken = "Action 1: RMT called the security officer to take<br>action against the people occupant alerts<br><br>Action 2: RMT closed the alerts.";

      return {
        sno: index + 1,
        location: location,
        dateTime: formattedTime,
        remarks: remarks,
        action: actionTaken
      };
    });
  };

  /* --- RECALCULATE LANE METRICS FOR REPORT --- */
  // Ensure counts are available or calculate from arrays
  const val_res_lane = currentData.counts?.total_res_rec ?? currentData.total_res_rec?.length ?? 0;
  const val_res_lane_wt = currentData.counts?.total_res_wt_rec ?? currentData.total_res_wt_rec?.length ?? 0;
  const val_vis_lane_w = currentData.counts?.total_vis_w_rec ?? currentData.total_vis_w_rec?.length ?? 0;
  const val_vis_lane_wt = currentData.counts?.total_vis_wt_rec ?? currentData.total_vis_wt_rec?.length ?? 0;

  const originalResLane = val_res_lane - val_res_lane_wt;
  const totalLaneCount = originalResLane + val_res_lane_wt + val_vis_lane_w + val_vis_lane_wt;

  /* --- DELIVERY & PICKUP SPLITS --- */
  // Delivery
  const totalDeliveries = currentData.counts?.deliveries ?? currentData.deliveries?.length ?? 0;
  const deliveryOverstayCount = trueDeliveryOverstay.length;
  const deliveryLess30 = Math.max(0, totalDeliveries - deliveryOverstayCount); // Assuming others are < 30

  // Pickup
  const totalPickups = currentData.counts?.pickupdrops ?? currentData.pickupdrops?.length ?? 0;
  // Note: Pickup overstay logic isn't fully implemented in main proj.js yet (no API filter shown), 
  // so we assume 0 or use currentData.pickup_overstay if it existed. 
  // For now, adhering to existing logic:
  const pickupOverstayCount = 0;
  const pickupLess15 = Math.max(0, totalPickups - pickupOverstayCount);

  const visitorDetails = mapOverstayDetails(trueVisitorOverstay, "visitor person");
  const contractorDetails = mapOverstayDetails(trueContractorOverstay, "contractor person");
  const deliveryDetails = mapOverstayDetails(trueDeliveryOverstay, "delivery person");
  const peopleOccupantDetails = mapPeopleAlertDetails(currentData.people_occupant_alerts || []);




  // Facilities logic (Dynamic based on Site Name and People Occupant Alerts)
  let facilityCounts = {};
  const siteNameLower = siteName.toLowerCase();
  const siteValueLower = (typeof siteValue === 'string') ? siteValue.toLowerCase() : "";

  console.log("DEBUG: Checking Site Logic for Name:", siteNameLower, "Value:", siteValueLower);

  const alerts = currentData.people_occupant_alerts || [];

  if (siteNameLower.indexOf("waterview") > -1 || siteValueLower.indexOf("waterview") > -1) {
    // Waterview Specific
    facilityCounts = {
      kidsPlayArea: 0,
      poolArea: 0,
      functionRoom: 0,
      sittingArea: 0,
      tennisCourt: 0,
      petDetection: 0,
      bbqPit: 0
    };

    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("kids") || text.includes("play area")) {
        facilityCounts.kidsPlayArea++;
        console.log("Alert Classified as KIDS:", text);
      } else if (text.includes("pool")) {
        facilityCounts.poolArea++;
        console.log("Alert Classified as POOL:", text);
      } else if (text.includes("function") || text.includes("function room")) {
        facilityCounts.functionRoom++;
        console.log("Alert Classified as FUNCTION:", text);
      } else if (text.includes("sitting")) {
        facilityCounts.sittingArea++;
        console.log("Alert Classified as SITTING:", text);
      } else if (text.includes("tennis")) {
        facilityCounts.tennisCourt++;
        console.log("Alert Classified as TENNIS:", text);
      } else if (text.includes("pet")) {
        facilityCounts.petDetection++;
        console.log("Alert Classified as PET:", text);
      } else if (text.includes("bbq") || text.includes("barbeque")) {
        facilityCounts.bbqPit++;
        console.log("Alert Classified as BBQ:", text);
      } else {
        console.log("Alert Unclassified (Waterview):", text);
      }
    });



  } else if (siteNameLower.indexOf("riverbay") > -1 || siteValueLower.indexOf("riverbay") > -1) {
    // Riverbay Specific
    facilityCounts = {
      poolArea: 0,
      bbqPit: 0,
      kidsPlayArea: 0,
      pathwayOccupant: 0,
      gym: 0
    };

    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("pool")) {
        facilityCounts.poolArea++;
      } else if (text.includes("bbq") || text.includes("barbeque")) {
        facilityCounts.bbqPit++;
      } else if (text.includes("kids") || text.includes("play area")) {
        facilityCounts.kidsPlayArea++;
      } else if (text.includes("pathway")) {
        facilityCounts.pathwayOccupant++;
      } else if (text.includes("gym")) {
        facilityCounts.gym++;
      }
    });



  } else if (siteNameLower.indexOf("lakeshore") > -1 || siteValueLower.indexOf("lakeshore") > -1) {
    // Lakeshore Specific
    facilityCounts = {
      gym: 0,
      bbqPit: 0,
      poolArea: 0,
      tennisCourt: 0,
      miniGolf: 0,
      readingRoom: 0,
      mainEntrance: 0
    };

    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("gym")) {
        facilityCounts.gym++;
      } else if (text.includes("bbq") || text.includes("barbeque")) {
        facilityCounts.bbqPit++;
      } else if (text.includes("pool")) {
        facilityCounts.poolArea++;
      } else if (text.includes("tennis")) {
        facilityCounts.tennisCourt++;
      } else if (text.includes("golf")) {
        facilityCounts.miniGolf++;
      } else if (text.includes("reading")) {
        facilityCounts.readingRoom++;
      } else if (text.includes("main") || text.includes("entrance")) {
        facilityCounts.mainEntrance++;
      }
    });

  } else if (siteNameLower.indexOf("waterwoods") > -1 || siteValueLower.indexOf("waterwoods") > -1) {
    // Waterwoods Specific
    facilityCounts = {
      poolArea: 0,
      bbqPit: 0,
      kidsPlayArea: 0,
      pathwayOccupant: 0,
      gym: 0,
    };

    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("pool")) {
        facilityCounts.poolArea++;
      } else if (text.includes("bbq") || text.includes("barbeque")) {
        facilityCounts.bbqPit++;
      } else if (text.includes("kids") || text.includes("play area")) {
        facilityCounts.kidsPlayArea++;
      } else if (text.includes("pathway")) {
        facilityCounts.pathwayOccupant++;
      } else if (text.includes("gym")) {
        facilityCounts.gym++;
      }
    });

  } else if (siteNameLower.indexOf("terrace") > -1 || siteValueLower.indexOf("terrace") > -1) {
    // The Terrace Specific
    facilityCounts = {
      gym: 0,
      bbqPit: 0,
      kidsFunctionRoom: 0,
      pathwayOccupant: 0,
      cycleBay: 0,
      poolArea: 0
    };

    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("gym")) {
        facilityCounts.gym++;
      } else if (text.includes("bbq") || text.includes("barbeque")) {
        facilityCounts.bbqPit++;
      } else if (text.includes("function")) {
        facilityCounts.kidsFunctionRoom++;
      } else if (text.includes("pathway")) {
        facilityCounts.pathwayOccupant++;
      } else if (text.includes("cycle") || text.includes("bicycle")) {
        facilityCounts.cycleBay++;
      } else if (text.includes("pool") || text.includes("swimming")) {
        facilityCounts.poolArea++;
      }
    });



  } else if (siteNameLower.indexOf("ferraria") > -1 || siteValueLower.indexOf("ferraria") > -1) {
    // Ferraria Park Specific
    facilityCounts = {
      clubHouse: 0,
      poolArea: 0,
      bambooArea: 0,
      gardenArea: 0,
      bbqPit: 0,
      tennisCourt: 0,
      functionRoom: 0,
      kidsPlayArea: 0
    };

    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("club")) facilityCounts.clubHouse++;
      if (text.includes("pool") || text.includes("swimming")) facilityCounts.poolArea++;
      if (text.includes("bamboo")) facilityCounts.bambooArea++;
      if (text.includes("garden")) facilityCounts.gardenArea++;
      if (text.includes("bbq") || text.includes("barbeque")) facilityCounts.bbqPit++;
      if (text.includes("tennis")) facilityCounts.tennisCourt++;
      if (text.includes("function")) facilityCounts.functionRoom++;
      if (text.includes("kids") || text.includes("play area")) facilityCounts.kidsPlayArea++;
    });

  } else if (siteNameLower.indexOf("minton") > -1 || siteValueLower.indexOf("minton") > -1) {
    // Minton Specific (Legacy Default)
    facilityCounts = {
      gym: 0,
      bbq: 0,
      tennis: 0,
      timber: 0,
      badminton: 0,
      lawn: 0,
      pathway: 0,
      function: 0,
      // New Alerts
      gymEntrance1: 0,
      gymEntrance2: 0,
      bbqPit: 0,
      function1: 0,
      function2: 0,
      function3: 0,
      restingArea1: 0,
      restingArea2: 0,
      sittingArea: 0,
      readingRoom: 0,
      wineRoom: 0
    };


    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("gym") || text.includes("gym room")) facilityCounts.gym++;
      if (text.includes("bbq") || text.includes("barbeque")) facilityCounts.bbq++;
      if (text.includes("tennis")) facilityCounts.tennis++;
      if (text.includes("timber")) facilityCounts.timber++;
      if (text.includes("badminton")) facilityCounts.badminton++;
      if (text.includes("lawn")) facilityCounts.lawn++;
      if (text.includes("pathway")) facilityCounts.pathway++;
      if (text.includes("function") || text.includes("function room")) facilityCounts.function++;

      // New Alerts Logic
      if (text.includes("gym entrance 1")) facilityCounts.gymEntrance1++;
      if (text.includes("gym entrance 2")) facilityCounts.gymEntrance2++;
      if (text.includes("bbq pit")) facilityCounts.bbqPit++;
      if (text.includes("function 1")) facilityCounts.function1++;
      if (text.includes("function 2")) facilityCounts.function2++;
      if (text.includes("function 3")) facilityCounts.function3++;
      if (text.includes("resting area 1")) facilityCounts.restingArea1++;
      if (text.includes("resting area 2")) facilityCounts.restingArea2++;
      if (text.includes("sitting area")) facilityCounts.sittingArea++;
      if (text.includes("reading room")) facilityCounts.readingRoom++;
      if (text.includes("wine room")) facilityCounts.wineRoom++;
    });
  } else if (siteNameLower.indexOf("marinabay") > -1 || siteValueLower.indexOf("marinabay") > -1) {
    // Marinabay Specific (Using Lakeshore/Riverbay logic as requested)
    // User asked to "get api from lakeshore or riverbay like that"
    // For now, we will use a mix or a standard set suitable for Marinabay if known, 
    // OR just use the new Minton logic if it's the most "complete" one, 
    // BUT user said "display total people occpuant alert", so we need to ensure we count them.
    // Let's use a broad set of facilities similar to Riverbay/Lakeshore.

    facilityCounts = {
      gymEntrance1: 0,
      gymEntrance2: 0,
      bbqPit: 0,
      function1: 0,
      function2: 0,
      function3: 0,
      restingArea1: 0,
      restingArea2: 0,
      sittingArea: 0,
      readingRoom: 0,
      wineRoom: 0
    };

    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("gym entrance 1")) facilityCounts.gymEntrance1++;
      if (text.includes("gym entrance 2")) facilityCounts.gymEntrance2++;
      if (text.includes("bbq pit")) facilityCounts.bbqPit++;
      if (text.includes("function room 1") || text.includes("function 1")) facilityCounts.function1++;
      if (text.includes("function 2")) facilityCounts.function2++;
      if (text.includes("function room 3") || text.includes("function 3")) facilityCounts.function3++;
      if (text.includes("resting area 1")) facilityCounts.restingArea1++;
      if (text.includes("resting area 2")) facilityCounts.restingArea2++;
      if (text.includes("sitting area")) facilityCounts.sittingArea++;
      if (text.includes("reading room")) facilityCounts.readingRoom++;
      if (text.includes("wine room")) facilityCounts.wineRoom++;
    });

  } else {
    // Default / Fallback (Currently using Minton logic as generic)
    // Or we can leave empty if unknown sites shouldn't show facilities
    // User said "i will give the reaming sites", implying we should just handle Waterview/Minton for now.
    // Let's use Minton as default to avoid regression for other existing sites.
    facilityCounts = {
      gym: 0,
      bbq: 0,
      tennis: 0,
      timber: 0,
      badminton: 0,
      lawn: 0,
      pathway: 0,
      function: 0,
      // New Alerts
      gymEntrance1: 0,
      gymEntrance2: 0,
      bbqPit: 0,
      function1: 0,
      function2: 0,
      function3: 0,
      restingArea1: 0,
      restingArea2: 0,
      sittingArea: 0,
      readingRoom: 0,
      wineRoom: 0
    };


    alerts.forEach(alert => {
      const text = [
        alert.details,
        alert.description,
        alert.message,
        alert.content,
        alert.info,
        alert.camera_name
      ].filter(Boolean).join(" ").toLowerCase();

      if (text.includes("gym") || text.includes("gym room")) facilityCounts.gym++;
      if (text.includes("bbq") || text.includes("barbeque")) facilityCounts.bbq++;
      if (text.includes("tennis")) facilityCounts.tennis++;
      if (text.includes("timber")) facilityCounts.timber++;
      if (text.includes("badminton")) facilityCounts.badminton++;
      if (text.includes("lawn")) facilityCounts.lawn++;
      if (text.includes("pathway")) facilityCounts.pathway++;
      if (text.includes("function") || text.includes("function room")) facilityCounts.function++;

      // New Alerts Logic
      if (text.includes("gym entrance 1")) facilityCounts.gymEntrance1++;
      if (text.includes("gym entrance 2")) facilityCounts.gymEntrance2++;
      if (text.includes("bbq pit")) facilityCounts.bbqPit++;
      if (text.includes("function 1")) facilityCounts.function1++;
      if (text.includes("function 2")) facilityCounts.function2++;
      if (text.includes("function 3")) facilityCounts.function3++;
      if (text.includes("resting area 1")) facilityCounts.restingArea1++;
      if (text.includes("resting area 2")) facilityCounts.restingArea2++;
      if (text.includes("sitting area")) facilityCounts.sittingArea++;
      if (text.includes("reading room")) facilityCounts.readingRoom++;
      if (text.includes("wine room")) facilityCounts.wineRoom++;
    });
  }

  const totalFacilitiesCount = Object.keys(facilityCounts).length;
  const totalAlertsForFacilities = Object.values(facilityCounts).reduce((a, b) => a + b, 0);

  console.log("DEBUG: Facility Counts:", facilityCounts);

  return {
    siteName: siteName,
    dateRange: dateRange,
    coverDate: coverDate,

    // Overview stats
    totalVehicles: totalLaneCount,
    totalFacilities: totalFacilitiesCount,
    totalFacilityAlerts: totalAlertsForFacilities, // Sum of specific facility alerts
    totalPeopleOccupant: alerts.length, // Total alerts count
    specialEntry: 0,
    unauthorizedParking: currentData.counts?.unauthorized_parking ?? currentData.unauthorized_parking?.length ?? 0,

    // Facility Data
    facilities: facilityCounts,

    // Overstay (TRUE counts)
    visitorOverstay: trueVisitorOverstay.length, // Uses updated logic
    contractorOverstay: trueContractorOverstay.length, // Uses updated logic
    deliveryOverstay: trueDeliveryOverstay.length, // Uses updated logic

    // Detailed Arrays for Tables
    visitorDetails: visitorDetails,
    contractorDetails: contractorDetails,
    deliveryDetails: deliveryDetails,
    peopleOccupantDetails: peopleOccupantDetails, // Add this

    pickupDropOverstay: pickupOverstayCount,

    // Total Counts for Charts
    totalVisitors: currentData.counts?.visitors ?? currentData.visitors?.length ?? 0,
    totalContractors: currentData.counts?.contractors ?? currentData.contractors?.length ?? 0,
    totalDeliveries: totalDeliveries,
    totalPickups: totalPickups,

    // Lane data
    resRegistered: originalResLane, // Showing "Original" (Registered) count in the report table
    resUnregistered: val_res_lane_wt,
    visRegistered: val_vis_lane_w,
    visUnregistered: val_vis_lane_wt,

    // Delivery analysis 
    deliveryLess30: deliveryLess30,
    deliveryMore30: deliveryOverstayCount,

    // Pickup analysis
    pickupLess15: pickupLess15,
    pickupMore15: pickupOverstayCount,

    actionLess30: 0,
    actionMore30: 0,

    // Visitor traffic by time
    visitorTraffic: {
      labels: hours,
      visitors: visitorHourly,
      contractors: contractorHourly,
      deliveries: deliveryHourly,
    },

    // Virtual patrolling
    virtualPatrol: 0,
    abnormalities: [],

    // Overstay details
    visitorOverstayDetails: visitorDetails,
    contractorOverstayDetails: contractorDetails,
    deliveryOverstayDetails: deliveryDetails,

    // Alerts
    peopleOccupant: { count: currentData.counts.people_occupant_alerts || 0, action: 0 },
    unauthorized: { count: currentData.counts.unauthorized_parking || 0, action: 0 },

    // Overstay details

  };
}

/* ===================== SUBMIT BUTTON ===================== */
/* ================= SUBMIT BUTTON LOGIC ================= */
async function handleFetchDetails() {
  const site = document.getElementById("siteSelect").value;
  localStorage.setItem("selectedSite", site); // Save the selected site for next time

  let fromTimeStr = document.getElementById("frmmydate").value;
  let toTimeStr = document.getElementById("tomydate").value;

  if (!site) {
    showNotification("Please select a site", "error");
    return;
  }
  if (!fromTimeStr || !toTimeStr) {
    showNotification("Please select from time and to time", "error");
    return;
  }

  const fromTime = new Date(fromTimeStr);
  const toTime = new Date(toTimeStr);

  if (fromTime > toTime) {
    showNotification("From time should not be greater than To time", "error");
    return;
  }

  // Show BOTH download buttons (desktop + mobile) if validation passes
  // They will be hidden/shown by CSS based on screen size
  const showDownloadButtons = () => {
    const dlBtnDesktop = document.getElementById('downloadReportBtn_desktop');
    if (dlBtnDesktop) dlBtnDesktop.style.display = 'flex'; // Use flex for alignment
  };

  showDownloadButtons();

  let fromCurrentDate = toUTCISOString(fromTime);
  let toCurrentDate = toUTCISOString(toTime);

  // Store for saveDataToDB access
  _baseUrl = `https://${site}.api.biomex.app`;
  _isoFrom = fromCurrentDate;
  _isoTo = toCurrentDate;

  currentSite = site;
  currentPage = 1;

  _fetchStartTime = Date.now(); // for minimum 2s loader
  showLoader();

  try {
    const username = sessionStorage.getItem('user_name');
    const password = sessionStorage.getItem('user_pass');

    if (!username || !password) {
      hideLoader();
      showNotification("Session expired. Please log in again.", "error");
      setTimeout(() => window.location.replace("index.html"), 2000);
      return;
    }

    console.log(`Authenticating for site: ${site}...`);
    const loginRes = await fetch(`https://${site}.api.biomex.app/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({ user_name: username, password: password })
    });

    const loginData = await loginRes.json();
    if (!loginRes.ok || !loginData.status) {
      if (loginData.message === "Access Denied!!") {
        throw new Error(`You do not have access permissions for ${site}.`);
      }
      throw new Error(loginData.message || "Failed to authenticate for this site");
    }

    // Update the cookie with the new token
    document.cookie = `auth_token=${loginData.data.auth_token}; path=/; max-age=86400; SameSite=Strict`;
    console.log("Authentication successful, fetching data...");

    // ✅ OPTIMIZED: Fetch all 4 visit types IN PARALLEL
    console.log("Fetching visits in parallel...");
    const [visitors, contractors, deliveries, pickupdrops] = await Promise.all([
      apiFetchVisits(site, `/api/v1/visits?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&purpose[]=guest&alert_linked=false&search=&page=1&per_page=25`),
      apiFetchVisits(site, `/api/v1/visits?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&purpose[]=contractor&alert_linked=false&search=&page=1&per_page=25`),
      apiFetchVisits(site, `/api/v1/visits?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&purpose[]=delivery&alert_linked=false&search=&page=1&per_page=25`),
      apiFetchVisits(site, `/api/v1/visits?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&purpose[]=pickup/drop&alert_linked=false&search=&page=1&per_page=25`),
    ]);
    currentData.visitors = visitors.data || [];
    currentData.contractors = contractors.data || [];
    currentData.deliveries = deliveries.data || [];
    currentData.pickupdrops = pickupdrops.data || [];
    console.log(`Visitors: ${currentData.visitors.length}, Contractors: ${currentData.contractors.length}, Deliveries: ${currentData.deliveries.length}, Pickups: ${currentData.pickupdrops.length}`);

    /*===================================== Vehicle Lane Logics =================================*/

    let lnpr_res_lane = null;
    let lnpr_res_lane_wte = null;
    let lnpr_vis_lane = null;
    let lnpr_vis_lane_wte = null;

    if (site === "waterview" || site === "waterwoods" || site === "riverbay") {
      // ✅ Fetch all 4 lane queries IN PARALLEL
      const [r1, r2, r3, r4] = await Promise.all([
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Camera&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Camera&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Camera&visit_linked[]=true&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Camera&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
      ]);
      lnpr_res_lane = r1; lnpr_res_lane_wte = r2; lnpr_vis_lane = r3; lnpr_vis_lane_wte = r4;
      currentData.total_res_rec = r1.data || [];
      currentData.total_res_wt_rec = r2.data || [];
      currentData.total_vis_w_rec = r3.data || [];
      currentData.total_vis_wt_rec = r4.data || [];


      console.log(`Lanes fetched in parallel: Res=${r1.total_entries}, ResWt=${r2.total_entries}, Vis=${r3.total_entries}, VisWt=${r4.total_entries}`);
    } else if (site === "theterrace") {
      // ✅ Fetch all 4 lane queries IN PARALLEL
      const [r1, r2, r3, r4] = await Promise.all([
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Entry&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Entry&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Entry&visit_linked[]=true&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Entry&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
      ]);
      lnpr_res_lane = r1; lnpr_res_lane_wte = r2; lnpr_vis_lane = r3; lnpr_vis_lane_wte = r4;
      currentData.total_res_rec = r1.data || [];
      currentData.total_res_wt_rec = r2.data || [];
      currentData.total_vis_w_rec = r3.data || [];
      currentData.total_vis_wt_rec = r4.data || [];
      console.log(`Lanes fetched in parallel: Res=${r1.total_entries}, ResWt=${r2.total_entries}, Vis=${r3.total_entries}, VisWt=${r4.total_entries}`);
    } else if (site === "lakeshore" || site === "marinabay") {
      // ✅ Fetch all 4 lane queries IN PARALLEL
      const [r1, r2, r3, r4] = await Promise.all([
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Tower%201%20and%202%20Entry&cameras[]=Resident%20Tower%203%20Entry&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Tower%201%20and%202%20Entry&cameras[]=Resident%20Tower%203%20Entry&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Entry%20Camera&visit_linked[]=true&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Entry%20Camera&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
      ]);
      lnpr_res_lane = r1; lnpr_res_lane_wte = r2; lnpr_vis_lane = r3; lnpr_vis_lane_wte = r4;
      currentData.total_res_rec = r1.data || [];
      currentData.total_res_wt_rec = r2.data || [];
      currentData.total_vis_w_rec = r3.data || [];
      currentData.total_vis_wt_rec = r4.data || [];
      console.log(`Lanes fetched in parallel: Res=${r1.total_entries}, ResWt=${r2.total_entries}, Vis=${r3.total_entries}, VisWt=${r4.total_entries}`);
    } else if (site === "ferrariapark") {
      // ✅ Fetch all 4 lane queries IN PARALLEL
      const [r1, r2, r3, r4] = await Promise.all([
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Entry%20Camera&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Entry%20Camera&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Entry%20Camera&visit_linked[]=true&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Entry%20Camera&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
      ]);
      lnpr_res_lane = r1; lnpr_res_lane_wte = r2; lnpr_vis_lane = r3; lnpr_vis_lane_wte = r4;
      currentData.total_res_rec = r1.data || [];
      currentData.total_res_wt_rec = r2.data || [];
      currentData.total_vis_w_rec = r3.data || [];
      currentData.total_vis_wt_rec = r4.data || [];
      console.log(`Lanes fetched in parallel: Res=${r1.total_entries}, ResWt=${r2.total_entries}, Vis=${r3.total_entries}, VisWt=${r4.total_entries}`);
    } else if (site === "minton") {
      // ✅ Fetch all 4 lane queries IN PARALLEL
      const [r1, r2, r3, r4] = await Promise.all([
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Main%20Entry%20Lane&cameras[]=Resident%20Entry%20Lane%20%202&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Resident%20Main%20Entry%20Lane&cameras[]=Resident%20Entry%20Lane%20%202&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Car%20Park%20Entry&cameras[]=Contractor%20Car%20Park%20Entry&visit_linked[]=true&query=&page=1&per_page=25`),
        apiFetchVisits(site, `/api/v1/vehicle_entries?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&cameras[]=Visitor%20Car%20Park%20Entry&cameras[]=Contractor%20Car%20Park%20Entry&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=&page=1&per_page=25`),
      ]);
      lnpr_res_lane = r1; lnpr_res_lane_wte = r2; lnpr_vis_lane = r3; lnpr_vis_lane_wte = r4;
      currentData.total_res_rec = r1.data || [];
      currentData.total_res_wt_rec = r2.data || [];
      currentData.total_vis_w_rec = r3.data || [];
      currentData.total_vis_wt_rec = r4.data || [];
      console.log(`Lanes fetched in parallel: Res=${r1.total_entries}, ResWt=${r2.total_entries}, Vis=${r3.total_entries}, VisWt=${r4.total_entries}`);
    }

    // ✅ OPTIMIZED: Fetch alerts and overstays IN PARALLEL
    console.log("Fetching alerts in parallel...");

    // Create midnight start time for overstays
    const midnightFromTime = new Date(fromTime);
    midnightFromTime.setHours(0, 0, 0, 0);
    const fromCurrentDateMidnight = toUTCISOString(midnightFromTime);

    let overstayBaseParams;
    if (site === "waterview") {
      overstayBaseParams = `status[]=Raised&status[]=Resolved&status[]=Pending&query=&page=1&per_page=25&sort_by=weight`;
    } else {
      overstayBaseParams = `not_alert_group[]=SoS&not_alert_group[]=Perimeter%20Crossing&not_alert_group[]=People%20Occupant&not_alert_type[]=parking.unauthorized&not_alert_type[]=special_vehicle.entry&not_alert_type[]=visitor.blacklist&not_alert_type[]=vehicle.blacklist&not_alert_type[]=pickup.overstay&status[]=Raised&status[]=Resolved&status[]=Pending&query=&page=1&per_page=25&sort_by=weight`;
    }

    const [
      peopleOccupantAlerts,
      unauthorizedParking,
      contractorOverstay,
      visitorOverstay,
      deliveryOverstay,
    ] = await Promise.all([
      apiFetchVisits(site, `/api/v1/alerts?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&alert_group[]=People%20Occupant&status[]=Raised&status[]=Resolved&status[]=Pending&query=&page=1&per_page=25&sort_by=weight`),
      apiFetchVisits(site, `/api/v1/alerts?from_time=${fromCurrentDate}&to_time=${toCurrentDate}&type[]=parking.unauthorized&status[]=Raised&status[]=Resolved&status[]=Pending&query=&page=1&per_page=25&sort_by=weight`),
      apiFetchVisits(site, `/api/v1/alerts?from_time=${fromCurrentDateMidnight}&to_time=${toCurrentDate}&type[]=contractor.overstay&${overstayBaseParams}`),
      apiFetchVisits(site, `/api/v1/alerts?from_time=${fromCurrentDateMidnight}&to_time=${toCurrentDate}&type[]=visitor.overstay&${overstayBaseParams}`),
      apiFetchVisits(site, `/api/v1/alerts?from_time=${fromCurrentDateMidnight}&to_time=${toCurrentDate}&type[]=delivery.overstay&${overstayBaseParams}`),
    ]);

    currentData.people_occupant_alerts = peopleOccupantAlerts.data || [];
    currentData.unauthorized_parking = unauthorizedParking.data || [];
    currentData.contractor_overstay = contractorOverstay.data || [];
    currentData.visitor_overstay = visitorOverstay.data || [];
    currentData.delivery_overstay = deliveryOverstay.data || [];
    console.log(`Alerts fetched in parallel: POccupant=${peopleOccupantAlerts.total_entries}, Unauth=${unauthorizedParking.total_entries}, ConOverstay=${contractorOverstay.total_entries}, VisOverstay=${visitorOverstay.total_entries}, DelOverstay=${deliveryOverstay.total_entries}`);

    // Save total counts (Added optional chaining `?.` to prevent null errors if API fails)
    currentData.counts.visitors = visitors?.total_entries || 0;
    currentData.counts.contractors = contractors?.total_entries || 0;
    currentData.counts.deliveries = deliveries?.total_entries || 0;
    currentData.counts.pickupdrops = pickupdrops?.total_entries || 0;

    currentData.counts.total_res_rec = lnpr_res_lane?.total_entries || 0;
    currentData.counts.total_res_wt_rec = lnpr_res_lane_wte?.total_entries || 0;
    currentData.counts.total_vis_w_rec = lnpr_vis_lane?.total_entries || 0;
    currentData.counts.total_vis_wt_rec = lnpr_vis_lane_wte?.total_entries || 0;

    currentData.counts.people_occupant_alerts =
      peopleOccupantAlerts?.total_entries || 0;
    currentData.counts.unauthorized_parking =
      unauthorizedParking?.total_entries || 0;
    currentData.counts.contractor_overstay =
      contractorOverstay?.total_entries || 0;
    currentData.counts.visitor_overstay = visitorOverstay?.total_entries || 0;
    currentData.counts.delivery_overstay = deliveryOverstay?.total_entries || 0;

    // --- NEW CALCULATIONS ---
    // 1. Original Resident Lane = (Old 5th Card) - (Old 6th Card)
    //    = currentData.counts.total_res_rec - currentData.counts.total_res_wt_rec
    const originalResLane = (currentData.counts.total_res_rec || 0) - (currentData.counts.total_res_wt_rec || 0);
    currentData.counts.original_res_lane = originalResLane;

    // 2. Total Lane Count = (1st New Card) + (Old 6th Card) + (Old 7th Card) + (Old 8th Card)
    //    = originalResLane + currentData.counts.total_res_wt_rec + currentData.counts.total_vis_w_rec + currentData.counts.total_vis_wt_rec
    const totalLaneCount = originalResLane +
      (currentData.counts.total_res_wt_rec || 0) +
      (currentData.counts.total_vis_w_rec || 0) +
      (currentData.counts.total_vis_wt_rec || 0);
    currentData.counts.total_lane_count = totalLaneCount;

    // Save data to database
    saveDataToDB();

    // Hide empty state and show metrics container
    document.getElementById("emptyState").classList.add("hidden");
    document.getElementById("metricsContainer").classList.remove("hidden");

    // Animate metric cards
    animateMetricCards();

    // Animate numbers with delay (using stored counts)
    setTimeout(() => {
      updateDashboardMetrics();
    }, 500);

    showNotification("Data fetched successfully!", "success");
    console.log("Data fetched successfully!");

    // Render Chart
    document.getElementById("chartSection").classList.remove("hidden");
    renderPieChart();
    renderBarChart();

    // Show download report button
    // Show download report button logic is handled in handleFetchDetails now
    // Old code removed
  } catch (err) {
    console.error("Error fetching data:", err);
    showNotification(`Error: ${err.message}`, "error");
  } finally {
    // Enforce a minimum 2-second loader so the animation feels intentional
    const elapsed = Date.now() - _fetchStartTime;
    const remaining = Math.max(0, 2000 - elapsed);
    if (remaining > 0) await new Promise(r => setTimeout(r, remaining));
    hideLoader();
  }
}

// Bind to button
document.getElementById("fetch_details_desktop")?.addEventListener("click", handleFetchDetails);

// Bind download button logic
// Bind download button logic
const handleDownloadDesktop = async (e) => {
  e.preventDefault();
  e.stopImmediatePropagation(); // Ensure no other listeners fire

  if (!currentData || Object.keys(currentData).length === 0) {
    alert("Please generate a report first.");
    return;
  }

  const reportData = generateReportData();

  // 1. ALWAYS Save to SessionStorage (Cross-tab support for file://)
  try {
    sessionStorage.setItem("reportData", JSON.stringify(reportData));
  } catch (e) {
    console.error("Session Storage Save Failed", e);
    alert("Session Storage Full or Error: " + e.message);
  }

  // 2. Try saving to IndexedDB (Persistent storage)
  try {
    await dbapi.setItem("reportData", reportData);
    console.log("Report data saved to DB");
  } catch (err) {
    console.error("Error saving report data to DB", err);
  }

  // Open report in new tab
  window.open("report.html", "_blank");
};

const dlBtn = document.getElementById("downloadReportBtn_desktop");
if (dlBtn) {
  // Remove any existing listeners just in case
  dlBtn.replaceWith(dlBtn.cloneNode(true));
  // Re-select after replacement
  const newBtn = document.getElementById("downloadReportBtn_desktop");
  newBtn.addEventListener("click", handleDownloadDesktop);
}

/* ===================== MIXED BAR CHART ===================== */
let barChartInstance = null;

function renderBarChart() {
  const canvas = document.getElementById("laneBarChart");
  if (!canvas) {
    console.warn("Canvas element 'laneBarChart' not found.");
    return;
  }

  const ctx = canvas.getContext("2d");

  // Safely destroy existing instance
  if (barChartInstance) {
    barChartInstance.destroy();
    barChartInstance = null;
  }

  // Get Data safely
  const resRegistered = currentData.counts?.original_res_lane || 0;
  const resUnregistered = currentData.counts?.total_res_wt_rec || 0;
  const visRegistered = currentData.counts?.total_vis_w_rec || 0;
  const visUnregistered = currentData.counts?.total_vis_wt_rec || 0;

  // Chart Logic similar to Report.js
  try {
    barChartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["Resident lane", "Visitor lane"],
        datasets: [
          {
            label: "Registered vehicles",
            data: [resRegistered, visRegistered],
            backgroundColor: "#4eb9cc",
            barThickness: 40,
            order: 2,
            borderColor: "#1e293b",
            borderWidth: 1
          },
          {
            type: "line",
            label: "Unregistered vehicles",
            data: [resUnregistered, visUnregistered],
            borderColor: "#ef4444", // Red for unregistered
            backgroundColor: "#ef4444",
            borderWidth: 2,
            tension: 0,
            pointRadius: 4,
            pointHoverRadius: 6,
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: "#cbd5e1",
              font: { family: "'Inter', sans-serif" },
              padding: 20
            }
          },
          title: {
            display: true,
            text: 'Lane Usage: Registered vs Unregistered',
            color: "#f8fafc",
            font: {
              size: 16,
              family: "'Inter', sans-serif",
              weight: 600
            },
            padding: { bottom: 20 }
          },
          datalabels: {
            color: '#ffffff',
            anchor: 'end',
            align: 'top',
            offset: -4,
            font: {
              weight: 'bold',
              size: 12
            },
            formatter: (value) => value > 0 ? value : ""
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: {
              color: "rgba(255, 255, 255, 0.1)"
            },
            ticks: {
              color: "#94a3b8",
              font: { family: "'Inter', sans-serif" }
            }
          },
          x: {
            grid: {
              display: false
            },
            ticks: {
              color: "#94a3b8",
              font: { family: "'Inter', sans-serif" }
            }
          }
        }
      }
    });
  } catch (err) {
    console.error("Error creating Bar Chart:", err);
  }
}

/* ===================== PIE CHART ===================== */
let pieChartInstance = null;

function renderPieChart() {
  const canvas = document.getElementById("entryPieChart");
  if (!canvas) {
    console.warn("Canvas element 'entryPieChart' not found.");
    return;
  }

  const ctx = canvas.getContext("2d");

  // Safely destroy existing instance
  if (pieChartInstance) {
    pieChartInstance.destroy();
    pieChartInstance = null;
  }

  // Calculate Data safely with fallbacks
  const getCount = (obj, key, arr) => {
    return (obj?.counts?.[key]) ?? (arr?.length) ?? 0;
  };

  const visitorCount = getCount(currentData, 'visitors', currentData.visitors);
  const contractorCount = getCount(currentData, 'contractors', currentData.contractors);
  const deliveryCount = getCount(currentData, 'deliveries', currentData.deliveries);
  const pickupCount = getCount(currentData, 'pickupdrops', currentData.pickupdrops);

  const dataValues = [
    visitorCount,
    contractorCount,
    deliveryCount,
    pickupCount,
  ];

  const total = dataValues.reduce((a, b) => a + b, 0);

  // Check if we have any data to show
  if (total === 0) {
    console.log("No data for pie chart rendering.");
    // Optional: could clear canvas or show "No Data" text
  }

  // Register the plugin if available
  if (typeof ChartDataLabels !== 'undefined') {
    // Check if not already registered to avoid warnings (though Register is idempotent usually)
    Chart.register(ChartDataLabels);
  } else {
    console.warn("ChartDataLabels plugin not found. Labels will not be displayed.");
  }

  try {
    pieChartInstance = new Chart(ctx, {
      type: "pie",
      data: {
        labels: ["Visitors", "Contractors", "Deliveries", "Pickup/Drop"],
        datasets: [
          {
            data: dataValues,
            backgroundColor: [
              "#6366f1", // Primary (Visitor)
              "#ec4899", // Secondary (Contractor)
              "#f59e0b", // Warning (Delivery)
              "#10b981", // Success (Pickup)
            ],
            borderWidth: 1,
            borderColor: "#1e293b",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          datalabels: {
            color: "#ffffff",
            font: {
              weight: "bold",
              size: 14,
              family: "'Inter', sans-serif",
            },
            formatter: (value, ctx) => {
              if (total === 0) return "0%";
              let percentage = Math.round((value / total) * 100) + "%";
              return percentage;
            },
            display: function (context) {
              return context.dataset.data[context.dataIndex] > 0; // Only show if value > 0
            },
          },
          legend: {
            position: "bottom",
            labels: {
              color: "#cbd5e1",
              font: {
                family: "'Inter', sans-serif",
              },
              padding: 20,
            },
          },
          title: {
            display: true,
            text: `Total Visitor & Vendor Entries: ${total}`,
            color: "#f8fafc",
            font: {
              size: 16,
              family: "'Inter', sans-serif",
              weight: 600,
            },
            padding: { bottom: 20 },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                let label = context.label || "";
                if (label) {
                  label += ": ";
                }
                const value = context.raw;
                const percentage =
                  total > 0 ? Math.round((value / total) * 100) + "%" : "0%";
                return label + value + " (" + percentage + ")";
              },
            },
          },
        },
      },
    });
  } catch (err) {
    console.error("Error creating Pie Chart:", err);
  }
}

/* ===================== CARD CLICKS - NAVIGATE TO DISPLAY PAGE ===================== */
function setupCardNavigation(cardId, sectionName, dataKey) {
  document.getElementById(cardId).addEventListener("click", async () => {
    // Use counts (always available) instead of array length (only 25 after optimization)
    const count = currentData.counts?.[dataKey] ?? currentData[dataKey]?.length ?? 0;
    if (count === 0) {
      showNotification(`No ${sectionName} data available`, "error");
      return;
    }

    // Add click animation
    const card = document.getElementById(cardId);
    card.style.transform = "scale(0.95)";
    setTimeout(() => { card.style.transform = ""; }, 150);

    // Save data BEFORE navigating — this was the bug (save is async)
    try {
      await saveDataToDB();
    } catch (e) {
      console.error("Failed to save data before navigation:", e);
    }

    sessionStorage.setItem("activeSection", sectionName);
    window.location.href = "display.html";
  });
}

// Setup all card navigations
setupCardNavigation("totalVisitor", "visitors", "visitors");
setupCardNavigation("totalContractor", "contractors", "contractors");
setupCardNavigation("totalDelivery", "deliveries", "deliveries");
setupCardNavigation("totalPickupDrop", "pickupDrops", "pickupdrops");
setupCardNavigation("totalResLane", "resLane", "total_res_rec");
setupCardNavigation("totalResLaneWte", "resLaneWte", "total_res_wt_rec");
setupCardNavigation("totalVisLaneW", "visLaneW", "total_vis_w_rec");
setupCardNavigation("totalVisLaneWte", "visLaneWte", "total_vis_wt_rec");
setupCardNavigation(
  "totalPeopleOccupant",
  "peopleOccupant",
  "people_occupant_alerts",
);
setupCardNavigation(
  "totalUnauthorizedParking",
  "unauthorizedParking",
  "unauthorized_parking",
);
setupCardNavigation(
  "totalContractorOverstay",
  "contractorOverstay",
  "contractor_overstay",
);
setupCardNavigation(
  "totalVisitorOverstay",
  "visitorOverstay",
  "visitor_overstay",
);
setupCardNavigation(
  "totalDeliveryOverstay",
  "deliveryOverstay",
  "delivery_overstay",
);

/* ===================== ADDITIONAL ANIMATIONS ===================== */
// Add CSS animations dynamically
const style = document.createElement("style");
style.textContent = `
  @keyframes slideInRight {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  @keyframes slideOutRight {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);

// --- Fixed: Add Listener for Report Button ---
// --- Fixed: Add Listeners for Report Buttons (Desktop & Mobile) ---
const downloadReportBtnDesktop = document.getElementById("downloadReportBtn_desktop");
const downloadReportBtnMobile = document.getElementById("downloadReportBtn_mobile");

const handleDownloadReport = async (e) => {
  e.preventDefault();
  // Show dashboard loader with PDF context
  const loaderText = document.querySelector("#pageLoader .loader-text h3");
  const loaderSub = document.querySelector("#pageLoader .loader-text p");
  if (loaderText) loaderText.textContent = "Preparing PDF Data...";
  if (loaderSub) loaderSub.textContent = "Opening secure document...";

  showLoader();

  setTimeout(async () => {
    try {
      console.log("Generating Report Data...");
      await generateReportData();

      if (currentData) {
        await dbapi.setItem("reportData", currentData);
        // Open the report (the new tab will have its own premium 'Assembling' animation)
        window.open("report.html", "_blank");
      } else {
        showNotification("No data to generate report.", "error");
      }
    } catch (e) {
      console.error("Report Generation Error:", e);
      showNotification("Error generating report: " + e.message, "error");
    } finally {
      hideLoader();
      // Reset loader text for next use
      if (loaderText) loaderText.textContent = "Fetching Data...";
      if (loaderSub) loaderSub.textContent = "This may take a moment";
    }
  }, 800);
};

if (downloadReportBtnDesktop) {
  downloadReportBtnDesktop.addEventListener("click", handleDownloadReport);
}

// --- Fixed: Add Listeners for Generate Report Buttons (Desktop & Mobile) ---
const fetchDetailsDesktop = document.getElementById("fetch_details_desktop");
const fetchDetailsMobile = document.getElementById("fetch_details_mobile");

if (fetchDetailsDesktop) {
  fetchDetailsDesktop.addEventListener("click", handleFetchDetails);
}

if (fetchDetailsMobile) {
  fetchDetailsMobile.addEventListener("click", handleFetchDetails);
}
