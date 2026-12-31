import europe, { extendedRussia } from "./geo-europe.mjs";
import uk from "./geo-uk.mjs";
import { entries } from "./catalog-maps.mjs";
import { centroid, europeEqualArea, fitProjection, mercator, pathFromRings } from "./geo.mjs";

export { entries };

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const q = (value) => Math.round(value * 10) / 10;
const color = (token) => `var(--${token})`;
const text = (x, y, label, cls = "tick", anchor = "start", attrs = "") =>
  `<text class="${cls}" x="${q(x)}" y="${q(y)}" text-anchor="${anchor}" dominant-baseline="middle" ${attrs}>${esc(label)}</text>`;
const svg = (entry, height, body) =>
  `<svg class="plot" viewBox="0 0 440 ${height}" role="img" aria-label="${esc(entry.name)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const path = (d, fill, stroke, width) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" fill-rule="evenodd"/>`;
const circle = (x, y, r, fill, stroke = fill) => `<circle cx="${q(x)}" cy="${q(y)}" r="${q(r)}" fill="${fill}" stroke="${stroke}"/>`;
const rect = (x, y, w, h, fill, stroke = "none") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"/>`;
const ground = color("map-ground");
const border = color("map-border");
const edge = color("map-edge");
const ink = color("chart-ink");
const halo = `paint-order="stroke" stroke="${edge}" stroke-width="3" stroke-linejoin="round"`;

const europeRings = europe.flatMap(({ rings }) => rings);
const europeProjection = fitProjection(europeEqualArea, europe.filter(({ id }) => id !== "RUS").flatMap(({ rings }) => rings), 12, 8, 390, 294);
const countries = europe.map(({ id, rings }) => ({ id, rings, d: pathFromRings(id === "RUS" ? extendedRussia : rings, europeProjection) }));
const ukProjection = fitProjection(mercator, uk, 32, 12, 305, 340);
const ukOutline = path(pathFromRings(uk, ukProjection), ground, border, 0.65);
const cityPoints = new Map(entries.find(({ id }) => id === "proportional-symbol-uk").rows.map(([name, lon, lat]) => [name, ukProjection([lon, lat])]));

function countryPaths(entry, fill) {
  const values = new Map(entry.rows.map(([, id, ...values]) => [id, values]));
  const shapes = countries.map(({ id, d }) => path(d, fill(...(values.get(id) ?? [])), border, 0.6));
  const labels = [["ISL", -18.7, 64.9], ["ESP", -3.4, 40], ["FRA", 2.4, 46.5], ["DEU", 10.1, 51], ["SWE", 16.3, 62], ["UKR", 31.7, 49.2], ["RUS", 39, 58]];
  const frame = `${entry.id}-frame`;
  return `<clipPath id="${frame}"><rect x="12" y="8" width="416" height="294"/></clipPath><g clip-path="url(#${frame})">${shapes.join("")}</g>` +
    labels.map(([id, lon, lat]) => text(...europeProjection([lon, lat]), id, "mark-label", "middle", halo)).join("");
}

function choropleth(entry) {
  const ramp = [1, 2, 3, 4, 5].map((n) => color(`seq-${n}`));
  const labels = ["0–<1", "1–<2", "2–<3", "3–<4", "4+"];
  const legend = labels.map((label, i) => {
    const x = 25 + i * 78;
    return rect(x, 336, 78, 13, ramp[i]) + text(x + 39, 361, label, "tick", "middle");
  }).join("");
  return svg(entry, 375, countryPaths(entry, (value) => ramp[Math.min(4, Math.floor(value))] ?? "none") + text(25, 322, "Visits per resident", "mark-label") + legend);
}

function bivariate(entry) {
  const swatch = (row, column) => color(`bivar-${row + 1}-${column + 1}`);
  const bands = ["0–<25", "25–<50", "50–<75", "75–100"];
  const band = (value) => Math.min(3, Math.floor(value / 25));
  let legend = text(90, 378, "Digital loan", "mark-label", "end") + text(90, 392, "percentile ↑", "tick", "end");
  for (let row = 0; row < 4; row++) {
    legend += text(147, 332 + row * 22, bands[3 - row], "tick", "end");
    for (let col = 0; col < 4; col++) legend += rect(155 + col * 48, 321 + row * 22, 48, 22, swatch(row, col), edge);
  }
  legend += bands.map((label, i) => text(179 + i * 48, 423, label, "tick", "middle")).join("");
  legend += text(251, 441, "Visit percentile →", "mark-label", "middle");
  legend += rect(361, 339, 13, 11, "none", border) + text(379, 345, "Missing", "tick");
  return svg(entry, 454, countryPaths(entry, (x, y) => Number.isFinite(x) && Number.isFinite(y) ? swatch(3 - band(y), band(x)) : "none") + legend);
}

const attendanceRadius = (value) => Math.max(4, Math.min(24, Math.sqrt(value) * 0.4));

function proportional(entry) {
  const sorted = [...entry.rows].sort((a, b) => b[3] - a[3]);
  const marks = sorted.map(([, lon, lat, value]) => {
    const [x, y] = ukProjection([lon, lat]);
    const r = attendanceRadius(value);
    return circle(x, y, r, ground, "none") + circle(x, y, r, color("map-marker"), edge);
  });
  const labels = sorted.slice(0, 3).map(([name, lon, lat, value]) => {
    const [x, y] = ukProjection([lon, lat]);
    return text(x + attendanceRadius(value) + 5, y, name, "mark-label", "start", halo);
  });
  let legend = text(302, 69, "Event visits", "mark-label");
  for (const [i, value] of [400, 1600, 3600].entries()) {
    const y = 99 + i * 51;
    legend += circle(327, y, attendanceRadius(value), color("map-marker"), edge) + text(358, y, value.toLocaleString("en-US"));
  }
  return svg(entry, 365, ukOutline + marks.join("") + labels.join("") + legend);
}

function arrow(from, to, width, tint) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const control = [(from[0] + to[0]) / 2 - dy * 0.25, (from[1] + to[1]) / 2 + dx * 0.25];
  const tangent = (point) => {
    const dx = to[0] - point[0];
    const dy = to[1] - point[1];
    const length = Math.hypot(dx, dy);
    return [dx / length, dy / length];
  };
  const [ux, uy] = tangent(control);
  const end = [to[0] - ux * 7, to[1] - uy * 7];
  const head = Math.min(9, 5 + width);
  const base = [end[0] - ux * head, end[1] - uy * head];
  const side = head * 0.48;
  const pair = (point) => point.map(q).join(",");
  return path(`M${pair([from[0] + dx / length * 5, from[1] + dy / length * 5])} Q${pair(control)} ${pair(base)}`, "none", tint, q(width)) +
    path(`M${pair(end)} L${pair([base[0] - uy * side, base[1] + ux * side])} L${pair([base[0] + uy * side, base[1] - ux * side])}Z`, tint, "none", 0);
}

function flow(entry) {
  const inbound = color("map-inbound");
  const outbound = color("map-outbound");
  const arcs = [...entry.rows].sort((a, b) => b[2] - a[2]).map(([from, to, books]) => arrow(cityPoints.get(from), cityPoints.get(to), books / 55, to === "London" ? inbound : outbound));
  const cities = [...new Set(entry.rows.flatMap(([from, to]) => [from, to]))];
  const labels = cities.map((name) => {
    const [x, y] = cityPoints.get(name);
    const left = ["Belfast", "Cardiff", "Manchester"].includes(name);
    return circle(x, y, 4, edge, ink) + text(x + (left ? -9 : 9), y, name, "mark-label", left ? "end" : "start", halo);
  });
  const legend = text(302, 70, "Book transfers", "mark-label") +
    arrow([301, 102], [343, 102], 2.6, inbound) + text(346, 103, "To London") +
    arrow([301, 129], [343, 129], 2.6, outbound) + text(346, 130, "From London") +
    text(302, 155, "Wider = more books");
  return svg(entry, 365, ukOutline + arcs.join("") + labels.join("") + legend);
}

function relax(nodes) {
  // Anchor briefly, then resolve collisions without an opposing force.
  for (let pass = 0; pass < 160; pass++) {
    if (pass < 70) for (const node of nodes) {
      node.x += (node.cx - node.x) * 0.045;
      node.y += (node.cy - node.y) * 0.045;
    }
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const dx = b.x - a.x || 0.00001;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const gap = a.r + b.r + 2.5 - d;
      if (gap <= 0) continue;
      const shift = gap / (2 * d);
      a.x -= dx * shift;
      a.y -= dy * shift;
      b.x += dx * shift;
      b.y += dy * shift;
    }
  }
}

function dorling(entry) {
  const project = fitProjection(europeEqualArea, europeRings, 46, 35, 348, 240);
  const values = new Map(entry.rows.map(([, id, value]) => [id, value]));
  const radius = (value) => Math.sqrt(value) * 0.48;
  const nodes = countries.filter(({ id }) => values.has(id)).map(({ id, rings }) => {
    const [x, y] = centroid(rings, project);
    return { id, x, y, cx: x, cy: y, r: radius(values.get(id)) };
  });
  relax(nodes);
  const left = Math.min(...nodes.map(({ x, r }) => x - r));
  const right = Math.max(...nodes.map(({ x, r }) => x + r));
  const top = Math.min(...nodes.map(({ y, r }) => y - r));
  const bottom = Math.max(...nodes.map(({ y, r }) => y + r));
  const scale = Math.min(1, 418 / (right - left), 283 / (bottom - top));
  const marks = nodes.map(({ id, x, y, r }) => {
    x = 220 + (x - (left + right) / 2) * scale;
    y = 151 + (y - (top + bottom) / 2) * scale;
    return circle(x, y, r * scale, color("seq-2"), color("seq-4")) + text(x, y, id, "mark-label", "middle", 'style="font-size:9px"');
  });
  const legend = text(35, 343, "Memberships (thousands)", "mark-label") + [500, 1000, 1500].map((value, i) => {
    const x = 225 + i * 74;
    return circle(x, 341, radius(value) * scale, color("seq-2"), color("seq-4")) + text(x + 23, 341, value.toLocaleString("en-US"));
  }).join("");
  return svg(entry, 368, marks.join("") + legend);
}

const charts = {
  "choropleth-europe": choropleth,
  "bivariate-europe": bivariate,
  "proportional-symbol-uk": proportional,
  "flow-map-uk": flow,
  "dorling-cartogram-europe": dorling
};

export function draw(entry) {
  return charts[entry.id]?.(entry) ?? "";
}
