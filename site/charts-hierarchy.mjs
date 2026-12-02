const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ESCAPES[character]);
const q = (value) => Math.round(value * 10) / 10;
const num = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 });

const scale = (domainMin, domainMax, rangeMin, rangeMax) => {
  const factor = (rangeMax - rangeMin) / (domainMax - domainMin || 1);
  return (value) => rangeMin + (value - domainMin) * factor;
};

const text = (x, y, value, className = "", anchor = "start", attrs = "") =>
  `<text${className ? ` class="${className}"` : ""}${attrs} x="${q(x)}" y="${q(y)}" text-anchor="${anchor}" dominant-baseline="middle">${esc(value)}</text>`;

const line = (className, x1, y1, x2, y2) =>
  `<line class="${className}" x1="${q(x1)}" y1="${q(y1)}" x2="${q(x2)}" y2="${q(y2)}"/>`;

const svg = (entry, width, height, body) =>
  `<svg class="plot" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(entry.title)}. ${esc(entry.subtitle)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const chart1 = "var(--chart-1)";
const chartInk = "var(--chart-ink)";
const chartGrid = "var(--chart-grid)";
const chartMuted = "var(--chart-muted)";
const sequential = ["var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"];
const subjectColors = ["var(--seq-5)", "var(--seq-4)", "var(--seq-3)", "var(--seq-2)", "var(--seq-1)"];

function groupSubjects(entry) {
  const groups = [];
  const lookup = new Map();
  entry.rows.forEach(([subject, subtopic, volumes]) => {
    const key = String(subject);
    if (!lookup.has(key)) {
      lookup.set(key, { subject: key, rows: [] });
      groups.push(lookup.get(key));
    }
    lookup.get(key).rows.push({ subtopic: String(subtopic), volumes: Number(volumes) });
  });
  groups.forEach((group) => {
    group.total = group.rows.reduce((sum, row) => sum + row.volumes, 0);
    group.rows.sort((a, b) => b.volumes - a.volumes);
  });
  groups.sort((a, b) => b.total - a.total);
  return groups;
}

function drawTreemap(entry) {
  const groups = groupSubjects(entry);
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const width = 440;
  const height = 300;
  const left = 84;
  const right = 432;
  const top = 10;
  const bottom = 290;
  const bandGap = 3;
  const tileGap = 2;
  const plotWidth = right - left;
  const usable = bottom - top - bandGap * (groups.length - 1);
  let y = top;

  let body = "";
  groups.forEach((group, index) => {
    const bandHeight = (group.total / total) * usable;
    const color = subjectColors[index] ?? chartMuted;
    const inverse = index < 2;
    const classes = inverse ? "mark-label inverse" : "mark-label";
    const tileUsable = plotWidth - tileGap * (group.rows.length - 1);
    let x = left;

    body += text(8, y + bandHeight / 2 - 7, group.subject, "mark-label");
    body += text(8, y + bandHeight / 2 + 8, num(group.total), "tick");

    group.rows.forEach((row) => {
      const tileWidth = (row.volumes / group.total) * tileUsable;
      body += `<rect x="${q(x)}" y="${q(y)}" width="${q(tileWidth)}" height="${q(bandHeight)}" fill="${color}" stroke="${chartGrid}" stroke-width="1"/>`;
      const centerX = x + tileWidth / 2;
      const centerY = y + bandHeight / 2;
      if (bandHeight >= 40) {
        body += text(centerX, centerY - 8, row.subtopic, classes, "middle");
        body += text(centerX, centerY + 8, num(row.volumes), classes, "middle");
      } else {
        body += text(centerX, centerY, `${row.subtopic} ${num(row.volumes)}`, classes, "middle");
      }
      x += tileWidth + tileGap;
    });

    y += bandHeight + bandGap;
  });
  body += `<rect x="${q(left)}" y="${q(top)}" width="${q(plotWidth)}" height="${q(bottom - top)}" fill="none" stroke="${chartMuted}" stroke-width="1"/>`;

  return svg(entry, width, height, body);
}

function arcPoint(cx, cy, radius, angleDegrees) {
  const angle = (angleDegrees * Math.PI) / 180;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
}

function annularSector(cx, cy, inner, outer, start, end) {
  const [x0, y0] = arcPoint(cx, cy, outer, start);
  const [x1, y1] = arcPoint(cx, cy, outer, end);
  const [x2, y2] = arcPoint(cx, cy, inner, end);
  const [x3, y3] = arcPoint(cx, cy, inner, start);
  const large = end - start > 180 ? 1 : 0;
  return `M${q(x0)} ${q(y0)}A${outer} ${outer} 0 ${large} 1 ${q(x1)} ${q(y1)}L${q(x2)} ${q(y2)}A${inner} ${inner} 0 ${large} 0 ${q(x3)} ${q(y3)}Z`;
}

function drawSunburst(entry) {
  const groups = groupSubjects(entry);
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const width = 440;
  const height = 400;
  const cx = 220;
  const cy = 200;
  const hole = 34;
  const middle = 98;
  const outer = 176;
  let angle = -90;
  const layout = groups.map((group, index) => {
    const span = (group.total / total) * 360;
    const subjectStart = angle;
    const subjectEnd = angle + span;
    const sector = {
      subject: group.subject,
      total: group.total,
      color: subjectColors[index] ?? chartMuted,
      inverse: index < 2,
      start: subjectStart,
      end: subjectEnd,
      rows: []
    };
    let rowAngle = subjectStart;
    group.rows.forEach((row) => {
      const rowSpan = (row.volumes / group.total) * span;
      sector.rows.push({ ...row, start: rowAngle, end: rowAngle + rowSpan, inverse: sector.inverse });
      rowAngle += rowSpan;
    });
    angle = subjectEnd;
    return sector;
  });

  let body = "";
  layout.forEach((sector) => {
    body += `<path d="${annularSector(cx, cy, hole, middle, sector.start, sector.end)}" fill="${sector.color}" stroke="${chartGrid}" stroke-width="1.2"/>`;
  });
  layout.forEach((sector) => {
    sector.rows.forEach((row) => {
      body += `<path d="${annularSector(cx, cy, middle, outer, row.start, row.end)}" fill="${sector.color}" stroke="${chartGrid}" stroke-width="1.2"/>`;
    });
  });

  layout.forEach((sector) => {
    const mid = (sector.start + sector.end) / 2;
    const ratio = mid * Math.PI / 180;
    const classes = sector.inverse ? "mark-label inverse" : "mark-label";
    const labelX = cx + Math.cos(ratio) * 63;
    const labelY = cy + Math.sin(ratio) * 63;
    body += text(labelX, labelY - 7, sector.subject, classes, "middle", ' font-size="10.5"');
    body += text(labelX, labelY + 8, num(sector.total), classes, "middle", ' font-size="10.5"');

    sector.rows.forEach((row) => {
      const rowMid = (row.start + row.end) / 2;
      const rad = rowMid * Math.PI / 180;
      const flipped = Math.cos(rad) < 0;
      const radius = flipped ? outer - 4 : middle + 2;
      const px = cx + Math.cos(rad) * radius;
      const py = cy + Math.sin(rad) * radius;
      const rotation = flipped ? rowMid + 180 : rowMid;
      body += `<text class="${classes}" x="${q(px)}" y="${q(py)}" transform="rotate(${q(rotation)} ${q(px)} ${q(py)})" text-anchor="start" dominant-baseline="middle" font-size="10">${esc(`${row.subtopic} ${num(row.volumes)}`)}</text>`;
    });
  });

  body += text(cx, cy - 6, num(total), "mark-label", "middle", ' font-size="13"');
  body += text(cx, cy + 10, "volumes", "tick", "middle", ' font-size="9.5"');

  return svg(entry, width, height, body);
}

function drawMarimekko(entry) {
  const formats = entry.columns.slice(1);
  const rows = entry.rows.map((row) => ({ branch: String(row[0]), values: row.slice(1).map(Number) }));
  const totals = rows.map((row) => row.values.reduce((sum, value) => sum + value, 0));
  const grandTotal = totals.reduce((sum, value) => sum + value, 0);
  const width = 440;
  const height = 350;
  const left = 42;
  const right = 432;
  const top = 64;
  const bottom = 286;
  const plotWidth = right - left;
  const plotHeight = bottom - top;
  const formatColors = [chart1, "var(--chart-2)", "var(--chart-4)"];
  const inverseFormats = [true, false, true];
  const y = scale(0, 100, bottom, top);

  let body = "";
  formats.forEach((format, index) => {
    const x = left + index * 108;
    body += `<rect x="${q(x)}" y="22" width="10" height="10" rx="1" fill="${formatColors[index]}"/>`;
    body += text(x + 15, 27, format, "tick");
  });

  [0, 25, 50, 75, 100].forEach((tick) => {
    body += line("grid", left, y(tick), right, y(tick));
    body += text(left - 6, y(tick), `${tick}%`, "tick", "end");
  });
  body += line("axis", left, bottom, right, bottom);

  let x = left;
  rows.forEach((row, index) => {
    const columnWidth = (totals[index] / grandTotal) * plotWidth;
    let running = 0;
    row.values.forEach((value, valueIndex) => {
      const percent = (value / totals[index]) * 100;
      const segmentTop = y(running + percent);
      const segmentHeight = y(running) - segmentTop;
      body += `<rect x="${q(x)}" y="${q(segmentTop)}" width="${q(columnWidth)}" height="${q(segmentHeight)}" fill="${formatColors[valueIndex]}" stroke="${chartGrid}" stroke-width="1"/>`;
      if (segmentHeight >= 18 && columnWidth >= 26) {
        const classes = inverseFormats[valueIndex] ? "mark-label inverse" : "mark-label";
        body += text(x + columnWidth / 2, segmentTop + segmentHeight / 2, `${Math.round(percent)}%`, classes, "middle");
      }
      running += percent;
    });
    body += text(x + columnWidth / 2, bottom + 16, row.branch, "mark-label", "middle");
    body += text(x + columnWidth / 2, bottom + 31, num(totals[index]), "tick", "middle");
    x += columnWidth;
  });

  body += text(left + plotWidth / 2, height - 6, "Width = annual checkouts (thousands)", "tick", "middle");

  return svg(entry, width, height, body);
}

function ribbonPath(x0, x1, y0Top, y0Bottom, y1Top, y1Bottom) {
  const mid = (x0 + x1) / 2;
  return `M${q(x0)} ${q(y0Top)}C${q(mid)} ${q(y0Top)} ${q(mid)} ${q(y1Top)} ${q(x1)} ${q(y1Top)}` +
    `L${q(x1)} ${q(y1Bottom)}C${q(mid)} ${q(y1Bottom)} ${q(mid)} ${q(y0Bottom)} ${q(x0)} ${q(y0Bottom)}Z`;
}

function drawSankey(entry) {
  const links = entry.rows.map(([source, target, value]) => ({ source: String(source), target: String(target), value: Number(value) }));
  const sourceNames = [...new Set(links.map((link) => link.source))];
  const targetNames = [...new Set(links.map((link) => link.target))];
  const hub = sourceNames.find((name) => targetNames.includes(name));
  const origins = sourceNames.filter((name) => name !== hub);
  const destinations = targetNames.filter((name) => name !== hub);
  const outbound = new Map(origins.map((name) => [name, links.filter((link) => link.source === name).reduce((sum, link) => sum + link.value, 0)]));
  const inbound = new Map(destinations.map((name) => [name, links.filter((link) => link.target === name).reduce((sum, link) => sum + link.value, 0)]));
  const hubTotal = links.filter((link) => link.target === hub).reduce((sum, link) => sum + link.value, 0);
  const originNames = origins.slice().sort((a, b) => outbound.get(b) - outbound.get(a));
  const destinationNames = destinations.slice().sort((a, b) => inbound.get(b) - inbound.get(a));
  const width = 440;
  const height = 320;
  const top = 44;
  const bottom = 294;
  const gap = 14;
  const leftX = 90;
  const leftWidth = 12;
  const hubX = 216;
  const hubWidth = 14;
  const rightX = 350;
  const rightWidth = 12;
  const available = bottom - top - gap * (originNames.length - 1);
  const originTotal = originNames.reduce((sum, name) => sum + outbound.get(name), 0);
  const factor = available / (originTotal || 1);
  const hubHeight = hubTotal * factor;
  const hubTop = top + (bottom - top - hubHeight) / 2;
  const originPositions = new Map();
  const destinationPositions = new Map();

  let body = "";
  let y = top;
  originNames.forEach((name) => {
    const nodeHeight = outbound.get(name) * factor;
    originPositions.set(name, { top: y, bottom: y + nodeHeight, center: y + nodeHeight / 2 });
    y += nodeHeight + gap;
  });
  y = top;
  destinationNames.forEach((name) => {
    const nodeHeight = inbound.get(name) * factor;
    destinationPositions.set(name, { top: y, bottom: y + nodeHeight, center: y + nodeHeight / 2 });
    y += nodeHeight + gap;
  });

  const hubRanges = new Map();
  let cursor = hubTop;
  originNames.forEach((name) => {
    const value = outbound.get(name);
    hubRanges.set(name, { top: cursor, bottom: cursor + value * factor });
    cursor += value * factor;
  });
  const hubOut = new Map();
  cursor = hubTop;
  destinationNames.forEach((name) => {
    const value = inbound.get(name);
    hubOut.set(name, { top: cursor, bottom: cursor + value * factor });
    cursor += value * factor;
  });

  originNames.forEach((name) => {
    const position = originPositions.get(name);
    const range = hubRanges.get(name);
    body += `<path d="${ribbonPath(leftX + leftWidth, hubX, position.top, position.bottom, range.top, range.bottom)}" fill="var(--seq-3)" fill-opacity="0.45"/>`;
  });
  destinationNames.forEach((name) => {
    const position = destinationPositions.get(name);
    const range = hubOut.get(name);
    body += `<path d="${ribbonPath(hubX + hubWidth, rightX, range.top, range.bottom, position.top, position.bottom)}" fill="var(--seq-3)" fill-opacity="0.45"/>`;
  });

  originNames.forEach((name) => {
    const position = originPositions.get(name);
    body += `<rect x="${q(leftX)}" y="${q(position.top)}" width="${leftWidth}" height="${q(position.bottom - position.top)}" fill="${chart1}"/>`;
    body += text(leftX - 6, position.center - 7, name, "mark-label", "end");
    body += text(leftX - 6, position.center + 8, num(outbound.get(name)), "tick", "end");
  });
  destinationNames.forEach((name) => {
    const position = destinationPositions.get(name);
    body += `<rect x="${q(rightX)}" y="${q(position.top)}" width="${rightWidth}" height="${q(position.bottom - position.top)}" fill="${chart1}"/>`;
    body += text(rightX + rightWidth + 6, position.center - 7, name, "mark-label");
    body += text(rightX + rightWidth + 6, position.center + 8, num(inbound.get(name)), "tick");
  });
  body += `<rect x="${q(hubX)}" y="${q(hubTop)}" width="${hubWidth}" height="${q(hubHeight)}" fill="${chartInk}"/>`;
  body += text(hubX + hubWidth / 2, hubTop - 26, hub, "mark-label", "middle");
  body += text(hubX + hubWidth / 2, hubTop - 13, num(hubTotal), "tick", "middle");

  return svg(entry, width, height, body);
}

function drawUpset(entry) {
  const combos = entry.rows.map(([label, sessions]) => ({
    members: String(label).split("+").map((member) => member.trim()),
    sessions: Number(sessions)
  }));
  const setNames = [...new Set(combos.flatMap((combo) => combo.members))];
  const sizes = new Map(setNames.map((name) => [
    name,
    combos.filter((combo) => combo.members.includes(name)).reduce((sum, combo) => sum + combo.sessions, 0)
  ]));
  setNames.sort((a, b) => sizes.get(b) - sizes.get(a));
  combos.sort((a, b) => b.sessions - a.sessions);
  const width = 440;
  const height = 310;
  const left = 190;
  const right = 432;
  const baseline = 160;
  const top = 34;
  const plotHeight = baseline - top;
  const maxValue = Math.max(...combos.map((combo) => combo.sessions));
  const axisTop = Math.ceil(maxValue / 50) * 50;
  const y = scale(0, axisTop, baseline, top);
  const columnWidth = (right - left) / combos.length;
  const barWidth = Math.min(16, columnWidth * 0.66);
  const rowStart = 196;
  const rowStep = 22;
  const maxSize = Math.max(...sizes.values());
  const sizeLimit = 58;
  const sizeBarLeft = 100;
  const nameRight = 92;

  let body = text(left, 14, "Sessions", "tick");
  for (let tick = 0; tick <= axisTop; tick += 50) {
    body += line("grid", left, y(tick), right, y(tick));
    body += text(left - 6, y(tick), num(tick), "tick", "end");
  }

  combos.forEach((combo, index) => {
    const center = left + columnWidth * index + columnWidth / 2;
    const valueY = y(combo.sessions);
    body += `<rect x="${q(center - barWidth / 2)}" y="${q(valueY)}" width="${q(barWidth)}" height="${q(baseline - valueY)}" fill="${chart1}"/>`;
    body += text(center, valueY - 6, num(combo.sessions), "mark-label", "middle", ' font-size="10"');
  });

  body += text(sizeBarLeft, rowStart - 14, "Set size", "tick");
  setNames.forEach((name, index) => {
    const center = rowStart + index * rowStep;
    const barLength = (sizes.get(name) / maxSize) * sizeLimit;
    body += text(nameRight, center, name, "mark-label", "end");
    body += `<rect x="${sizeBarLeft}" y="${q(center - 7)}" width="${q(barLength)}" height="14" fill="${sequential[2]}"/>`;
    body += text(sizeBarLeft + barLength + 5, center, num(sizes.get(name)), "mark-label", "start", ' font-size="10"');
  });

  combos.forEach((combo, index) => {
    const center = left + columnWidth * index + columnWidth / 2;
    const memberRows = combo.members
      .map((name) => rowStart + setNames.indexOf(name) * rowStep)
      .sort((a, b) => a - b);
    if (memberRows.length > 1) {
      body += line("axis", center, memberRows[0], center, memberRows[memberRows.length - 1]);
    }
    setNames.forEach((name, setIndex) => {
      const rowY = rowStart + setIndex * rowStep;
      const active = combo.members.includes(name);
      body += `<circle cx="${q(center)}" cy="${q(rowY)}" r="${active ? 4.2 : 3.4}" fill="${active ? chart1 : chartGrid}"/>`;
    });
  });

  return svg(entry, width, height, body);
}

export { entries } from "./catalog-hierarchy.mjs";

export function draw(entry) {
  switch (entry.id) {
    case "treemap-holdings":
      return drawTreemap(entry);
    case "sunburst-holdings":
      return drawSunburst(entry);
    case "marimekko-format-branch":
      return drawMarimekko(entry);
    case "sankey-transfers":
      return drawSankey(entry);
    case "upset-services":
      return drawUpset(entry);
    default:
      return "";
  }
}
