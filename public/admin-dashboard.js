
const totalCount = document.getElementById("totalCount");
const statusText = document.getElementById("status");
const errorText = document.getElementById("error");
const logoutBtn = document.getElementById("logoutBtn");

const responseMessage = document.getElementById("responseMessage");
const tableHeaders = document.getElementById("tableHeaders");
const responsesBody = document.getElementById("responsesBody");

const questionLabels = [
  "Age Group",
  "Gender",
  "Academic / Professional Level",
  "Ever Used AI",
  "Most Used AI Tool",
  "Usage Frequency",
  "Main Purpose",
  "Perceived Helpfulness",
  "AI Inaccuracy Awareness",
  "Verification Practice",
  "Formal AI Training",
  "Desire for AI Training"
];

function addCell(row, value, isHeader = false) {
  const cell = document.createElement(isHeader ? "th" : "td");

  cell.textContent = value == null ? "" : String(value);

  cell.style.padding = "10px";
  cell.style.border = "1px solid #ddd";
  cell.style.textAlign = "left";

  row.appendChild(cell);
}

async function loadDashboard() {
  try {
    const response = await fetch("/api/admin/responses", {
      credentials: "same-origin",
      cache: "no-store"
    });

    const data = await response.json();

    if (response.status === 401) {
      window.location.replace("/admin.html");
      return;
    }

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load responses.");
    }

    totalCount.textContent = data.total;
renderStatistics(data.responses);
renderSurveyCharts(data.responses);
    statusText.textContent = "Authenticated as admin.";
    errorText.textContent = "";

    tableHeaders.replaceChildren();
    responsesBody.replaceChildren();

    addCell(tableHeaders, "Submission Date", true);

    questionLabels.forEach(label => {
      addCell(tableHeaders, label, true);
    });

    data.responses.forEach(responseItem => {
      const row = document.createElement("tr");

      const date = responseItem.submittedAt
        ? new Date(responseItem.submittedAt).toLocaleString()
        : "Unknown";

      addCell(row, date);

      for (let i = 1; i <= 12; i++) {
  addCell(row, responseItem.answers?.["q" + i]);
}

      responsesBody.appendChild(row);
    });

    responseMessage.textContent =
      "Showing " + data.total + " submitted responses.";

  } catch (error) {
    totalCount.textContent = "—";
    statusText.textContent = "Dashboard unavailable.";
    errorText.textContent = error.message;
    responseMessage.textContent = "Could not load responses.";
  }
}

logoutBtn.addEventListener("click", async () => {
  logoutBtn.disabled = true;

  try {
    const response = await fetch("/api/admin/logout", {
      method: "POST",
      credentials: "same-origin"
    });

    if (response.ok) {
      window.location.replace("/admin.html");
    } else {
      errorText.textContent = "Logout failed. Please try again.";
      logoutBtn.disabled = false;
    }
  } catch (error) {
    errorText.textContent = "Connection error during logout.";
    logoutBtn.disabled = false;
  }
});

const exportBtn = document.getElementById("exportBtn");

exportBtn.addEventListener("click", async () => {
  exportBtn.disabled = true;

  try {
    const response = await fetch("/api/admin/responses", {
      credentials: "same-origin",
      cache: "no-store"
    });

    if (response.status === 401) {
      window.location.replace("/admin.html");
      return;
    }

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error("Unable to export responses.");
    }

    const headers = [
      "Submission Date",
      ...questionLabels
    ];

    const rows = data.responses.map(item => [
      item.submittedAt || "",
      ...questionLabels.map((_, index) =>
        item.answers?.["q" + (index + 1)] ?? ""
      )
    ]);

    const csvCell = value =>
      '"' + String(value).replace(/"/g, '""') + '"';

    const csv = "\uFEFF" +
      [headers, ...rows]
        .map(row => row.map(csvCell).join(","))
        .join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "medical-ai-survey-responses.csv";
    link.click();

    URL.revokeObjectURL(url);

    responseMessage.textContent = "CSV file downloaded successfully.";

  } catch (error) {
    responseMessage.textContent = error.message;
  } finally {
    exportBtn.disabled = false;
  }
});

const statisticsContainer =
  document.getElementById("statisticsContainer");

function renderStatistics(responses) {
  statisticsContainer.replaceChildren();

  if (!responses.length) {
    statisticsContainer.textContent = "No responses available.";
    return;
  }

  questionLabels.forEach((question, index) => {
    const questionNumber = index + 1;
    const counts = {};

    responses.forEach(item => {
      const answer = item.answers?.["q" + questionNumber];

      if (answer !== undefined && answer !== null && answer !== "") {
        counts[answer] = (counts[answer] || 0) + 1;
      }
    });

    const section = document.createElement("div");
    section.style.marginBottom = "25px";

    const heading = document.createElement("h3");
    heading.textContent = questionNumber + ". " + question;
    section.appendChild(heading);

    const total = Object.values(counts).reduce(
      (sum, count) => sum + count, 0
    );

    Object.entries(counts).forEach(([answer, count]) => {
      const percentage = total
        ? (count / total * 100).toFixed(1)
        : "0.0";

      const line = document.createElement("p");
      line.textContent =
        answer + ": " + count + " responses (" +
        percentage + "%)";

      section.appendChild(line);

      const bar = document.createElement("div");
      bar.style.height = "10px";
      bar.style.background = "#e5e7eb";
      bar.style.borderRadius = "5px";
      bar.style.overflow = "hidden";

      const fill = document.createElement("div");
      fill.style.height = "100%";
      fill.style.width = percentage + "%";
      fill.style.background = "#176b4d";

      bar.appendChild(fill);
      section.appendChild(bar);
    });

    const footer = document.createElement("p");
    footer.textContent = "Answered: " + total;
    section.appendChild(footer);

    statisticsContainer.appendChild(section);
  });
}

const chartInstances = {};

function createSurveyChart(canvasId, responses, questionNumber, type) {
  const canvas = document.getElementById(canvasId);

  if (!canvas || typeof Chart === "undefined") return;

  const counts = {};

  responses.forEach(item => {
    const answer = item.answers?.["q" + questionNumber];
    if (answer !== undefined && answer !== null && answer !== "") {
      counts[answer] = (counts[answer] || 0) + 1;
    }
  });

  if (chartInstances[canvasId]) {
    chartInstances[canvasId].destroy();
  }

  chartInstances[canvasId] = new Chart(canvas, {
    type,
    data: {
      labels: Object.keys(counts),
      datasets: [{
        label: "Number of responses",
        data: Object.values(counts),
        backgroundColor: [
          "#176b4d",
          "#3498db",
          "#e67e22",
          "#9b59b6",
          "#e74c3c",
          "#16a085"
        ],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          display: type === "pie" || type === "doughnut"
        }
      },
      scales: type === "bar" ? {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      } : {}
    }
  });
}

function renderSurveyCharts(responses) {
  createSurveyChart("ageChart", responses, 1, "bar");
  createSurveyChart("genderChart", responses, 2, "pie");
  createSurveyChart("levelChart", responses, 3, "bar");
  createSurveyChart("frequencyChart", responses, 6, "doughnut");
  createSurveyChart("purposeChart", responses, 7, "bar");
  createSurveyChart("helpfulnessChart", responses, 8, "doughnut");
}

loadDashboard();
