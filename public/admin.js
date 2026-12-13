
const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;

  message.textContent = "Logging in...";

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      message.textContent = data.message || "Login failed.";
      return;
    }

    message.textContent = "Login successful. Opening dashboard...";

    window.location.href = "/admin-dashboard.html";

  } catch (error) {
    message.textContent = "Connection error. Please try again.";
  }
});
