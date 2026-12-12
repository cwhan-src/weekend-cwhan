const regionsEl = document.getElementById("regions");
const statusEl = document.getElementById("status");
const cardsEl = document.getElementById("cards");

const indoorEl = document.getElementById("indoor-toggle");

let data = { regions: [], places: [] };
let current = null;
let indoorOnly = false;
let map = null;
let pins = null;
let markers = [];

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

// 위키미디어 공용 사진은 파일 페이지에 저작자·라이선스가 있다.
function creditUrl(src) {
  const parts = src.split("/");
  const name = src.includes("/thumb/") ? parts.at(-2) : parts.at(-1);
  return `https://commons.wikimedia.org/wiki/File:${name}`;
}

function photo(p) {
  const fig = el("figure");
  const img = el("img");
  img.src = p.image;
  img.alt = `${p.name} 사진`;
  img.loading = "lazy";
  // 사진을 못 불러와도 종류 표시는 남긴다.
  img.addEventListener("error", () => {
    img.remove();
    fig.querySelector("a")?.remove();
    fig.classList.add("no-photo");
  });
  fig.append(img);
  if (p.image.includes("wikimedia.org/")) {
    fig.append(link(`사진: ${p.credit}`, creditUrl(p.image)));
  }
  return fig;
}

const shown = (p) => !indoorOnly || p.indoor === true;
const placesOf = (region) => data.places.filter((p) => p.region === region && shown(p));

function link(text, href) {
  const a = el("a", text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function initMap() {
  // 지도 라이브러리를 못 불러와도 카드는 그대로 동작한다.
  if (!window.L) {
    document.getElementById("map-wrap").hidden = true;
    return;
  }
  // 휴대폰에서는 한 손가락 드래그를 페이지 스크롤에 양보한다.
  map = L.map("map", { scrollWheelZoom: false, dragging: !L.Browser.mobile }).setView([36.3, 127.9], 6);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  pins = L.layerGroup().addTo(map);

  const sizeBtn = document.getElementById("map-size");
  sizeBtn.addEventListener("click", () => {
    const big = document.getElementById("map").classList.toggle("big");
    sizeBtn.setAttribute("aria-expanded", String(big));
    sizeBtn.textContent = big ? "지도 작게 보기" : "지도 크게 보기";
    map.invalidateSize();
  });
}

// 지역을 고르기 전에는 모든 장소를 점으로, 고른 뒤에는 카드 번호 핀으로 보여 준다.
function drawPins(list) {
  if (!map) return;
  pins.clearLayers();
  markers = list.map((p, i) => {
    const icon = L.divIcon({
      className: current ? "pin" : "pin pin-dot",
      html: current ? String(i + 1) : "",
      iconSize: current ? [30, 30] : [14, 14],
    });
    const m = L.marker([p.lat, p.lng], { icon, title: p.name, alt: p.name }).addTo(pins);
    if (current) {
      m.bindPopup(el("strong", p.name));
    } else {
      m.on("click", () => select(p.region));
    }
    return m;
  });
  if (list.length) {
    map.fitBounds(list.map((p) => [p.lat, p.lng]), { padding: [30, 30], maxZoom: 13 });
  }
}

function focusPin(i) {
  map.setView(markers[i].getLatLng(), 14);
  markers[i].openPopup();
  document.getElementById("map-wrap").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function updateButtons() {
  for (const b of regionsEl.children) {
    const region = b.dataset.region;
    const n = placesOf(region).length;
    b.replaceChildren(region, el("small", n ? `${n}곳` : "없음"));
    b.setAttribute("aria-pressed", String(region === current));
  }
}

// 지역은 주소의 #지역 에 남겨 링크 공유와 뒤로 가기가 되게 한다.
function select(region) {
  if (location.hash.slice(1) === encodeURIComponent(region)) return;
  location.hash = encodeURIComponent(region);
}

function fromHash() {
  const raw = location.hash.slice(1);
  const region = data.regions.find((r) => encodeURIComponent(r) === raw);
  current = region || null;
  render();
}

function render() {
  updateButtons();
  cardsEl.replaceChildren();
  if (!current) {
    statusEl.textContent = "지역을 골라 보세요.";
    drawPins(data.places.filter(shown));
    return;
  }
  const region = current;
  const list = placesOf(region);
  drawPins(list);
  if (list.length === 0) {
    statusEl.textContent = indoorOnly
      ? `${region}에는 아직 실내 장소가 없어요.`
      : `${region} 장소는 준비 중이에요.`;
    return;
  }
  statusEl.textContent = `${region}에서 갈 만한 곳 ${list.length}곳`;
  list.forEach((p, i) => {
    const li = el("li", "", "card");
    const head = el("div", "", "card-head");
    head.append(el("span", String(i + 1), "num"), el("h2", p.name));
    const tags = el("div", "", "tags");
    tags.append(el("span", p.kind, "kind"));
    if (p.indoor) tags.append(el("span", "실내", "kind"));
    const foot = el("div", "", "card-foot");
    if (map) {
      const btn = el("button", "지도에서 보기", "map-btn");
      btn.type = "button";
      btn.addEventListener("click", () => focusPin(i));
      foot.append(btn);
    }
    foot.append(link(`출처 · ${new URL(p.source).hostname}`, p.source));
    const fig = photo(p);
    fig.append(tags);
    li.append(fig, head, el("p", p.desc), foot);
    cardsEl.append(li);
  });
}

async function init() {
  try {
    const res = await fetch("data/places.json");
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch (e) {
    statusEl.textContent =
      "데이터를 불러오지 못했어요. 파일을 직접 열지 말고 웹 서버(예: python -m http.server)로 열어 주세요.";
    return;
  }
  for (const r of data.regions) {
    const b = el("button", r);
    b.type = "button";
    b.dataset.region = r;
    b.addEventListener("click", () => select(r));
    regionsEl.append(b);
  }
  initMap();
  window.addEventListener("hashchange", fromHash);
  indoorEl.addEventListener("click", () => {
    indoorOnly = !indoorOnly;
    indoorEl.setAttribute("aria-pressed", String(indoorOnly));
    render();
  });
  fromHash();
}

init();
