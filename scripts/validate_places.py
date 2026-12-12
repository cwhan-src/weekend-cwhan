"""data/places.json 형식 검사. 문제가 있으면 목록을 출력하고 종료 코드 1."""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree

path = Path(sys.argv[1] if len(sys.argv) > 1 else "data/places.json")
TEXT_FIELDS = {"region", "name", "desc", "kind", "source", "image", "credit"}
FIELDS = TEXT_FIELDS | {"indoor", "lat", "lng"}
ROOT = path.resolve().parent.parent
errors = []

try:
    data = json.loads(path.read_text(encoding="utf-8"))
except (OSError, ValueError) as e:
    sys.exit(f"{path}: 읽을 수 없음 - {e}")

regions = data.get("regions")
places = data.get("places")
if not isinstance(regions, list) or not isinstance(places, list):
    sys.exit("regions 와 places 는 목록이어야 함")

MAGIC = (b"\x89PNG", b"\xff\xd8\xff", b"GIF8", b"RIFF")


def fetch(req):
    """이미지 서버가 429(요청 과다)를 주면 기다렸다 다시 시도."""
    for attempt in range(4):
        try:
            return urllib.request.urlopen(req, timeout=15)
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 3:
                raise
            time.sleep(min(int(e.headers.get("Retry-After") or 10), 60))


def image_error(src):
    """이미지로 열리면 None, 아니면 이유."""
    try:
        if src.startswith(("http://", "https://")):
            url = urllib.parse.quote(src, safe=":/?&=%#+,;@()!~*'")
            req = urllib.request.Request(url, headers={"User-Agent": "places-check/1.0 (+https://github.com/cwhan-src/weekend-cwhan)"})
            with fetch(req) as res:
                kind = res.headers.get_content_type()
                if not kind.startswith("image/"):
                    return f"이미지가 아님 (Content-Type {kind})"
                body = res.read(10_000_000)
        else:
            file = (ROOT / src).resolve()
            if not file.is_relative_to(ROOT) or src.startswith("/"):
                return "저장소 안의 상대 경로여야 함"
            body = file.read_bytes()
        if body.startswith(MAGIC):
            return None
        if ElementTree.fromstring(body).tag.endswith("svg"):
            return None
        return "이미지 내용이 아님"
    except Exception as e:  # 열기 실패 사유를 그대로 보고
        return f"열리지 않음 ({type(e).__name__}: {e})"


for i, p in enumerate(places, 1):
    label = f"places[{i}] {p.get('name', '?')}"
    if set(p) != FIELDS:
        errors.append(f"{label}: 없는 필드 {sorted(FIELDS - set(p))}, 모르는 필드 {sorted(set(p) - FIELDS)}")
        continue
    if not all(isinstance(p[k], str) and p[k].strip() for k in TEXT_FIELDS):
        errors.append(f"{label}: 빈 값이 있음")
        continue
    if not isinstance(p["indoor"], bool):
        errors.append(f"{label}: indoor 는 true 또는 false 여야 함")
    for key, low, high in (("lat", 33, 39), ("lng", 124, 132)):
        if type(p[key]) not in (int, float) or not low <= p[key] <= high:
            errors.append(f"{label}: {key} 는 {low}~{high} 사이 숫자여야 함")
    reason = image_error(p["image"])
    if reason:
        errors.append(f"{label}: image {p['image']} - {reason}")
    if p["region"] not in regions:
        errors.append(f"{label}: region '{p['region']}' 이 regions 에 없음")
    if len(p["desc"]) > 30:
        errors.append(f"{label}: desc {len(p['desc'])}자 (30자 이내)")
    if " " in p["kind"]:
        errors.append(f"{label}: kind 는 한 단어여야 함")
    if not p["source"].startswith(("http://", "https://")):
        errors.append(f"{label}: source 가 웹 주소가 아님")

counts = Counter(p.get("region") for p in places)
for r in regions:
    if r != "제주도" and not 1 <= counts[r] <= 10:
        errors.append(f"region '{r}': 장소 {counts[r]}곳 (1~10곳이어야 함)")
    if r == "제주도" and counts[r] > 10:
        errors.append(f"region '{r}': 장소 {counts[r]}곳 (최대 10곳)")

if errors:
    print("\n".join(errors))
    sys.exit(1)
print(f"OK: 지역 {len(regions)}개, 장소 {len(places)}곳")
