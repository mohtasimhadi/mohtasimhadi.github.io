"""Build the About-page maps as inline SVG includes.

usage: python3 .github/scripts/about_maps.py <data_dir>
  <data_dir> must contain
    ne_110m_admin_0_countries.geojson  (Natural Earth, public domain)
    bgd_adm2.geojson                   (geoBoundaries gbOpen BGD ADM2, simplified)

Writes _includes/world-map.svg and _includes/bd-districts.svg. Every country path gets a class
c-<ISO3> and every district d-<slug>, so the page colors visited places from _data/travel.yml with
CSS and nothing needs regenerating when the list changes. World projection (used by the page for pins):
  x = (lon + 135) * K,  y = (72 - lat) * K,  K = 1000 / 290
"""
import json, math, re, sys

src = sys.argv[1]


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy)
    i, dmax = 0, -1
    for j in range(1, len(pts) - 1):
        if n < 1e-6:
            d = math.hypot(pts[j][0] - a[0], pts[j][1] - a[1])
        else:
            d = abs(dy * pts[j][0] - dx * pts[j][1] + b[0] * a[1] - b[1] * a[0]) / n
        if d > dmax:
            i, dmax = j, d
    if dmax > tol:
        return dp(pts[: i + 1], tol)[:-1] + dp(pts[i:], tol)
    return [a, b]


def rings(geom):
    if geom["type"] == "Polygon":
        return geom["coordinates"]
    return [r for poly in geom["coordinates"] for r in poly]


def area(pts):
    return abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2


def to_d(geom, proj, tol, min_area, nd=1):
    out = []
    for ring in rings(geom):
        pts = [proj(x, y) for x, y in ring]
        if area(pts) < min_area:
            continue
        pts = dp(pts + [pts[0]], tol)[:-1]
        if len(pts) >= 3:
            out.append("M" + "L".join(f"{x:.{nd}f},{y:.{nd}f}" for x, y in pts) + "Z")
    return "".join(out)


# ---------------------------------------------------------------- world
K = 1000 / 290
LON0, LAT1, LAT0 = -135, 72, -15
WW, WH = 1000, round((LAT1 - LAT0) * K)


def wproj(lon, lat):
    return ((lon - LON0) * K, (LAT1 - lat) * K)


world = json.load(open(f"{src}/ne_110m_admin_0_countries.geojson"))["features"]
paths = []
for f in world:
    p = f["properties"]
    iso = p.get("ADM0_A3") or p.get("ISO_A3")
    if iso in ("ATA",):
        continue
    d = to_d(f["geometry"], wproj, 0.9, 2.5, 0)
    if d:
        paths.append(f'<path class="c-{iso}" d="{d}"><title>{p["ADMIN"]}</title></path>')
svg = [f'<svg class="world" viewBox="0 0 {WW} {WH}" aria-hidden="true" focusable="false">',
       f'<defs><clipPath id="world-clip"><rect width="{WW}" height="{WH}" rx="14"/></clipPath></defs>',
       f'<rect class="world-sea" width="{WW}" height="{WH}" rx="14"/>',
       '<g class="world-land" clip-path="url(#world-clip)">' + "".join(paths) + "</g>",
       "</svg>"]
open("_includes/world-map.svg", "w").write("\n".join(svg) + "\n")
print(f"world-map.svg {WW}x{WH}, {sum(map(len, svg)) / 1024:.1f} KB")

# ---------------------------------------------------------------- Bangladesh districts
bd = json.load(open(f"{src}/bgd_adm2.geojson"))["features"]
xs = [x for f in bd for r in rings(f["geometry"]) for x, _ in r]
ys = [y for f in bd for r in rings(f["geometry"]) for _, y in r]
BH = 460
kb = BH / (max(ys) - min(ys))
kbx = kb * math.cos(math.radians((max(ys) + min(ys)) / 2))
BW = round((max(xs) - min(xs)) * kbx)
lon0, lat1 = min(xs), max(ys)


def bproj(lon, lat):
    return ((lon - lon0) * kbx, (lat1 - lat) * kb)


dpaths = []
for f in sorted(bd, key=lambda f: f["properties"]["shapeName"]):
    name = f["properties"]["shapeName"]
    slug = re.sub(r"[^a-z]", "", name.lower())
    d = to_d(f["geometry"], bproj, 1.1, 4)
    dpaths.append(f'<path class="d-{slug}" d="{d}"><title>{name}</title></path>')
svg = [f'<svg class="bd" viewBox="-4 -4 {BW + 8} {BH + 8}" role="img" aria-label="Map of Bangladesh\'s 64 districts">',
       '<g class="bd-districts">' + "".join(dpaths) + "</g>", "</svg>"]
open("_includes/bd-districts.svg", "w").write("\n".join(svg) + "\n")
print(f"bd-districts.svg {BW}x{BH}, {sum(map(len, svg)) / 1024:.1f} KB")
