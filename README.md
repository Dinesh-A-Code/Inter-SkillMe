# WeatherNow: City Weather Dashboard

A weather dashboard built with plain HTML, CSS and JavaScript.
Search any city and see its live current weather and 7-day forecast from the free [Open-Meteo](https://open-meteo.com) API (no API key needed). Save your favourite cities, and the app opens where you left off.

**Live demo: https://dinesh-a-code.github.io/Inter-SkillMe/**

![WeatherNow on desktop](screenshots/desktop.png)

## Features (Week 4)

- **Saved cities**: a ☆ Save city button next to the city name stores it (name, latitude, longitude) in `localStorage`
- Saved cities show as chips; clicking one loads its weather straight from the stored coordinates, with no typing and no geocoding
- Each chip has a × remove button, and pressing ★ Saved again also removes the city
- The same city can't be saved twice (cities are compared by coordinates), and up to 8 cities can be saved
- **Opens where you left off**: the last city you viewed and your °C/°F choice are restored on page load
- Stored data is read inside `try`/`catch`, so old or broken data falls back to defaults instead of breaking the app
- **Responsive**: at 375px all 7 forecast days fit on screen and the page never scrolls sideways
- **Keyboard and screen readers**: chips, remove buttons and the view switch are real `button` elements with visible focus rings; focus stays nearby when a chip is removed; saves and removals are announced to screen readers; animations are turned off for "reduce motion" users
- Stretch goal: **hourly view**: a "7 days / Hourly" switch shows today's temperature for every hour (`hourly=temperature_2m`) as a CSS bar chart, with the current hour highlighted

## Features (Week 3)

- Live data: city name → coordinates (Open-Meteo geocoding API) → current weather and 7-day forecast (Open-Meteo forecast API), chained with `async`/`await`
- `getCoordinates(city)` and `getWeather(lat, lon)` check `response.ok` and return JSON; `toWeatherData()` converts the response into the app's own data shape, so the Week 2 render functions still work
- Open-Meteo `weather_code` numbers mapped to labels and emojis (0 clear sky, 61-65 rain, 95 thunderstorm, …), with a moon for clear nights
- "Loading weather…" message while fetching; the Search button is disabled so only one request runs at a time
- "City not found" for made-up cities, and friendly messages for network failures and server errors (the last good weather stays on screen)
- °C/°F toggle works with live data (temperatures are still stored in Celsius)
- "Recently searched" now holds the real cities you viewed in this visit; clicking one reloads it without geocoding again
- Stretch goal: 📍 "Use my location" button with `navigator.geolocation` that skips the geocoding step

## Features (Week 2)

- Current weather and all 7 forecast cards are rendered by JavaScript from a `sampleWeather` object (edit it in `script.js` and refresh)
- °C/°F toggle: temperatures are stored in Celsius and converted only when rendering
- Search form: typing a city updates the city name on the card; an empty search shows a message
- Dark glass design inspired by a weather-UI reference: huge thin temperature, H/L pills, recently-searched cards and a temperature curve through the forecast
- Backdrop changes with the current condition (sunny, cloudy, rainy)
- City text is escaped before rendering, so typed HTML is never executed

## Features (Week 1)

- Search form with a labelled city input and a Search button
- Large current-weather card: city, date, temperature, conditions, wind and humidity
- Row of 7 forecast cards (day, icon, max/min temperature)
- Flexbox layout and CSS variables for a consistent, calm theme
- Forecast row scrolls horizontally on small screens

## Screenshots

| Hourly view | Mobile (375px) |
| --- | --- |
| ![Hourly temperature bar chart](screenshots/hourly.png) | ![Mobile layout](screenshots/mobile.png) |

## Run it

Open the [live demo](https://dinesh-a-code.github.io/Inter-SkillMe/), or open `index.html` in any browser. No build step or API key is needed, but you need an internet connection for live weather.

## Deploy

The site is hosted on GitHub Pages from the `main` branch (repository **Settings → Pages → Deploy from a branch → `main` / root**). Every push to `main` updates the live site within a minute or two.

## Roadmap

1. Static layout with HTML & CSS (done)
2. Render weather from JavaScript data and add a °C/°F toggle (done)
3. Live data from the Open-Meteo API (done)
4. Saved cities, responsive polish and deploy (done)

## Week 1 checklist

- [x] Search input has a visible label
- [x] Current-weather card shows city, temperature and conditions
- [x] All 7 forecast cards share the `.forecast-card` class
- [x] No inline styles in the HTML
- [x] Stretch goal: forecast row scrolls horizontally on small screens

## Week 2 checklist

- [x] Changing `sampleWeather` changes the page after a refresh
- [x] Forecast cards are created by JavaScript, not written in HTML
- [x] The unit toggle converts every temperature on the page
- [x] An empty search shows a message
- [x] Stretch goal: background colour follows the current condition

## Week 3 checklist

- [x] Searching a real city shows its actual current temperature and 7 forecast days
- [x] Searching a made-up city shows a "City not found" message
- [x] A loading message appears while data is being fetched
- [x] A network failure shows an error message instead of a blank or broken page
- [x] The °C/°F toggle still works with live data
- [x] Stretch goal: "Use my location" button with `navigator.geolocation`

## Week 4 checklist

- [x] Saved cities remain after closing and reopening the browser
- [x] Clicking a saved city loads its weather without typing
- [x] The same city cannot be saved twice
- [x] The app is usable on a phone-sized screen with no horizontal scrolling
- [ ] The live URL works and is linked in the README
- [x] Stretch goal: hourly temperature view for today as a CSS bar chart
