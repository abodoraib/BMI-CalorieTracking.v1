/* ═══════════════════════════════════════════════════════════
   BMI & Calorie Tracker — Dashboard SPA (Static State Handlers)
   ═══════════════════════════════════════════════════════════ */

(() => {
  // ── API Base ──────────────────────────────────────────────
  const API_BASE = window.location.origin;

  // ── Token Management ──────────────────────────────────────
  function getToken() {
    return sessionStorage.getItem("auth_token");
  }

  function setToken(token) {
    sessionStorage.setItem("auth_token", token);
  }

  function clearToken() {
    sessionStorage.removeItem("auth_token");
  }

  function hasToken() {
    return !!getToken();
  }

  function authHeaders() {
    const token = getToken();
    if (!token) throw new Error("Not authenticated");
    return { Authorization: `Bearer ${token}` };
  }

  // ── UI Helpers ────────────────────────────────────────────
  function showMsg(el, text, type = "error") {
    el.textContent = text;
    el.className = `text-sm ${type === "error" ? "text-red-600" : "text-green-600"}`;
    el.classList.remove("hidden");
  }

  function clearMsg(el) {
    el.textContent = "";
    el.classList.add("hidden");
  }

  function showPanel(panelId) {
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
    const target = document.getElementById(`tab-${panelId}`);
    if (target) target.classList.remove("hidden");
  }

  function setActiveTab(tabId) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const isActive = btn.dataset.tab === tabId;
      btn.classList.toggle("tab-active", isActive);
      btn.classList.toggle("text-gray-500", !isActive);
    });
    showPanel(tabId);
  }

  // ── DOM References ────────────────────────────────────────
  const authSection = document.getElementById("auth-section");
  const dashboardSection = document.getElementById("dashboard-section");
  const navUserInfo = document.getElementById("nav-user-info");
  const navEmail = document.getElementById("nav-email");
  const loginCard = document.getElementById("login-card");
  const registerCard = document.getElementById("register-card");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const loginMsg = document.getElementById("login-msg");
  const regMsg = document.getElementById("reg-msg");

  // ── State ─────────────────────────────────────────────────
  let calorieRingChart = null;
  let historyChart = null;

  // ── Check Auth on Load ────────────────────────────────────
  function checkAuth() {
    if (hasToken()) {
      showDashboard();
    } else {
      showAuth();
    }
  }

  function showAuth() {
    authSection.classList.remove("hidden");
    dashboardSection.classList.add("hidden");
    navUserInfo.classList.add("hidden");
  }

  function showDashboard() {
    authSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");
    navUserInfo.classList.remove("hidden");
    setActiveTab("metrics");
    loadDashboardData();
    loadHistoryChart();
    loadProfile();
  }

  // ── Tab Navigation ────────────────────────────────────────
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setActiveTab(btn.dataset.tab);
      if (btn.dataset.tab === "history" && !historyChart) {
        loadHistoryChart();
      }
      if (btn.dataset.tab === "metrics") {
        loadDashboardData();
      }
    });
  });

  // ── Toggle Auth Cards ─────────────────────────────────────
  document.getElementById("show-register").addEventListener("click", () => {
    loginCard.classList.add("hidden");
    registerCard.classList.remove("hidden");
    clearMsg(loginMsg);
  });

  document.getElementById("show-login").addEventListener("click", () => {
    registerCard.classList.add("hidden");
    loginCard.classList.remove("hidden");
    clearMsg(regMsg);
  });

  // ── Social Login Buttons (Placeholders) ───────────────────
  ["btn-login-google", "btn-login-phone", "btn-reg-google", "btn-reg-phone"].forEach((id) => {
    document.getElementById(id).addEventListener("click", () => {
      alert(`"${id}" — Social auth integration coming soon.`);
    });
  });

  // ── Login Handler ─────────────────────────────────────────
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMsg(loginMsg);
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg(loginMsg, data.detail || "Login failed");
        return;
      }
      setToken(data.access_token);
      navEmail.textContent = email;
      showDashboard();
    } catch (err) {
      showMsg(loginMsg, "Network error. Is the server running?");
    }
  });

  // ── Register Handler ──────────────────────────────────────
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMsg(regMsg);
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const age = document.getElementById("reg-age").value;
    const gender = document.getElementById("reg-gender").value;
    const height = document.getElementById("reg-height").value;
    const weight = document.getElementById("reg-weight").value;
    const activity = document.getElementById("reg-activity").value;

    const body = { email, password };
    if (age) body.age = parseInt(age, 10);
    if (gender) body.gender = gender;
    if (height) body.height = parseFloat(height);
    if (weight) body.weight = parseFloat(weight);
    if (activity) body.activity_level = activity;

    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg(regMsg, data.detail || "Registration failed");
        return;
      }
      showMsg(regMsg, `Registered! Verification link: ${data.verification_link}`, "success");
    } catch (err) {
      showMsg(regMsg, "Network error. Is the server running?");
    }
  });

  // ── Logout ────────────────────────────────────────────────
  /**
   * Clear the session and return to the auth screen (explicit logout
   * or an expired / invalid token from the API).
   */
  function logoutToAuth() {
    clearToken();
    if (calorieRingChart) { calorieRingChart.destroy(); calorieRingChart = null; }
    if (historyChart) { historyChart.destroy(); historyChart = null; }
    showAuth();
  }

  document.getElementById("btn-logout").addEventListener("click", logoutToAuth);

  // ══════════════════════════════════════════════════════════
  //  DASHBOARD DATA LOADING
  // ══════════════════════════════════════════════════════════

  /**
   * Fetch /api/dashboard/summary and update the metrics panel.
   */
  async function loadDashboardData() {
    try {
      const res = await fetch(`${API_BASE}/api/dashboard/summary`, {
        headers: authHeaders(),
      });
      if (res.status === 401) {
        logoutToAuth();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      renderMetrics(data);
    } catch (err) {
      console.error("Failed to load dashboard summary:", err);
    }
  }

  /**
   * Render BMI value, calorie ring, and quick stats.
   */
  function renderMetrics(data) {
    // ── BMI ────────────────────────────────────────────────
    const bmiValueEl = document.getElementById("bmi-value");
    const bmiClassEl = document.getElementById("bmi-class");
    if (data.bmi) {
      bmiValueEl.textContent = data.bmi.bmi_score.toFixed(1);
      bmiClassEl.textContent = data.bmi.bmi_class;
      const bmiColorMap = {
        "Severely Underweight": "text-blue-500",
        "Underweight": "text-blue-500",
        "Normal": "text-green-500",
        "Overweight": "text-yellow-500",
        "Obese Class I": "text-orange-500",
        "Obese Class II": "text-red-500",
        "Obese Class III": "text-red-600",
      };
      bmiClassEl.className = `text-lg font-medium mb-2 ${
        bmiColorMap[data.bmi.bmi_class] || "text-gray-500"
      }`;
    } else {
      bmiValueEl.textContent = "--";
      bmiClassEl.textContent = "Set your profile";
      bmiClassEl.className = "text-lg font-medium text-gray-400 mb-2";
    }

    // ── Calories Ring ──────────────────────────────────────
    const budget = data.daily_calorie_target ? data.daily_calorie_target.daily_target : null;
    const eaten = data.calories_consumed_today || 0;

    document.getElementById("cal-budget").textContent = budget ? budget.toFixed(0) : "--";
    document.getElementById("cal-eaten").textContent = eaten.toFixed(0);

    const remainingEl = document.getElementById("cal-remaining");
    if (budget) {
      const remaining = budget - eaten;
      if (remaining >= 0) {
        remainingEl.innerHTML = `<svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg><span class="text-green-600">${remaining.toFixed(0)} kcal remaining</span>`;
      } else {
        remainingEl.innerHTML = `<svg class="w-4 h-4 text-red-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg><span class="text-red-600">${Math.abs(remaining).toFixed(0)} kcal over budget</span>`;
      }
    } else {
      remainingEl.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg><span>-- kcal remaining</span>`;
    }

    // ── Ring Chart ─────────────────────────────────────────
    renderCalorieRing(eaten, budget);

    // ── Quick Stats (today's macros from the dashboard summary) ──
    document.getElementById("stat-protein").textContent = `${(data.protein_today || 0).toFixed(0)}g`;
    document.getElementById("stat-carbs").textContent = `${(data.carbs_today || 0).toFixed(0)}g`;
    document.getElementById("stat-fat").textContent = `${(data.fat_today || 0).toFixed(0)}g`;
    document.getElementById("stat-logs").textContent = String(data.logs_today || 0);
  }

  /**
   * Create / update the doughnut ring chart for daily calories.
   */
  function renderCalorieRing(eaten, budget) {
    const ctx = document.getElementById("calorieRing");
    if (!ctx) return;

    if (calorieRingChart) calorieRingChart.destroy();

    const percentage = budget ? Math.min(eaten / budget, 1) : 0;
    const color = percentage >= 1 ? "#ef4444" : percentage >= 0.75 ? "#f59e0b" : "#0ea5e9";

    calorieRingChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        datasets: [{
          data: budget ? [eaten, Math.max(budget - eaten, 0)] : [0, 1],
          backgroundColor: [color, "#f3f4f6"],
          borderWidth: 0,
          borderRadius: 4,
        }],
      },
      options: {
        responsive: false,
        cutout: "78%",
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: !!budget,
            callbacks: {
              label: (ctx) => {
                if (ctx.dataset.data[1] === 0) return `All budget used`;
                return `${ctx.raw.toFixed(0)} kcal`;
              },
            },
          },
        },
      },
    });
  }

  /**
   * Fetch the authenticated user's profile and render it on the Profile tab.
   */
  async function loadProfile() {
    try {
      const res = await fetch(`${API_BASE}/api/profile`, { headers: authHeaders() });
      if (res.status === 401) {
        logoutToAuth();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const p = await res.json();

      navEmail.textContent = p.email || "";
      const set = (id, value) => {
        document.getElementById(id).textContent = value;
      };
      set("profile-email", p.email || "--");
      set("profile-age", p.age != null ? String(p.age) : "--");
      set("profile-gender", p.gender ? p.gender.charAt(0).toUpperCase() + p.gender.slice(1) : "--");
      set("profile-height", p.height != null ? `${p.height} cm` : "--");
      set("profile-weight", p.weight != null ? `${p.weight} kg` : "--");
      set("profile-activity", p.activity_level
        ? p.activity_level.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
        : "--");
    } catch (err) {
      console.error("Failed to load profile:", err);
    }
  }

  // ══════════════════════════════════════════════════════════
  //  30-DAY HISTORY CHART
  // ══════════════════════════════════════════════════════════

  /**
   * Fetch /api/food/history and render a combined line+bar chart.
   */
  async function loadHistoryChart() {
    try {
      const headers = authHeaders();
      const [res, summaryRes] = await Promise.all([
        fetch(`${API_BASE}/api/food/history`, { headers }),
        fetch(`${API_BASE}/api/dashboard/summary`, { headers }),
      ]);
      if (res.status === 401) {
        logoutToAuth();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      // Use the user's real daily calorie target for the target line.
      let dailyBudget = 2000;
      if (summaryRes.ok) {
        const summary = await summaryRes.json();
        if (summary.daily_calorie_target && summary.daily_calorie_target.daily_target > 0) {
          dailyBudget = summary.daily_calorie_target.daily_target;
        }
      }
      renderHistoryChart(data.history, dailyBudget);
    } catch (err) {
      console.error("Failed to load food history:", err);
      renderDummyHistoryChart();
    }
  }

  /**
   * Render the 30-day Chart.js chart with real or dummy data.
   */
  function renderHistoryChart(history, dailyBudget) {
    const ctx = document.getElementById("historyChart");
    if (!ctx) return;

    if (historyChart) historyChart.destroy();

    // Build 30-day arrays (most recent first → reverse for chart)
    const allDates = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      allDates.push(d.toISOString().split("T")[0]);
    }

    const labels = allDates.map((d) => {
      const parts = d.split("-");
      return `${parseInt(parts[1])}/${parseInt(parts[2])}`;
    });

    const calorieMap = {};
    let maxBudget = 0;
    history.forEach((day) => {
      calorieMap[day.date] = day.total_calories;
      if (day.total_calories > maxBudget) maxBudget = day.total_calories;
    });

    const consumed = allDates.map((d) => calorieMap[d] || 0);
    const budget = allDates.map(() => dailyBudget || 2000);

    historyChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Consumed",
            data: consumed,
            type: "line",
            borderColor: "#0ea5e9",
            backgroundColor: "rgba(14,165,233,0.1)",
            borderWidth: 2.5,
            pointRadius: 2,
            pointBackgroundColor: "#0ea5e9",
            tension: 0.35,
            fill: true,
            order: 0,
          },
          {
            label: "Target",
            data: budget,
            type: "line",
            borderColor: "#d946ef",
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: 0,
            tension: 0,
            fill: false,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: "index",
          intersect: false,
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              maxTicksLimit: 10,
              font: { size: 10 },
              maxRotation: 0,
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: "#f3f4f6" },
            ticks: { font: { size: 11 } },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1f2937",
            titleFont: { size: 12 },
            bodyFont: { size: 12 },
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                if (ctx.dataset.label === "Target") return `Target: ${ctx.raw} kcal`;
                return `Consumed: ${ctx.raw} kcal`;
              },
            },
          },
        },
      },
    });
  }

  /**
   * Render a dummy chart for demo / offline use.
   */
  function renderDummyHistoryChart() {
    const labels = [];
    const today = new Date();
    const consumed = [];
    const budget = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      labels.push(`${parseInt(d.getMonth()+1)}/${parseInt(d.getDate())}`);
      consumed.push(Math.floor(Math.random() * 600) + 800);
      budget.push(2000);
    }

    const ctx = document.getElementById("historyChart");
    if (!ctx) return;

    if (historyChart) historyChart.destroy();

    historyChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Consumed",
            data: consumed,
            type: "line",
            borderColor: "#0ea5e9",
            backgroundColor: "rgba(14,165,233,0.1)",
            borderWidth: 2.5,
            pointRadius: 2,
            pointBackgroundColor: "#0ea5e9",
            tension: 0.35,
            fill: true,
          },
          {
            label: "Target",
            data: budget,
            type: "line",
            borderColor: "#d946ef",
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: 0,
            tension: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            grid: { display: false },
            ticks: { maxTicksLimit: 10, font: { size: 10 }, maxRotation: 0 },
          },
          y: {
            beginAtZero: true,
            grid: { color: "#f3f4f6" },
            ticks: { font: { size: 11 } },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1f2937",
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                if (ctx.dataset.label === "Target") return `Target: ${ctx.raw} kcal`;
                return `Consumed: ${ctx.raw} kcal`;
              },
            },
          },
        },
      },
    });
  }

  // ══════════════════════════════════════════════════════════
  //  PROFILE CONTROLS
  // ══════════════════════════════════════════════════════════

  /**
   * Save Google AI API key to user profile.
   * Endpoint: PUT /api/ai/api-key
   */
  document.getElementById("apikey-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const keyInput = document.getElementById("apikey-input");
    const msgEl = document.getElementById("apikey-msg");
    const key = keyInput.value.trim();

    if (!key) {
      showMsg(msgEl, "Please enter an API key");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/ai/api-key`, {
        method: "PUT",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: key }),
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg(msgEl, data.detail || "Failed to save API key");
        return;
      }
      showMsg(msgEl, "API key saved successfully.", "success");
      localStorage.setItem("google_ai_api_key", key);
      keyInput.value = "";
    } catch (err) {
      // Fallback to localStorage if server is unavailable
      localStorage.setItem("google_ai_api_key", key);
      showMsg(msgEl, "Saved locally (server unavailable).", "success");
      keyInput.value = "";
    }
  });

  /**
   * Destructive account deletion.
   */
  document.getElementById("btn-delete-account").addEventListener("click", async () => {
    if (!confirm("Are you sure you want to delete your account? This cannot be undone.")) return;

    try {
      const res = await fetch(`${API_BASE}/auth/account`, {
        method: "DELETE",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const data = await res.json();
        alert(`Failed: ${data.detail || "Could not delete account"}`);
        return;
      }
      clearToken();
      localStorage.removeItem("user_profile");
      localStorage.removeItem("google_ai_api_key");
      if (calorieRingChart) { calorieRingChart.destroy(); }
      if (historyChart) { historyChart.destroy(); }
      showAuth();
      alert("Account deleted successfully.");
    } catch (err) {
      alert("Network error. Could not delete account.");
    }
  });

  // ══════════════════════════════════════════════════════════
  //  ADD MEAL — BARCODE / PHOTO / FOOD LOG
  // ══════════════════════════════════════════════════════════

  // ── Meal form DOM refs ────────────────────────────────────────
  const mealForm = document.getElementById("meal-form");
  const mealFoodName = document.getElementById("meal-food-name");
  const mealCalories = document.getElementById("meal-calories");
  const mealProtein = document.getElementById("meal-protein");
  const mealCarbs = document.getElementById("meal-carbs");
  const mealFat = document.getElementById("meal-fat");
  const mealMsg = document.getElementById("meal-msg");
  const btnLogMeal = document.getElementById("btn-log-meal");
  const btnScanBarcode = document.getElementById("btn-scan-barcode");
  const mealPhotoInput = document.getElementById("meal-photo-input");
  const barcodeResult = document.getElementById("barcode-result");
  const barcodeValue = document.getElementById("barcode-value");
  const foodLookupInfo = document.getElementById("food-lookup-info");
  const foodLookupText = document.getElementById("food-lookup-text");

  /**
   * Show a temporary status message on the meal form.
   */
  function showMealMsg(text, type = "error") {
    showMsg(mealMsg, text, type);
    setTimeout(() => clearMsg(mealMsg), 5000);
  }

  /**
   * Clear all meal form inputs and hide result displays.
   */
  function resetMealForm() {
    mealFoodName.value = "";
    mealCalories.value = "";
    mealProtein.value = "";
    mealCarbs.value = "";
    mealFat.value = "";
    clearMsg(mealMsg);
    barcodeResult.classList.add("hidden");
    barcodeValue.textContent = "";
    foodLookupInfo.classList.add("hidden");
    foodLookupText.textContent = "";
  }

  /**
   * Autofill meal form fields from an API response.
   * Handles both barcode (FoodLookupResponse) and AI (NutrientAnalysis) schemas.
   */
  function autofillMealForm(data, source) {
    const label = source === "barcode" ? "Barcode" : "AI Recognition";

    // Food name — prefers product_name (barcode) or food_name (AI)
    if (data.product_name) {
      mealFoodName.value = data.product_name;
      console.log(`[Meal ${label}] Food name: "${data.product_name}"`);
    } else if (data.food_name) {
      mealFoodName.value = data.food_name;
      console.log(`[Meal ${label}] Food name: "${data.food_name}"`);
    }

    // Calories — handles both naming conventions
    const cal = data.calories_per_100g ?? data.estimated_calories;
    if (cal != null) {
      mealCalories.value = cal;
      console.log(`[Meal ${label}] Calories: ${cal}`);
    }

    // Protein
    const pro = data.protein_per_100g ?? data.protein_g;
    if (pro != null) {
      mealProtein.value = pro;
      console.log(`[Meal ${label}] Protein: ${pro}g`);
    }

    // Carbs
    const carb = data.carbs_per_100g ?? data.carbs_g;
    if (carb != null) {
      mealCarbs.value = carb;
      console.log(`[Meal ${label}] Carbs: ${carb}g`);
    }

    // Fat
    const fat = data.fat_per_100g ?? data.fat_g;
    if (fat != null) {
      mealFat.value = fat;
      console.log(`[Meal ${label}] Fat: ${fat}g`);
    }

    console.log(`[Meal ${label}] Form autofilled — user may edit before logging.`, data);
  }

  // ── Barcode Lookup ────────────────────────────────────────────

  /**
   * Fetch product data from Open Food Facts via our backend.
   * GET /api/food/barcode/{barcode_id}
   */
  async function lookupFoodByBarcode(barcodeId) {
    console.log(`[Meal Barcode] Looking up barcode: "${barcodeId}"`);

    // Show scanned barcode in UI
    barcodeResult.classList.remove("hidden");
    barcodeValue.textContent = barcodeId;
    foodLookupInfo.classList.remove("hidden");
    foodLookupText.textContent = "Looking up nutrition data...";
    mealMsg.classList.add("hidden");

    try {
      const res = await fetch(`${API_BASE}/api/food/barcode/${encodeURIComponent(barcodeId)}`, {
        headers: authHeaders(),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }

      const data = await res.json();
      console.log(`[Meal Barcode] Response received:`, data);

      foodLookupText.textContent = `Found: ${data.product_name || "Product"}`;
      autofillMealForm(data, "barcode");
      showMealMsg(`Nutrition data loaded for ${data.product_name || "this product"}. Edit values below if needed.`, "success");
    } catch (err) {
      console.error("[Meal Barcode] Lookup failed:", err);
      foodLookupText.textContent = `Barcode lookup failed: ${err.message}`;
      showMealMsg(`Could not find product: ${err.message}`);
    }
  }

  // ── Food Photo Recognition ────────────────────────────────────

  /**
   * Send a food photo to the AI recognition endpoint.
   * POST /api/ai/recognize-image
   */
  async function recognizeFoodPhoto(file) {
    console.log(`[Meal Photo] Recognizing food image: ${file.name} (${file.size} bytes)`);

    foodLookupInfo.classList.remove("hidden");
    foodLookupText.textContent = "Analyzing photo with AI...";
    mealMsg.classList.add("hidden");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const headers = authHeaders();
      // Send Google AI key via header if available in localStorage
      const aiKey = localStorage.getItem("google_ai_api_key");
      if (aiKey) {
        headers["X-Google-AI-Key"] = aiKey;
      }

      const res = await fetch(`${API_BASE}/api/ai/recognize-image`, {
        method: "POST",
        headers,
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }

      const data = await res.json();
      console.log(`[Meal Photo] AI recognition response:`, data);

      foodLookupText.textContent = `AI recognized: ${data.food_name || "Food item"}`;
      autofillMealForm(data, "ai");
      showMealMsg(`AI recognized "${data.food_name || "food"}". Verify values below before logging.`, "success");
    } catch (err) {
      console.error("[Meal Photo] Recognition failed:", err);
      foodLookupText.textContent = `Recognition failed: ${err.message}`;
      showMealMsg(`AI recognition failed: ${err.message}`);
    }
  }

  // ── Log Meal (POST /api/food/log) ─────────────────────────────

  /**
   * Submit the meal form to create a food log entry.
   * After success, refresh the dashboard charts.
   */
  async function logMeal() {
    const foodName = mealFoodName.value.trim();
    const calories = parseFloat(mealCalories.value);
    const protein = mealProtein.value !== "" ? parseFloat(mealProtein.value) : null;
    const carbs = mealCarbs.value !== "" ? parseFloat(mealCarbs.value) : null;
    const fat = mealFat.value !== "" ? parseFloat(mealFat.value) : null;

    // Validate required fields
    if (!foodName) {
      showMealMsg("Please enter a food name.");
      return;
    }
    if (isNaN(calories) || calories < 0) {
      showMealMsg("Please enter a valid calorie count.");
      return;
    }

    console.log("[Meal Log] Submitting meal:", { foodName, calories, protein, carbs, fat });

    // Disable button during request
    btnLogMeal.disabled = true;
    btnLogMeal.textContent = "Logging...";
    clearMsg(mealMsg);

    try {
      const res = await fetch(`${API_BASE}/api/food/log`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ food_name: foodName, calories, protein, carbs, fat }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }

      const data = await res.json();
      console.log("[Meal Log] Meal logged successfully:", data);
      showMealMsg(`"${foodName}" logged successfully!`, "success");

      // Clear the form after successful log
      resetMealForm();

      // ── Refresh dashboard data and charts ──────────────────────
      await refreshDashboardAfterLog();
    } catch (err) {
      console.error("[Meal Log] Failed to log meal:", err);
      showMealMsg(`Failed to log meal: ${err.message}`);
    } finally {
      btnLogMeal.disabled = false;
      btnLogMeal.textContent = "Log Meal";
    }
  }

  /**
   * Re-fetch dashboard summary and history, then re-render both Chart.js instances.
   */
  async function refreshDashboardAfterLog() {
    console.log("[Meal Log] Refreshing dashboard data after meal logged...");
    try {
      // Re-fetch dashboard summary to update calories ring + stats
      await loadDashboardData();

      // Re-fetch food history and re-render the 30-day chart
      await loadHistoryChart();

      console.log("[Meal Log] Dashboard and charts refreshed successfully.");
    } catch (err) {
      console.error("[Meal Log] Chart refresh failed:", err);
    }
  }

  // ── Event Bindings ────────────────────────────────────────────

  // Meal form submission
  if (mealForm) {
    mealForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await logMeal();
    });
  }

  // ── Barcode Scanner Modal ──────────────────────────────────────
  const scannerModal = document.getElementById("scanner-modal");

  function openScannerModal() {
    if (typeof BarcodeScanner === "undefined" || !BarcodeScanner) {
      showMealMsg("Barcode scanner module not loaded. Check that barcode-scanner.js is included.");
      return;
    }
    scannerModal.classList.remove("hidden");
    console.log("[Meal Barcode] Starting camera scan...");
    BarcodeScanner.start();
  }

  function closeScannerModal() {
    if (typeof BarcodeScanner !== "undefined" && BarcodeScanner) {
      BarcodeScanner.stop();
    }
    scannerModal.classList.add("hidden");
  }

  // Barcode scanner button — open the scanner modal
  if (btnScanBarcode) {
    btnScanBarcode.addEventListener("click", openScannerModal);
  }

  if (scannerModal) {
    const closeBtn = document.getElementById("btn-close-scanner");
    if (closeBtn) closeBtn.addEventListener("click", closeScannerModal);
    // Click on the dark backdrop closes the modal too.
    scannerModal.addEventListener("click", (e) => {
      if (e.target === scannerModal) closeScannerModal();
    });
  }

  // Photo upload trigger
  if (mealPhotoInput) {
    mealPhotoInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      console.log("[Meal Photo] File selected:", file.name);

      // Validate file type
      const validTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!validTypes.includes(file.type)) {
        showMealMsg("Please upload a JPEG, PNG, or WebP image.");
        mealPhotoInput.value = "";
        return;
      }

      // Validate file size (5MB max on client side)
      if (file.size > 5 * 1024 * 1024) {
        showMealMsg("Image is too large. Please upload an image under 5MB.");
        mealPhotoInput.value = "";
        return;
      }

      // Reset previous results
      resetMealForm();

      // Send to AI recognition
      await recognizeFoodPhoto(file);

      // Clear input so the same file can be re-selected
      mealPhotoInput.value = "";
    });
  }

  // ── Override BarcodeScanner success callback ──────────────────
  // When a barcode is decoded, close the scanner modal and trigger the
  // nutrition lookup so the meal form gets autofilled.
  if (window.BarcodeScanner && window.BarcodeScanner.CONFIG) {
    window.BarcodeScanner.CONFIG.onBarcodeSuccess = function (decodedText) {
      console.log("[Meal Barcode] BarcodeScanner callback triggered:", decodedText);
      closeScannerModal();
      lookupFoodByBarcode(decodedText);
    };
  }

  // ── Initialize ────────────────────────────────────────────
  checkAuth();
})();
