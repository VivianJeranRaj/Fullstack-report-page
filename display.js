/* ===================== AUTHENTICATION CHECK ===================== */
// Check if user is logged in, redirect to login if not
const userName = sessionStorage.getItem('user_name');
const userPass = sessionStorage.getItem('user_pass');

if (!userName || !userPass) {
  window.location.replace("index.html");
}

/* ===================== GLOBAL STATE ===================== */
let currentData = {};
let filteredData = {};
let searchedData = {};
let baseUrl = "";
let startDate = "";
let endDate = "";
let currentSite = "";
let activeSection = "";
let startDatePicker = null;
let endDatePicker = null;

let activeFilters = {
  startDate: null,
  endDate: null,
  status: [],
  alertType: "",
  mode: "",
  isOverstay: "",
};

/* ===================== FILTER MODAL FUNCTIONS ===================== */
function openFilterModal(section) {
  activeSection = section;

  const isAlertSection =
    section === "peopleOccupant" ||
    section === "unauthorizedParking" ||
    section === "contractorOverstay" ||
    section === "visitorOverstay" ||
    section === "deliveryOverstay";
  const isOverstaySection =
    section === "contractorOverstay" ||
    section === "visitorOverstay" ||
    section === "deliveryOverstay";
  const isEntrySection =
    section === "visitors" ||
    section === "contractors" ||
    section === "deliveries" ||
    section === "pickupdrops";

  const statusGroup = document.getElementById("statusFilterGroup");
  const alertTypesGroup = document.getElementById("alertTypesFilterGroup");
  const modeGroup = document.getElementById("modeFilterGroup");
  const overstayGroup = document.getElementById("overstayFilterGroup");

  if (statusGroup) statusGroup.classList.toggle("hidden", !isAlertSection);
  if (alertTypesGroup)
    alertTypesGroup.classList.toggle(
      "hidden",
      section !== "peopleOccupant" &&
      section !== "contractorOverstay" &&
      section !== "visitorOverstay" &&
      section !== "deliveryOverstay",
    );
  if (overstayGroup)
    overstayGroup.classList.toggle("hidden", !isOverstaySection);
  if (modeGroup) modeGroup.classList.toggle("hidden", !isEntrySection);

  if (!startDatePicker || !endDatePicker) {
    initializeDatePickers();
  }

  document.getElementById("filterModal").classList.remove("hidden");
}

function closeFilterModal() {
  document.getElementById("filterModal").classList.add("hidden");
}

function resetFilters() {
  activeFilters = {
    startDate: null,
    endDate: null,
    status: [],
    alertType: "",
    mode: "",
    isOverstay: "",
  };

  if (startDatePicker) startDatePicker.clear();
  if (endDatePicker) endDatePicker.clear();

  document.querySelectorAll(".status-checkbox").forEach((cb) => {
    cb.checked = false;
  });

  document.getElementById("filterAlertTypes").value = "";
  document.getElementById("filterMode").value = "";
  const filterIsOverstay = document.getElementById("filterIsOverstay");
  if (filterIsOverstay) filterIsOverstay.value = "";

  resetFilteredData();
  resetSearchedData();

  const searchInput = document.getElementById(activeSection + "Search");
  if (searchInput) {
    searchInput.value = "";
  }

  pagination[activeSection].currentPage = 1;
  renderSection(activeSection);
  closeFilterModal();
}

function applyFilters() {
  const startDateValue = document.getElementById("filterStartDate").value;
  const endDateValue = document.getElementById("filterEndDate").value;

  activeFilters.startDate = startDateValue ? new Date(startDateValue) : null;
  activeFilters.endDate = endDateValue ? new Date(endDateValue) : null;
  activeFilters.status = Array.from(
    document.querySelectorAll(".status-checkbox:checked"),
  ).map((cb) => cb.value);
  activeFilters.alertType = document.getElementById("filterAlertTypes").value;
  activeFilters.mode = document.getElementById("filterMode").value;
  const filterIsOverstay = document.getElementById("filterIsOverstay");
  activeFilters.isOverstay = filterIsOverstay ? filterIsOverstay.value : "";

  applyFiltersToSection(activeSection);

  const searchInput = document.getElementById(activeSection + "Search");
  if (searchInput && searchInput.value.trim()) {
    performSearch(activeSection, searchInput.value);
  } else {
    resetSearchedData();
  }

  pagination[activeSection].currentPage = 1;
  renderSection(activeSection);
  closeFilterModal();
}

function applyFiltersToSection(section) {
  const dataKey = getDataKey(section);
  if (!dataKey || !currentData[dataKey]) return;

  let data = [...currentData[dataKey]];

  // Apply date filters
  if (activeFilters.startDate) {
    data = data.filter((item) => {
      const itemDate = new Date(
        item.in_time ||
        item.from_time ||
        item.first_detect_time ||
        item.last_detect_time,
      );
      return itemDate >= activeFilters.startDate;
    });
  }

  if (activeFilters.endDate) {
    data = data.filter((item) => {
      const itemDate = new Date(
        item.in_time ||
        item.from_time ||
        item.first_detect_time ||
        item.last_detect_time,
      );
      return itemDate <= activeFilters.endDate;
    });
  }

  // Apply status filter
  if (
    (section === "peopleOccupant" ||
      section === "unauthorizedParking" ||
      section === "contractorOverstay" ||
      section === "visitorOverstay" ||
      section === "deliveryOverstay") &&
    activeFilters.status.length > 0
  ) {
    data = data.filter((item) => activeFilters.status.includes(item.status));
  }

  // Apply alert type filter
  if (
    (section === "peopleOccupant" ||
      section === "contractorOverstay" ||
      section === "visitorOverstay" ||
      section === "deliveryOverstay") &&
    activeFilters.alertType
  ) {
    data = data.filter(
      (item) => item.alert_type_name === activeFilters.alertType,
    );
  }

  // Apply overstay filter
  if (
    (section === "contractorOverstay" ||
      section === "visitorOverstay" ||
      section === "deliveryOverstay") &&
    activeFilters.isOverstay
  ) {
    const isOverstayBool = activeFilters.isOverstay === "true";
    data = data.filter((item) => checkIsOverstay(item) === isOverstayBool);
  }

  // Apply mode filter
  if (
    activeFilters.mode &&
    (section === "visitors" ||
      section === "contractors" ||
      section === "deliveries" ||
      section === "pickupdrops")
  ) {
    data = data.filter(
      (item) =>
        item.mode_of_entry &&
        item.mode_of_entry.toLowerCase() === activeFilters.mode.toLowerCase(),
    );
  }

  filteredData[dataKey] = data;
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

// Get hour and minutes in format SG dateTime string
function formatToSGDateTime(dateString) {
  if (!dateString) return "N/A";
  const date = new Date(dateString);

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0"); // Months are 0-indexed
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");

  // Returns format: 03-02-2026 17:01
  return `${day}-${month}-${year} ${hours}:${mins}`;
}

// Overstay Duration calculator

// Overstay Duration calculator

function calculateOverstayDuration(fromTime, toTime) {
  if (!fromTime || !toTime) return "N/A";

  const start = new Date(fromTime);
  const end = new Date(toTime);
  const diffMs = end - start;

  if (diffMs < 0) return "0 mins";

  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  // Formats as "1h 5m" or just "9 mins"
  return hours > 0 ? `${hours}h ${mins}m` : `${mins} mins`;
}

function checkIsOverstay(alert) {
  // Debug logging to understand why alerts pass/fail
  const cam_tracks =
    alert.entity?.vehicle_entry?.vehicle_trackings?.map((item) =>
      item.camera_name.toLowerCase().trim(),
    ) || [];

  // Use partial matching instead of exact match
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
  return false;
}

/* ===================== EXPORT FUNCTIONS ===================== */
/* ===================== EXPORT FUNCTIONS ===================== */
function exportToCSV(btnElement) {
  let value = btnElement.value;
  const allData = searchedData[value] || [];
  if (allData.length === 0) {
    alert("No data available");
    return;
  }

  const headers = [
    "S.No",
    "Vehicle Number",
    "Block",
    "Phone",
    "In Time",
    "From Time",
    "Resolved At",
    "Overstay",
  ];

  const rows = allData.map((alert, index) => {
    const isOverstay = checkIsOverstay(alert) ? "True" : "False";

    const rowData = [
      index + 1,
      alert.entity?.number_plate || "N/A",
      alert.entity?.block || "N/A",
      alert.entity?.visitor?.phone || "N/A",
      formatToSGDateTime(alert.entity?.in_time),
      formatToSGDateTime(alert.from_time),
      formatToSGDateTime(alert.resolved_at),
      isOverstay,
    ];
    return rowData
      .map((value) => `"${String(value).replace(/"/g, '""')}"`)
      .join(",");
  });

  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `Overstay_Report_${new Date().toLocaleDateString("en-GB").replace(/\//g, "-")}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ... (pagination and navigation config remains the same)

/* ================= ROW EXPANSION ================= */
function toggleDetailsRow(rowId) {
  const detailsRow = document.getElementById(rowId);
  if (detailsRow) {
    detailsRow.classList.toggle("hidden");
  }
}

function renderContractorOverstay() {
  const allData = searchedData.contractor_overstay || [];
  const data = getPaginatedData(allData, "contractorOverstay");
  const tbody = document.getElementById("contractorOverstayTableBody");

  populateAlertTypeFilter(currentData.contractor_overstay || []);

  updateRecordCount("contractorOverstay", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" style="text-align: center; padding: 40px;">No overstay alerts available</td></tr>';
    renderPagination("contractorOverstay", 0);
    return;
  }

  tbody.innerHTML = data
    .map((alert, index) => {
      const triggeredAt = alert.from_time;
      const details =
        alert.details ||
        alert.description ||
        alert.message ||
        alert.content ||
        alert.info;
      const remarks = alert.comments?.[0]?.remarks || " ";
      const isOverstay = checkIsOverstay(alert) ? "True" : "False";
      const color = isOverstay === "True" ? "#6deb6d" : "red";

      // Details Data Preparation (matching exportToCSV)
      const contractor = alert.entity?.visitors?.[0] || {};
      const detailItems = [
        { label: "Vehicle Number", value: alert.entity?.number_plate || "N/A" },
        { label: "Block", value: alert.entity?.block || "N/A" },
        { label: "Phone", value: contractor.phone || "N/A" },
        { label: "In Time", value: formatDateTime(alert.entity?.in_time) },
        { label: "From Time", value: formatDateTime(alert.from_time) },
        { label: "Resolved", value: formatDateTime(alert.resolved_at) },
      ];

      const detailsHtml = detailItems
        .map(
          (item) => `
        <div class="detail-item">
          <span class="detail-label">${item.label}</span>
          <span class="detail-value">${item.value}</span>
        </div>
      `,
        )
        .join("");

      const rowId = `details-contractor-${index}`;

      return `
        <tr class="clickable-row" onclick="toggleDetailsRow('${rowId}')">
          <td>${formatTriggeredAt(triggeredAt)}</td>
          <td>${alert.alert_type_name || "N/A"}</td>
          <td>${details || "N/A"}</td>
          <td>${alert.status || "N/A"}</td>
          <td>${remarks || "N/A"}</td>
          <td style="color: ${color}; font-weight: bold;">${isOverstay}</td>
        </tr>
        <tr id="${rowId}" class="details-row hidden">
          <td colspan="6">
            <div class="details-content">
              ${detailsHtml}
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  renderPagination("contractorOverstay", allData.length);
}

// Pagination state
const pagination = {
  visitors: { currentPage: 1, perPage: 25 },
  contractors: { currentPage: 1, perPage: 25 },
  deliveries: { currentPage: 1, perPage: 25 },
  pickupdrops: { currentPage: 1, perPage: 25 },
  resLane: { currentPage: 1, perPage: 25 },
  resLaneWte: { currentPage: 1, perPage: 25 },
  visLaneW: { currentPage: 1, perPage: 25 },
  visLaneWte: { currentPage: 1, perPage: 25 },
  peopleOccupant: { currentPage: 1, perPage: 25 },
  unauthorizedParking: { currentPage: 1, perPage: 25 },
  contractorOverstay: { currentPage: 1, perPage: 25 },
  visitorOverstay: { currentPage: 1, perPage: 25 },
  deliveryOverstay: { currentPage: 1, perPage: 25 },
};

/* ===================== NAVIGATION CONFIG ===================== */
const navItems = [
  {
    id: "visitors",
    label: "Visitors",
    icon: "fas fa-users",
    table: "visitorTable",
    count: 0,
  },
  {
    id: "contractors",
    label: "Contractors",
    icon: "fas fa-hard-hat",
    table: "contractorTable",
    count: 0,
  },
  {
    id: "deliveries",
    label: "Deliveries",
    icon: "fas fa-box",
    table: "deliveryTable",
    count: 0,
  },
  {
    id: "pickupdrops",
    label: "Pickup and Drops",
    icon: "fas fa-truck-loading",
    table: "pickupdropTable",
    count: 0,
  },
  {
    id: "resLane",
    label: "Resident Lane",
    icon: "fas fa-home",
    table: "resLaneTable",
    count: 0,
  },
  {
    id: "resLaneWte",
    label: "Resident Lane (No Entry)",
    icon: "fas fa-exclamation-triangle",
    table: "resLaneWteTable",
    count: 0,
  },
  {
    id: "visLaneW",
    label: "Visitor Lane (With Entry)",
    icon: "fas fa-user-check",
    table: "visLaneWTable",
    count: 0,
  },
  {
    id: "visLaneWte",
    label: "Visitor Lane (No Entry)",
    icon: "fas fa-user-times",
    table: "visLaneWteTable",
    count: 0,
  },
  {
    id: "peopleOccupant",
    label: "People Occupant Alerts",
    icon: "fas fa-exclamation-circle",
    table: "peopleOccupantTable",
    count: 0,
  },
  {
    id: "unauthorizedParking",
    label: "Unauthorized Parking",
    icon: "fas fa-ban",
    table: "unauthorizedParkingTable",
    count: 0,
  },
  {
    id: "contractorOverstay",
    label: "Contractor Overstay",
    icon: "fas fa-clock",
    table: "contractorOverstayTable",
    count: 0,
  },
  {
    id: "visitorOverstay",
    label: "Visitor Overstay",
    icon: "fas fa-hourglass-end",
    table: "visitorOverstayTable",
    count: 0,
  },
  {
    id: "deliveryOverstay",
    label: "Delivery Overstay",
    icon: "fas fa-truck",
    table: "deliveryOverstayTable",
    count: 0,
  },
];

/* ===================== UTILITY FUNCTIONS ===================== */
function formatDateTime(isoString) {
  if (!isoString) return "N/A";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "N/A";
    const date =
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0");
    const time =
      String(d.getHours()).padStart(2, "0") +
      ":" +
      String(d.getMinutes()).padStart(2, "0") +
      ":" +
      String(d.getSeconds()).padStart(2, "0");
    return `${date} ${time}`;
  } catch (error) {
    return "N/A";
  }
}

function formatTriggeredAt(isoString) {
  if (!isoString) return "N/A";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "N/A";
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = monthNames[d.getMonth()];
    const day = String(d.getDate()).padStart(2, "0");
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const seconds = String(d.getSeconds()).padStart(2, "0");
    return `${month}-${day} ${hours}:${minutes}:${seconds}`;
  } catch (error) {
    return "N/A";
  }
}

function showLoader() {
  const loader = document.getElementById("pageLoader");
  if (!loader) return;
  loader.style.display = "flex";
  loader.classList.remove("fade-out");
  loader.classList.remove("hidden");
}

function hideLoader() {
  const loader = document.getElementById("pageLoader");
  if (!loader) return;
  loader.classList.add("fade-out");
  setTimeout(() => {
    if (loader.classList.contains("fade-out")) {
      loader.style.display = "none";
    }
  }, 800);
}

/* ===================== HAMBURGER MENU ===================== */
function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  sidebar.classList.toggle("active");

  if (sidebar.classList.contains("active")) {
    document.body.classList.add("sidebar-open");
  } else {
    document.body.classList.remove("sidebar-open");
  }
}

// Close sidebar when clicking outside (using window listener for simplicity)
window.addEventListener('click', function (e) {
  const sidebar = document.getElementById("sidebar");
  const hamburger = document.querySelector(".hamburger-btn");

  if (sidebar.classList.contains("active") &&
    !sidebar.contains(e.target) &&
    !hamburger.contains(e.target)) {
    // If clicking outside sidebar and not on hamburger
    sidebar.classList.remove("active");
    document.body.classList.remove("sidebar-open");
  }
});

// Since the pseudo-element overlay is part of #sidebar, clicking it counts as clicking #sidebar.
// We need to detect if the click was on the ::before pseudo-element.
// We can't do that easily in JS.
// BETTER APPROACH: Add a real overlay element in HTML as planned? 
// I didn't update HTML yet in the previous step (I only looked at it).
// I should add the overlay element in HTML for robust handling.


/* ===================== FLATPICKR INITIALIZATION ===================== */
function initializeDatePickers() {
  if (typeof flatpickr === "undefined") {
    console.error("Flatpickr library not loaded");
    return;
  }

  startDatePicker = flatpickr("#filterStartDate", {
    enableTime: true,
    dateFormat: "Y-m-d H:i",
    time_24hr: true,
    disableMobile: "true",
    onChange: function (selectedDates, dateStr, instance) {
      if (endDatePicker && selectedDates[0]) {
        endDatePicker.set("minDate", selectedDates[0]);
      }
    },
  });

  endDatePicker = flatpickr("#filterEndDate", {
    enableTime: true,
    dateFormat: "Y-m-d H:i",
    time_24hr: true,
  });
}

/* ===================== LOAD DATA FROM DB ===================== */
async function loadDataFromDB() {
  try {
    const data = await dbapi.getItem("dashboardData");
    const savedSection = sessionStorage.getItem("activeSection");

    if (!data) {
      console.warn("No dashboard data found in IndexedDB. Redirecting...");
      alert("Please select a site first.");
      window.location.replace("proj.html");
      return false;
    }

    currentData = data.currentData || {};
    currentSite = data.currentSite || "";
    baseUrl = data.baseUrl || "";
    startDate = data.fromDate || "";
    endDate = data.toDate || "";
    activeSection = savedSection || "visitors"; // Default to visitors if missing

    resetFilteredData();
    resetSearchedData();

    document.getElementById("siteName").textContent =
      currentSite.charAt(0).toUpperCase() + currentSite.slice(1);
    document.getElementById("fromDate").textContent = data.fromDate || "N/A";
    document.getElementById("toDate").textContent = data.toDate || "N/A";

    // Update Nav Counts
    const updateNavCount = (index, count) => {
      if (navItems[index]) navItems[index].count = count;
    };

    updateNavCount(0, currentData.visitors?.length || 0);
    updateNavCount(1, currentData.contractors?.length || 0);
    updateNavCount(2, currentData.deliveries?.length || 0);
    updateNavCount(3, currentData.pickupdrops?.length || 0);
    updateNavCount(4, currentData.total_res_rec?.length || 0);
    updateNavCount(5, currentData.total_res_wt_rec?.length || 0);
    updateNavCount(6, currentData.total_vis_w_rec?.length || 0);
    updateNavCount(7, currentData.total_vis_wt_rec?.length || 0);
    updateNavCount(8, currentData.people_occupant_alerts?.length || 0);
    updateNavCount(9, currentData.unauthorized_parking?.length || 0);
    updateNavCount(10, currentData.contractor_overstay?.length || 0);
    updateNavCount(11, currentData.visitor_overstay?.length || 0);
    updateNavCount(12, currentData.delivery_overstay?.length || 0);

    return true;
  } catch (error) {
    console.error("Error loading DB data:", error);
    alert("Error loading data. Redirecting to dashboard...");
    window.location.href = "proj.html";
    return false;
  }
}

function resetFilteredData() {
  filteredData = {
    visitors: [...(currentData.visitors || [])],
    contractors: [...(currentData.contractors || [])],
    deliveries: [...(currentData.deliveries || [])],
    pickupdrops: [...(currentData.pickupdrops || [])],
    total_res_rec: [...(currentData.total_res_rec || [])],
    total_res_wt_rec: [...(currentData.total_res_wt_rec || [])],
    total_vis_w_rec: [...(currentData.total_vis_w_rec || [])],
    total_vis_wt_rec: [...(currentData.total_vis_wt_rec || [])],
    people_occupant_alerts: [...(currentData.people_occupant_alerts || [])],
    unauthorized_parking: [...(currentData.unauthorized_parking || [])],
    contractor_overstay: [...(currentData.contractor_overstay || [])],
    visitor_overstay: [...(currentData.visitor_overstay || [])],
    delivery_overstay: [...(currentData.delivery_overstay || [])],
  };
}

function resetSearchedData() {
  searchedData = {
    visitors: [...(filteredData.visitors || [])],
    contractors: [...(filteredData.contractors || [])],
    deliveries: [...(filteredData.deliveries || [])],
    pickupdrops: [...(filteredData.pickupdrops || [])],
    total_res_rec: [...(filteredData.total_res_rec || [])],
    total_res_wt_rec: [...(filteredData.total_res_wt_rec || [])],
    total_vis_w_rec: [...(filteredData.total_vis_w_rec || [])],
    total_vis_wt_rec: [...(filteredData.total_vis_wt_rec || [])],
    people_occupant_alerts: [...(filteredData.people_occupant_alerts || [])],
    unauthorized_parking: [...(filteredData.unauthorized_parking || [])],
    contractor_overstay: [...(filteredData.contractor_overstay || [])],
    visitor_overstay: [...(filteredData.visitor_overstay || [])],
    delivery_overstay: [...(filteredData.delivery_overstay || [])],
  };
}

/* ===================== BUILD SIDEBAR NAVIGATION ===================== */
function buildSidebar() {
  const nav = document.getElementById("sidebarNav");
  nav.innerHTML = navItems
    .map((item) => {
      return `
    <div class="nav-item ${item.id === activeSection ? "active" : ""}" data-section="${item.id}">
      <div class="nav-content">
        <span class="nav-icon"><i class="${item.icon}"></i></span>
        <span class="nav-label">${item.label}</span>
      </div>
    </div>
  `;
    })
    .join("");

  document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", function () {
      const sidebar = document.getElementById("sidebar");
      sidebar.classList.remove("active");
      document.body.classList.remove("sidebar-open"); // Fix: Close overlay
      switchSection(this.getAttribute("data-section"));
    });
  });
}

/* ===================== SWITCH SECTION ===================== */
function switchSection(sectionId) {
  activeSection = sectionId;
  sessionStorage.setItem("activeSection", sectionId);
  pagination[sectionId].currentPage = 1;

  document.querySelectorAll(".nav-item").forEach((item, index) => {
    item.classList.remove("active");
    if (navItems[index] && navItems[index].id === sectionId) {
      item.classList.add("active");
    }
  });

  document.querySelectorAll(".table-container").forEach((table) => {
    table.classList.add("hidden");
  });

  const activeNav = navItems.find((item) => item.id === sectionId);
  if (activeNav) {
    const titleEl = document.getElementById("pageTitle");
    if (titleEl) titleEl.textContent = activeNav.label;

    const tableElement = document.getElementById(activeNav.table);
    if (tableElement) {
      tableElement.classList.remove("hidden");
      const searchInput = document.getElementById(sectionId + "Search");
      if (searchInput) {
        searchInput.value = "";
      }

      const dataKey = getDataKey(sectionId);
      if (dataKey) {
        searchedData[dataKey] = [...filteredData[dataKey]];
      }

      renderSection(sectionId); // This calls the specific render functions
    }
  }
}

/* ===================== DATA KEY MAPPING ===================== */
function getDataKey(section) {
  const dataKeyMap = {
    visitors: "visitors",
    contractors: "contractors",
    deliveries: "deliveries",
    pickupdrops: "pickupdrops",
    resLane: "total_res_rec",
    resLaneWte: "total_res_wt_rec",
    visLaneW: "total_vis_w_rec",
    visLaneWte: "total_vis_wt_rec",
    peopleOccupant: "people_occupant_alerts",
    unauthorizedParking: "unauthorized_parking",
    contractorOverstay: "contractor_overstay",
    visitorOverstay: "visitor_overstay",
    deliveryOverstay: "delivery_overstay",
  };
  return dataKeyMap[section];
}

/* ===================== FILTER MODAL FUNCTIONS ===================== */
function openFilterModal(section) {
  activeSection = section;

  const isAlertSection =
    section === "peopleOccupant" ||
    section === "unauthorizedParking" ||
    section === "contractorOverstay" ||
    section === "visitorOverstay" ||
    section === "deliveryOverstay";
  const isEntrySection =
    section === "visitors" ||
    section === "contractors" ||
    section === "deliveries" ||
    section === "pickupdrops";

  const statusGroup = document.getElementById("statusFilterGroup");
  const alertTypesGroup = document.getElementById("alertTypesFilterGroup");
  const modeGroup = document.getElementById("modeFilterGroup");

  if (statusGroup) statusGroup.classList.toggle("hidden", !isAlertSection);
  if (alertTypesGroup)
    alertTypesGroup.classList.toggle(
      "hidden",
      section !== "peopleOccupant" &&
      section !== "contractorOverstay" &&
      section !== "visitorOverstay" &&
      section !== "deliveryOverstay",
    );
  if (modeGroup) modeGroup.classList.toggle("hidden", !isEntrySection);

  if (!startDatePicker || !endDatePicker) {
    initializeDatePickers();
  }

  document.getElementById("filterModal").classList.remove("hidden");
}

function closeFilterModal() {
  document.getElementById("filterModal").classList.add("hidden");
}

function resetFilters() {
  activeFilters = {
    startDate: null,
    endDate: null,
    status: [],
    alertType: "",
    mode: "",
  };

  if (startDatePicker) startDatePicker.clear();
  if (endDatePicker) endDatePicker.clear();

  document.querySelectorAll(".status-checkbox").forEach((cb) => {
    cb.checked = false;
  });

  document.getElementById("filterAlertTypes").value = "";
  document.getElementById("filterMode").value = "";

  resetFilteredData();
  resetSearchedData();

  const searchInput = document.getElementById(activeSection + "Search");
  if (searchInput) {
    searchInput.value = "";
  }

  pagination[activeSection].currentPage = 1;
  renderSection(activeSection);
  closeFilterModal();
}

function applyFilters() {
  const startDateValue = document.getElementById("filterStartDate").value;
  const endDateValue = document.getElementById("filterEndDate").value;

  activeFilters.startDate = startDateValue ? new Date(startDateValue) : null;
  activeFilters.endDate = endDateValue ? new Date(endDateValue) : null;
  activeFilters.status = Array.from(
    document.querySelectorAll(".status-checkbox:checked"),
  ).map((cb) => cb.value);
  activeFilters.alertType = document.getElementById("filterAlertTypes").value;
  activeFilters.mode = document.getElementById("filterMode").value;

  applyFiltersToSection(activeSection);

  const searchInput = document.getElementById(activeSection + "Search");
  if (searchInput && searchInput.value.trim()) {
    performSearch(activeSection, searchInput.value);
  } else {
    resetSearchedData();
  }

  pagination[activeSection].currentPage = 1;
  renderSection(activeSection);
  closeFilterModal();
}

function applyFiltersToSection(section) {
  const dataKey = getDataKey(section);
  if (!dataKey || !currentData[dataKey]) return;

  let data = [...currentData[dataKey]];

  // Apply date filters
  if (activeFilters.startDate) {
    data = data.filter((item) => {
      const itemDate = new Date(
        item.in_time ||
        item.from_time ||
        item.first_detect_time ||
        item.last_detect_time,
      );
      return itemDate >= activeFilters.startDate;
    });
  }

  if (activeFilters.endDate) {
    data = data.filter((item) => {
      const itemDate = new Date(
        item.in_time ||
        item.from_time ||
        item.first_detect_time ||
        item.last_detect_time,
      );
      return itemDate <= activeFilters.endDate;
    });
  }

  // Apply status filter
  if (
    (section === "peopleOccupant" ||
      section === "unauthorizedParking" ||
      section === "contractorOverstay" ||
      section === "visitorOverstay" ||
      section === "deliveryOverstay") &&
    activeFilters.status.length > 0
  ) {
    data = data.filter((item) => activeFilters.status.includes(item.status));
  }

  // Apply alert type filter
  if (
    (section === "peopleOccupant" ||
      section === "contractorOverstay" ||
      section === "visitorOverstay" ||
      section === "deliveryOverstay") &&
    activeFilters.alertType
  ) {
    data = data.filter(
      (item) => item.alert_type_name === activeFilters.alertType,
    );
  }

  // Apply mode filter
  if (
    activeFilters.mode &&
    (section === "visitors" ||
      section === "contractors" ||
      section === "deliveries" ||
      section === "pickupdrops")
  ) {
    data = data.filter(
      (item) =>
        item.mode_of_entry &&
        item.mode_of_entry.toLowerCase() === activeFilters.mode.toLowerCase(),
    );
  }

  filteredData[dataKey] = data;
}

/* ===================== SEARCH FUNCTION ===================== */
function handleSearch(section, searchValue) {
  performSearch(section, searchValue);
  pagination[section].currentPage = 1;
  renderSection(section);
}

function performSearch(section, searchValue) {
  const dataKey = getDataKey(section);
  if (!dataKey) return;

  const searchTerm = searchValue.toLowerCase().trim();

  if (!searchTerm) {
    searchedData[dataKey] = [...filteredData[dataKey]];
    return;
  }

  const baseData = filteredData[dataKey] || [];

  searchedData[dataKey] = baseData.filter((item) => {
    let searchableText = "";

    if (section === "visitors" || section === "contractors") {
      const person = item.visitors?.[0] || {};
      searchableText = [
        person.name || "",
        person.phone || "",
        item.number_plate || "",
        item.mode_of_entry || "",
        person.fin_number || "",
      ]
        .join(" ")
        .toLowerCase();
    } else if (section === "deliveries") {
      searchableText = [
        item.block || "",
        item.phone || "",
        item.number_plate || "",
        item.sub_visitor_type || "",
        item.mode_of_entry || "",
      ]
        .join(" ")
        .toLowerCase();
    } else if (section === "pickupdrops") {
      searchableText = [
        item.block || "",
        item.number_plate || "",
        item.name || "",
        item.sub_visitor_type || "",
        item.mode_of_entry || "",
      ]
        .join(" ")
        .toLowerCase();
    } else if (section === "resLane" || section === "resLaneWte") {
      searchableText = [item.number_plate || "", item.owner_name || ""]
        .join(" ")
        .toLowerCase();
    } else if (section === "visLaneW" || section === "visLaneWte") {
      searchableText = [item.number_plate || "", item.owner_name || ""]
        .join(" ")
        .toLowerCase();
    } else if (
      section === "peopleOccupant" ||
      section === "contractorOverstay" ||
      section === "visitorOverstay" ||
      section === "deliveryOverstay"
    ) {
      const details = item.details || item.description || item.message || "";
      const remarks = item.comments?.[0]?.remarks || "";
      searchableText = [
        item.alert_type_name || "",
        details,
        item.status || "",
        remarks,
      ]
        .join(" ")
        .toLowerCase();
    } else if (section === "unauthorizedParking") {
      const details = item.description || "";
      const remarks = item.comments?.[0]?.remarks || "";
      searchableText = [details, item.status || "", remarks]
        .join(" ")
        .toLowerCase();
    } else {
      searchableText = JSON.stringify(item).toLowerCase();
    }

    return searchableText.includes(searchTerm);
  });
}

/* ===================== PAGINATION ===================== */
function renderPagination(section, localCount) {
  const paginationDiv = document.getElementById(`${section}Pagination`);
  if (!paginationDiv) return;

  const { currentPage, perPage } = pagination[section];

  // Use API total count if available, otherwise fall back to local array length
  const dataKey = getDataKey(section);
  const totalRecords = currentData.counts?.[dataKey] ?? localCount;

  const totalPages = Math.ceil(totalRecords / perPage);

  if (totalPages <= 1) {
    paginationDiv.innerHTML = "";
    return;
  }

  let html = `
    <button onclick="changePage('${section}', ${currentPage - 1})" ${currentPage === 1 ? "disabled" : ""
    }>
      <i class="fas fa-chevron-left"></i>
    </button>
  `;

  const maxVisible = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  let endPage = Math.min(totalPages, startPage + maxVisible - 1);

  if (endPage - startPage < maxVisible - 1) {
    startPage = Math.max(1, endPage - maxVisible + 1);
  }

  if (startPage > 1) {
    html += `<button onclick="changePage('${section}', 1)">1</button>`;
    if (startPage > 2) html += `<span class="page-info">...</span>`;
  }

  for (let i = startPage; i <= endPage; i++) {
    html += `<button onclick="changePage('${section}', ${i})" ${i === currentPage ? 'class="active"' : ""
      }>${i}</button>`;
  }

  if (endPage < totalPages) {
    if (endPage < totalPages - 1) html += `<span class="page-info">...</span>`;
    html += `<button onclick="changePage('${section}', ${totalPages})">${totalPages}</button>`;
  }

  html += `
    <button onclick="changePage('${section}', ${currentPage + 1})" ${currentPage === totalPages ? "disabled" : ""
    }>
      <i class="fas fa-chevron-right"></i>
    </button>
  `;

  paginationDiv.innerHTML = html;
}

async function changePage(section, page) {
  const dataKey = getDataKey(section);
  const totalEntries = currentData.counts?.[dataKey] || 0;
  const cachedCount = currentData[dataKey]?.length || 0;
  const cachedPages = Math.ceil(cachedCount / 25); // how many pages are already cached

  if (page > cachedPages && totalEntries > cachedCount) {
    // Show inline loading in table body while fetching
    const tbodyMap = {
      visitors: "visitorTableBody", contractors: "contractorTableBody",
      deliveries: "deliveryTableBody", pickupdrops: "pickupdropTableBody",
      resLane: "resLaneTableBody", resLaneWte: "resLaneWteTableBody",
      visLaneW: "visLaneWTableBody", visLaneWte: "visLaneWteTableBody",
      peopleOccupant: "peopleOccupantTableBody",
      unauthorizedParking: "unauthorizedParkingTableBody",
      contractorOverstay: "contractorOverstayTableBody",
      visitorOverstay: "visitorOverstayTableBody",
      deliveryOverstay: "deliveryOverstayTableBody",
    };
    const tbody = document.getElementById(tbodyMap[section]);
    if (tbody) {
      const colspan = tbody.closest("table")?.querySelector("thead tr")?.children?.length || 6;
      tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align:center;padding:40px;">
        <i class="fas fa-spinner fa-spin" style="font-size:1.5rem;color:#6366f1;margin-right:8px;"></i>
        Loading page ${page}...
      </td></tr>`;
    }

    try {
      // Fetch ALL missing pages in order so the flat array fills contiguously
      for (let p = cachedPages + 1; p <= page; p++) {
        await fetchPageData(section, p);
      }
    } catch (err) {
      console.error("Failed to fetch page data:", err);
      if (tbody) {
        const colspan = tbody.closest("table")?.querySelector("thead tr")?.children?.length || 6;
        tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align:center;padding:40px;color:#ef4444;">
          Failed to load data. Please try again.
        </td></tr>`;
        return;
      }
    }
  }

  pagination[section].currentPage = page;
  renderSection(section);

  const tableContainer = document.querySelector(
    `#${navItems.find((n) => n.id === section)?.table}`,
  );
  if (tableContainer) {
    tableContainer.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function getPaginatedData(data, section) {
  const { currentPage, perPage } = pagination[section];
  const start = (currentPage - 1) * perPage;
  const end = start + perPage;
  return data.slice(start, end);
}

/* ===================== RENDER FUNCTIONS ===================== */
function renderSection(section) {
  switch (section) {
    case "visitors":
      renderVisitors();
      break;
    case "contractors":
      renderContractors();
      break;
    case "deliveries":
      renderDeliveries();
      break;
    case "pickupdrops":
      renderPickupdrops();
      break;
    case "resLane":
      renderResLane();
      break;
    case "resLaneWte":
      renderResLaneWte();
      break;
    case "visLaneW":
      renderVisLaneW();
      break;
    case "visLaneWte":
      renderVisLaneWte();
      break;
    case "peopleOccupant":
      renderPeopleOccupantAlerts();
      break;
    case "unauthorizedParking":
      renderUnauthorizedParking();
      break;
    case "contractorOverstay":
      renderContractorOverstay();
      break;
    case "visitorOverstay":
      renderVisitorOverstay();
      break;
    case "deliveryOverstay":
      renderDeliveryOverstay();
      break;
  }
}

function updateRecordCount(section, localCount) {
  const countElement = document.getElementById(section + "Count");
  if (countElement) {
    // Use API total if available (counts are keyed by dataKey, need to resolve)
    const dataKey = getDataKey(
      section === "visitor" ? "visitors"
      : section === "contractor" ? "contractors"
      : section === "delivery" ? "deliveries"
      : section === "pickupDrop" ? "pickupdrops"
      : section === "resLane" ? "resLane"
      : section === "resLaneWte" ? "resLaneWte"
      : section === "visLaneW" ? "visLaneW"
      : section === "visLaneWte" ? "visLaneWte"
      : section === "peopleOccupant" ? "peopleOccupant"
      : section === "unauthorizedParking" ? "unauthorizedParking"
      : section === "contractorOverstay" ? "contractorOverstay"
      : section === "visitorOverstay" ? "visitorOverstay"
      : section === "deliveryOverstay" ? "deliveryOverstay"
      : section
    );
    const count = currentData.counts?.[dataKey] ?? localCount;
    countElement.textContent = `${count} record${count !== 1 ? "s" : ""}`;
  }
}

function getSerialNumber(section, index) {
  const { currentPage, perPage } = pagination[section];
  return (currentPage - 1) * perPage + index + 1;
}

function renderVisitors() {
  const allData = searchedData.visitors || [];
  const data = getPaginatedData(allData, "visitors");
  const tbody = document.getElementById("visitorTableBody");

  updateRecordCount("visitor", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" style="text-align: center; padding: 40px;">No visitor data available</td></tr>';
    renderPagination("visitors", 0);
    return;
  }

  tbody.innerHTML = data
    .map((n, index) => {
      const visitor = n.visitors?.[0] || {};
      return `
      <tr>
        <td data-label="S.No">${getSerialNumber("visitors", index)}</td>
        <td data-label="Name">${visitor.name
          ? visitor.name.charAt(0).toUpperCase() + visitor.name.slice(1)
          : "N/A"
        }</td>
        <td data-label="Mode">${n.mode_of_entry
          ? n.mode_of_entry.charAt(0).toUpperCase() + n.mode_of_entry.slice(1)
          : "N/A"
        }</td>
        <td data-label="License">${n.number_plate || "N/A"}</td>
        <td data-label="Phone">${visitor.phone || "N/A"}</td>
        <td data-label="IN Time">${formatDateTime(n.in_time)}</td>
        <td data-label="OUT Time">${formatDateTime(n.out_time)}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("visitors", allData.length);
}

function renderContractors() {
  const allData = searchedData.contractors || [];
  const data = getPaginatedData(allData, "contractors");
  const tbody = document.getElementById("contractorTableBody");

  updateRecordCount("contractor", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="8" style="text-align: center; padding: 40px;">No contractor data available</td></tr>';
    renderPagination("contractors", 0);
    return;
  }

  tbody.innerHTML = data
    .map((n, index) => {
      let in_time = "-";
      let out_time = "-";
      const contractor = n.visitors?.[0] || {};
      if (n.in_time && n.in_time !== "N/A") in_time = n.in_time;
      if (n.out_time && n.out_time !== "N/A") out_time = n.out_time;

      return `
      <tr>
        <td data-label="S.No">${getSerialNumber("contractors", index)}</td>
        <td data-label="Name">${contractor.name
          ? contractor.name.charAt(0).toUpperCase() + contractor.name.slice(1)
          : "N/A"
        }</td>
        <td data-label="Mode">${n.mode_of_entry
          ? n.mode_of_entry.charAt(0).toUpperCase() + n.mode_of_entry.slice(1)
          : "N/A"
        }</td>
        <td data-label="License">${n.number_plate || "N/A"}</td>
        <td data-label="Phone">${contractor.phone || "N/A"}</td>
        <td data-label="FIN">${contractor.fin_number?.toUpperCase() || "N/A"}</td>
        <td data-label="IN Time">${in_time === "-" ? "N/A" : formatDateTime(in_time)}</td>
        <td data-label="OUT Time">${out_time === "-" ? "N/A" : formatDateTime(out_time)}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("contractors", allData.length);
}

function renderDeliveries() {
  const allData = searchedData.deliveries || [];
  const data = getPaginatedData(allData, "deliveries");
  const tbody = document.getElementById("deliveryTableBody");

  updateRecordCount("delivery", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="8" style="text-align: center; padding: 40px;">No delivery data available</td></tr>';
    renderPagination("deliveries", 0);
    return;
  }

  tbody.innerHTML = data
    .map((n, index) => {
      return `
      <tr>
        <td data-label="S.No">${getSerialNumber("deliveries", index)}</td>
        <td data-label="Block">${n.block || "N/A"}</td>
        <td data-label="Mode">${n.mode_of_entry
          ? n.mode_of_entry.charAt(0).toUpperCase() + n.mode_of_entry.slice(1)
          : "N/A"
        }</td>
        <td data-label="License">${n.number_plate || "N/A"}</td>
        <td data-label="Phone">${n.phone || "N/A"}</td>
        <td data-label="Type">${n.sub_visitor_type || "N/A"}</td>
        <td data-label="IN Time">${formatDateTime(n.in_time)}</td>
        <td data-label="OUT Time">${formatDateTime(n.out_time)}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("deliveries", allData.length);
}

function renderPickupdrops() {
  const allData = searchedData.pickupdrops || [];
  const data = getPaginatedData(allData, "pickupdrops");
  const tbody = document.getElementById("pickupdropTableBody");

  updateRecordCount("pickupDrop", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="8" style="text-align: center; padding: 40px;">No pickup drop data available</td></tr>';
    renderPagination("pickupdrops", 0);
    return;
  }

  tbody.innerHTML = data
    .map((n, index) => {
      return `
      <tr>
        <td data-label="S.No">${getSerialNumber("pickupdrops", index)}</td>
        <td data-label="Block">${n.block || "N/A"}</td>
        <td data-label="Mode">${n.mode_of_entry
          ? n.mode_of_entry.charAt(0).toUpperCase() + n.mode_of_entry.slice(1)
          : "N/A"
        }</td>
        <td data-label="License">${n.number_plate || "N/A"}</td>
        <td data-label="Phone">${n.phone || "N/A"}</td>
        <td data-label="Type">${n.sub_visitor_type || "N/A"}</td>
        <td data-label="IN Time">${formatDateTime(n.in_time)}</td>
        <td data-label="OUT Time">${formatDateTime(n.out_time)}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("pickupdrops", allData.length);
}

function renderResLane() {
  const allData = searchedData.total_res_rec || [];
  const data = getPaginatedData(allData, "resLane");
  const tbody = document.getElementById("resLaneTableBody");

  updateRecordCount("resLane", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="5" style="text-align: center; padding: 40px;">No resident lane data available</td></tr>';
    renderPagination("resLane", 0);
    return;
  }

  tbody.innerHTML = data
    .map((entry) => {
      const entry_img = entry.number_plate_image?.[0] || "";
      return `
      <tr>
        <td data-label="License Plate">${entry.number_plate || "N/A"}</td>
        <td data-label="Resident Name">${entry.owner_name || "N/A"}</td>          
        <td class="lane-img-cell"><img src="${entry_img}" alt="Lane" class="lane-img" onerror="this.style.display='none'"></td>
        <td data-label="Entry Time">${formatDateTime(entry.first_detect_time || "N/A")}</td>
        <td data-label="Exit Time">${formatDateTime(entry.last_detect_time || "N/A")}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("resLane", allData.length);
}

function renderResLaneWte() {
  const allData = searchedData.total_res_wt_rec || [];
  const data = getPaginatedData(allData, "resLaneWte");
  const tbody = document.getElementById("resLaneWteTableBody");

  updateRecordCount("resLaneWte", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" style="text-align: center; padding: 40px;">No data available</td></tr>';
    renderPagination("resLaneWte", 0);
    return;
  }

  tbody.innerHTML = data
    .map((entry) => {
      const entry_img = entry.number_plate_image?.[0] || "";
      return `
      <tr>
        <td>${entry.number_plate || "N/A"}</td>                  
        <td class="lane-img-cell"><img src="${entry_img}" alt="Lane" class="lane-img" onerror="this.style.display='none'"></td>
        <td>${formatDateTime(entry.first_detect_time || "N/A")}</td>
        <td>${formatDateTime(entry.last_detect_time || "N/A")}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("resLaneWte", allData.length);
}

function renderVisLaneW() {
  const allData = searchedData.total_vis_w_rec || [];
  const data = getPaginatedData(allData, "visLaneW");
  const tbody = document.getElementById("visLaneWTableBody");

  updateRecordCount("visLaneW", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="5" style="text-align: center; padding: 40px;">No data available</td></tr>';
    renderPagination("visLaneW", 0);
    return;
  }

  tbody.innerHTML = data
    .map((entry) => {
      const entry_img = entry.number_plate_image?.[0] || "";
      return `
      <tr>
        <td data-label="License Plate">${entry.number_plate || "N/A"}</td> 
        <td data-label="Visitor Name">${entry.owner_name || "N/A"}</td>                  
        <td class="lane-img-cell"><img src="${entry_img}" alt="Lane" class="lane-img" onerror="this.style.display='none'"></td>
        <td data-label="Entry Time">${formatDateTime(entry.first_detect_time || "N/A")}</td>
        <td data-label="Status">${formatDateTime(entry.last_detect_time || "N/A")}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("visLaneW", allData.length);
}

function renderVisLaneWte() {
  const allData = searchedData.total_vis_wt_rec || [];
  const data = getPaginatedData(allData, "visLaneWte");
  const tbody = document.getElementById("visLaneWteTableBody");

  updateRecordCount("visLaneWte", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" style="text-align: center; padding: 40px;">No data available</td></tr>';
    renderPagination("visLaneWte", 0);
    return;
  }

  tbody.innerHTML = data
    .map((entry) => {
      const entry_img = entry.number_plate_image?.[0] || "";
      return `
      <tr>
        <td>${entry.number_plate || "N/A"}</td>                  
        <td class="lane-img-cell"><img src="${entry_img}" alt="Lane" class="lane-img" onerror="this.style.display='none'"></td>
        <td>${formatDateTime(entry.first_detect_time || "N/A")}</td>
        <td>${formatDateTime(entry.last_detect_time || "N/A")}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("visLaneWte", allData.length);
}

function populateAlertTypeFilter(alerts) {
  const select = document.getElementById("filterAlertTypes");
  const savedValue = select.value;

  select.innerHTML = `<option value="">All Types</option>`;

  const uniqueTypes = [
    ...new Set(alerts.map((alert) => alert.alert_type_name).filter(Boolean)),
  ].sort();

  uniqueTypes.forEach((type) => {
    const option = document.createElement("option");
    option.value = type;
    option.textContent = type;
    select.appendChild(option);
  });

  if (savedValue) {
    select.value = savedValue;
  }
}

function renderPeopleOccupantAlerts() {
  const allData = searchedData.people_occupant_alerts || [];
  const data = getPaginatedData(allData, "peopleOccupant");
  const tbody = document.getElementById("peopleOccupantTableBody");

  populateAlertTypeFilter(currentData.people_occupant_alerts || []);
  updateRecordCount("peopleOccupant", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" style="text-align: center; padding: 40px;">No alerts available</td></tr>';
    renderPagination("peopleOccupant", 0);
    return;
  }

  tbody.innerHTML = data
    .map((alert) => {
      const triggeredAt = alert.from_time || alert.created_at || new Date().toISOString();
      // Details: try to get the most relevant info
      const details =
        alert.details ||
        alert.description ||
        alert.message ||
        alert.content ||
        alert.info ||
        alert.camera_name;

      const remarks = alert.comments?.[0]?.remarks || " ";

      return `
        <tr>
          <td data-label="Triggered At">${formatTriggeredAt(triggeredAt)}</td>
          <td data-label="Details">${details || "N/A"}</td>
          <td data-label="Status">${alert.status || "N/A"}</td>
          <td data-label="Remarks">${remarks || "N/A"}</td>
        </tr>
      `;
    })
    .join("");

  renderPagination("peopleOccupant", allData.length);
}

function renderUnauthorizedParking() {
  const allData = searchedData.unauthorized_parking || [];
  const data = getPaginatedData(allData, "unauthorizedParking");
  const tbody = document.getElementById("unauthorizedParkingTableBody");

  updateRecordCount("unauthorizedParking", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" style="text-align: center; padding: 40px;">No alerts available</td></tr>';
    renderPagination("unauthorizedParking", 0);
    return;
  }

  tbody.innerHTML = data
    .map((alert) => {
      const triggeredAt = alert.from_time;
      const details = alert.description;
      const remarks = alert.comments?.[0]?.remarks || " ";

      return `
      <tr>
        <td data-label="Triggered At">${formatTriggeredAt(triggeredAt)}</td>          
        <td data-label="Details">${details || "N/A"}</td>
        <td data-label="Status">${alert.status || "N/A"}</td>
        <td data-label="Remarks">${remarks || "N/A"}</td>
      </tr>
    `;
    })
    .join("");

  renderPagination("unauthorizedParking", allData.length);
}

/* ================= ROW EXPANSION ================= */
function toggleDetailsRow(rowId) {
  const detailsRow = document.getElementById(rowId);
  if (detailsRow) {
    detailsRow.classList.toggle("hidden");
  }
}

function renderContractorOverstay() {
  const allData = searchedData.contractor_overstay || [];
  const data = getPaginatedData(allData, "contractorOverstay");
  const tbody = document.getElementById("contractorOverstayTableBody");

  populateAlertTypeFilter(currentData.contractor_overstay || []);

  updateRecordCount("contractorOverstay", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" style="text-align: center; padding: 40px;">No overstay alerts available</td></tr>';
    renderPagination("contractorOverstay", 0);
    return;
  }

  tbody.innerHTML = data
    .map((alert, index) => {
      const triggeredAt = alert.from_time;
      const details =
        alert.details ||
        alert.description ||
        alert.message ||
        alert.content ||
        alert.info;
      const remarks = alert.comments?.[0]?.remarks || " ";
      let isOverstay = "False";
      let color = "red";
      if (remarks === "Auto resolved by system") {
        const cam_tracks =
          alert.entity?.vehicle_entry?.vehicle_trackings?.map((item) =>
            item.camera_name.toLowerCase().trim(),
          ) || [];

        const hasEntry = cam_tracks.some((track) =>
          entryKeywords.includes(track),
        );
        const hasExit = cam_tracks.some((track) =>
          exitKeywords.includes(track),
        );

        if (
          cam_tracks.length >= 2 &&
          hasEntry &&
          hasExit &&
          alert.s3_image_path
        ) {
          isOverstay = "True";
          color = "#6deb6d";
        }
      }

      // Details Data Preparation (matching exportToCSV)
      const contractor = alert.entity?.visitors?.[0] || {};
      const detailItems = [
        { label: "Vehicle Number", value: alert.entity?.number_plate || "N/A" },
        { label: "Block", value: alert.entity?.block || "N/A" },
        { label: "Phone", value: contractor.phone || "N/A" },
        { label: "In Time", value: formatDateTime(alert.entity?.in_time) },
        { label: "From Time", value: formatDateTime(alert.from_time) },
        { label: "Resolved", value: formatDateTime(alert.resolved_at) },
      ];

      const detailsHtml = detailItems
        .map(
          (item) => `
        <div class="detail-item">
          <span class="detail-label">${item.label}</span>
          <span class="detail-value">${item.value}</span>
        </div>
      `,
        )
        .join("");

      const rowId = `details-contractor-${index}`;

      return `
        <tr class="clickable-row" onclick="toggleDetailsRow('${rowId}')">
          <td>${formatTriggeredAt(triggeredAt)}</td>
          <td>${alert.alert_type_name || "N/A"}</td>
          <td>${details || "N/A"}</td>
          <td>${alert.status || "N/A"}</td>
          <td>${remarks || "N/A"}</td>
          <td style="color: ${color}; font-weight: bold;">${isOverstay}</td>
        </tr>
        <tr id="${rowId}" class="details-row hidden">
          <td colspan="6">
            <div class="details-content">
              ${detailsHtml}
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  renderPagination("contractorOverstay", allData.length);
}

function renderVisitorOverstay() {
  const allData = searchedData.visitor_overstay || [];
  const data = getPaginatedData(allData, "visitorOverstay");
  const tbody = document.getElementById("visitorOverstayTableBody");

  populateAlertTypeFilter(currentData.visitor_overstay || []);

  updateRecordCount("visitorOverstay", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" style="text-align: center; padding: 40px;">No overstay alerts available</td></tr>';
    renderPagination("visitorOverstay", 0);
    return;
  }

  tbody.innerHTML = data
    .map((alert, index) => {
      const triggeredAt = alert.from_time;
      const details =
        alert.details ||
        alert.description ||
        alert.message ||
        alert.content ||
        alert.info;
      const remarks = alert.comments?.[0]?.remarks || " ";
      const isOverstay = checkIsOverstay(alert) ? "True" : "False";
      const color = isOverstay === "True" ? "#6deb6d" : "red";

      // Details Data Preparation
      const visitor = alert.entity?.visitors?.[0] || {};
      const detailItems = [
        { label: "Vehicle Number", value: alert.entity?.number_plate || "N/A" },
        { label: "Block", value: alert.entity?.block || "N/A" },
        { label: "Phone", value: visitor.phone || "N/A" },
        { label: "In Time", value: formatDateTime(alert.entity?.in_time) },
        { label: "From Time", value: formatDateTime(alert.from_time) },
        { label: "Resolved", value: formatDateTime(alert.resolved_at) },
      ];

      const detailsHtml = detailItems
        .map(
          (item) => `
        <div class="detail-item">
          <span class="detail-label">${item.label}</span>
          <span class="detail-value">${item.value}</span>
        </div>
      `,
        )
        .join("");

      const rowId = `details-visitor-${index}`;

      return `
        <tr class="clickable-row" onclick="toggleDetailsRow('${rowId}')">
          <td>${formatTriggeredAt(triggeredAt)}</td>
          <td>${alert.alert_type_name || "N/A"}</td>
          <td>${details || "N/A"}</td>
          <td>${alert.status || "N/A"}</td>
          <td>${remarks || "N/A"}</td>
          <td style="color: ${color}; font-weight: bold;">${isOverstay}</td>
        </tr>
        <tr id="${rowId}" class="details-row hidden">
          <td colspan="6">
            <div class="details-content">
              ${detailsHtml}
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  renderPagination("visitorOverstay", allData.length);
}

function renderDeliveryOverstay() {
  const allData = searchedData.delivery_overstay || [];
  const data = getPaginatedData(allData, "deliveryOverstay");
  const tbody = document.getElementById("deliveryOverstayTableBody");

  populateAlertTypeFilter(currentData.delivery_overstay || []);

  updateRecordCount("deliveryOverstay", allData.length);

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" style="text-align: center; padding: 40px;">No overstay alerts available</td></tr>';
    renderPagination("deliveryOverstay", 0);
    return;
  }

  tbody.innerHTML = data
    .map((alert, index) => {
      const triggeredAt = alert.from_time;
      const details =
        alert.details ||
        alert.description ||
        alert.message ||
        alert.content ||
        alert.info;
      const remarks = alert.comments?.[0]?.remarks || " ";
      const isOverstay = checkIsOverstay(alert) ? "True" : "False";
      const color = isOverstay === "True" ? "#6deb6d" : "red";

      // Details Data Preparation
      const detailItems = [
        { label: "Vehicle Number", value: alert.entity?.number_plate || "N/A" },
        { label: "Block", value: alert.entity?.block || "N/A" },
        { label: "Phone", value: alert.entity?.visitor?.phone || "N/A" },
        { label: "In Time", value: formatDateTime(alert.entity?.in_time) },
        { label: "From Time", value: formatDateTime(alert.from_time) },
        { label: "Resolved", value: formatDateTime(alert.resolved_at) },
      ];

      const detailsHtml = detailItems
        .map(
          (item) => `
        <div class="detail-item">
          <span class="detail-label">${item.label}</span>
          <span class="detail-value">${item.value}</span>
        </div>
      `,
        )
        .join("");

      const rowId = `details-delivery-${index}`;

      return `
        <tr class="clickable-row" onclick="toggleDetailsRow('${rowId}')">
          <td>${formatTriggeredAt(triggeredAt)}</td>
          <td>${alert.alert_type_name || "N/A"}</td>
          <td>${details || "N/A"}</td>
          <td>${alert.status || "N/A"}</td>
          <td>${remarks || "N/A"}</td>
          <td style="color: ${color}; font-weight: bold;">${isOverstay}</td>
        </tr>
        <tr id="${rowId}" class="details-row hidden">
          <td colspan="6">
            <div class="details-content">
              ${detailsHtml}
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  renderPagination("deliveryOverstay", allData.length);
}

/* ===================== BACK BUTTON ===================== */
function goBack() {
  window.history.back();
}

/* ===================== INITIALIZE ON PAGE LOAD ===================== */

/* ===================== API FETCH FOR PAGE DATA ===================== */

// Helper: build the base endpoint for a section (without page params)
function buildEndpoint(section, fromTime, toTime, site) {
  const fromMidnight = (() => {
    const d = new Date(fromTime);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  })();

  const isOverstaySection = ["contractorOverstay", "visitorOverstay", "deliveryOverstay"].includes(section);
  const overstayFrom = isOverstaySection ? fromMidnight : fromTime;

  // Site-specific camera mappings
  const cameras = {
    resLane: site === "minton"
      ? "cameras[]=Resident%20Main%20Entry%20Lane&cameras[]=Resident%20Entry%20Lane%20%202"
      : site === "lakeshore" || site === "marinabay"
        ? "cameras[]=Resident%20Tower%201%20and%202%20Entry&cameras[]=Resident%20Tower%203%20Entry"
        : site === "theterrace"
          ? "cameras[]=Resident%20Entry"
          : "cameras[]=Resident%20Camera",
    visLane: site === "minton"
      ? "cameras[]=Visitor%20Car%20Park%20Entry&cameras[]=Contractor%20Car%20Park%20Entry"
      : site === "theterrace"
        ? "cameras[]=Visitor%20Entry"
        : site === "waterview" || site === "waterwoods" || site === "riverbay"
          ? "cameras[]=Visitor%20Camera"
          : "cameras[]=Visitor%20Entry%20Camera",
  };

  // Overstay filters (waterview vs others)
  const overstayBase = site === "waterview"
    ? `status[]=Raised&status[]=Resolved&status[]=Pending&sort_by=weight`
    : `not_alert_group[]=SoS&not_alert_group[]=Perimeter%20Crossing&not_alert_group[]=People%20Occupant&not_alert_type[]=parking.unauthorized&not_alert_type[]=special_vehicle.entry&not_alert_type[]=visitor.blacklist&not_alert_type[]=vehicle.blacklist&not_alert_type[]=pickup.overstay&status[]=Raised&status[]=Resolved&status[]=Pending&sort_by=weight`;

  const sectionMap = {
    visitors:     `/api/v1/visits?from_time=${fromTime}&to_time=${toTime}&purpose[]=guest&alert_linked=false&search=`,
    contractors:  `/api/v1/visits?from_time=${fromTime}&to_time=${toTime}&purpose[]=contractor&alert_linked=false&search=`,
    deliveries:   `/api/v1/visits?from_time=${fromTime}&to_time=${toTime}&purpose[]=delivery&alert_linked=false&search=`,
    pickupdrops:  `/api/v1/visits?from_time=${fromTime}&to_time=${toTime}&purpose[]=pickup/drop&alert_linked=false&search=`,
    resLane:      `/api/v1/vehicle_entries?from_time=${fromTime}&to_time=${toTime}&${cameras.resLane}&query=`,
    resLaneWte:   `/api/v1/vehicle_entries?from_time=${fromTime}&to_time=${toTime}&${cameras.resLane}&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=`,
    visLaneW:     `/api/v1/vehicle_entries?from_time=${fromTime}&to_time=${toTime}&${cameras.visLane}&visit_linked[]=true&query=`,
    visLaneWte:   `/api/v1/vehicle_entries?from_time=${fromTime}&to_time=${toTime}&${cameras.visLane}&visit_linked[]=false&not_owner_type[]=Resident&not_owner_type[]=Employee&query=`,
    peopleOccupant:      `/api/v1/alerts?from_time=${fromTime}&to_time=${toTime}&alert_group[]=People%20Occupant&status[]=Raised&status[]=Resolved&status[]=Pending`,
    unauthorizedParking: `/api/v1/alerts?from_time=${fromTime}&to_time=${toTime}&type[]=parking.unauthorized&status[]=Raised&status[]=Resolved&status[]=Pending`,
    contractorOverstay:  `/api/v1/alerts?from_time=${overstayFrom}&to_time=${toTime}&type[]=contractor.overstay&${overstayBase}`,
    visitorOverstay:     `/api/v1/alerts?from_time=${overstayFrom}&to_time=${toTime}&type[]=visitor.overstay&${overstayBase}`,
    deliveryOverstay:    `/api/v1/alerts?from_time=${overstayFrom}&to_time=${toTime}&type[]=delivery.overstay&${overstayBase}`,
  };

  return sectionMap[section] || "";
}

async function fetchPageData(section, page) {
  // Get the auth cookie
  const getCookie = (name) => {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
    return null;
  };
  const token = getCookie('auth_token');
  if (!token) { console.warn('No auth token'); return; }

  const dataKey = getDataKey(section);

  // Read saved state from IndexedDB
  const saved = await dbapi.getItem("dashboardData");
  if (!saved || !saved.isoFrom || !saved.isoTo || !saved.baseUrl) {
    console.warn("Missing saved data for fetch");
    return;
  }

  const { isoFrom, isoTo, baseUrl: savedBaseUrl, currentSite: site } = saved;
  const baseEndpoint = buildEndpoint(section, isoFrom, isoTo, site);
  if (!baseEndpoint) { console.warn("No endpoint for section:", section); return; }

  const url = `${savedBaseUrl}${baseEndpoint}&page=${page}&per_page=25&_t=${Date.now()}`;
  console.log(`Fetching page ${page} for ${section}:`, url);

  const response = await fetch(url, {
    headers: { 'Authorization': `JWT ${token}` }
  });
  if (!response.ok) throw new Error(`API Fetch failed: ${response.status}`);

  const result = await response.json();
  const newData = result.data || [];

  // APPEND new page records to the local cache (not replace)
  const existing = currentData[dataKey] || [];
  currentData[dataKey] = [...existing, ...newData];

  // Update total count if API gives us a corrected value
  if (result.total_entries !== undefined) {
    if (!currentData.counts) currentData.counts = {};
    currentData.counts[dataKey] = result.total_entries;
  }

  resetFilteredData();
  resetSearchedData();

  // Persist updated cache to IndexedDB
  saved.currentData = currentData;
  await dbapi.setItem("dashboardData", saved);

  console.log(`Page ${page} fetched: ${newData.length} records. Total cached: ${currentData[dataKey].length}`);
}

document.addEventListener("DOMContentLoaded", async () => {
  // Show loader initially
  showLoader();

  // Allow a small delay for DB to be ready
  setTimeout(async () => {
    if (await loadDataFromDB()) {
      buildSidebar();

      // Ensure activeSection is set
      if (
        !activeSection ||
        activeSection === "undefined" ||
        activeSection === "null"
      ) {
        activeSection = "visitors";
        sessionStorage.setItem("activeSection", "visitors");
      }

      console.log("Initializing display with section:", activeSection);
      switchSection(activeSection);
    } else {
      console.warn("No data found in IndexedDB for display.html");
    }

    // Hide loader
    hideLoader();
  }, 100);
});

