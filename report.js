/* ===================== AUTHENTICATION CHECK ===================== */
// Check if user is logged in, redirect to login if not
const isLoggedIn = localStorage.getItem("isLoggedIn") === "true" || sessionStorage.getItem("isLoggedIn") === "true";
if (!isLoggedIn) {
  // console.warn("User not logged in. Redirecting...");
  // window.location.replace("index.html");
  console.log("Auth Check Skipped for Debugging (or failed). Staying on page."); // DEBUG MODE
}

// ================= REPORT DATA MANAGEMENT =================

// Default report data (can be overridden by sessionStorage)
// Default report data (will be populated dynamically from sessionStorage)
let reportData = {
  siteName: "",
  dateRange: "",
  coverDate: "",
  totalVehicles: 0,
  totalFacilities: 0,
  specialEntry: 0,
  unauthorizedParking: 0,
  pickupDropOverstay: 0,
  deliveryLess30: 0,
  deliveryMore30: 0,
  pickupLess15: 0,
  pickupMore15: 0,
  resRegistered: 0,
  resUnregistered: 0,
  visRegistered: 0,
  visUnregistered: 0,

  visitorOverstay: 0,
  contractorOverstay: 0,
  deliveryOverstay: 0,

  // Total Counts for Charts
  totalVisitors: 0,
  totalContractors: 0,
  totalDeliveries: 0,
  totalPickups: 0,

  // Arrays for detailed tables
  visitorOverstayDetails: [],
  contractorOverstayDetails: [],
  deliveryOverstayDetails: []
};

document.addEventListener("DOMContentLoaded", async function () {
  await loadDataFromDB();
  populateReportData();
  populateCharts();
});

async function loadDataFromDB() {
  try {
    const data = await dbapi.getItem("reportData");
    if (data && Object.keys(data).length > 0) {
      reportData = { ...reportData, ...data };
      console.log("Loaded Report Data from IndexedDB:", reportData);
      // alert("Data loaded from DB"); // Debug
    } else {
      console.warn("DB Data Empty or Null. Trying Session...");
      // Fallback: Check Session Storage
      const sessionData = sessionStorage.getItem("reportData");
      if (sessionData) {
        try {
          const parsed = JSON.parse(sessionData);
          if (parsed && Object.keys(parsed).length > 0) {
            reportData = { ...reportData, ...parsed };
            console.log("Loaded Report Data from SessionStorage (Fallback):", reportData);
            // alert("Data loaded from Session"); // Debug
          } else {
            throw new Error("Session data empty");
          }
        } catch (e) {
          console.error("Error parsing session data", e);
          alert("Error loading session data: " + e.message);
          window.location.replace("proj.html");
        }
      } else {
        console.warn("No report data found in DB or Session. Redirecting...");
        // alert("No data found. Please generate a report first.");
        // Show loader before closing for a smooth "premium" exit
        const loader = document.getElementById("report-loader");
        if (loader) {
          loader.classList.remove("fade-out");
          loader.querySelector(".loader-title").textContent = "Closing Tab";
          loader.querySelector(".loader-sub").textContent = "Redirecting to dashboard...";
        }
        setTimeout(() => window.close(), 1000);
        // Fallback if close fails
        setTimeout(() => window.location.replace("proj.html"), 1100);
      }
    }
  } catch (e) {
    console.error("Error loading DB data", e);
    // Optional: Redirect on error too
    window.location.replace("proj.html");
  }
}


function populateReportData() {
  // Ensure charts render at high resolution for clear PDF capture
  if (window.Chart) {
    Chart.defaults.devicePixelRatio = 3;
  }

  // Basic Fields
  safeSetText(".site-name", reportData.siteName);
  safeSetText(".report-title", `Daily Report - ${reportData.coverDate}`); // e.g. "Daily Report - 29-12-2025"

  // Format dates: "17-03-2026, 12:00 AM TO 18-03-2026, 12:00 AM"
  // Assuming date in '17-03-2026' string format. We just convert the single '-' or 'TO' depending on input format and ensure commas.
  let formattedDateRange = reportData.dateRange;
  if (formattedDateRange) {
    formattedDateRange = formattedDateRange.replace(/ (\d{2}:\d{2} [AP]M)/g, ", $1");
  }
  safeSetText(".date-range", formattedDateRange);

  if (reportData.dateRange) {
    const fromDateStr = reportData.dateRange.split('TO')[0].trim();
    const dateMatch = fromDateStr.match(/(\d{2})-(\d{2})-(\d{4})/);
    if (dateMatch) {
      const day = parseInt(dateMatch[1], 10);
      const month = parseInt(dateMatch[2], 10) - 1;
      const year = parseInt(dateMatch[3], 10);
      const fromDate = new Date(year, month, day);
      const dayOfWeek = fromDate.getDay();

      if (dayOfWeek === 0 || dayOfWeek === 6) {
        safeSetText("#con-header-1", "1:00 PM");
        safeSetText("#con-header-2", "1:30 PM");
      }
    }
  }

  // --- Counts ---

  // Update Card Header Counts
  updateCardCount("Visitor Overstay Vehicles", reportData.visitorOverstay);
  updateCardCount("Contractor Overstay Vehicles", reportData.contractorOverstay);
  updateCardCount("Delivery Overstay Vehicles", reportData.deliveryOverstay);
  updateCardCount("Pick up/drop off Overstay", reportData.pickupDropOverstay);

  updateCardCount("Special Vehicle Entry", reportData.specialEntry);
  updateCardCount("Unauthorized Parking", reportData.unauthorizedParking);
  updateCardCount("Total Facilities", reportData.totalFacilities);

  // Total Vehicles Header
  safeSetText("#total-vehicles-count", formatNumber(reportData.totalVehicles));

  // --- Detailed Table Data ---

  // Delivery Analysis
  safeSetText("#del-less-30", formatNumber(reportData.totalDeliveries)); // User requested TOTAL here
  // Overriding / supplementing IDs as per user request
  safeSetText("#del-more-30", formatNumber(reportData.deliveryOverstay));
  safeSetText("#tol-del-ovr", formatNumber(reportData.deliveryOverstay));
  safeSetText("#del-action-2", formatNumber(reportData.deliveryOverstay));

  // Pickup Analysis
  safeSetText("#pickup-less-15", formatNumber(reportData.totalPickups)); // User requested TOTAL here
  safeSetText("#pickup-more-15", formatNumber(reportData.pickupMore15));

  // Lane Analysis (Total Vehicles Table)
  safeSetText("#res-lane-reg", formatNumber(reportData.resRegistered)); // Original Lane
  safeSetText("#res-lane-unreg", formatNumber(reportData.resUnregistered)); // Res Lane (With Entry / Without Tag)
  safeSetText("#vis-lane-reg", formatNumber(reportData.visRegistered)); // Vis Lane (With Entry)
  safeSetText("#vis-lane-unreg", formatNumber(reportData.visUnregistered)); // Vis Lane Without Entry


  // Unauthorized Parking & Special Entry Actions/Counts
  safeSetText("#unauth-action", formatNumber(reportData.unauthorizedParking));
  // User requested total for these 3 cells
  const totalUnauth = formatNumber(reportData.unauthorizedParking);
  safeSetText("#tot-ip-1", totalUnauth);
  safeSetText("#tot-ip-2", totalUnauth);
  safeSetText("#tot-ip-3", totalUnauth);

  safeSetText("#special-action", "00"); // No API data yet
  safeSetText("#special-incident", formatNumber(reportData.specialEntry));

  // --- Visitor & Contractor Traffic ---
  // Overriding hourly logic for first column as per user request to show OVERSTAY count
  safeSetText("#vis-val-1", formatNumber(reportData.visitorOverstay));
  safeSetText("#vis-action-1", formatNumber(reportData.visitorOverstay));

  // Remaining hourly logic (e.g. for second column) if needed
  if (reportData.visitorTraffic && reportData.visitorTraffic.visitors) {
    // safeSetText("#vis-val-1", formatNumber(reportData.visitorTraffic.visitors[0])); // REPLACED
    safeSetText("#vis-val-2", formatNumber(reportData.visitorTraffic.visitors[1]));

    safeSetText("#vis-val-2", formatNumber(reportData.visitorTraffic.visitors[1]));
    // Actions for these specific hours are not tracked in proj.js, defaulting to 0
  }

  // --- Contractor Traffic ---
  // Overriding hourly logic for first column as per user request to show OVERSTAY count
  safeSetText("#tol-con-ovr", formatNumber(reportData.contractorOverstay));
  safeSetText("#con-val-1", formatNumber(reportData.contractorOverstay));
  safeSetText("#con-action-1", formatNumber(reportData.contractorOverstay));

  if (reportData.visitorTraffic && reportData.visitorTraffic.contractors) {
    // Contractor table had 5 PM in example. Let's map 17 (5PM) and 18 (6PM)
    // safeSetText("#con-val-1", formatNumber(reportData.visitorTraffic.contractors[17])); // REPLACED
    safeSetText("#con-val-2", formatNumber(reportData.visitorTraffic.contractors[18]));
  }

  // --- Facilities (Dynamic Rendering) ---
  safeSetText("#total-facilities-count", formatNumber(reportData.totalFacilities));
  const facilityContainer = document.getElementById("facilities-list-container");
  if (facilityContainer && reportData.facilities) {
    facilityContainer.innerHTML = ""; // Clear existing static list

    const labels = {
      // Waterview
      kidsPlayArea: "Kids Play area",
      poolArea: "Pool area",
      functionRoom: "Function Room",
      sittingArea: "Sitting Area",
      tennisCourt: "Tennis Court",
      petDetection: "Pet detection",
      bbqPit: "BBQ Pit",
      pathwayOccupant: "Pathway Occupant",
      miniGolf: "Mini Golf",
      readingRoom: "Reading Room",
      mainEntrance: "Main Entrance",
      cycleBay: "Cycle Bay",
      clubHouse: "Club House",
      bambooArea: "Bamboo Area",
      gardenArea: "Garden Area",

      // Default
      gym: "GYM ROOM",
      bbq: "BBQ ROOM",
      tennis: "TENNIS COURT",
      timber: "TIMBER AREA",
      badminton: "BADMINTION GROUND",
      lawn: "LAWN AREA",
      pathway: "PATHWAY",
      function: "FUNCTION ROOM",
      kidsFunctionRoom: "KIDS FUNCTION ROOM",
      // New Minton Labels
      gymEntrance1: "Gym room entrance1",
      gymEntrance2: "Gym room Entrance2",
      bbqPit: "BBQ Pit",
      function1: "Function room 1",
      function2: "Function room 2",
      function3: "Function room 3",
      restingArea1: "Resting area 1",
      restingArea2: "Resting area 2",
      sittingArea: "Sitting area",
      readingRoom: "Reading room",
      wineRoom: "Wine room"
    };

    // Define order if needed, or just iterate
    let keys = Object.keys(reportData.facilities);

    // Custom Order for The Terrace
    if (reportData.siteName && reportData.siteName.toLowerCase().includes("terrace")) {
      keys = ['gym', 'bbqPit', 'kidsFunctionRoom', 'pathwayOccupant', 'cycleBay', 'poolArea'];
    } else if (reportData.siteName && reportData.siteName.toLowerCase().includes("ferraria")) {
      keys = ['clubHouse', 'poolArea', 'bambooArea', 'gardenArea', 'bbqPit', 'tennisCourt', 'functionRoom', 'kidsPlayArea'];
    } else if (reportData.siteName && reportData.siteName.toLowerCase().includes("marinabay")) {
      keys = [
        'gymEntrance1', 'gymEntrance2', 'bbqPit',
        'function1', 'function2', 'function3',
        'restingArea1', 'restingArea2',
        'sittingArea', 'readingRoom', 'wineRoom'
      ];
    } else if (reportData.siteName && reportData.siteName.toLowerCase().includes("minton")) {
      keys = ['gym', 'bbq', 'tennis', 'timber', 'badminton', 'lawn', 'pathway', 'function'];
    }

    // Ensure total facilities count dynamically reflects the keys shown for the specific site
    if (reportData.siteName && ['terrace', 'ferraria', 'marinabay', 'minton'].some(s => reportData.siteName.toLowerCase().includes(s))) {
      safeSetText("#total-facilities-count", formatNumber(keys.length));
      updateCardCount("Total Facilities", keys.length);
    }

    keys.forEach(key => {
      // Check if key exists in data (handle potential missing keys if site mismatch)
      const isTerraceKey = (reportData.siteName.toLowerCase().includes("terrace") && ['gym', 'bbqPit', 'kidsFunctionRoom', 'pathwayOccupant', 'cycleBay', 'poolArea'].includes(key));
      const isFerrariaKey = (reportData.siteName.toLowerCase().includes("ferraria") && ['clubHouse', 'poolArea', 'bambooArea', 'gardenArea', 'bbqPit', 'tennisCourt', 'functionRoom', 'kidsPlayArea'].includes(key));
      const isMarinabayKey = (reportData.siteName.toLowerCase().includes("marinabay") && ['gymEntrance1', 'gymEntrance2', 'bbqPit', 'function1', 'function2', 'function3', 'restingArea1', 'restingArea2', 'sittingArea', 'readingRoom', 'wineRoom'].includes(key));
      const isMintonKey = (reportData.siteName.toLowerCase().includes("minton") && ['gym', 'bbq', 'tennis', 'timber', 'badminton', 'lawn', 'pathway', 'function'].includes(key));

      if (reportData.facilities.hasOwnProperty(key) || isTerraceKey || isFerrariaKey || isMarinabayKey || isMintonKey) {
        const count = reportData.facilities[key] || 0;
        const label = labels[key] || key; // Fallback to key if no label

        const div = document.createElement("div");
        div.className = "facility-item";
        div.innerHTML = `<span>${label}</span><span contenteditable="true">${formatNumber(count)}</span>`;
        facilityContainer.appendChild(div);
      }
    });
  }

  // --- People Occupant Alerts (User Requested Total) ---
  const totalPeople = formatNumber(reportData.totalPeopleOccupant || 0);
  safeSetText("#tol-ppl-alrt", totalPeople);
  safeSetText("#tol-ppl-alrt-sec", totalPeople);

  // --- Virtual Patrol ---
  // Data is 0 in proj.js, but mapping provided ID
  safeSetText("#patrol-abnorm-1", "00");
  safeSetText("#patrol-abnorm-2", "00");
  safeSetText("#patrol-abnorm-3", "00");

  // Update People Occupant Counts (Gym + BBQ + ...)
  safeSetText("#tol-ppl-alrt", formatNumber(reportData.totalFacilityAlerts || 0));
  safeSetText("#tol-ppl-alrt-sec", formatNumber(reportData.totalFacilityAlerts || 0));



  // --- Populate Tables (Dynamic Pagination) ---
  const page2 = document.getElementById("page2");
  const alertContainer = document.getElementById("alert-tables-container");

  if (page2 && alertContainer) {
    alertContainer.innerHTML = ""; // Clear existing

    // Group all overstay data
    const peopleOccCount = reportData.totalFacilityAlerts || (reportData.peopleOccupantDetails ? reportData.peopleOccupantDetails.length : 0);
    const formattedCount = peopleOccCount.toString().padStart(2, '0');
    const peopleOccupantData = [{
      alertName: "People Occupant",
      actionByRMT: formattedCount,
      remarksByRmt: "Action 1: RMT called the security officer to take action against the people occupant alerts<br><br>Action 2: RMT closed the alerts.",
      actionBySecurity: formattedCount,
      securityRemarks: "Action1: Security called and closed the alerts."
    }];

    const overstayGroups = [
      { title: "People occupant", data: peopleOccupantData, type: "peopleOccupant", colorClass: "bg-blue" },
      { title: "Delivery Overstay", data: reportData.deliveryOverstayDetails, type: "overstay", colorClass: "bg-orange" },
      { title: "Contractor Overstay", data: reportData.contractorOverstayDetails, type: "overstay", colorClass: "bg-blue" },
      { title: "Visitor Overstay", data: reportData.visitorOverstayDetails, type: "overstay", colorClass: "bg-coral" }
    ];

    renderDynamicTables(page2, alertContainer, overstayGroups);
  }
}

// --- Dynamic Pagination Logic ---

function renderDynamicTables(startPage, initialContainer, groups) {
  const A4_HEIGHT_PX = 920; // Reduced for safety margin to prevent PDF clipping
  const PAGE_MARGIN_TOP = 20;

  let currentPage = startPage;
  let currentContainer = initialContainer;
  let currentHeight = getCurrentContentHeight(currentPage);

  groups.forEach(group => {
    if (!group.data || group.data.length === 0) return;

    // 1. Render Section Title
    const titleHeight = 50; // Approx height needed for title
    if (currentHeight + titleHeight > A4_HEIGHT_PX) {
      // Create new page for title
      currentPage = createNewPage();
      currentContainer = currentPage.querySelector(".dynamic-content");
      currentHeight = getCurrentContentHeight(currentPage);
    }

    const titleDiv = document.createElement("div");
    titleDiv.className = "section-title-bar";
    titleDiv.style.marginTop = "20px";
    titleDiv.style.marginBottom = "10px";
    titleDiv.textContent = group.title;
    currentContainer.appendChild(titleDiv);
    currentHeight += titleHeight;

    // 2. Render Table Header
    const tableHeaderHeight = 45; // Approx header height
    if (currentHeight + tableHeaderHeight > A4_HEIGHT_PX) {
      currentPage = createNewPage();
      currentContainer = currentPage.querySelector(".dynamic-content");
      currentHeight = getCurrentContentHeight(currentPage);
    }

    // Create Table Element
    let table = createTableElement();
    let tbody = document.createElement("tbody");
    table.appendChild(createTableHeader(group.type, group.colorClass)); // Add Header
    table.appendChild(tbody);
    currentContainer.appendChild(table);
    currentHeight += tableHeaderHeight;

    // 3. Render Rows
    group.data.forEach((item, index) => {
      const row = createTableRow(item, group.type);
      tbody.appendChild(row);
      
      // Measure actual height of the row added
      const actualRowHeight = row.offsetHeight || 60;

      if (currentHeight + actualRowHeight > A4_HEIGHT_PX) {
        // Exceeded current page, move row to new page
        tbody.removeChild(row);
        
        currentPage = createNewPage();
        currentContainer = currentPage.querySelector(".dynamic-content");
        currentHeight = getCurrentContentHeight(currentPage);

        // Start new table on new page
        table = createTableElement();
        tbody = document.createElement("tbody");
        table.appendChild(createTableHeader(group.type, group.colorClass)); // Pass type
        table.appendChild(tbody);
        currentContainer.appendChild(table);
        currentHeight += tableHeaderHeight;
        
        // Add row to new table
        tbody.appendChild(row);
        currentHeight += (row.offsetHeight || 60);
      } else {
        currentHeight += actualRowHeight;
      }
    });
  });
}

function getCurrentContentHeight(pageElement) {
  // Simple check: sum of children heights or just scrollHeight
  let height = 0;
  Array.from(pageElement.children).forEach(child => {
    height += child.offsetHeight + parseInt(window.getComputedStyle(child).marginTop || 0) + parseInt(window.getComputedStyle(child).marginBottom || 0);
  });
  return height;
}

function createNewPage() {
  const pageCount = document.querySelectorAll(".report-container").length + 1;
  const newPage = document.createElement("div");
  newPage.className = "report-container page-break";
  newPage.id = `page${pageCount}`;
  newPage.style.marginTop = "20px";

  // Clone Header from Page 2
  const header = document.querySelector("#page2 .header").cloneNode(true);
  newPage.appendChild(header);

  // Content Container
  const content = document.createElement("div");
  content.className = "dynamic-content";
  newPage.appendChild(content);

  document.body.appendChild(newPage);
  return newPage;
}

function createTableElement() {
  const table = document.createElement("table");
  table.className = "custom-alert-table";
  table.style.width = "100%";
  table.style.borderCollapse = "collapse";
  table.style.marginBottom = "20px";
  return table;
}

function createTableHeader(type, colorClass) {
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  let headers = [];

  if (type === "peopleOccupant") {
    headers = [
      { text: "ALERT NAME", width: "20%" },
      { text: "ACTION TAKEN BY RMT", width: "20%" },
      { text: "REMARKS BY RMT", width: "30%" },
      { text: "ACTION TAKEN BY SECURITY", width: "15%" },
      { text: "REMARKS", width: "15%" }
    ];
  } else {
    // Default Overstay Headers
    headers = [
      { text: "S.NO", width: "5%" },
      { text: "VEHICLE NUMBER", width: "10%" },
      { text: "BLOCK AND UNIT", width: "10%" },
      { text: "PHONE", width: "10%" },
      { text: "ENTRY DATE AND TIME", width: "10%" },
      { text: "ALERT TRIGGERED TIME", width: "10%" },
      { text: "ACTION TAKEN", width: "35%" },
      { text: "EXIT DATE & TIME", width: "10%" }
    ];
  }

  headers.forEach(h => {
    const th = document.createElement("th");
    th.textContent = h.text;
    th.style.width = h.width;
    th.style.backgroundColor = "#ed7d31"; // Default Orange
    th.style.color = "white";
    th.style.border = "1px solid white";
    th.style.verticalAlign = "middle";
    th.style.textAlign = "center";
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  return thead;
}

function createTableRow(item, type) {
  const row = document.createElement("tr");
  row.style.backgroundColor = "#dce6f1";

  // Helper to create cell
  const createCell = (text) => {
    const td = document.createElement("td");
    td.textContent = text;
    td.contentEditable = "true"; // Allow manual edits
    td.style.border = "1px solid white";
    td.style.textAlign = "center";
    td.style.verticalAlign = "middle";
    td.style.color = "black";
    return td;
  };

  if (type === "peopleOccupant") {
    row.appendChild(createCell(item.alertName));
    row.appendChild(createCell(item.actionByRMT));

    const remarksRmtTd = createCell("");
    remarksRmtTd.innerHTML = item.remarksByRmt;
    remarksRmtTd.style.textAlign = "left";
    row.appendChild(remarksRmtTd);

    row.appendChild(createCell(item.actionBySecurity));

    const securityRemarksTd = createCell("");
    securityRemarksTd.innerHTML = item.securityRemarks;
    securityRemarksTd.style.textAlign = "left";
    row.appendChild(securityRemarksTd);

  } else {
    // Default Overstay Row
    row.appendChild(createCell(item.sno));
    row.appendChild(createCell(item.vehicleNumber));
    row.appendChild(createCell(item.blockUnit));
    row.appendChild(createCell(item.phone));
    row.appendChild(createCell(item.entryTime));
    row.appendChild(createCell(item.alertTime));

    // Action Taken (Left Aligned, HTML content for line breaks)
    const actionTd = createCell("");
    actionTd.innerHTML = item.action;
    actionTd.style.textAlign = "left";
    row.appendChild(actionTd);

    row.appendChild(createCell(item.exitTime));
  }
  return row;
}

function safeSetText(selector, value) {
  const els = document.querySelectorAll(selector);
  els.forEach(el => el.textContent = value);
}

function formatNumber(num, minDigits = 2) {
  if (num === undefined || num === null) return "0".padStart(minDigits, "0");
  return num.toString().padStart(minDigits, "0");
}

function createOverstayTable(container, title, data) {
  // 1. Create Section Header (Dark Blue Bar)
  const sectionTitle = document.createElement("div");
  sectionTitle.className = "section-title-bar";
  sectionTitle.style.marginTop = "20px";
  sectionTitle.style.marginBottom = "10px";
  sectionTitle.textContent = title;
  container.appendChild(sectionTitle);

  // 2. Create Table
  const table = document.createElement("table");
  table.className = "custom-alert-table";
  table.style.width = "100%";
  table.style.borderCollapse = "collapse";
  table.style.marginBottom = "20px";

  // 3. Table Header
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  const headers = [
    { text: "S.NO", width: "5%" },
    { text: "VEHICLE NUMBER", width: "10%" },
    { text: "BLOCK AND UNIT", width: "10%" },
    { text: "PHONE", width: "10%" },
    { text: "ENTRY DATE AND TIME", width: "10%" },
    { text: "ALERT TRIGGERED TIME", width: "10%" },
    { text: "ACTION TAKEN", width: "35%" },
    { text: "EXIT DATE & TIME", width: "10%" }
  ];

  headers.forEach(h => {
    const th = document.createElement("th");
    th.textContent = h.text;
    th.style.width = h.width;
    th.style.backgroundColor = "#ed7d31"; // Orange header as per image
    th.style.color = "white";
    th.style.border = "1px solid white";
    th.style.verticalAlign = "middle";
    th.style.textAlign = "center";
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  // 4. Table Body
  const tbody = document.createElement("tbody");
  data.forEach((item, index) => {
    const row = document.createElement("tr");

    // Alternating row colors (Light Blue / Whiteish) - Image shows light blue for all? 
    // Image shows distinct rows. Let's start with light blue background for data rows.
    row.style.backgroundColor = "#dce6f1";

    // Helper to create cell
    const createCell = (text) => {
      const td = document.createElement("td");
      td.textContent = text;
      td.contentEditable = "true"; // Allow manual edits
      td.style.border = "1px solid white";
      td.style.textAlign = "center";
      td.style.verticalAlign = "middle";
      td.style.color = "black";
      return td;
    };

    row.appendChild(createCell(item.sno));
    row.appendChild(createCell(item.vehicleNumber));
    row.appendChild(createCell(item.blockUnit));
    row.appendChild(createCell(item.phone));

    // Entry Time
    // proj.js exports "05-02-2026 13:04" format roughly. 
    // If we need to split lines (Date \n Time), CSS or <br> might be needed.
    // For now, let text wrap naturally or use <br> if we process the string.
    row.appendChild(createCell(item.entryTime));
    row.appendChild(createCell(item.alertTime));

    // Action Taken (Left Aligned, HTML content for line breaks)
    const actionTd = createCell("");
    actionTd.innerHTML = item.action;
    actionTd.style.textAlign = "left";
    row.appendChild(actionTd);

    row.appendChild(createCell(item.exitTime));

    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  container.appendChild(table);
}


function updateCardCount(headerText, value) {
  // Find card header with text
  const headers = document.querySelectorAll('.card-header');
  for (let header of headers) {
    if (header.innerText.includes(headerText)) {
      const countSpan = header.querySelector('.count');
      if (countSpan) countSpan.textContent = formatNumber(value, 2);
      break;
    }
  }
}

function populateCharts() {
  const pieCtx = document.getElementById("pieChart");
  const barCtx = document.getElementById("barChart");

  // Debugging Pie Chart
  if (!pieCtx) console.error("Pie Chart Canvas not found: pieChart");
  if (!window.Chart) console.error("Chart.js library not loaded");

  if (pieCtx && window.Chart) {
    try {
      if (window.ChartDataLabels) {
        Chart.register(ChartDataLabels);
      }

      const v = Number(reportData.totalVisitors) || 0;
      const c = Number(reportData.totalContractors) || 0;
      const d = Number(reportData.totalDeliveries) || 0;
      const p = Number(reportData.totalPickups) || 0;
      const total = v + c + d + p;

      console.log("Initializing Pie Chart with data:", { v, c, d, p, total });

      // Destroy existing if any
      const existingPie = Chart.getChart(pieCtx);
      if (existingPie) existingPie.destroy();

      if (total === 0) {
        // Show No Data message in canvas parent
        const parent = pieCtx.parentElement;
        parent.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#666;font-size:12px;">No Traffic Data Available</div>';
      } else {
        new Chart(pieCtx, {
          type: "pie",
          data: {
            labels: ["Visitor", "Contractor", "Delivery", "Pickup"],
            datasets: [{
              data: [v, c, d, p],
              backgroundColor: [
                "#4f81bd", // Excel Blue
                "#c0504d", // Excel Red
                "#9bbb59", // Excel Green
                "#8064a2", // Excel Purple
              ],
              borderColor: "#ffffff",
              borderWidth: 1
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: 20 },
            plugins: {
              legend: {
                display: true,
                position: 'bottom',
                labels: {
                  usePointStyle: true,
                  boxWidth: 8,
                  font: { size: 10, family: 'Arial' },
                  padding: 15
                }
              },
              datalabels: {
                color: '#333',
                anchor: 'end',
                align: 'start', // Push away from center
                offset: 10,
                font: { weight: 'bold', size: 10 },
                formatter: (val, ctx) => {
                  let sum = ctx.chart.data.datasets[0].data.reduce((a, b) => a + b, 0);
                  if (sum === 0) return "";
                  let percentage = Math.round(val * 100 / sum) + "%";
                  return percentage;
                },
                display: function (context) {
                  return context.dataset.data[context.dataIndex] > 0;
                }
              }
            }
          }
        });
      }
    } catch (err) {
      console.error("Error creating Pie Chart:", err);
    }
  }

  if (barCtx && window.Chart) {
    const existingBar = Chart.getChart(barCtx);
    if (existingBar) existingBar.destroy();

    new Chart(barCtx, {
      type: "bar",
      data: {
        labels: ["Resident lane", "Visitor lane"],
        datasets: [
          {
            label: "Registered vehicles",
            data: [reportData.resRegistered, reportData.visRegistered],
            backgroundColor: "#4eb9cc",
            barThickness: 30,
            order: 2
          },
          {
            type: "line",
            label: "Unregistered vehicles",
            data: [reportData.resUnregistered, reportData.visUnregistered],
            borderColor: "#c0504d",
            backgroundColor: "#c0504d",
            borderWidth: 2,
            tension: 0,
            pointRadius: 3,
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 8 } } },
          datalabels: {
            color: '#000', anchor: 'end', align: 'top', offset: -2,
            font: { size: 9, weight: 'bold' }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            suggestedMax: Math.max(
              reportData.resRegistered,
              reportData.visRegistered,
              reportData.resUnregistered,
              reportData.visUnregistered
            ) + 10,
            ticks: { font: { size: 8 } },
            grid: { drawBorder: false }
          },
          x: { ticks: { font: { size: 9 } }, grid: { display: false } }
        }
      }
    });
  }
}
