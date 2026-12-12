"""data/places.json 형식 검사. 문제가 있으면 목록을 출력하고 종료 코드 1."""
import json
import sys
from collections import Counter
from pathlib import Path

path = Path(sys.argv[1] if len(sys.argv) > 1 else "data/places.json")
FIELDS = {"region", "name", "desc", "kind", "source"}
errors = []

try:
    data = json.loads(path.read_text(encoding="utf-8"))
except (OSError, ValueError) as e:
    sys.exit(f"{path}: 읽을 수 없음 - {e}")

regions = data.get("regions")
places = data.get("places")
if not isinstance(regions, list) or not isinstance(places, list):
    sys.exit("regions 와 places 는 목록이어야 함")

for i, p in enumerate(places, 1):
    label = f"places[{i}] {p.get('name', '?')}"
    if set(p) - {"indoor", "image"} != FIELDS:
        errors.append(f"{label}: 필드가 {sorted(FIELDS)} 와 다름")
        continue
    if "image" in p and not (isinstance(p["image"], str) and p["image"].strip()):
        errors.append(f"{label}: image 가 비어 있음")
    if "indoor" in p and not isinstance(p["indoor"], bool):
        errors.append(f"{label}: indoor 는 true 또는 false 여야 함")
    if p["region"] not in regions:
        errors.append(f"{label}: region '{p['region']}' 이 regions 에 없음")
    if not all(isinstance(p[k], str) and p[k].strip() for k in FIELDS):
        errors.append(f"{label}: 빈 값이 있음")
        continue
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
