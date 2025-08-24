const cityInput = document.getElementById('city');
const searchBtn = document.getElementById('searchBtn');
const geoBtn = document.getElementById('geoBtn');
const unitToggle = document.getElementById('unitToggle');
const statusEl = document.getElementById('status');
const errorEl = document.getElementById('error');
const loader = document.getElementById('loader');

const result = document.getElementById('result');
const cityLabel = document.getElementById('cityLabel');
const desc = document.getElementById('desc');
const temp = document.getElementById('temp');
const meta = document.getElementById('meta');
const hourlyWrap = document.getElementById('hourlyWrap');
const hourly = document.getElementById('hourly');

let lastWeather = null;

const codeMap = {
  0: 'Clear sky ☀️', 1: 'Mainly clear 🌤️', 2: 'Partly cloudy ⛅', 3: 'Overcast ☁️',
  45: 'Fog 🌫️', 48: 'Depositing rime fog 🌫️',
  51: 'Drizzle (light) 🌦️', 53: 'Drizzle (moderate) 🌦️', 55: 'Drizzle (dense) 🌧️',
  56: 'Freezing drizzle (light) 🧊', 57: 'Freezing drizzle (dense) 🧊',
  61: 'Rain (slight) 🌦️', 63: 'Rain (moderate) 🌧️', 65: 'Rain (heavy) ⛈️',
  66: 'Freezing rain (light) 🧊', 67: 'Freezing rain (heavy) 🧊',
  71: 'Snow fall (slight) ❄️', 73: 'Snow fall (moderate) ❄️', 75: 'Snow fall (heavy) ❄️',
  77: 'Snow grains ❄️', 80: 'Rain showers (slight) 🌦️', 81: 'Rain showers (moderate) 🌧️', 82: 'Rain showers (violent) ⛈️',
  85: 'Snow showers (slight) 🌨️', 86: 'Snow showers (heavy) 🌨️',
  95: 'Thunderstorm ⛈️', 96: 'Thunderstorm w/ hail ⛈️', 97: 'Thunderstorm w/ hail ⛈️'
};

function cToF(c){ return (c * 9/5) + 32; }
function formatTemp(c){ return unitToggle.checked ? Math.round(cToF(c)) + '°F' : Math.round(c) + '°C'; }

function showLoading(is){ loader.style.display = is ? 'block' : 'none'; }
function setStatus(msg){ statusEl.textContent = msg || ''; }
function setError(msg){ errorEl.textContent = msg || ''; }

async function geocodeByCity(name){
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=hi&format=json`;
  const res = await fetch(url);
  if(!res.ok) throw new Error('Geocoding failed');
  const data = await res.json();
  if(!data.results || !data.results.length) throw new Error('शहर नहीं मिला');
  return data.results[0];
}

async function getForecast(lat, lon){
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=temperature_2m,relative_humidity_2m,weathercode,apparent_temperature,wind_speed_10m&timezone=auto`;
  const res = await fetch(url);
  if(!res.ok) throw new Error('Forecast failed');
  return res.json();
}

function render(weather, place){
  lastWeather = { weather, place };
  const cw = weather.current_weather;
  const descText = codeMap[cw.weathercode] || '—';
  cityLabel.textContent = `${place.name}, ${place.country_code || ''}`.trim();
  desc.textContent = `${descText}`;
  temp.textContent = formatTemp(cw.temperature);
  meta.textContent = `Wind ${Math.round(cw.windspeed)} km/h • Humidity ${weather.hourly.relative_humidity_2m[weather.hourly.time.indexOf(cw.time)] || '—'}%`;

  hourly.innerHTML = '';
  const idxNow = weather.hourly.time.indexOf(cw.time);
  const end = Math.min(idxNow + 12, weather.hourly.time.length);
  for(let i = idxNow; i < end; i++){
    const t = new Date(weather.hourly.time[i]);
    const h = t.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
    const w = codeMap[weather.hourly.weathercode[i]] || '';
    const item = document.createElement('div');
    item.className = 'mini';
    item.innerHTML = `<div class="time">${h}</div><div>${w}</div><div class="temp">${formatTemp(weather.hourly.temperature_2m[i])}</div>`;
    hourly.appendChild(item);
  }

  result.style.display = 'block';
  hourlyWrap.style.display = 'block';
}

function rerenderUnits(){ if(lastWeather) render(lastWeather.weather, lastWeather.place); }

async function handleCitySearch(){
  const name = cityInput.value.trim();
  if(!name) return setError('कृपया शहर लिखें');
  setError(''); setStatus('खोज जारी है...'); showLoading(true);
  try{
    const place = await geocodeByCity(name);
    const weather = await getForecast(place.latitude, place.longitude);
    render(weather, place);
    setStatus('');
  }catch(e){ setError(e.message || 'कुछ गड़बड़ है'); }
  finally{ showLoading(false); }
}

async function handleGeo(){
  setError(''); setStatus('लोकेशन मिल रही है...'); showLoading(true);
  if(!('geolocation' in navigator)){
    setStatus(''); showLoading(false); setError('आपके ब्राउज़र में GPS सपोर्ट नहीं'); return;
  }
  navigator.geolocation.getCurrentPosition(async (pos)=>{
    try{
      const {latitude:lat, longitude:lon} = pos.coords;
      const revUrl = `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&language=hi&format=json`;
      const rev = await fetch(revUrl).then(r=>r.json());
      const place = rev && rev.results && rev.results[0] ? rev.results[0] : {name:'Your location', country_code:''};
      const weather = await getForecast(lat, lon);
      render(weather, place);
      setStatus('');
    }catch(e){ setError('लोकेशन मौसम लाने में समस्या'); }
    finally{ showLoading(false); }
  }, (err)=>{
    showLoading(false); setStatus(''); setError('GPS अनुमति अस्वीकार');
  });
}

searchBtn.addEventListener('click', handleCitySearch);
cityInput.addEventListener('keydown', (e)=>{ if(e.key==='Enter') handleCitySearch(); });
geoBtn.addEventListener('click', handleGeo);
unitToggle.addEventListener('change', rerenderUnits);
