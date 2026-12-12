const regionsEl = document.getElementById("regions");
const statusEl = document.getElementById("status");
const cardsEl = document.getElementById("cards");

let data = { regions: [], places: [] };

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function show(region) {
  for (const b of regionsEl.children) {
    b.setAttribute("aria-pressed", String(b.textContent === region));
  }
  const list = data.places.filter((p) => p.region === region);
  cardsEl.replaceChildren();
  if (list.length === 0) {
    statusEl.textContent = `${region} 장소는 준비 중이에요.`;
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

init();
