const CITIES = [
  { name:"Kolkata", lat:22.5726, lon:88.3639, color:"#f59e0b" },
  { name:"Howrah",  lat:22.5958, lon:88.2636, color:"#16a34a" },
  { name:"Asansol", lat:23.6739, lon:86.9524, color:"#2563eb" }
];
const LEVELS = [
  { max:50,  label:"Good",           color:"#2b8a3e" },
  { max:100, label:"Moderate",       color:"#b78103" },
  { max:150, label:"Unhealthy (SG)", color:"#d9480f" },
  { max:200, label:"Unhealthy",      color:"#c92a2a" },
  { max:300, label:"Very Unhealthy", color:"#862e9c" },
  { max:1e9, label:"Hazardous",      color:"#5c1a2b" }
];
const level = v => LEVELS.find(l => v <= l.max);
const API = "https://air-quality-api.open-meteo.com/v1/air-quality"
  + "?latitude=" + CITIES.map(c => c.lat).join(",")
  + "&longitude=" + CITIES.map(c => c.lon).join(",")
  + "&current=us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide"
  + "&hourly=us_aqi&past_days=7&timezone=Asia%2FKolkata";

const charts = {};
const $ = id => document.getElementById(id);
const fmt = (v, d = 1) => v == null ? "–" : (Math.round(v * 10 ** d) / 10 ** d).toString();

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function draw(id, config) {
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart($(id), config);
}

function renderCards(rows) {
  $("cities").replaceChildren();
  rows.forEach(r => {
    const lv = level(r.aqi), c = el("article", "card");
    const badge = el("span", "badge", lv.label); badge.style.background = lv.color;
    const vals = el("div", "vals");
    [["PM2.5", fmt(r.pm25)], ["PM10", fmt(r.pm10)], ["CO", fmt(r.co / 1000)], ["NO2", fmt(r.no2)], ["SO2", fmt(r.so2)]]
      .forEach(([k, v]) => { const d = el("div"); d.append(el("span", "lbl", k + ": "), el("b", "", v)); vals.append(d); });
    c.append(el("h3", "", r.name), el("div", "lbl", "Air Quality Index (AQI)"),
             el("div", "aqi", Math.round(r.aqi)), badge, vals, el("div", "stamp", "Last updated: " + r.date));
    $("cities").append(c);
  });
}

function renderTable(rows) {
  $("rows").replaceChildren();
  rows.forEach(r => {
    const tr = el("tr");
    [r.name, Math.round(r.aqi), fmt(r.pm25), fmt(r.pm10), fmt(r.co / 1000), fmt(r.no2), fmt(r.so2), r.date]
      .forEach(v => tr.append(el("td", "", v)));
    $("rows").append(tr);
  });
}

function renderCharts(rows, daily) {
  const labels = rows.map(r => r.name);
  const grid = { responsive:true, maintainAspectRatio:false };
  draw("aqiChart", { type:"bar",
    data:{ labels, datasets:[{ label:"AQI", data:rows.map(r => r.aqi), backgroundColor:rows.map(r => r.color), borderRadius:6 }] },
    options:{ ...grid, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true } } } });
  draw("polChart", { type:"bar",
    data:{ labels, datasets:[
      { label:"PM2.5", data:rows.map(r => r.pm25), backgroundColor:"#0ea5e9", borderRadius:4 },
      { label:"PM10",  data:rows.map(r => r.pm10), backgroundColor:"#f59e0b", borderRadius:4 } ] },
    options:{ ...grid, scales:{ y:{ beginAtZero:true, title:{ display:true, text:"µg/m³" } } } } });
  draw("trendChart", { type:"line",
    data:{ labels:daily.days, datasets:CITIES.map((c, i) => ({
      label:c.name, data:daily.series[i], borderColor:c.color, backgroundColor:c.color, tension:.3, pointRadius:4 })) },
    options:{ ...grid, scales:{ y:{ beginAtZero:true, title:{ display:true, text:"AQI" } } } } });
}

function dailyAverages(list) {
  const days = [...new Set(list[0].hourly.time.map(t => t.slice(0, 10)))];
  const series = list.map(d => days.map(day => {
    const v = d.hourly.us_aqi.filter((x, i) => x != null && d.hourly.time[i].startsWith(day));
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  }));
  return { days, series };
}

async function load() {
  $("refresh").disabled = true; $("msg").textContent = "";
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const list = Array.isArray(data) ? data : [data];
    const rows = list.map((d, i) => ({
      name:CITIES[i].name, color:CITIES[i].color, date:d.current.time.replace("T", " "),
      aqi:d.current.us_aqi, pm25:d.current.pm2_5, pm10:d.current.pm10,
      co:d.current.carbon_monoxide, no2:d.current.nitrogen_dioxide, so2:d.current.sulphur_dioxide
    }));
    renderCards(rows); renderTable(rows); renderCharts(rows, dailyAverages(list));
    $("updated").textContent = "Updated " + new Date().toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" });
  } catch (e) {
    $("msg").textContent = "Couldn't load air quality data. Check your internet connection, then press Refresh data.";
    $("updated").textContent = "Not updated";
  } finally { $("refresh").disabled = false; }
}
$("refresh").addEventListener("click", load);
load();
setInterval(load, 15 * 60 * 1000);
