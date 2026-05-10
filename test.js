




        function performLogout() {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('selectedSite');
            sessionStorage.removeItem('user_name');
            sessionStorage.removeItem('user_pass');
            sessionStorage.removeItem('report_site');
            sessionStorage.removeItem('report_from');
            sessionStorage.removeItem('report_to');
            window.location.href = 'index.html';
        }

        function checkLoginStatus() {
            const userName = sessionStorage.getItem('user_name');
            const userPass = sessionStorage.getItem('user_pass');
            const reportType = sessionStorage.getItem('report_type');
            if (!userName || !userPass || reportType !== 'weekly') {
                window.location.replace("index.html");
            }
        }
        checkLoginStatus();

        // Bulletproof back button disable
        window.history.pushState(null, "", window.location.href);
        window.onpopstate = function () {
            window.history.pushState(null, "", window.location.href);
        };
    


        // Check for session
        // NOTE: auth_token is stored as a COOKIE by index.html (not localStorage)
        // Only user_name and user_pass (in sessionStorage) are needed to verify login here.
        // The per-site JWT token is fetched fresh inside loadReport() -> login()
        const storedSite = localStorage.getItem('selectedSite');
        const storedUser = sessionStorage.getItem('user_name');
        const storedPass = sessionStorage.getItem('user_pass');

        // Redirect if credentials are missing
        if (!storedUser || !storedPass) {
            window.location.href = 'index.html';
        }

        // Robust History Trap: Prevent back button from navigating to a previous page
        (function() {
            history.pushState(null, null, location.href);
            window.addEventListener('popstate', function() {
                history.pushState(null, null, location.href);
            });
        })();

        // Check if a report was previously loaded in this session
        const savedReportSite = sessionStorage.getItem('report_site');
        const savedReportFrom = sessionStorage.getItem('report_from');
        const savedReportTo = sessionStorage.getItem('report_to');
        const hasActiveReport = savedReportSite && savedReportFrom && savedReportTo;

        let BASE_URL = `https://${storedSite || 'cairnhillplaza'}.api.biomex.app`;

        // Default to last 7 days in SGT (UTC+8), computed dynamically
        function sgtDayToUTC(offsetDays, endOfDay) {
            const now = new Date();
            // Shift to SGT by adding 8 hours, set to midnight, then shift back to UTC
            const sgt = new Date(now.getTime() + 8 * 60 * 60 * 1000);
            sgt.setUTCHours(0, 0, 0, 0);
            sgt.setUTCDate(sgt.getUTCDate() + offsetDays);
            if (endOfDay) sgt.setUTCHours(23, 59, 59, 999);
            return new Date(sgt.getTime() - 8 * 60 * 60 * 1000).toISOString();
        }

        let FROM_TIME = sgtDayToUTC(-6, false); // 7 days ago midnight SGT → UTC
        let TO_TIME = sgtDayToUTC(0, true);   // Today end-of-day SGT → UTC

        // Global storing of charts to allow re-rendering seamlessly
        let entryDonutChartInstance = null;
        let entryLineChartInstance = null;
        let visitorDonutChartInstance = null;
        let visitorLineChartInstance = null;

        // LOGIN — authenticates to get a JWT token
        // Credentials may only work on certain sites, so we try the selected site first,
        // then fall back to the site that worked during the original login
        async function login() {
            const userName = sessionStorage.getItem('user_name');
            const userPass = sessionStorage.getItem('user_pass');
            if (!userName || !userPass) {
                window.location.href = 'index.html';
                throw new Error("No credentials found");
            }

            // Build list of sites to try: selected site first, then the original login site
            const selectedSite = BASE_URL.replace('https://', '').split('.')[0];
            const fallbackSite = storedSite || 'cairnhillplaza';
            const sitesToTry = [selectedSite];
            if (fallbackSite !== selectedSite) sitesToTry.push(fallbackSite);

            let lastError = null;
            for (const site of sitesToTry) {
                try {
                    const url = `https://${site}.api.biomex.app/login`;
                    const res = await fetch(url, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Accept": "application/json"
                        },
                        body: JSON.stringify({
                            user_name: userName,
                            password: userPass
                        })
                    });

                    const data = await res.json();
                    if (res.ok && data.status) {
                        return data.data.auth_token;
                    }
                    lastError = `Login failed on ${site}`;
                } catch (err) {
                    lastError = `Network error on ${site}: ${err.message}`;
                    console.warn(lastError);
                }
            }

            // All attempts failed
            alert("Login failed. Please check your credentials and try again.");
            window.location.href = 'index.html';
            throw new Error(lastError || "Login failed");
        }

        // VEHICLE SUMMARY
        async function fetchVehicleSummary(token) {
            const url =
                `${BASE_URL}/api/v1/vehicle_entries/tiles?` +
                `display[]=vehicles_in&` +
                `display[]=vehicles_out&` +
                `display[]=visitor_vehicles_in&` +
                `display[]=visitor_vehicles_out&` +
                `display[]=visitors_in&` +
                `from_time=${FROM_TIME}&` +
                `to_time=${TO_TIME}&` +
                `page=1&per_page=150`;

            const res = await fetch(url, {
                headers: { "Authorization": `JWT ${token}` }
            });

            if (!res.ok) throw new Error("Vehicle Summary API failed");
            return await res.json();
        }

        // TYPE OF ENTRIES
        async function fetchTypeEntries(token) {
            const url =
                `${BASE_URL}/api/v1/vehicle_entries/type_of_entries?` +
                `from_time=${FROM_TIME}&` +
                `to_time=${TO_TIME}&` +
                `page=1&per_page=150&entries_per_day=true`;

            const res = await fetch(url, {
                headers: { "Authorization": `JWT ${token}` }
            });

            if (!res.ok) throw new Error("Type Entries API failed");
            return await res.json();
        }

        // TYPE OF VISITORS
        async function fetchTypeVisitors(token) {
            const url =
                `${BASE_URL}/api/v1/visits/visitor_types?` +
                `from_time=${FROM_TIME}&` +
                `to_time=${TO_TIME}&` +
                `page=1&per_page=150&visitor_types_per_day=true`;

            const res = await fetch(url, {
                headers: { "Authorization": `JWT ${token}` }
            });

            if (!res.ok) throw new Error("Visitor Types API failed");
            return await res.json();
        }

        async function loadReport() {
            try {

                const token = await login();

                // Update Date Range
                const fromDateStr = new Date(FROM_TIME).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");
                const toDateStr = new Date(TO_TIME).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");

                document.getElementById("reportDateRange").textContent = `${fromDateStr} to ${toDateStr}`;
                document.getElementById("reportDateRangePage2").textContent = `${fromDateStr} to ${toDateStr}`;

                // 1️⃣ Vehicle Summary
                const summaryData = await fetchVehicleSummary(token);
                document.getElementById("vehiclesIn").textContent =
                    summaryData.data.vehicles_in?.count || 0;
                document.getElementById("vehiclesOut").textContent =
                    summaryData.data.vehicles_out?.count || 0;

                // 2️⃣ Entries Per Day (Data for Charts)
                const entriesData = await fetchTypeEntries(token);

                const entryLabels = [];
                const entryTypesSet = new Set();

                // 1. Gather all dates and possible entry type keys
                entriesData.data.entries_per_day.forEach(item => {
                    const dateObj = new Date(item.datetime);
                    const formattedDate = dateObj.toLocaleDateString("en-GB", { day: "numeric", month: "short" }).replace(" ", "-");
                    entryLabels.push(formattedDate);

                    Object.keys(item).forEach(key => {
                        if (key !== "datetime") {
                            entryTypesSet.add(key);
                        }
                    });
                });

                const entryTypes = Array.from(entryTypesSet);

                // 2. Build datasets dynamically based on found types
                const lineDatasets = [];
                const donutLabels = [];
                const donutData = [];
                const chartColors = ['#597ceb', '#e85f43', '#f48fb1', '#607d8b', '#4ade80', '#fbbf24', '#c084fc', '#2dd4bf'];

                entryTypes.forEach((type, index) => {
                    const color = chartColors[index % chartColors.length];
                    const dataPoints = [];
                    let typeTotal = 0;

                    entriesData.data.entries_per_day.forEach(item => {
                        const count = item[type] ?? 0;
                        dataPoints.push(count);
                        typeTotal += count;
                    });

                    lineDatasets.push({
                        label: type,
                        data: dataPoints,
                        borderColor: color,
                        backgroundColor: color,
                        borderWidth: 2,
                        tension: 0,
                        pointRadius: 0,
                        pointHoverRadius: 5
                    });

                    donutLabels.push(type);
                    donutData.push(typeTotal);
                });

                // Initialize Charts
                Chart.register(ChartDataLabels);

                if (entryDonutChartInstance) entryDonutChartInstance.destroy();
                const donutCtx = document.getElementById('entryDonutChart').getContext('2d');
                entryDonutChartInstance = new Chart(donutCtx, {
                    type: 'doughnut',
                    data: {
                        labels: donutLabels,
                        datasets: [{
                            data: donutData,
                            backgroundColor: chartColors.slice(0, donutData.length),
                            borderWidth: 0
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: true,
                        devicePixelRatio: 2,
                        aspectRatio: 1,
                        cutout: '65%',
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    usePointStyle: true,
                                    pointStyle: 'rect',
                                    color: 'rgba(255, 255, 255, 0.7)'
                                }
                            },
                            datalabels: {
                                color: '#ffffff',
                                font: {
                                    size: 14
                                },
                                formatter: (value, ctx) => {
                                    let sum = 0;
                                    let dataArr = ctx.chart.data.datasets[0].data;
                                    dataArr.map(data => {
                                        sum += data;
                                    });
                                    let percentage = (value * 100 / sum).toFixed(1) + "%";
                                    return percentage;
                                },
                                anchor: 'center',
                                align: 'center'
                            }
                        }
                    }
                });

                if (entryLineChartInstance) entryLineChartInstance.destroy();
                const lineCtx = document.getElementById('entryLineChart').getContext('2d');
                entryLineChartInstance = new Chart(lineCtx, {
                    type: 'line',
                    data: {
                        labels: entryLabels,
                        datasets: lineDatasets
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        devicePixelRatio: 2,
                        layout: {
                            padding: {
                                top: 20
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                title: {
                                    display: true,
                                    text: 'Total Vehicles Count',
                                    color: 'rgba(255, 255, 255, 0.7)'
                                },
                                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                                ticks: {
                                    stepSize: 50,
                                    color: 'rgba(255, 255, 255, 0.5)'
                                }
                            },
                            x: {
                                grid: { display: false },
                                ticks: {
                                    maxRotation: 0,
                                    minRotation: 0,
                                    color: 'rgba(255, 255, 255, 0.5)'
                                }
                            }
                        },
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    usePointStyle: true,
                                    pointStyle: 'rect',
                                    color: 'rgba(255, 255, 255, 0.7)'
                                }
                            },
                            datalabels: { display: false }
                        }
                    }
                });

                // 3️⃣ Visitor Types Per Day (Data for Charts)
                const visitorData = await fetchTypeVisitors(token);

                const visitorLabels = [];
                const guestData = [];
                const contractorData = [];
                const deliveryData = [];
                const pickupDropData = [];

                let totalGuest = 0;
                let totalContractor = 0;
                let totalDelivery = 0;
                let totalPickupDrop = 0;

                visitorData.data.visitor_types_per_day.forEach(item => {
                    const dateObj = new Date(item.datetime);
                    const formattedDate = dateObj.toLocaleDateString("en-GB", { day: "numeric", month: "short" }).replace(" ", "-");
                    visitorLabels.push(formattedDate);

                    const guest = item.guest ?? 0;
                    const contractor = item.contractor ?? 0;
                    const delivery = item.delivery ?? 0;
                    const pickupDrop = item["pickup/drop"] ?? 0;

                    guestData.push(guest);
                    contractorData.push(contractor);
                    deliveryData.push(delivery);
                    pickupDropData.push(pickupDrop);

                    totalGuest += guest;
                    totalContractor += contractor;
                    totalDelivery += delivery;
                    totalPickupDrop += pickupDrop;
                });

                // Initialize Visitor Charts
                if (visitorDonutChartInstance) visitorDonutChartInstance.destroy();
                const visitorDonutCtx = document.getElementById('visitorDonutChart').getContext('2d');
                visitorDonutChartInstance = new Chart(visitorDonutCtx, {
                    type: 'doughnut',
                    data: {
                        labels: ['guest', 'contractor', 'delivery', 'pickup/drop'],
                        datasets: [{
                            data: [totalGuest, totalContractor, totalDelivery, totalPickupDrop],
                            backgroundColor: ['#ffcdd2', '#4ade80', '#818cf8', '#334155'],
                            borderWidth: 0
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: true,
                        aspectRatio: 1,
                        cutout: '65%',
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    usePointStyle: true,
                                    pointStyle: 'rect',
                                    color: 'rgba(255, 255, 255, 0.7)'
                                }
                            },
                            datalabels: {
                                color: '#ffffff',
                                font: {
                                    size: 14
                                },
                                formatter: (value, ctx) => {
                                    let sum = 0;
                                    let dataArr = ctx.chart.data.datasets[0].data;
                                    dataArr.map(data => {
                                        sum += data;
                                    });
                                    if (sum === 0 || value === 0) return null;
                                    let percentage = (value * 100 / sum).toFixed(1) + "%";
                                    return percentage;
                                },
                                anchor: 'center',
                                align: 'center'
                            }
                        }
                    }
                });

                if (visitorLineChartInstance) visitorLineChartInstance.destroy();
                const visitorLineCtx = document.getElementById('visitorLineChart').getContext('2d');
                visitorLineChartInstance = new Chart(visitorLineCtx, {
                    type: 'line',
                    data: {
                        labels: visitorLabels,
                        datasets: [
                            {
                                label: 'guest',
                                data: guestData,
                                borderColor: '#ffcdd2',
                                backgroundColor: '#ffcdd2',
                                borderWidth: 2,
                                tension: 0,
                                pointRadius: 0,
                                pointHoverRadius: 5
                            },
                            {
                                label: 'contractor',
                                data: contractorData,
                                borderColor: '#4ade80',
                                backgroundColor: '#4ade80',
                                borderWidth: 2,
                                tension: 0,
                                pointRadius: 0,
                                pointHoverRadius: 5
                            },
                            {
                                label: 'delivery',
                                data: deliveryData,
                                borderColor: '#818cf8',
                                backgroundColor: '#818cf8',
                                borderWidth: 2,
                                tension: 0,
                                pointRadius: 0,
                                pointHoverRadius: 5
                            },
                            {
                                label: 'pickup/drop',
                                data: pickupDropData,
                                borderColor: '#334155',
                                backgroundColor: '#334155',
                                borderWidth: 2,
                                tension: 0,
                                pointRadius: 0,
                                pointHoverRadius: 5
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        devicePixelRatio: 2,
                        layout: {
                            padding: {
                                top: 20
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                title: {
                                    display: true,
                        scales: {
                            y: {
                                beginAtZero: true,
                                title: {
                                    display: true,
                                    text: 'Total Visitors Count',
                                    color: 'rgba(255, 255, 255, 0.7)'
                                },
                                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                                ticks: {
                                    stepSize: 0.5,
                                    color: 'rgba(255, 255, 255, 0.5)'
                                }
                            },
                            x: {
                                grid: { display: false },
                                ticks: {
                                    maxRotation: 0,
                                    minRotation: 0,
                                    color: 'rgba(255, 255, 255, 0.5)'
                                }
                            }
                        },
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    usePointStyle: true,
                                    pointStyle: 'rect',
                                    color: 'rgba(255, 255, 255, 0.7)'
                                }
                            },
                            datalabels: { display: false }
                        }
                    }
                });

                // 4️⃣ Alert Report Data (Page 2)
                await loadAlertReport(token);

            } catch (error) {
                console.error(error);
                alert(error.message);
            }
        }

        // ============================================
        // ALERT REPORT FUNCTIONS (Moved from api.html)
        // ============================================
        async function loadAlertReport(token) {
            let response = await fetch(`${BASE_URL}/api/v1/alerts?report=true&from_time=${FROM_TIME}&to_time=${TO_TIME}&page=1&per_page=150`, {
                method: "GET",
                headers: {
                    "Authorization": `JWT ${token}`,
                    "Content-Type": "application/json"
                }
            });

            if (!response.ok) throw new Error("Alert Report API failed");

            let data = await response.json();
            const buckets = data?.aggregation?.alert_type_name?.buckets || [];

            const tableBody = document.querySelector("#alertTable tbody");
            tableBody.innerHTML = "";

            buckets.forEach(item => {
                const total = item.doc_count || 0;
                const open = item.raised?.doc_count || 0;
                const closed = total - open;

                const row = document.createElement("tr");

                row.innerHTML = `
            <td>
                ${item.key}
                <span class="delete-btn">🗑</span>
            </td>
            <td class="total editable-cell">${total}</td>
            <td class="open editable-cell">${open}</td>
            <td class="closed">${closed}</td>
        `;

                tableBody.appendChild(row);
            });

            // Make table cells updatable
            attachAlertEvents();
            updateAlertSummary();
        }

        // ============================================
        // GLOBAL EVENT LISTENERS (Edit / Save / Download)
        // ============================================
        let isEditMode = false;

        document.getElementById("globalEditBtn").addEventListener("click", function () {
            isEditMode = true;
            this.style.display = "none";
            document.getElementById("globalSaveBtn").style.display = "inline-block";

            // Convert all editable cells to inputs
            document.querySelectorAll("#alertTable tbody tr").forEach(row => {
                const totalCell = row.querySelector(".total");
                const openCell = row.querySelector(".open");

                totalCell.innerHTML = `<input type="number" value="${totalCell.textContent}" class="count-input totalInput">`;
                openCell.innerHTML = `<input type="number" value="${openCell.textContent}" class="count-input openInput">`;

                const totalInput = row.querySelector(".totalInput");
                const openInput = row.querySelector(".openInput");
                const closedCell = row.querySelector(".closed");

                function updateRowClosed() {
                    const t = parseInt(totalInput.value) || 0;
                    const o = parseInt(openInput.value) || 0;
                    closedCell.textContent = t - o;
                    updateAlertSummary();
                }

                totalInput.addEventListener("input", updateRowClosed);
                openInput.addEventListener("input", updateRowClosed);
            });

            // Convert Vehicle Metric H2s to inputs
            document.querySelectorAll(".editable-metric").forEach(h2 => {
                const val = h2.textContent.trim() === "--" ? 0 : h2.textContent.trim();
                h2.innerHTML = `<input type="number" value="${val}" class="metric-edit-input">`;
            });
        });

        document.getElementById("globalSaveBtn").addEventListener("click", function () {
            isEditMode = false;
            this.style.display = "none";
            document.getElementById("globalEditBtn").style.setProperty("display", "inline-flex", "important");

            // Convert inputs back to text
            document.querySelectorAll("#alertTable tbody tr").forEach(row => {
                const totalInput = row.querySelector(".totalInput");
                const openInput = row.querySelector(".openInput");

                if (totalInput && openInput) {
                    const tVal = parseInt(totalInput.value) || 0;
                    const oVal = parseInt(openInput.value) || 0;

                    row.querySelector(".total").textContent = tVal;
                    row.querySelector(".open").textContent = oVal;
                    row.querySelector(".closed").textContent = tVal - oVal;
                }
            });

            // Convert Vehicle inputs back to H2 text
            document.querySelectorAll(".editable-metric").forEach(h2 => {
                const input = h2.querySelector("input");
                if (input) {
                    h2.textContent = input.value;
                }
            });

            updateAlertSummary();
        });

        document.getElementById("downloadPdfBtn").addEventListener("click", function () {
            // Force save if user is currently editing
            if (isEditMode) {
                document.getElementById("globalSaveBtn").click();
            }

            const element = document.getElementById('pdf-content');

            // Force element visible for html2canvas capture
            element.style.setProperty("display", "block", "important");
            document.body.classList.add('pdf-export-mode');

            // Hide trash icons globally for PDF output
            const style = document.createElement('style');
            style.innerHTML = `.delete-btn { display: none !important; }`;
            document.head.appendChild(style);

            const siteName = document.querySelector('.site-title')?.textContent.trim() || 'Site';
            const fParts = FROM_TIME.split('T')[0].split('-');
            const tParts = TO_TIME.split('T')[0].split('-');
            const dateStr = `${fParts[2]}/${fParts[1]}/${fParts[0]} to ${tParts[2]}/${tParts[1]}/${tParts[0]}`;
            const finalFileName = `${siteName} Weekly Report (${dateStr}).pdf`;

            const opt = {
                margin: 0,
                filename: finalFileName,
                image: { type: 'jpeg', quality: 1.0 },
                pagebreak: { mode: 'css', avoid: 'tr' },
                html2canvas: { scale: 3, useCORS: true, logging: true, allowTaint: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };

            // Wait for DOM repaint before capturing
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    html2pdf().set(opt).from(element).save().then(() => {
                        document.body.classList.remove('pdf-export-mode');
                        document.head.removeChild(style);
                    }).catch(err => {
                        console.error("PDF generation failed:", err);
                        document.body.classList.remove('pdf-export-mode');
                        document.head.removeChild(style);
                    });
                });
            });
        });

        function attachAlertEvents() {
            document.querySelectorAll("#alertTable tbody tr").forEach(row => {
                const deleteBtn = row.querySelector(".delete-btn");
                if (deleteBtn) {
                    deleteBtn.addEventListener("click", function () {
                        row.remove();
                        updateAlertSummary();
                    });
                }
            });
        }

        function updateAlertSummary() {
            let totalSum = 0;
            let openSum = 0;
            let closedSum = 0;

            document.querySelectorAll("#alertTable tbody tr").forEach(row => {
                const total = parseInt(row.querySelector(".total").textContent) || 0;
                const open = parseInt(row.querySelector(".open").textContent) || 0;
                const closed = parseInt(row.querySelector(".closed").textContent) || 0;

                totalSum += total;
                openSum += open;
                closedSum += closed;
            });

            document.getElementById("totalAlerts").textContent = totalSum;
            document.getElementById("openAlerts").textContent = openSum;
            document.getElementById("closedAlerts").textContent = closedSum;
        }

        document.addEventListener('DOMContentLoaded', function () {
            // --- Custom Dropdown Initialization (Run first) ---
            initCustomDropdown();

            // --- DOM Elements ---
            const fromInput = document.getElementById("fromDateInput");
            const toInput = document.getElementById("toDateInput");
            const cardFromInput = document.getElementById('cardFromDate');
            const cardToInput = document.getElementById('cardToDate');
            const siteSelector = document.getElementById("siteSelector");
            const cardSiteSelector = document.getElementById('cardSiteSelector');
            const loadSiteBtn = document.getElementById("loadSiteBtn");
            const cardSubmitBtn = document.getElementById('cardSubmitBtn');
            const logoutBtn = document.getElementById("logoutBtn");

            const today = new Date().toISOString().split('T')[0];

            /* --- Flatpickr Global Config --- */
            const basePickerConfig = {
                dateFormat: "Y-m-d",
                altInput: true,
                altFormat: "d-M-Y",
                allowInput: true,
                theme: "dark",
                disableMobile: true,
                maxDate: today,
                altInputClass: "date-input",
                // Ensure calendar is appended to body to avoid overflow issues
                static: false,
                appendTo: document.body
            };

            /* --- Initialize Nav Bar Pickers --- */
            const navFromPicker = flatpickr(fromInput, {
                ...basePickerConfig,
                defaultDate: FROM_TIME.split("T")[0],
                onChange: function (selectedDates, dateStr) {
                    if (!dateStr) {
                        navToPicker.set("minDate", null);
                        navToPicker.set("maxDate", today);
                        return;
                    }
                    navToPicker.set("minDate", dateStr);
                    const maxDate = new Date(dateStr);
                    maxDate.setDate(maxDate.getDate() + 6);
                    const maxDateStr = maxDate.toISOString().split("T")[0];
                    const finalMax = maxDateStr > today ? today : maxDateStr;
                    navToPicker.set("maxDate", finalMax);

                    if (!toInput.value || toInput.value < dateStr || toInput.value > finalMax) {
                        navToPicker.setDate(finalMax);
                    }
                }
            });

            const navToPicker = flatpickr(toInput, {
                ...basePickerConfig,
                defaultDate: TO_TIME.split("T")[0]
            });

            /* --- Initialize Card Pickers --- */
            const cardFromPicker = flatpickr(cardFromInput, {
                ...basePickerConfig,
                altInputClass: "card-flatpickr-input",
                onChange: function (selectedDates, dateStr) {
                    if (!dateStr) {
                        cardToPicker.set("minDate", null);
                        cardToPicker.set("maxDate", today);
                        cardToPicker.clear();
                        return;
                    }
                    cardToPicker.set("minDate", dateStr);
                    const maxDate = new Date(dateStr);
                    maxDate.setDate(maxDate.getDate() + 6);
                    const maxDateStr = maxDate.toISOString().split("T")[0];
                    const finalMax = maxDateStr > today ? today : maxDateStr;
                    cardToPicker.set("maxDate", finalMax);

                    // Auto-set to end of the window
                    cardToPicker.setDate(finalMax);
                }
            });

            const cardToPicker = flatpickr(cardToInput, {
                ...basePickerConfig,
                altInputClass: "card-flatpickr-input"
            });

            // Set initial constraints for Nav Bar
            if (fromInput.value) {
                const dateStr = fromInput.value;
                navToPicker.set("minDate", dateStr);
                const maxDate = new Date(dateStr);
                maxDate.setDate(maxDate.getDate() + 6);
                const maxDateStr = maxDate.toISOString().split("T")[0];
                const finalMax = maxDateStr > today ? today : maxDateStr;
                navToPicker.set("maxDate", finalMax);
            }

            // --- NEW UNIFIED LOAD FUNCTION ---
            async function triggerReportLoad() {
                const selectedSite = siteSelector.value;
                const selectedSiteName = siteSelector.options[siteSelector.selectedIndex].text;

                if (!selectedSite || !fromInput.value || !toInput.value) {
                    console.error("Missing required fields for report generation");
                    return;
                }

                // Update Base URL
                BASE_URL = `https://${selectedSite}.api.biomex.app`;

                // Update Dates — SGT to UTC conversion (SGT = UTC+8)
                FROM_TIME = new Date(`${fromInput.value}T00:00:00+08:00`).toISOString();
                TO_TIME = new Date(`${toInput.value}T23:59:59+08:00`).toISOString();

                // Update Titles on all sections
                document.querySelectorAll(".site-title").forEach(el => {
                    el.textContent = selectedSiteName;
                });

                // Show loader
                const overlay = document.getElementById('loadingOverlay');
                overlay.classList.add('active');

                // Save current selection to session so refresh restores it
                sessionStorage.setItem('report_site', selectedSite);
                sessionStorage.setItem('report_from', fromInput.value);
                sessionStorage.setItem('report_to', toInput.value);

                try {
                    await loadReport();
                    
                    // Show report content and buttons
                    document.getElementById("pdf-content").style.setProperty("display", "block", "important");
                    document.getElementById("globalEditBtn").style.setProperty("display", "inline-flex", "important");
                    document.getElementById("downloadPdfBtn").style.setProperty("display", "inline-flex", "important");
                    
                    // Hide entry card, show action bar
                    document.getElementById('selectionCardWrapper').style.display = 'none';
                    document.querySelector('.action-bar').classList.add('visible');
                    
                } catch (err) {
                    console.error("Report Load Error:", err);
                    alert("Failed to load report: " + err.message);
                } finally {
                    overlay.classList.remove('active');
                }
            }

            // --- Navigation Bar Load Button ---
            loadSiteBtn.addEventListener("click", triggerReportLoad);

            // --- CARD SUBMIT (initial entry point) ---
            cardSubmitBtn.addEventListener('click', function () {
                const warning = document.getElementById('cardWarning');

                // Validation
                const missing = [];
                if (!cardSiteSelector.value) missing.push('Site');
                if (!cardFromInput.value) missing.push('From Date');
                if (!cardToInput.value) missing.push('To Date');

                if (missing.length > 0) {
                    warning.textContent = 'Please select: ' + missing.join(', ');
                    warning.style.display = 'block';
                    setTimeout(() => { warning.style.display = 'none'; }, 3000);
                    return;
                }
                warning.style.display = 'none';

                // Sync card values to nav bar and trigger load
                siteSelector.value = cardSiteSelector.value;
                navFromPicker.setDate(cardFromInput.value);
                navToPicker.setDate(cardToInput.value);

                triggerReportLoad();
            });

            // On page load/refresh, restore previous session if exists
            if (hasActiveReport) {
                siteSelector.value = savedReportSite;
                navFromPicker.setDate(savedReportFrom);
                navToPicker.setDate(savedReportTo);
                
                // Jump straight to the report
                triggerReportLoad();
            }

            logoutBtn.addEventListener("click", function () {
                localStorage.removeItem('auth_token');
                localStorage.removeItem('selectedSite');
                sessionStorage.removeItem('user_name');
                sessionStorage.removeItem('user_pass');
                sessionStorage.removeItem('report_site');
                sessionStorage.removeItem('report_from', fromInput.value);
                sessionStorage.removeItem('report_to', toInput.value);
                window.location.href = 'index.html';
            });

            // --- Custom Dropdown Initialization ---
            function initCustomDropdown() {
                const dropdown = document.getElementById('customSiteDropdown');
                const trigger = document.getElementById('dropdownTrigger');
                const options = document.querySelectorAll('.dropdown-option');
                const realSelect = document.getElementById('cardSiteSelector');
                const triggerText = document.getElementById('triggerText');

                if (!dropdown || !trigger) {
                    console.warn("Dropdown elements missing");
                    return;
                }

                // Main trigger logic
                trigger.onclick = function(e) {
                    // Toggle this dropdown
                    dropdown.classList.toggle('active');
                };

                // Option selection logic
                options.forEach(option => {
                    option.onclick = function(e) {
                        const val = option.dataset.value;
                        const text = option.innerText;
                        
                        // Update UI
                        if (triggerText) {
                            triggerText.innerText = text;
                            triggerText.style.color = '#fff';
                        }
                        
                        // Sync with hidden real select
                        if (realSelect) {
                            realSelect.value = val;
                            realSelect.dispatchEvent(new Event('change'));
                        }

                        // Highlights
                        options.forEach(opt => opt.classList.remove('selected'));
                        option.classList.add('selected');

                        // Close
                        dropdown.classList.remove('active');
                    };
                });

                // Global click-outside listener
                document.addEventListener('click', function(e) {
                    if (dropdown.classList.contains('active') && !dropdown.contains(e.target)) {
                        dropdown.classList.remove('active');
                    }
                }, true); // Use capture phase for robustness
            }

            // initCustomDropdown();  (Redundant call removed)

            // --- Mobile Controls Toggle ---
            const mobileToggle = document.getElementById('mobileControlsToggle');
            const actionBarTop = document.querySelector('.action-bar');

            if (mobileToggle) {
                mobileToggle.addEventListener('click', function(e) {
                    if (e.target.closest('.mobile-app-logout')) return;
                    actionBarTop.classList.toggle('controls-active');
                });
            }

            // --- Global Logout function for Mobile Header ---
            window.performLogout = function() {
                const logoutBtn = document.getElementById("logoutBtn");
                if (logoutBtn) logoutBtn.click();
            };

            // --- Auto-hide Action Bar on Scroll (Mobile) ---
            let lastScrollTop = 0;
            const actionBar = document.querySelector('.action-bar');

            window.addEventListener('scroll', function() {
                if (window.innerWidth > 768) return;
                
                let scrollTop = window.pageYOffset || document.documentElement.scrollTop;
                
                // Behavior: 
                // Scrolling down (finger moves up) -> Hide bar
                // Scrolling up (finger moves down) -> Show bar
                if (scrollTop > lastScrollTop && scrollTop > 100) {
                    actionBar.classList.add('hide-nav');
                } else {
                    actionBar.classList.remove('hide-nav');
                }
                
                lastScrollTop = scrollTop <= 0 ? 0 : scrollTop; 
            }, false);
        });
    