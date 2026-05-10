/**
 * Security Dashboard Report - Logic and dynamic data
 * Matches https://rmt-bms.web.app/report.html layout.
 * Populate via renderReport() and initCharts().
 */

const reportData = {
  reportTitle: "Daily Report",
  dateRange: "04-02-2026 12:00 PM TO 05-02-2026 12:00 AM",
  siteName: "THE MINTON",
  coverDate: "04-02-2026",

  visitorOverstay: { total: 0, vehicles: [0, 0], actionTaken: [0, 0] },
  contractorOverstay: { total: 0, vehicles: [0, 0], actionTaken: [0, 0] },
  deliveryOverstay: { total: 0, vehicles: [7, 0], actionTaken: [0, 0] },

  totalVehicles: 321,
  vehicleTypes: [
    { label: "Employee vehicles", count: 123 },
    { label: "Resident Vehicles", count: 80 },
    { label: "Visitor vehicles", count: 75 },
    { label: "Unregistered vehicle", count: 43 },
  ],

  specialVehicleEntry: { total: 0, actionTaken: 0, incidentCreated: 0 },
  unauthorizedParking: { total: 3, actionTaken: 3 },
  peopleAlertTotal: 0,

  virtualPatrol: {
    total: 0,
    timings: ["01:30 AM", "04:30 AM", "10:30 PM"],
    abnormalities: [0, 0, 0],
    actionTaken: [0, 0, 0],
    reportSentTo: ["MA", "MA", "MA"],
  },

  totalFacilities: 11,
  facilities: [
    { name: "Gym room entrance 1", count: 0 },
    { name: "Gym room Entrance 2", count: 0 },
    { name: "BBQ Pit", count: 0 },
    { name: "Function room 1", count: 0 },
    { name: "Function room 2", count: 1 },
    { name: "Function room 3", count: 0 },
    { name: "Resting area 1", count: 0 },
    { name: "Resting area 2", count: 0 },
    { name: "Sitting area", count: 2 },
    { name: "Reading room", count: 0 },
    { name: "Wine room", count: 0 },
  ],

  visitorManagement: { delivery: 58, visitor: 25, contractor: 17 },

  peopleOccupantDetails: [
    {
      alertName: "People occupant",
      totalCount: "03",
      actionByRmt: "03",
      remarksRmt:
        "Action 1: RMT informed the security to take the action against the people occupants\n\nAction 2: Security cleared the people occupants.\n\nAction 3: RMT confirmed with the security that the occupied people were cleared.",
      actionBySecurity: "03",
      remarks: "Action 1: Security took action to alerts and resolved it.",
    },
  ],

  unauthorizedParkingDetails: [
    {
      sno: "1",
      vehicleNumber: "SDV3000S",
      blockAndUnit: "-",
      phone: "-",
      entryDateTime: "02-02-2026 20:09",
      alertTriggeredTime: "02-02-2026 20:15",
      actionTaken: "Auto resolved by system",
      alertCloseDateTime: "02-02-2026 22:20",
    },
    {
      sno: "2",
      vehicleNumber: "SBA1234A",
      blockAndUnit: "2#05-12",
      phone: "91234567",
      entryDateTime: "03-02-2026 09:00",
      alertTriggeredTime: "03-02-2026 09:30",
      actionTaken: "Security issued warning",
      alertCloseDateTime: "03-02-2026 10:00",
    },
    {
      sno: "3",
      vehicleNumber: "SKR5678B",
      blockAndUnit: "-",
      phone: "-",
      entryDateTime: "04-02-2026 14:20",
      alertTriggeredTime: "04-02-2026 14:45",
      actionTaken: "Vehicle moved by owner",
      alertCloseDateTime: "04-02-2026 15:00",
    },
  ],

  deliveryOverstayDetails: [
    {
      sno: "1",
      vehicleNumber: "GBL1669C",
      blockAndUnit: "1#10-08",
      phone: "92387332",
      entryDateTime: "02-02-2026 18:29",
      alertTriggeredTime: "02-02-2026 19:00",
      actionTaken:
        "RMT reached the delivery person and asked them to leave the premises.\n\nRMT confirmed the vehicle had left and resolved the alerts.",
      exitDateTime: "02-02-2026 19:11",
    },
    {
      sno: "2",
      vehicleNumber: "GXY1234Z",
      blockAndUnit: "3#02-15",
      phone: "87654321",
      entryDateTime: "03-02-2026 11:00",
      alertTriggeredTime: "03-02-2026 11:30",
      actionTaken: "Delivery completed and vehicle exited.",
      exitDateTime: "03-02-2026 11:45",
    },
    {
      sno: "3",
      vehicleNumber: "SDF9999K",
      blockAndUnit: "2#08-03",
      phone: "99887766",
      entryDateTime: "04-02-2026 16:15",
      alertTriggeredTime: "04-02-2026 16:45",
      actionTaken: "RMT contacted driver; vehicle left within 15 mins.",
      exitDateTime: "04-02-2026 17:00",
    },
  ],
  visitorOverstayDetails: [],
  contractorOverstayDetails: [],
};

function pad(n, len) {
  len = len || 2;
  return n == null || n === "" ? "00" : String(n).padStart(len, "0");
}

function safeSetText(selector, value) {
  const el = document.querySelector(selector);
  if (el) el.textContent = value;
}

function renderReport() {
  const d = reportData;

  safeSetText("#reportTitle", d.reportTitle);
  safeSetText("#dateRange", d.dateRange);
  safeSetText("#siteName", d.siteName);
  safeSetText("#reportTitlePage2", d.reportTitle);
  safeSetText("#dateRangePage2", d.dateRange);
  safeSetText("#siteNamePage2", d.siteName);

  safeSetText("#visitorOverstayCount", pad(d.visitorOverstay.total));
  safeSetText("#visV1", pad(d.visitorOverstay.vehicles[0]));
  safeSetText("#visV2", pad(d.visitorOverstay.vehicles[1]));
  safeSetText("#visA1", pad(d.visitorOverstay.actionTaken[0]));
  safeSetText("#visA2", pad(d.visitorOverstay.actionTaken[1]));

  safeSetText("#contractorOverstayCount", pad(d.contractorOverstay.total));
  safeSetText("#conV1", pad(d.contractorOverstay.vehicles[0]));
  safeSetText("#conV2", pad(d.contractorOverstay.vehicles[1]));
  safeSetText("#conA1", pad(d.contractorOverstay.actionTaken[0]));
  safeSetText("#conA2", pad(d.contractorOverstay.actionTaken[1]));

  safeSetText("#deliveryOverstayCount", pad(d.deliveryOverstay.total));
  safeSetText("#delV1", pad(d.deliveryOverstay.vehicles[0]));
  safeSetText("#delV2", pad(d.deliveryOverstay.vehicles[1]));
  safeSetText("#delA1", pad(d.deliveryOverstay.actionTaken[0]));
  safeSetText("#delA2", pad(d.deliveryOverstay.actionTaken[1]));

  safeSetText("#totalVehiclesCount", d.totalVehicles);
  const vehiclesBody = document.getElementById("totalVehiclesBody");
  if (vehiclesBody && d.vehicleTypes) {
    vehiclesBody.innerHTML = d.vehicleTypes
      .map(
        (v) =>
          `<tr><td contenteditable="true">${v.label}</td><td contenteditable="true">${v.count}</td></tr>`,
      )
      .join("");
  }

  safeSetText("#specialEntryCount", pad(d.specialVehicleEntry.total));
  safeSetText("#specialAction", pad(d.specialVehicleEntry.actionTaken));
  safeSetText("#specialIncident", pad(d.specialVehicleEntry.incidentCreated));

  safeSetText("#unauthCount", pad(d.unauthorizedParking.total));
  safeSetText("#unauthAction", pad(d.unauthorizedParking.actionTaken));

  safeSetText("#patrolAbnormCount", pad(d.virtualPatrol.total));
  safeSetText("#patrolT1", d.virtualPatrol.timings[0]);
  safeSetText("#patrolT2", d.virtualPatrol.timings[1]);
  safeSetText("#patrolT3", d.virtualPatrol.timings[2]);
  safeSetText("#patrolN1", pad(d.virtualPatrol.abnormalities[0]));
  safeSetText("#patrolN2", pad(d.virtualPatrol.abnormalities[1]));
  safeSetText("#patrolN3", pad(d.virtualPatrol.abnormalities[2]));
  safeSetText("#patrolR1", d.virtualPatrol.reportSentTo[0]);
  safeSetText("#patrolR2", d.virtualPatrol.reportSentTo[1]);
  safeSetText("#patrolR3", d.virtualPatrol.reportSentTo[2]);

  safeSetText("#totalFacilitiesCount", d.totalFacilities);
  const facilitiesContainer = document.getElementById(
    "facilitiesListContainer",
  );
  if (facilitiesContainer && d.facilities) {
    facilitiesContainer.innerHTML = d.facilities
      .map(
        (f) =>
          `<div class="facility-item"><span contenteditable="true">${f.name}</span><span contenteditable="true">${pad(f.count)}</span></div>`,
      )
      .join("");
  }

  const peopleBody = document.getElementById("peopleOccupantTableBody");
  if (peopleBody && d.peopleOccupantDetails) {
    peopleBody.innerHTML = d.peopleOccupantDetails
      .map(
        (r) =>
          `<tr>
            <td contenteditable="true" class="left-align-text">${r.alertName || ""}</td>
            <td contenteditable="true" class="center-text">${r.totalCount ?? ""}</td>
            <td contenteditable="true" class="center-text">${r.actionByRmt ?? ""}</td>
            <td contenteditable="true" class="left-align-text">${(r.remarksRmt || "").replace(/\n/g, "<br>")}</td>
            <td contenteditable="true" class="center-text">${r.actionBySecurity ?? ""}</td>
            <td contenteditable="true" class="left-align-text">${(r.remarks || "").replace(/\n/g, "<br>")}</td>
          </tr>`,
      )
      .join("");
  }

  const unauthBody = document.getElementById("unauthorizedParkingTableBody");
  const unauthDetails =
    d.unauthorizedParkingDetails && d.unauthorizedParkingDetails.length > 0
      ? d.unauthorizedParkingDetails
      : [];
  if (unauthBody) {
    unauthBody.innerHTML = unauthDetails
      .map(
        (r) =>
          `<tr>
            <td contenteditable="true" class="center-text">${r.sno ?? ""}</td>
            <td contenteditable="true">${r.vehicleNumber ?? ""}</td>
            <td contenteditable="true">${r.blockAndUnit ?? ""}</td>
            <td contenteditable="true">${r.phone ?? ""}</td>
            <td contenteditable="true">${r.entryDateTime ?? ""}</td>
            <td contenteditable="true">${r.alertTriggeredTime ?? ""}</td>
            <td contenteditable="true" class="left-align-text">${r.actionTaken ?? ""}</td>
            <td contenteditable="true">${r.alertCloseDateTime ?? ""}</td>
          </tr>`,
      )
      .join("");
    const unauthSection = unauthBody.closest(".page2-section");
    if (unauthSection)
      unauthSection.style.display = unauthDetails.length > 0 ? "" : "none";
  }

  const deliveryBody = document.getElementById("deliveryOverstayTableBody");
  const deliveryDetails =
    d.deliveryOverstayDetails && d.deliveryOverstayDetails.length > 0
      ? d.deliveryOverstayDetails
      : [];
  if (deliveryBody) {
    deliveryBody.innerHTML = deliveryDetails
      .map(
        (r) =>
          `<tr>
            <td contenteditable="true" class="center-text">${r.sno ?? ""}</td>
            <td contenteditable="true">${r.vehicleNumber ?? ""}</td>
            <td contenteditable="true">${r.blockAndUnit ?? ""}</td>
            <td contenteditable="true">${r.phone ?? ""}</td>
            <td contenteditable="true">${r.entryDateTime ?? ""}</td>
            <td contenteditable="true">${r.alertTriggeredTime ?? ""}</td>
            <td contenteditable="true" class="left-align-text">${(r.actionTaken || "").replace(/\n/g, "<br>")}</td>
            <td contenteditable="true">${r.exitDateTime ?? ""}</td>
          </tr>`,
      )
      .join("");
    const deliverySection = deliveryBody.closest(".page2-section");
    if (deliverySection)
      deliverySection.style.display = deliveryDetails.length > 0 ? "" : "none";
  }

  const visitorOverstayBody = document.getElementById(
    "visitorOverstayTableBody",
  );
  const visitorDetails =
    d.visitorOverstayDetails && d.visitorOverstayDetails.length > 0
      ? d.visitorOverstayDetails
      : [];
  if (visitorOverstayBody) {
    visitorOverstayBody.innerHTML = visitorDetails
      .map(
        (r) =>
          `<tr>
            <td contenteditable="true" class="center-text">${r.sno ?? ""}</td>
            <td contenteditable="true">${r.vehicleNumber ?? ""}</td>
            <td contenteditable="true">${r.blockAndUnit ?? ""}</td>
            <td contenteditable="true">${r.phone ?? ""}</td>
            <td contenteditable="true">${r.entryDateTime ?? ""}</td>
            <td contenteditable="true">${r.alertTriggeredTime ?? ""}</td>
            <td contenteditable="true" class="left-align-text">${(r.actionTaken || "").replace(/\n/g, "<br>")}</td>
            <td contenteditable="true">${r.exitDateTime ?? ""}</td>
          </tr>`,
      )
      .join("");
    const visitorSection = visitorOverstayBody.closest(".page2-section");
    if (visitorSection)
      visitorSection.style.display = visitorDetails.length > 0 ? "" : "none";
  }

  const contractorOverstayBody = document.getElementById(
    "contractorOverstayTableBody",
  );
  const contractorDetails =
    d.contractorOverstayDetails && d.contractorOverstayDetails.length > 0
      ? d.contractorOverstayDetails
      : [];
  if (contractorOverstayBody) {
    contractorOverstayBody.innerHTML = contractorDetails
      .map(
        (r) =>
          `<tr>
            <td contenteditable="true" class="center-text">${r.sno ?? ""}</td>
            <td contenteditable="true">${r.vehicleNumber ?? ""}</td>
            <td contenteditable="true">${r.blockAndUnit ?? ""}</td>
            <td contenteditable="true">${r.phone ?? ""}</td>
            <td contenteditable="true">${r.entryDateTime ?? ""}</td>
            <td contenteditable="true">${r.alertTriggeredTime ?? ""}</td>
            <td contenteditable="true" class="left-align-text">${(r.actionTaken || "").replace(/\n/g, "<br>")}</td>
            <td contenteditable="true">${r.exitDateTime ?? ""}</td>
          </tr>`,
      )
      .join("");
    const contractorSection = contractorOverstayBody.closest(".page2-section");
    if (contractorSection)
      contractorSection.style.display =
        contractorDetails.length > 0 ? "" : "none";
  }
}

let barChart = null;
let pieChart = null;

function initCharts() {
  const d = reportData;
  const isDark = document.body.classList.contains("web-view-dark");

  // Override Chart.js global text color for the current theme
  if (typeof Chart !== "undefined") {
    Chart.defaults.color = isDark ? "#94a3b8" : "#495057";
  }

  const tickColor = isDark ? "#94a3b8" : "#475569";
  const gridColor = isDark ? "rgba(255,255,255,0.06)" : "#e2e8f0";
  const dataLabelColor = isDark ? "#f1f5f9" : "#1e293b";
  const legendColor = isDark ? "#cbd5e1" : "#334155";
  const barCtx = document.getElementById("barChart");
  if (barCtx && d.vehicleTypes) {
    const labels = d.vehicleTypes.map((v) => v.label);
    const counts = d.vehicleTypes.map((v) => v.count);
    if (barChart) barChart.destroy();
    const ctx = barCtx.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, "rgba(59, 130, 246, 0.9)"); // Blue-500
    gradient.addColorStop(1, "rgba(29, 78, 216, 0.9)"); // Blue-700

    barChart = new Chart(barCtx, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          {
            label: "Vehicles",
            data: counts,
            backgroundColor: gradient,
            borderColor: "rgba(29, 78, 216, 1)",
            borderWidth: 1,
            borderRadius: {
              topLeft: 6,
              topRight: 6,
              bottomLeft: 0,
              bottomRight: 0,
            },
            borderSkipped: false,
            hoverBackgroundColor: "rgba(37, 99, 235, 1)",
            barThickness: "flex",
            maxBarThickness: 40,
          },
        ],
      },
      options: {
        devicePixelRatio: 2,
        indexAxis: "x",
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 25, right: 15, bottom: 5, left: 5 },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1e293b",
            titleColor: "#f8fafc",
            bodyColor: "#e2e8f0",
            borderColor: "rgba(255,255,255,0.1)",
            borderWidth: 1,
            padding: 12,
            titleFont: {
              size: 13,
              weight: "bold",
              family: "'Segoe UI', sans-serif",
            },
            bodyFont: { size: 13, family: "'Segoe UI', sans-serif" },
            callbacks: {
              label: (ctx) => ` ${ctx.raw} Vehicles`,
            },
          },
          datalabels: {
            anchor: "end",
            align: "top",
            offset: 4,
            color: dataLabelColor,
            font: {
              size: 12,
              weight: "bold",
              family: "'Segoe UI', system-ui, sans-serif",
            },
            formatter: (value) => value,
          },
        },
        scales: {
          x: {
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              minRotation: 0,
              font: {
                size: 10,
                weight: "600",
                family: "'Segoe UI', system-ui, sans-serif",
              },
              color: tickColor,
              padding: 10,
            },
            grid: { display: false },
            border: { display: false },
          },
          y: {
            beginAtZero: true,
            grace: "15%",
            ticks: {
              font: {
                size: 10,
                weight: "500",
                family: "'Segoe UI', system-ui, sans-serif",
              },
              color: tickColor,
              padding: 8,
              stepSize: 20,
            },
            grid: {
              color: gridColor,
              borderDash: [4, 4],
              lineWidth: 1,
              drawBorder: false,
            },
            border: { display: false },
          },
        },
      },
      plugins: [ChartDataLabels],
    });
  }

  const pieCtx = document.getElementById("pieChart");
  if (pieCtx) {
    const vm = d.visitorManagement;
    if (pieChart) pieChart.destroy();
    const ctx = pieCtx.getContext("2d");

    // Vibrant modern flat colors
    const pieColors = ["#f43f5e", "#10b981", "#3b82f6"]; // Rose, Emerald, Blue
    const pieBorder = "#ffffff";
    const pieData = [vm.visitor, vm.contractor, vm.delivery];

    pieChart = new Chart(pieCtx, {
      type: "pie",
      data: {
        labels: ["Visitor", "Contractor", "Delivery"],
        datasets: [
          {
            data: pieData,
            backgroundColor: pieColors,
            borderColor: pieBorder,
            borderWidth: 3,
            hoverOffset: 12,
            offset: 8, // Explodes the slices apart
          },
        ],
      },
      options: {
        devicePixelRatio: 4,
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 20, right: 20, bottom: 20, left: 20 } },
        interaction: { intersect: false, mode: "nearest" },
        plugins: {
          legend: {
            display: true,
            position: "bottom",
            labels: {
              usePointStyle: true,
              pointStyle: "circle",
              padding: 16,
              font: {
                size: 12,
                weight: "600",
                family: "'Segoe UI', system-ui, sans-serif",
              },
              color: legendColor,
              generateLabels: function (chart) {
                const ds = chart.data.datasets[0];
                const total = ds.data.reduce((a, b) => a + b, 0);
                return chart.data.labels.map(function (label, i) {
                  const value = ds.data[i];
                  const pct = total ? Math.round((value / total) * 100) : 0;
                  return {
                    text: `${label} — ${value} (${pct}%)`,
                    fillStyle: pieColors[i],
                    strokeStyle: "transparent",
                    lineWidth: 0,
                    hidden: false,
                    index: i,
                  };
                });
              },
            },
          },
          tooltip: {
            enabled: true,
            backgroundColor: "rgba(255, 255, 255, 0.95)",
            titleColor: "#0f172a",
            bodyColor: "#334155",
            borderColor: "rgba(0, 0, 0, 0.1)",
            borderWidth: 1,
            padding: 12,
            titleFont: {
              size: 13,
              weight: "bold",
              family: "'Segoe UI', sans-serif",
            },
            bodyFont: {
              size: 13,
              weight: "500",
              family: "'Segoe UI', sans-serif",
            },
            displayColors: true,
            boxPadding: 4,
            callbacks: {
              label: function (ctx) {
                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                const pct = total ? ((ctx.raw / total) * 100).toFixed(1) : 0;
                return ` ${ctx.raw} (${pct}%)`;
              },
            },
          },
          datalabels: {
            color: "#ffffff",
            font: {
              size: 14,
              weight: "bold",
              family: "'Segoe UI', system-ui, sans-serif",
            },
            formatter: function (value, ctx) {
              const total = ctx.dataset.data.reduce(function (a, b) {
                return a + b;
              }, 0);
              const pct = total ? Math.round((value / total) * 100) : 0;
              return pct >= 5 ? pct + "%" : "";
            },
            anchor: "center",
            align: "center",
            textShadowColor: "rgba(0, 0, 0, 0.4)",
            textShadowBlur: 3,
          },
        },
      },
      plugins: [
        ChartDataLabels,
        {
          id: "shadowPlugin",
          beforeDraw: (chart) => {
            const ctx = chart.ctx;
            ctx.save();
            ctx.shadowColor = "rgba(0, 0, 0, 0.15)";
            ctx.shadowBlur = 10;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 4;
          },
          afterDraw: (chart) => {
            chart.ctx.restore();
          },
        },
      ],
    });
  }
}

function applyIntegratedData() {
  try {
    const raw =
      typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem("integratedReportData");
    if (!raw) return;
    const payload = JSON.parse(raw);
    if (!payload) return;

    if (payload.reportDate) {
      reportData.dateRange = payload.reportDate
        .replace(
          /(\d{2}-\d{2}-\d{4}\s+)(\d{2}):(\d{2})/g,
          function (match, datePart, hourStr, minStr) {
            let hour = parseInt(hourStr, 10);
            let ampm = hour >= 12 ? "PM" : "AM";
            hour = hour % 12;
            hour = hour ? hour : 12;
            return (
              datePart +
              String(hour).padStart(2, "0") +
              ":" +
              minStr +
              " " +
              ampm
            );
          },
        )
        .replace(/ to /i, " TO ");
    }
    if (payload.siteName) reportData.siteName = payload.siteName;
    if (payload.totalVehicles != null)
      reportData.totalVehicles = payload.totalVehicles;
    if (payload.vehicleCounts) {
      reportData.vehicleTypes = [
        {
          label: "Employee vehicles",
          count: payload.vehicleCounts.employee || 0,
        },
        {
          label: "Resident Vehicles",
          count: payload.vehicleCounts.resident || 0,
        },
        {
          label: "Visitor vehicles",
          count: payload.vehicleCounts.visitor || 0,
        },
        {
          label: "Unregistered vehicle",
          count: payload.vehicleCounts.unregistered || 0,
        },
      ];
    }
    if (Array.isArray(payload.facilities) && payload.facilities.length > 0) {
      reportData.facilities = payload.facilities;
      reportData.totalFacilities = payload.facilities.length;
    }
    if (payload.peopleAlertTotal != null) {
      reportData.peopleAlertTotal = Number(payload.peopleAlertTotal) || 0;
      var facilityTotal = reportData.peopleAlertTotal;
      var totalStr =
        facilityTotal <= 99
          ? String(facilityTotal).padStart(2, "0")
          : String(facilityTotal);
      reportData.peopleOccupantDetails = [
        {
          alertName: "People occupant",
          totalCount: totalStr,
          actionByRmt: totalStr,
          remarksRmt:
            "Action 1: RMT informed the security to take the action against the people occupants\n\nAction 2: Security cleared the people occupants.\n\nAction 3: RMT confirmed with the security that the occupied people were cleared.",
          actionBySecurity: totalStr,
          remarks: "Action 1: Security took action to alerts and resolved it.",
        },
      ];
    }
    if (
      payload.visitorManagement &&
      typeof payload.visitorManagement === "object"
    ) {
      reportData.visitorManagement = {
        delivery: Number(payload.visitorManagement.delivery) || 0,
        visitor: Number(payload.visitorManagement.visitor) || 0,
        contractor: Number(payload.visitorManagement.contractor) || 0,
      };
      reportData.deliveryOverstay.vehicles[0] =
        reportData.visitorManagement.delivery;
    }
    if (Array.isArray(payload.unauthorizedParkingDetails)) {
      reportData.unauthorizedParkingDetails =
        payload.unauthorizedParkingDetails.map(function (row, index) {
          return {
            sno: String(index + 1),
            vehicleNumber: row.vehicleNumber || "-",
            blockAndUnit: "-",
            phone: "-",
            entryDateTime: row.entryDateTime || "-",
            alertTriggeredTime: row.alertTriggeredTime || "-",
            actionTaken: row.actionTaken || "Auto resolved by system",
            alertCloseDateTime: row.alertCloseDateTime || "-",
          };
        });
      reportData.unauthorizedParking = {
        total: reportData.unauthorizedParkingDetails.length,
        actionTaken: reportData.unauthorizedParkingDetails.length,
      };
    }
    if (Array.isArray(payload.deliveryOverstayDetails)) {
      reportData.deliveryOverstayDetails = payload.deliveryOverstayDetails.map(
        function (row, index) {
          return {
            sno: String(index + 1),
            vehicleNumber: row.vehicleNumber ?? "",
            blockAndUnit: row.blockAndUnit ?? "",
            phone: row.phone ?? "",
            entryDateTime: row.entryDateTime ?? "",
            alertTriggeredTime: row.alertTriggeredTime ?? "",
            actionTaken:
              !row.actionTaken ||
              /^delivery overstay$/i.test(row.actionTaken.trim())
                ? "RMT reached the delivery person and asked them to leave the premises.\n\nRMT confirmed the vehicle had left and resolved the alerts."
                : row.actionTaken,
            exitDateTime: row.exitDateTime ?? "",
          };
        },
      );
      var deliveryOverstayCount = reportData.deliveryOverstayDetails.length;
      var totalDelivery =
        payload.visitorManagement && payload.visitorManagement.delivery != null
          ? Number(payload.visitorManagement.delivery)
          : 0;
      reportData.deliveryOverstay = {
        total: deliveryOverstayCount,
        vehicles: [totalDelivery, deliveryOverstayCount],
        actionTaken: [0, deliveryOverstayCount],
      };
    }
    if (Array.isArray(payload.visitorOverstayDetails)) {
      reportData.visitorOverstayDetails = payload.visitorOverstayDetails.map(
        function (row, index) {
          return {
            sno: String(index + 1),
            vehicleNumber: row.vehicleNumber ?? "",
            blockAndUnit: row.blockAndUnit ?? "",
            phone: row.phone ?? "",
            entryDateTime: row.entryDateTime ?? "",
            alertTriggeredTime: row.alertTriggeredTime ?? "",
            actionTaken:
              !row.actionTaken ||
              /^visitor overstay$/i.test(row.actionTaken.trim())
                ? "RMT reached the visitor and asked them to leave the premises.\n\nRMT confirmed the vehicle had left and resolved the alerts."
                : row.actionTaken,
            exitDateTime: row.exitDateTime ?? "",
          };
        },
      );
      var visitorOverstayCount = reportData.visitorOverstayDetails.length;
      reportData.visitorOverstay = {
        total: visitorOverstayCount,
        vehicles: [visitorOverstayCount, 0],
        actionTaken: [visitorOverstayCount, 0],
      };
    }
    if (Array.isArray(payload.contractorOverstayDetails)) {
      reportData.contractorOverstayDetails =
        payload.contractorOverstayDetails.map(function (row, index) {
          return {
            sno: String(index + 1),
            vehicleNumber: row.vehicleNumber ?? "",
            blockAndUnit: row.blockAndUnit ?? "",
            phone: row.phone ?? "",
            entryDateTime: row.entryDateTime ?? "",
            alertTriggeredTime: row.alertTriggeredTime ?? "",
            actionTaken:
              !row.actionTaken ||
              /^contractor overstay$/i.test(row.actionTaken.trim())
                ? "RMT reached the contractor and asked them to leave the premises.\n\nRMT confirmed the vehicle had left and resolved the alerts."
                : row.actionTaken,
            exitDateTime: row.exitDateTime ?? "",
          };
        });
      var contractorOverstayCount = reportData.contractorOverstayDetails.length;
      reportData.contractorOverstay = {
        total: contractorOverstayCount,
        vehicles: [contractorOverstayCount, 0],
        actionTaken: [contractorOverstayCount, 0],
      };
    }
  } catch (e) {
    console.warn("applyIntegratedData:", e);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  applyIntegratedData();
  renderReport();
  initCharts();
});
