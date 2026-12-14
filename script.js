// WeatherNow: Week 2
// Data lives in sampleWeather (always in Celsius). The page is drawn from it.

const sampleWeather = {
  city: "Pune, India",
  current: {
    date: "2026-12-12",
    temp: 28,
    condition: "partly cloudy",
    windSpeed: 12,
    humidity: 64,
  },
  daily: [
    { date: "2026-12-12", max: 29, min: 18, condition: "partly cloudy" },
    { date: "2026-12-13", max: 31, min: 17, condition: "sunny" },
    { date: "2026-12-14", max: 32, min: 19, condition: "sunny" },
    { date: "2026-12-15", max: 30, min: 20, condition: "cloudy" },
    { date: "2026-12-16", max: 26, min: 21, condition: "rain" },
    { date: "2026-12-17", max: 25, min: 20, condition: "rain" },
    { date: "2026-12-18", max: 28, min: 19, condition: "partly cloudy" },
  ],
};

let unit = "C"; // "C" or "F"
let weather = sampleWeather;

const currentCard = document.querySelector("#current-card");
const forecastList = document.querySelector("#forecast-list");
const searchForm = document.querySelector(".search-form");
const cityInput = document.querySelector("#city-input");
const searchMessage = document.querySelector("#search-message");
const unitToggle = document.querySelector("#unit-toggle");

// ---------- Helpers ----------

function toFahrenheit(c) {
  return c * 9 / 5 + 32;
}

// Temperatures are stored in Celsius and converted only for display.
function formatTemp(c) {
  const value = unit === "F" ? toFahrenheit(c) : c;
  return `${Math.round(value)}°`;
}

function getWeatherEmoji(condition) {
  const text = condition.toLowerCase();
  if (text.includes("thunder")) return "⛈️";
  if (text.includes("snow")) return "❄️";
  if (text.includes("rain") || text.includes("drizzle")) return "🌧️";
  if (text.includes("partly")) return "⛅";
  if (text.includes("cloud") || text.includes("overcast")) return "☁️";
  if (text.includes("fog") || text.includes("mist")) return "🌫️";
  if (text.includes("sun") || text.includes("clear")) return "☀️";
  return "🌡️";
}

// Escape text before putting it inside innerHTML (the city comes from user input).
function escapeHTML(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "T00:00:00" makes the date local, so the weekday is not shifted by timezone.
function parseDate(dateString) {
  return new Date(`${dateString}T00:00:00`);
}

// Stretch goal: page background follows the current condition.
function getThemeClass(condition) {
  const text = condition.toLowerCase();
  if (text.includes("rain") || text.includes("drizzle") || text.includes("thunder")) return "theme-rainy";
  if (text.includes("cloud") || text.includes("overcast") || text.includes("fog")) return "theme-cloudy";
  if (text.includes("sun") || text.includes("clear")) return "theme-sunny";
  return "theme-default";
}

function applyTheme(condition) {
  document.body.classList.remove("theme-sunny", "theme-cloudy", "theme-rainy", "theme-default");
  document.body.classList.add(getThemeClass(condition));
}

// ---------- Rendering ----------

function renderCurrent(data) {
  const { current, city } = data;
  const dateText = parseDate(current.date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const emoji = getWeatherEmoji(current.condition);
  const label = capitalise(current.condition);

  currentCard.innerHTML = `
    <h2 class="current-city" id="current-city">${escapeHTML(city)}</h2>
    <p class="current-date">${dateText}</p>
    <div class="current-main">
      <span class="current-icon" role="img" aria-label="${label}">${emoji}</span>
      <p class="current-temp">${formatTemp(current.temp)}${unit}</p>
    </div>
    <p class="current-condition">${label}</p>
    <ul class="current-details">
      <li class="detail">
        <span class="detail-label">💨 Wind</span>
        <span class="detail-value current-wind">${current.windSpeed} km/h</span>
      </li>
      <li class="detail">
        <span class="detail-label">💧 Humidity</span>
        <span class="detail-value current-humidity">${current.humidity}%</span>
      </li>
    </ul>
  `;
  applyTheme(current.condition);
}

function renderForecast(days) {
  forecastList.innerHTML = days
    .map((day) => {
      const dayName = parseDate(day.date).toLocaleDateString("en-IN", { weekday: "short" });
      const label = capitalise(day.condition);
      return `
        <li class="forecast-card">
          <p class="forecast-day">${dayName}</p>
          <span class="forecast-icon" role="img" aria-label="${label}">${getWeatherEmoji(day.condition)}</span>
          <p class="forecast-max">${formatTemp(day.max)}</p>
          <p class="forecast-min">${formatTemp(day.min)}</p>
        </li>
      `;
    })
    .join("");
}

function render() {
  renderCurrent(weather);
  renderForecast(weather.daily);
  unitToggle.textContent = unit === "C" ? "Switch to °F" : "Switch to °C";
}

// ---------- Events ----------

unitToggle.addEventListener("click", () => {
  unit = unit === "C" ? "F" : "C";
  render();
});

function showMessage(text) {
  searchMessage.textContent = text;
  searchMessage.hidden = false;
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (city === "") {
    showMessage("Please type a city name to search.");
    cityInput.focus();
    return;
  }

  searchMessage.hidden = true;
  // For now only the name changes; real data arrives with the API in Week 3.
  // The city is escaped in renderCurrent(), so typed text is never run as HTML.
  weather = { ...weather, city: city };
  render();
  cityInput.value = "";
});

render();
