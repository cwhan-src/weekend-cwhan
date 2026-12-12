const regionsEl = document.getElementById("regions");
const statusEl = document.getElementById("status");
const cardsEl = document.getElementById("cards");

const indoorEl = document.getElementById("indoor-toggle");

let data = { regions: [], places: [] };
let current = null;
let indoorOnly = false;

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
  img.addEventListener("error", () => fig.remove());
  fig.append(img);
  if (p.image.includes("wikimedia.org/")) {
    const a = el("a", "사진 출처");
    a.href = creditUrl(p.image);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    fig.append(a);
  }
  return fig;
}

function show(region) {
  current = region;
  for (const b of regionsEl.children) {
    b.setAttribute("aria-pressed", String(b.textContent === region));
  }
  const list = data.places.filter(
    (p) => p.region === region && (!indoorOnly || p.indoor === true)
  );
  cardsEl.replaceChildren();
  if (list.length === 0) {
    statusEl.textContent = indoorOnly
      ? `${region}에는 아직 실내 장소가 없어요.`
      : `${region} 장소는 준비 중이에요.`;
    return;
  }
  statusEl.textContent = `${region}에서 갈 만한 곳 ${list.length}곳`;
  for (const p of list) {
    const li = el("li", "", "card");
    li.append(el("span", p.kind, "kind"), el("h2", p.name), el("p", p.desc));
    const a = el("a", "참고 링크");
    a.href = p.source;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    li.append(a);
    if (p.image) li.prepend(photo(p));
    cardsEl.append(li);
  }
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
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => show(r));
    regionsEl.append(b);
  }
}

indoorEl.addEventListener("click", () => {
  indoorOnly = !indoorOnly;
  indoorEl.setAttribute("aria-pressed", String(indoorOnly));
  if (current) show(current);
});

init();
