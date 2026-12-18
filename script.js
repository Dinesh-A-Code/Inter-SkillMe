// WeatherNow: Week 4
// Live weather from the free Open-Meteo API (no API key needed).
// City name -> coordinates (geocoding API) -> weather (forecast API).
// Every API response is converted into one app shape, so the render
// functions from Week 2 keep working. Temperatures are always stored in Celsius.
// Saved cities, the last city and the chosen unit are kept in localStorage.

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_CITY = "Pune";
const MAX_RECENT = 2;
const MAX_SAVED = 8;

const STORAGE_KEYS = {
  saved: "weathernow.savedCities", // [{ name, lat, lon }]
  last: "weathernow.lastCity", // { name, lat, lon }
  unit: "weathernow.unit", // "C" or "F"
};

// Open-Meteo weather_code (WMO code) -> [label, emoji]
const WEATHER_CODES = {
  0: ["Clear sky", "☀️"],
  1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Icy fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌦️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌧️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "❄️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"],
  81: ["Showers", "🌧️"],
  82: ["Heavy showers", "⛈️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "🌨️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm, hail", "⛈️"],
  99: ["Thunderstorm, hail", "⛈️"],
};

// ---------- localStorage ----------

// Reading can fail on old or broken data (or when storage is blocked), so it falls back to a default.
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    console.warn(`Ignoring unreadable saved data for "${key}"`, error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Storage is full or blocked: the app still works, it just won't remember this.
    console.warn(`Could not save "${key}"`, error);
  }
}

// A stored place must look like { name: "Pune, India", lat: 18.52, lon: 73.86 }.
function isPlace(item) {
  return (
    item !== null &&
    typeof item === "object" &&
    typeof item.name === "string" &&
    Number.isFinite(item.lat) &&
    Number.isFinite(item.lon)
  );
}

// Same city = coordinates within about 1 km. Comparing names alone would treat
// two different "Your location" saves as one city.
function isSamePlace(a, b) {
  return Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;
}

function loadSavedCities() {
  const list = readStorage(STORAGE_KEYS.saved, []);
  return Array.isArray(list) ? list.filter(isPlace).slice(0, MAX_SAVED) : [];
}

// ---------- State ----------

let unit = readStorage(STORAGE_KEYS.unit, "C") === "F" ? "F" : "C";
let savedCities = loadSavedCities(); // favourites, in the order they were saved
let forecastView = "daily"; // "daily" or "hourly"
let weather = null; // the city on screen, in the app shape (see toWeatherData)
let recentCities = []; // cities viewed earlier in this visit, newest first
let latestRequest = 0; // lets a slow, older request be ignored if a newer one finished first
let isLoading = false;

const stage = document.querySelector(".stage");
const currentCard = document.querySelector("#current-card");
const forecastList = document.querySelector("#forecast-list");
const searchForm = document.querySelector(".search-form");
const cityInput = document.querySelector("#city-input");
const searchButton = document.querySelector(".search-button");
const locationButton = document.querySelector("#location-button");
const searchMessage = document.querySelector("#search-message");
const unitToggle = document.querySelector("#unit-toggle");
const recentList = document.querySelector("#recent-list");
const forecastPath = document.querySelector("#forecast-path");
const forecastDot = document.querySelector("#forecast-dot");
const savedList = document.querySelector("#saved-list");
const savedTitle = document.querySelector("#saved-title");
const statusMessage = document.querySelector("#status");
const forecastTitle = document.querySelector("#forecast-title");
const viewButtons = document.querySelectorAll(".view-option");
const dailyPanel = document.querySelector("#daily-panel");
const hourlyPanel = document.querySelector("#hourly-panel");
const hourlyList = document.querySelector("#hourly-list");

// ---------- Helpers ----------

function toFahrenheit(c) {
  return c * 9 / 5 + 32;
}

// Temperatures are stored in Celsius and converted only for display.
function formatTemp(c) {
  const value = unit === "F" ? toFahrenheit(c) : c;
  return `${Math.round(value)}°`;
}

function getConditionLabel(code) {
  return WEATHER_CODES[code]?.[0] ?? "Unknown";
}

// Clear skies at night get a moon instead of a sun.
function getWeatherEmoji(code, isDay = true) {
  if (!isDay && (code === 0 || code === 1)) return "🌙";
  return WEATHER_CODES[code]?.[1] ?? "🌡️";
}

// Escape text before putting it inside innerHTML (city names come from outside the app).
function escapeHTML(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// 0 -> "12 AM", 13 -> "1 PM"
function formatHour(hour) {
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12} ${suffix}`;
}

// "T00:00:00" makes the date local, so the weekday is not shifted by timezone.
function parseDate(dateString) {
  return new Date(`${dateString}T00:00:00`);
}

// Page backdrop follows the current weather.
function getThemeClass(code, isDay) {
  if (code >= 51) return "theme-rainy"; // drizzle, rain, snow, showers, storms
  if (code >= 2) return "theme-cloudy"; // partly cloudy, overcast, fog
  return isDay ? "theme-sunny" : "theme-default"; // clear
}

function applyTheme(code, isDay) {
  document.body.classList.remove("theme-sunny", "theme-cloudy", "theme-rainy", "theme-default");
  document.body.classList.add(getThemeClass(code, isDay));
}

// ---------- API ----------

async function getCoordinates(city) {
  const params = new URLSearchParams({ name: city, count: 1, language: "en", format: "json" });
  const response = await fetch(`${GEOCODING_URL}?${params}`);
  if (!response.ok) throw new Error(`Geocoding request failed (${response.status})`);
  return response.json();
}

async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    hourly: "temperature_2m",
    timezone: "auto",
    forecast_days: 7,
  });
  const response = await fetch(`${FORECAST_URL}?${params}`);
  if (!response.ok) throw new Error(`Forecast request failed (${response.status})`);
  return response.json();
}

// Turns the forecast API response into the app's own data shape:
// { city, lat, lon,
//   current: { date, hour, temp, code, isDay, windSpeed, humidity },
//   daily: [{ date, max, min, code }],
//   hourly: [{ hour, temp }]  (today only, in the city's own time) }
function toWeatherData(place, data) {
  const { current, daily, hourly } = data;
  const today = current.time.slice(0, 10); // "2026-12-15T11:45" -> "2026-12-15", local to the city
  return {
    city: place.name,
    lat: place.lat,
    lon: place.lon,
    current: {
      date: today,
      hour: Number(current.time.slice(11, 13)),
      temp: current.temperature_2m,
      code: current.weather_code,
      isDay: current.is_day === 1,
      windSpeed: Math.round(current.wind_speed_10m),
      humidity: current.relative_humidity_2m,
    },
    daily: daily.time.map((date, i) => ({
      date,
      max: daily.temperature_2m_max[i],
      min: daily.temperature_2m_min[i],
      code: daily.weather_code[i],
    })),
    hourly: hourly.time
      .map((time, i) => ({ time, temp: hourly.temperature_2m[i] }))
      .filter((item) => item.time.startsWith(today) && Number.isFinite(item.temp))
      .map((item) => ({ hour: Number(item.time.slice(11, 13)), temp: item.temp })),
  };
}

// ---------- Rendering ----------

function renderCurrent(data) {
  const { current, city, daily } = data;
  const today = daily[0];
  const dateText = parseDate(current.date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const emoji = getWeatherEmoji(current.code, current.isDay);
  const label = getConditionLabel(current.code);

  currentCard.innerHTML = `
    <p class="current-place">
      <span aria-hidden="true">📍</span>
      <span class="current-city" id="current-city">${escapeHTML(city)}</span>
      <span class="current-date">${dateText}</span>
      <button class="save-button" id="save-button" type="button"></button>
    </p>
    <div class="current-main">
      <p class="current-temp">${formatTemp(current.temp)}</p>
      <ul class="current-range">
        <li class="range-pill"><span class="range-label">H</span> ${formatTemp(today.max)}</li>
        <li class="range-pill"><span class="range-label">L</span> ${formatTemp(today.min)}</li>
      </ul>
    </div>
    <p class="current-condition">
      <span class="current-icon" role="img" aria-label="${label}">${emoji}</span>
      ${label}
    </p>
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
  updateSaveButton();
  applyTheme(current.code, current.isDay);
}

// The button is updated in place (not re-rendered), so keyboard focus stays on it after a click.
function updateSaveButton() {
  const button = document.querySelector("#save-button");
  if (!button || !weather) return;
  const saved = savedCities.some((place) => isSamePlace(place, weather));
  button.classList.toggle("is-saved", saved);
  button.innerHTML = saved
    ? `<span aria-hidden="true">★</span> Saved`
    : `<span aria-hidden="true">☆</span> Save city`;
  button.title = saved ? "Remove from saved cities" : "Save this city";
}

// Shown in the card before any city has loaded (first visit, or the first request failed).
// It has the same layout as the real card and forecast, so nothing jumps when the data arrives.
function renderPlaceholder(text) {
  currentCard.innerHTML = `
    <p class="current-place">
      <span class="current-city" id="current-city">${escapeHTML(text)}</span>
    </p>
    <div class="current-main is-placeholder" aria-hidden="true">
      <p class="current-temp">--°</p>
      <ul class="current-range">
        <li class="range-pill"><span class="range-label">H</span> --°</li>
        <li class="range-pill"><span class="range-label">L</span> --°</li>
      </ul>
    </div>
    <p class="current-condition is-placeholder" aria-hidden="true">--</p>
    <ul class="current-details is-placeholder" aria-hidden="true">
      <li class="detail">
        <span class="detail-label">💨 Wind</span>
        <span class="detail-value">-- km/h</span>
      </li>
      <li class="detail">
        <span class="detail-label">💧 Humidity</span>
        <span class="detail-value">--%</span>
      </li>
    </ul>
  `;

  const today = new Date();
  forecastList.innerHTML = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const dayName = day.toLocaleDateString("en-IN", { weekday: "short" });
    return `
      <li class="forecast-card is-placeholder${i === 0 ? " is-today" : ""}">
        <p class="forecast-day">${dayName}</p>
        <span class="forecast-icon" aria-hidden="true">·</span>
        <p class="forecast-max">--°</p>
        <p class="forecast-min">--°</p>
      </li>
    `;
  }).join("");
  forecastPath.setAttribute("d", "");
  forecastDot.hidden = true;

  hourlyList.innerHTML = Array.from({ length: 24 }, (_, hour) => `
    <li class="hour is-placeholder" aria-hidden="true">
      <span class="hour-temp">--°</span>
      <span class="hour-bar-wrap"><span class="hour-bar"></span></span>
      <span class="hour-label">${hour % 3 === 0 ? formatHour(hour) : ""}</span>
    </li>
  `).join("");
}

function renderSaved() {
  if (savedCities.length === 0) {
    savedList.innerHTML = `<li class="saved-empty">Press ☆ Save city to keep a city here.</li>`;
    return;
  }
  savedList.innerHTML = savedCities
    .map((place, index) => {
      const isCurrent = weather !== null && isSamePlace(place, weather);
      const name = escapeHTML(place.name);
      return `
        <li class="chip${isCurrent ? " is-current" : ""}">
          <button class="chip-load" type="button" data-index="${index}"${isCurrent ? ` aria-current="true"` : ""}${isLoading ? " disabled" : ""}>${name}</button>
          <button class="chip-remove" type="button" data-index="${index}" aria-label="Remove ${name}" title="Remove ${name}">×</button>
        </li>
      `;
    })
    .join("");
}

function renderRecent(cities) {
  if (cities.length === 0) {
    recentList.innerHTML = `<li class="recent-empty">Cities you search will show up here.</li>`;
    return;
  }
  recentList.innerHTML = cities
    .map(
      (item, index) => `
        <li>
          <button class="recent-card" type="button" data-index="${index}"${isLoading ? " disabled" : ""}>
            <span class="recent-icon" aria-hidden="true">${getWeatherEmoji(item.code, item.isDay)}</span>
            <span class="recent-temp">${formatTemp(item.temp)}</span>
            <span class="recent-city">${escapeHTML(item.city)}</span>
            <span class="recent-condition">${getConditionLabel(item.code)}</span>
          </button>
        </li>
      `
    )
    .join("");
}

// Draws a smooth wave through the daily max temperatures (SVG, 0-100 box).
function renderCurve(days) {
  const maxes = days.map((day) => day.max);
  const hi = Math.max(...maxes);
  const lo = Math.min(...maxes);
  const range = hi - lo || 1;
  const points = maxes.map((max, i) => ({
    x: ((i + 0.5) / days.length) * 100,
    y: 80 - ((max - lo) / range) * 60, // warmer days sit higher
  }));

  const first = points[0];
  const last = points[points.length - 1];
  let d = `M 0 ${first.y} L ${first.x} ${first.y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const next = points[i];
    const mid = (prev.x + next.x) / 2;
    d += ` C ${mid} ${prev.y}, ${mid} ${next.y}, ${next.x} ${next.y}`;
  }
  d += ` L 100 ${last.y}`;

  forecastPath.setAttribute("d", d);
  // The glowing dot marks today, the first day.
  forecastDot.hidden = false;
  forecastDot.style.left = `${first.x}%`;
  forecastDot.style.top = `${first.y}%`;
}

// Stretch goal: today's temperature for every hour, as a CSS bar chart.
function renderHourly(hours, currentHour) {
  const temps = hours.map((item) => item.temp);
  const hi = Math.max(...temps);
  const lo = Math.min(...temps);
  const range = hi - lo || 1;

  hourlyList.innerHTML = hours
    .map(({ hour, temp }) => {
      const isNow = hour === currentHour;
      return `
        <li class="hour${isNow ? " is-now" : ""}">
          <span class="visually-hidden">${formatHour(hour)}${isNow ? " (now)" : ""}: ${formatTemp(temp)}</span>
          <span class="hour-temp" aria-hidden="true">${formatTemp(temp)}</span>
          <span class="hour-bar-wrap" aria-hidden="true"><span class="hour-bar"></span></span>
          <span class="hour-label" aria-hidden="true">${isNow ? "Now" : hour % 3 === 0 ? formatHour(hour) : ""}</span>
        </li>
      `;
    })
    .join("");

  // Bar heights are set from JS (no inline styles in the HTML): coldest hour 15%, warmest 100%.
  hourlyList.querySelectorAll(".hour-bar").forEach((bar, i) => {
    bar.style.height = `${15 + ((temps[i] - lo) / range) * 85}%`;
  });
}

// Shows one forecast panel. The other is hidden with visibility, so both keep their space.
function renderView() {
  const isHourly = forecastView === "hourly";
  forecastTitle.textContent = isHourly ? "Today, Hour by Hour" : "7-Day Forecast";
  viewButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.view === forecastView));
  });
  dailyPanel.classList.toggle("is-inactive", isHourly);
  hourlyPanel.classList.toggle("is-inactive", !isHourly);
}

function renderForecast(days) {
  forecastList.innerHTML = days
    .map((day, index) => {
      const dayName = parseDate(day.date).toLocaleDateString("en-IN", { weekday: "short" });
      const label = getConditionLabel(day.code);
      return `
        <li class="forecast-card${index === 0 ? " is-today" : ""}">
          <p class="forecast-day">${dayName}</p>
          <span class="forecast-icon" role="img" aria-label="${label}">${getWeatherEmoji(day.code)}</span>
          <p class="forecast-max">${formatTemp(day.max)}</p>
          <p class="forecast-min">${formatTemp(day.min)}</p>
        </li>
      `;
    })
    .join("");
  renderCurve(days);
}

function render() {
  if (weather) {
    renderCurrent(weather);
    renderForecast(weather.daily);
    renderHourly(weather.hourly, weather.current.hour);
  }
  renderSaved();
  renderRecent(recentCities);
  renderView();
  // The name starts with the visible text "°C °F", so voice-control users can say what they see.
  unitToggle.setAttribute("aria-label", `°C °F: showing ${unit === "C" ? "Celsius" : "Fahrenheit"}. Press to switch.`);
  unitToggle.querySelectorAll(".unit-option").forEach((option) => {
    option.classList.toggle("is-active", option.dataset.unit === unit);
  });
}

// ---------- Messages & loading state ----------

function showMessage(text, type = "error") {
  searchMessage.textContent = text;
  searchMessage.classList.toggle("is-info", type === "info");
  searchMessage.hidden = false;
}

function hideMessage() {
  searchMessage.hidden = true;
}

// While loading: buttons are disabled so users can't fire many requests at once.
function setLoading(loading) {
  isLoading = loading;
  stage.classList.toggle("is-loading", isLoading);
  stage.setAttribute("aria-busy", String(isLoading));
  searchButton.disabled = isLoading;
  searchButton.textContent = isLoading ? "Loading…" : "Search";
  locationButton.disabled = isLoading;
  document.querySelectorAll(".recent-card, .chip-load").forEach((button) => {
    button.disabled = isLoading;
  });
  if (isLoading) showMessage("Loading weather…", "info");
}

function friendlyError(error) {
  // fetch() rejects with a TypeError when the network is down or the request is blocked.
  if (error instanceof TypeError) {
    return "Can't reach the weather service. Check your internet connection and try again.";
  }
  return "The weather service had a problem. Please try again in a moment.";
}

// Moves the city that was on screen into "Recently searched".
function rememberCurrent() {
  if (!weather) return;
  const entry = {
    city: weather.city,
    lat: weather.lat,
    lon: weather.lon,
    temp: weather.current.temp,
    code: weather.current.code,
    isDay: weather.current.isDay,
  };
  recentCities = [entry, ...recentCities.filter((item) => item.city !== entry.city)].slice(0, MAX_RECENT);
}

function showWeather(data) {
  if (weather && weather.city !== data.city) rememberCurrent();
  recentCities = recentCities.filter((item) => item.city !== data.city);
  weather = data;
  // Remembered so the next visit opens on this city, without geocoding again.
  writeStorage(STORAGE_KEYS.last, { name: data.city, lat: data.lat, lon: data.lon });
  hideMessage();
  render();
}

// Loads a place whose coordinates are already known (saved, recent or last city).
function loadPlace(place) {
  return loadWeather(async () => ({ name: place.name, lat: place.lat, lon: place.lon }));
}

function announce(text) {
  statusMessage.textContent = text;
}

// ---------- Saved cities ----------

function saveCurrentCity() {
  if (!weather) return;
  if (savedCities.some((place) => isSamePlace(place, weather))) return; // never saved twice
  if (savedCities.length >= MAX_SAVED) {
    showMessage(`You can save up to ${MAX_SAVED} cities. Remove one to add another.`);
    return;
  }
  savedCities = [...savedCities, { name: weather.city, lat: weather.lat, lon: weather.lon }];
  writeStorage(STORAGE_KEYS.saved, savedCities);
  announce(`${weather.city} saved.`);
}

function removeSavedCity(index) {
  const [removed] = savedCities.splice(index, 1);
  if (!removed) return;
  savedCities = [...savedCities];
  writeStorage(STORAGE_KEYS.saved, savedCities);
  announce(`${removed.name} removed from saved cities.`);
}

// Fetches and shows the weather for a place. `findPlace` returns { name, lat, lon },
// or null when the city doesn't exist.
async function loadWeather(findPlace) {
  const requestId = ++latestRequest;
  setLoading(true);
  try {
    const place = await findPlace();
    if (requestId !== latestRequest) return;
    if (!place) {
      showMessage("City not found. Check the spelling and try again.");
      if (!weather) renderPlaceholder("Search for a city to see its weather.");
      return;
    }
    const data = await getWeather(place.lat, place.lon);
    console.log("Open-Meteo forecast:", data);
    if (requestId !== latestRequest) return;
    showWeather(toWeatherData(place, data));
  } catch (error) {
    if (requestId !== latestRequest) return;
    console.error(error);
    showMessage(friendlyError(error));
    if (!weather) renderPlaceholder("No weather to show yet. Search for a city to try again.");
  } finally {
    if (requestId === latestRequest) setLoading(false);
  }
}

// City name -> first geocoding match. No `results` field at all means "not found".
function loadCity(city) {
  return loadWeather(async () => {
    const geo = await getCoordinates(city);
    console.log("Open-Meteo geocoding:", geo);
    const match = geo.results?.[0];
    if (!match) return null;
    const name = match.country ? `${match.name}, ${match.country}` : match.name;
    return { name, lat: match.latitude, lon: match.longitude };
  });
}

// ---------- Events ----------

unitToggle.addEventListener("click", () => {
  unit = unit === "C" ? "F" : "C";
  writeStorage(STORAGE_KEYS.unit, unit);
  render();
});

viewButtons.forEach((button) => {
  button.addEventListener("click", () => {
    forecastView = button.dataset.view;
    renderView();
  });
});

// "Save city" works as a toggle: pressing it on a saved city removes it again.
currentCard.addEventListener("click", (event) => {
  if (!event.target.closest("#save-button")) return;
  const index = savedCities.findIndex((place) => isSamePlace(place, weather));
  if (index === -1) saveCurrentCity();
  else removeSavedCity(index);
  updateSaveButton();
  renderSaved();
});

savedList.addEventListener("click", (event) => {
  const loadButton = event.target.closest(".chip-load");
  if (loadButton) {
    loadPlace(savedCities[Number(loadButton.dataset.index)]);
    return;
  }

  const removeButton = event.target.closest(".chip-remove");
  if (!removeButton) return;
  const index = Number(removeButton.dataset.index);
  removeSavedCity(index);
  updateSaveButton();
  renderSaved();
  // Keep keyboard focus nearby: the next chip's remove button, else the previous one, else the heading.
  const removeButtons = savedList.querySelectorAll(".chip-remove");
  const next = removeButtons[Math.min(index, removeButtons.length - 1)];
  (next ?? savedTitle).focus();
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (city === "") {
    showMessage("Please type a city name to search.");
    cityInput.focus();
    return;
  }

  loadCity(city);
  cityInput.value = "";
});

// Recent cards already know their coordinates, so the geocoding step is skipped.
recentList.addEventListener("click", (event) => {
  const card = event.target.closest(".recent-card");
  if (!card) return;
  const item = recentCities[Number(card.dataset.index)];
  loadPlace({ name: item.city, lat: item.lat, lon: item.lon });
});

// Stretch goal: "Use my location" skips geocoding and uses the browser's coordinates.
function getPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000, maximumAge: 600000 });
  });
}

const LOCATION_ERRORS = {
  1: "Location access was blocked. Allow it in your browser, or search for a city instead.",
  2: "Your location isn't available right now. Try searching for a city instead.",
  3: "Finding your location took too long. Please try again.",
};

if ("geolocation" in navigator) {
  locationButton.addEventListener("click", async () => {
    setLoading(true);
    showMessage("Finding your location…", "info");
    let position;
    try {
      position = await getPosition();
    } catch (error) {
      setLoading(false);
      showMessage(LOCATION_ERRORS[error.code] ?? LOCATION_ERRORS[2]);
      return;
    }
    const { latitude, longitude } = position.coords;
    // Open-Meteo has no reverse geocoding, so the place is simply called "Your location".
    loadPlace({ name: "Your location", lat: latitude, lon: longitude });
  });
} else {
  locationButton.hidden = true;
}

// Open where the user left off: the last city they viewed, or Pune on a first visit.
renderPlaceholder("Loading weather…");
render();
const lastCity = readStorage(STORAGE_KEYS.last, null);
if (isPlace(lastCity)) loadPlace(lastCity);
else loadCity(DEFAULT_CITY);
