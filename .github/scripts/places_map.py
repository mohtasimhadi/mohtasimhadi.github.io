"""Build the home-page 'places I've lived' map as an inline SVG include.

usage: python3 .github/scripts/places_map.py <ne_dir> _includes/places-map.svg
Two equirectangular panels (US Southeast | Nepal + Bangladesh) from Natural Earth 1:50m data.
"""
import json, math, sys

ne, out = sys.argv[1], sys.argv[2]
countries = json.load(open(f"{ne}/ne_50m_admin_0_countries.geojson"))["features"]
states = json.load(open(f"{ne}/ne_50m_admin_1_states_provinces.geojson"))["features"]

H = 400
GAP = 44
# panel: lon/lat window, x offset, and px per degree latitude
US = dict(lon=(-89.6, -79.6), lat=(24.4, 35.1))
SA = dict(lon=(84.6, 93.0), lat=(22.55, 28.25))


def setup(p, x0):
    k = H / (p["lat"][1] - p["lat"][0])               # px per degree latitude
    kx = k * math.cos(math.radians(sum(p["lat"]) / 2))  # px per degree longitude
    p.update(k=k, kx=kx, x0=x0, w=(p["lon"][1] - p["lon"][0]) * kx)
    return p


setup(US, 0)
setup(SA, US["w"] + GAP)
W = SA["x0"] + SA["w"]


def proj(p, lon, lat):
    return (p["x0"] + (lon - p["lon"][0]) * p["kx"], (p["lat"][1] - lat) * p["k"])


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy)
    i, dmax = 0, -1
    for j in range(1, len(pts) - 1):
        if n < 1e-6:  # closed ring: distance to the shared end point
            d = math.hypot(pts[j][0] - a[0], pts[j][1] - a[1])
        else:
            d = abs(dy * pts[j][0] - dx * pts[j][1] + b[0] * a[1] - b[1] * a[0]) / n
        if d > dmax:
            i, dmax = j, d
    if dmax > tol:
        return dp(pts[: i + 1], tol)[:-1] + dp(pts[i:], tol)
    return [a, b]


def clip(pts, x0, y0, x1, y1):
    """Sutherland-Hodgman polygon clip to an axis-aligned rectangle."""
    def edge(poly, inside, cut):
        out = []
        for i in range(len(poly)):
            cur, prev = poly[i], poly[i - 1]
            if inside(cur):
                if not inside(prev):
                    out.append(cut(prev, cur))
                out.append(cur)
            elif inside(prev):
                out.append(cut(prev, cur))
        return out

    def at_x(xc):
        return lambda a, b: (xc, a[1] + (b[1] - a[1]) * (xc - a[0]) / (b[0] - a[0]))

    def at_y(yc):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (yc - a[1]) / (b[1] - a[1]), yc)

    for inside, cut in ((lambda q: q[0] >= x0, at_x(x0)), (lambda q: q[0] <= x1, at_x(x1)),
                        (lambda q: q[1] >= y0, at_y(y0)), (lambda q: q[1] <= y1, at_y(y1))):
        pts = edge(pts, inside, cut)
        if not pts:
            break
    return pts


def rings(geom):
    if geom["type"] == "Polygon":
        return geom["coordinates"]
    return [r for poly in geom["coordinates"] for r in poly]


def path(p, geom, pad=4.0):
    d = []
    lo0, lo1 = p["lon"][0] - pad, p["lon"][1] + pad
    la0, la1 = p["lat"][0] - pad, p["lat"][1] + pad
    for ring in rings(geom):
        if not any(lo0 <= x <= lo1 and la0 <= y <= la1 for x, y in ring):
            continue
        pts = clip([proj(p, x, y) for x, y in ring], p["x0"] - 8, -8, p["x0"] + p["w"] + 8, H + 8)
        if len(pts) < 3:
            continue
        pts = dp(pts + [pts[0]], 0.7)[:-1]
        if len(pts) < 3:
            continue
        d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
    return "".join(d)


def country(name):
    for f in countries:
        pr = f["properties"]
        if name in (pr.get("ADMIN"), pr.get("NAME"), pr.get("NAME_LONG")):
            return f["geometry"]
    raise SystemExit("missing country " + name)


def state(name):
    for f in states:
        pr = f["properties"]
        if pr.get("admin") == "United States of America" and pr.get("name") == name:
            return f["geometry"]
    raise SystemExit("missing state " + name)


# name, lat, lon, panel, label dx, dy, anchor
places = [
    ("Auburn", 32.61, -85.48, US, 12, -10, "start", "now"),
    ("Orlando", 28.54, -81.38, US, -12, -10, "end", ""),
    ("Bhaktapur", 27.67, 85.43, SA, 12, -10, "start", ""),
    ("Jamalpur", 24.92, 89.95, SA, -12, 4, "end", "born"),
    ("Mymensingh", 24.75, 90.41, SA, 16, -20, "start", ""),
    ("Sylhet", 24.90, 91.87, SA, 12, -6, "start", ""),
    ("Habiganj", 24.37, 91.42, SA, 12, 14, "start", ""),
    ("Gazipur", 24.00, 90.43, SA, 12, 4, "start", ""),
    ("Dhaka", 23.81, 90.41, SA, -12, 18, "end", ""),
]


def P(name):
    for pl in places:
        if pl[0] == name:
            return proj(pl[3], pl[2], pl[1])


ax, ay = P("Auburn")
jx, jy = P("Jamalpur")
cx, cy = (ax + jx) / 2, min(ay, jy) - 150

svg = []
svg.append(f'<svg class="places" viewBox="0 0 {W:.0f} {H}" role="img" aria-labelledby="places-title">')
svg.append('<title id="places-title">Map of the places I have lived: Auburn, Alabama and Orlando, Florida in the United States; Bhaktapur in Nepal; and Jamalpur, Mymensingh, Sylhet, Habiganj, Gazipur and Dhaka in Bangladesh.</title>')
svg.append("<defs>")
for key, p in (("us", US), ("sa", SA)):
    svg.append(f'<clipPath id="clip-{key}"><rect x="{p["x0"]:.1f}" y="0" width="{p["w"]:.1f}" height="{H}" rx="14"/></clipPath>')
svg.append("</defs>")
for p in (US, SA):
    svg.append(f'<rect class="places-sea" x="{p["x0"]:.1f}" y="0" width="{p["w"]:.1f}" height="{H}" rx="14"/>')
# land & home layers, each clipped to its panel
def layer(cls, paths, key):
    body = "".join(f'<path d="{d}"/>' for d in paths if d)
    return f'<g class="{cls}" clip-path="url(#clip-{key})">{body}</g>'

us_land = [path(US, state(n)) for n in ["Mississippi", "Georgia", "Tennessee", "South Carolina", "North Carolina", "Louisiana", "Kentucky"]]
sa_land = [path(SA, country(n)) for n in ["India", "China", "Bhutan", "Myanmar"]]
svg.append(layer("places-land", us_land, "us"))
svg.append(layer("places-land", sa_land, "sa"))
svg.append(layer("places-home", [path(US, state("Alabama")), path(US, state("Florida"))], "us"))
svg.append(layer("places-home", [path(SA, country("Nepal")), path(SA, country("Bangladesh"))], "sa"))
for key, p, label in (("us", US, "USA"), ("sa", SA, "NEPAL · BANGLADESH")):
    svg.append(f'<text class="places-region" x="{p["x0"] + 16:.1f}" y="{H - 16}">{label}</text>')
# journey arc
svg.append(f'<path id="places-route" class="places-route" d="M{ax:.1f},{ay:.1f} Q{cx:.1f},{cy:.1f} {jx:.1f},{jy:.1f}"/>')
svg.append(f'<text class="places-km"><textPath href="#places-route" startOffset="38%" text-anchor="middle">≈ 13,600 km</textPath></text>')
svg.append('<circle class="places-traveler" r="4.5"><animateMotion dur="6s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1"><mpath href="#places-route"/></animateMotion></circle>')
# pins
for name, lat, lon, p, dx, dy, anchor, note in places:
    x, y = proj(p, lon, lat)
    cls = "places-pin" + (" is-now" if note == "now" else "") + (" is-born" if note == "born" else "")
    svg.append(f'<g class="{cls}" tabindex="0">')
    if note == "now":
        svg.append(f'<circle class="places-pulse" cx="{x:.1f}" cy="{y:.1f}" r="6"/>')
    svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5.5"/>')
    lx, ly = x + dx, y + dy
    if abs(dy) > 12:
        svg.append(f'<line x1="{x:.1f}" y1="{y + (4 if dy > 0 else -4):.1f}" x2="{lx:.1f}" y2="{ly - (10 if dy > 0 else -2):.1f}"/>')
    extra = f'<tspan class="places-note"> · {note}</tspan>' if note else ""
    svg.append(f'<text x="{lx:.1f}" y="{ly:.1f}" text-anchor="{anchor}">{name}{extra}</text>')
    svg.append("</g>")
svg.append("</svg>")

open(out, "w").write("\n".join(s for s in svg if s) + "\n")
print(f"wrote {out}: {W:.0f}x{H}, {sum(len(s) for s in svg)/1024:.1f} KB")
