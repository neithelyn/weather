const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_API = "https://api.open-meteo.com/v1/forecast";
const RECENT_KEY = "weather-app-recent";

const WEATHER_CODES = {
  0: ["Ясно", "☀️"], 1: ["Преимущественно ясно", "🌤️"], 2: ["Переменная облачность", "⛅"], 3: ["Пасмурно", "☁️"],
  45: ["Туман", "🌫️"], 48: ["Изморозь", "🌫️"],
  51: ["Лёгкая морось", "🌦️"], 53: ["Морось", "🌦️"], 55: ["Сильная морось", "🌧️"],
  61: ["Небольшой дождь", "🌦️"], 63: ["Дождь", "🌧️"], 65: ["Сильный дождь", "🌧️"],
  71: ["Небольшой снег", "🌨️"], 73: ["Снег", "🌨️"], 75: ["Сильный снег", "❄️"], 77: ["Снежная крупа", "🌨️"],
  80: ["Ливень", "🌦️"], 81: ["Ливень", "🌧️"], 82: ["Сильный ливень", "⛈️"],
  85: ["Снегопад", "🌨️"], 86: ["Сильный снегопад", "❄️"],
  95: ["Гроза", "⛈️"], 96: ["Гроза с градом", "⛈️"], 99: ["Гроза с градом", "⛈️"]
};

const $ = id => document.getElementById(id);
const codeInfo = code => WEATHER_CODES[code] || ["Неизвестно", "🌡️"];
const COUNTRY_FIX = { "Киргизия": "Кыргызстан" };
const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);

function setStatus(text, isError = false) {
  $("status").textContent = text;
  $("status").className = "status" + (isError ? " error" : "");
}

async function getCoordinates(city) {
  const res = await fetch(`${GEO_API}?name=${encodeURIComponent(city)}&count=1&language=ru`);
  if (!res.ok) throw new Error("Ошибка сети: " + res.status);
  const data = await res.json();
  if (!data.results || data.results.length === 0) throw new Error(`Город «${city}» не найден`);
  const place = data.results[0];
  return { lat: place.latitude, lon: place.longitude, name: place.name, country: COUNTRY_FIX[place.country] || place.country || "" };
}

async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: 7
  });
  const res = await fetch(`${WEATHER_API}?${params}`);
  if (!res.ok) throw new Error("Ошибка сети: " + res.status);
  return res.json();
}

function renderNow(title, data) {
  const c = data.current;
  const [desc, icon] = codeInfo(c.weather_code);
  $("cityName").textContent = title;
  $("desc").textContent = desc;
  $("icon").textContent = icon;
  $("temp").textContent = `${Math.round(c.temperature_2m)}°`;
  $("feels").textContent = `${Math.round(c.apparent_temperature)}°`;
  $("humidity").textContent = `${c.relative_humidity_2m}%`;
  $("wind").textContent = `${Math.round(c.wind_speed_10m)} км/ч`;
  $("now").hidden = false;
}

function renderForecast(data) {
  const d = data.daily;
  $("forecast").innerHTML = d.time.map((date, i) => {
    const day = new Date(date + "T12:00");
    const name = i === 0 ? "Сегодня" : capitalize(day.toLocaleDateString("ru-RU", { weekday: "short" }));
    const short = day.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
    return `
      <div class="day ${i === 0 ? "today" : ""}">
        <div class="name">${name}</div>
        <div class="date">${short}</div>
        <div class="d-icon">${codeInfo(d.weather_code[i])[1]}</div>
        <div class="max">${Math.round(d.temperature_2m_max[i])}°</div>
        <div class="min">${Math.round(d.temperature_2m_min[i])}°</div>
      </div>`;
  }).join("");
  $("forecastTitle").hidden = false;
}

function getRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; }
}

function addRecent(city) {
  const list = [city, ...getRecent().filter(c => c !== city)].slice(0, 4);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch {}
  renderRecent();
}

function renderRecent() {
  $("recent").innerHTML = getRecent().map(c => `<button data-city="${c}">${c}</button>`).join("");
}

async function loadCity(city) {
  setStatus("Загрузка...");
  try {
    const place = await getCoordinates(city);
    const data = await getWeather(place.lat, place.lon);
    renderNow(place.country ? `${place.name}, ${place.country}` : place.name, data);
    renderForecast(data);
    addRecent(place.name);
    setStatus("");
  } catch (err) {
    setStatus(err.message.startsWith("Город") ? err.message : "Нет связи с сервером погоды. Проверьте интернет.", true);
  }
}

$("searchForm").addEventListener("submit", e => {
  e.preventDefault();
  loadCity($("cityInput").value.trim());
  $("cityInput").value = "";
});

$("recent").addEventListener("click", e => {
  if (e.target.dataset.city) loadCity(e.target.dataset.city);
});

$("geoBtn").addEventListener("click", () => {
  if (!navigator.geolocation) return setStatus("Браузер не поддерживает геолокацию", true);
  setStatus("Определяю местоположение...");
  navigator.geolocation.getCurrentPosition(async pos => {
    try {
      const data = await getWeather(pos.coords.latitude, pos.coords.longitude);
      renderNow("Ваше местоположение", data);
      renderForecast(data);
      setStatus("");
    } catch {
      setStatus("Нет связи с сервером погоды. Проверьте интернет.", true);
    }
  }, () => setStatus("Доступ к местоположению запрещён", true));
});

renderRecent();
loadCity(getRecent()[0] || "Бишкек");