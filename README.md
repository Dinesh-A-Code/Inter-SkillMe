# WeatherNow: City Weather Dashboard

A weather dashboard built with plain HTML, CSS and JavaScript.
**Week 2**: the page is now rendered from JavaScript data, with a °C/°F toggle.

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

| Desktop | Mobile |
| --- | --- |
| ![Desktop layout](screenshots/desktop.png) | ![Mobile layout](screenshots/mobile.png) |

## Run it

Open `index.html` in any browser. No build step is needed.

## Roadmap

1. Static layout with HTML & CSS (done)
2. Render weather from JavaScript data and add a °C/°F toggle (this week)
3. Live data from the Open-Meteo API
4. Saved cities, responsive polish and deploy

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
