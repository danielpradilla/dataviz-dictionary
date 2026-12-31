import { draw as drawHierarchy } from "./charts-hierarchy.mjs";
import { draw as drawTime } from "./charts-time.mjs";
import { draw as drawMaps } from "./charts-maps.mjs";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ESCAPES[character]);
const q = (value) => Math.round(value * 10) / 10;
const num = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 });

const scale = (domainMin, domainMax, rangeMin, rangeMax) => {
  const factor = (rangeMax - rangeMin) / (domainMax - domainMin || 1);
  return (value) => rangeMin + (value - domainMin) * factor;
};

function axisTicks(maxValue, count = 5) {
  const span = maxValue > 0 ? maxValue : 1;
  const raw = span / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normal = raw / magnitude;
  const step = (normal <= 1 ? 1 : normal <= 2 ? 2 : normal <= 2.5 ? 2.5 : normal <= 5 ? 5 : 10) * magnitude;
  const top = Math.ceil(maxValue / step) * step || step;
  const ticks = [];
  for (let value = 0; value <= top + step / 1e6; value += step) {
    ticks.push(Math.round(value * 1000) / 1000);
  }
  return ticks;
}

const text = (x, y, value, className = "", anchor = "start") =>
  `<text${className ? ` class="${className}"` : ""} x="${q(x)}" y="${q(y)}" text-anchor="${anchor}" dominant-baseline="middle">${esc(value)}</text>`;

const line = (className, x1, y1, x2, y2) =>
  `<line class="${className}" x1="${q(x1)}" y1="${q(y1)}" x2="${q(x2)}" y2="${q(y2)}"/>`;

const path = (className, d) => `<path class="${className}" d="${d}"/>`;

const svg = (entry, width, height, body) =>
  `<svg class="plot" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(entry.name)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const chart1 = "var(--chart-1)";
const chartInk = "var(--chart-ink)";
const chartMuted = "var(--chart-muted)";
const chartPositive = "var(--chart-positive)";
const chartNegative = "var(--chart-negative)";
const series = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-muted)"
];
const sequential = ["var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"];

function drawHorizontalBar(entry) {
  const rows = entry.rows
    .map(([name, value]) => ({ name: String(name), value: Number(value) }))
    .sort((a, b) => b.value - a.value);
  const width = 420;
  const height = 300;
  const margin = { left: 92, right: 56, top: 20, bottom: 48 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = axisTicks(rows[0].value, 5);
  const x = scale(0, ticks[ticks.length - 1], margin.left, margin.left + plotWidth);
  const band = plotHeight / rows.length;
  const barHeight = Math.min(24, band * 0.62);
  const bottom = margin.top + plotHeight;

  let body = ticks
    .map((tick) => line("grid", x(tick), margin.top, x(tick), bottom) + text(x(tick), bottom + 16, num(tick), "tick", "middle"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}`);
  body += line("axis", margin.left, bottom, margin.left + plotWidth, bottom);
  body += text(margin.left + plotWidth / 2, height - 10, "Visits (thousands)", "tick", "middle");

  rows.forEach((row, index) => {
    const center = margin.top + band * index + band / 2;
    const valueX = x(row.value);
    body += text(margin.left - 8, center, row.name, "tick", "end");
    body += `<rect x="${q(margin.left)}" y="${q(center - barHeight / 2)}" width="${q(valueX - margin.left)}" height="${q(barHeight)}" fill="${chart1}"/>`;
    body += text(valueX + 6, center, num(row.value), "mark-label");
  });

  return svg(entry, width, height, body);
}

function drawColumns(entry) {
  const rows = entry.rows.map(([name, value]) => ({ name: String(name), value: Number(value) }));
  const width = 420;
  const height = 300;
  const margin = { left: 48, right: 16, top: 28, bottom: 52 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = axisTicks(Math.max(...rows.map((row) => row.value)), 5);
  const top = ticks[ticks.length - 1];
  const y = scale(0, top, margin.top + plotHeight, margin.top);
  const band = plotWidth / rows.length;
  const barWidth = band * 0.62;
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Average visits", "tick");
  body += ticks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), num(tick), "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Weekday", "tick", "middle");

  rows.forEach((row, index) => {
    const center = margin.left + band * index + band / 2;
    const valueY = y(row.value);
    body += `<rect x="${q(center - barWidth / 2)}" y="${q(valueY)}" width="${q(barWidth)}" height="${q(bottom - valueY)}" fill="${chart1}"/>`;
    body += text(center, valueY - 8, num(row.value), "mark-label", "middle");
    body += text(center, bottom + 16, row.name, "tick", "middle");
  });

  return svg(entry, width, height, body);
}

function drawGroupedBars(entry) {
  const seriesNames = entry.columns.slice(1);
  const rows = entry.rows.map((row) => ({ name: String(row[0]), values: row.slice(1).map(Number) }));
  const width = 420;
  const height = 300;
  const margin = { left: 52, right: 12, top: 54, bottom: 52 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const maxValue = Math.max(...rows.flatMap((row) => row.values));
  const ticks = axisTicks(maxValue, 5);
  const top = ticks[ticks.length - 1];
  const y = scale(0, top, margin.top + plotHeight, margin.top);
  const groupWidth = plotWidth / rows.length;
  const barWidth = (groupWidth * 0.68) / seriesNames.length;
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Thousands", "tick");
  seriesNames.forEach((name, index) => {
    const x = margin.left + index * 96;
    body += `<rect x="${q(x)}" y="22" width="9" height="9" rx="1" fill="${series[index]}"/>`;
    body += text(x + 14, 27, name, "tick");
  });
  body += ticks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), num(tick), "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Branch", "tick", "middle");

  rows.forEach((row, groupIndex) => {
    const groupStart = margin.left + groupWidth * groupIndex + (groupWidth - barWidth * seriesNames.length) / 2;
    row.values.forEach((value, valueIndex) => {
      const valueY = y(value);
      const x = groupStart + valueIndex * barWidth;
      body += `<rect x="${q(x + 1)}" y="${q(valueY)}" width="${q(barWidth - 2)}" height="${q(bottom - valueY)}" fill="${series[valueIndex]}"/>`;
      body += text(x + barWidth / 2, valueY - 7, num(value), "mark-label", "middle");
    });
    body += text(margin.left + groupWidth * groupIndex + groupWidth / 2, bottom + 16, row.name, "tick", "middle");
  });

  return svg(entry, width, height, body);
}

function drawDotPlot(entry) {
  const rows = entry.rows.map(([name, value]) => ({ name: String(name), value: Number(value) }));
  const width = 420;
  const height = 280;
  const margin = { left: 92, right: 52, top: 20, bottom: 48 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const top = Math.max(20, Math.ceil(Math.max(...rows.map((row) => row.value)) / 5) * 5);
  const ticks = [];
  for (let tick = 0; tick <= top; tick += 5) ticks.push(tick);
  const x = scale(0, top, margin.left, margin.left + plotWidth);
  const band = plotHeight / rows.length;
  const bottom = margin.top + plotHeight;

  let body = ticks
    .map((tick) => line("grid", x(tick), margin.top, x(tick), bottom) + text(x(tick), bottom + 16, num(tick), "tick", "middle"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Median wait (minutes)", "tick", "middle");

  rows.forEach((row, index) => {
    const center = margin.top + band * index + band / 2;
    body += text(margin.left - 8, center, row.name, "tick", "end");
    body += `<circle cx="${q(x(row.value))}" cy="${q(center)}" r="5" fill="${chart1}"/>`;
    body += text(x(row.value) + 10, center, num(row.value), "mark-label");
  });

  return svg(entry, width, height, body);
}

function quarterIndex(label) {
  const match = String(label).match(/(\d{4})\s*Q([1-4])/);
  return match ? (Number(match[1]) - 2019) * 12 + (Number(match[2]) - 1) * 3 : null;
}

function drawLine(entry) {
  const points = entry.rows
    .map(([quarter, value]) => ({ index: quarterIndex(quarter), value: Number(value) }))
    .filter((point) => point.index !== null)
    .sort((a, b) => a.index - b.index);
  const width = 420;
  const height = 300;
  const margin = { left: 48, right: 18, top: 28, bottom: 52 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const maxValue = Math.max(...points.map((point) => point.value));
  const ticks = axisTicks(maxValue, 5);
  const top = ticks[ticks.length - 1];
  const x = scale(0, 69, margin.left, margin.left + plotWidth);
  const y = scale(0, top, margin.top + plotHeight, margin.top);
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Thousands of visits", "tick");
  body += ticks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), num(tick), "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Quarter", "tick", "middle");

  for (let year = 2019; year <= 2024; year += 1) {
    const tickIndex = (year - 2019) * 12;
    body += line("grid", x(tickIndex), margin.top, x(tickIndex), bottom);
    body += text(x(tickIndex), bottom + 16, String(year), "tick", "middle");
  }

  const gaps = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous && point.index - previous.index > 3) {
      gaps.push({ start: previous.index + 3, end: point.index });
    }
  });
  body += gaps
    .map((gap) => {
      const bandStart = x(gap.start);
      const bandEnd = x(gap.end);
      return `<rect x="${q(bandStart)}" y="${q(margin.top)}" width="${q(bandEnd - bandStart)}" height="${q(plotHeight)}" fill="${chartMuted}" opacity="0.18"/>` +
        text((bandStart + bandEnd) / 2, margin.top + 12, "no data", "tick", "middle");
    })
    .join("");

  const segments = [];
  let current = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous && point.index - previous.index > 3) {
      segments.push(current);
      current = [];
    }
    current.push(point);
  });
  if (current.length) segments.push(current);

  body += segments
    .map((segment) => {
      const d = segment.map((point, index) => `${index ? "L" : "M"}${q(x(point.index))} ${q(y(point.value))}`).join(" ");
      return `<path d="${d}" fill="none" stroke="${chart1}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join("");

  segments.flat().forEach((point) => {
    body += `<circle cx="${q(x(point.index))}" cy="${q(y(point.value))}" r="3.2" fill="${chart1}"/>`;
  });

  const first = points[0];
  const last = points[points.length - 1];
  const peak = points.reduce((best, point) => (point.value > best.value ? point : best), points[0]);
  body += text(x(first.index), y(first.value) - 10, num(first.value), "mark-label", "start");
  body += text(x(last.index), y(last.value) - 10, num(last.value), "mark-label", "end");
  body += text(x(peak.index), y(peak.value) - 10, num(peak.value), "mark-label", "middle");

  return svg(entry, width, height, body);
}

function drawSlope(entry) {
  const rows = entry.rows.map(([name, start, end]) => ({ name: String(name), start: Number(start), end: Number(end) }));
  const width = 420;
  const height = 320;
  const margin = { left: 76, right: 118, top: 28, bottom: 52 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = [0, 10, 20, 30, 40, 50];
  const top = 50;
  const xStart = margin.left;
  const xEnd = margin.left + plotWidth;
  const y = scale(0, top, margin.top + plotHeight, margin.top);
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Share of checkouts (%)", "tick");
  body += ticks
    .map((tick) => line("grid", xStart, y(tick), xEnd, y(tick)) + text(xStart - 8, y(tick), `${tick}%`, "tick", "end"))
    .join("");
  body += path("axis", `M${q(xStart)} ${q(margin.top)}V${q(bottom)}H${q(xEnd)}`);
  body += text(xStart, bottom + 16, "2019", "tick", "middle");
  body += text(xEnd, bottom + 16, "2024", "tick", "middle");

  rows.forEach((row, index) => {
    const color = series[index];
    const yStart = y(row.start);
    const yEnd = y(row.end);
    body += `<line x1="${q(xStart)}" y1="${q(yStart)}" x2="${q(xEnd)}" y2="${q(yEnd)}" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>`;
    body += `<circle cx="${q(xStart)}" cy="${q(yStart)}" r="3.5" fill="${color}"/>`;
    body += `<circle cx="${q(xEnd)}" cy="${q(yEnd)}" r="3.5" fill="${color}"/>`;
    body += text(xEnd + 8, yEnd, `${row.name} ${row.start}%→${row.end}%`, "mark-label", "start");
  });

  return svg(entry, width, height, body);
}

function drawHistogram(entry) {
  const values = entry.rows.map(([, value]) => Number(value));
  const binWidth = 100;
  const binStart = Math.floor(Math.min(...values) / binWidth) * binWidth;
  const binEnd = Math.ceil(Math.max(...values) / binWidth) * binWidth;
  const bins = [];
  for (let start = binStart; start < binEnd; start += binWidth) bins.push({ start, count: 0 });
  values.forEach((value) => {
    const index = Math.min(bins.length - 1, Math.floor((value - binStart) / binWidth));
    bins[index].count += 1;
  });
  const width = 420;
  const height = 300;
  const margin = { left: 48, right: 16, top: 28, bottom: 52 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = axisTicks(Math.max(...bins.map((bin) => bin.count)), 5);
  const top = ticks[ticks.length - 1];
  const x = scale(binStart, binEnd, margin.left, margin.left + plotWidth);
  const y = scale(0, top, margin.top + plotHeight, margin.top);
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Days", "tick");
  body += ticks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), num(tick), "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Daily checkouts", "tick", "middle");

  for (let tick = binStart; tick <= binEnd; tick += 200) {
    body += text(x(tick), bottom + 16, num(tick), "tick", "middle");
  }

  bins.forEach((bin) => {
    const left = x(bin.start);
    const right = x(bin.start + binWidth);
    const topY = y(bin.count);
    body += `<rect x="${q(left)}" y="${q(topY)}" width="${q(right - left)}" height="${q(bottom - topY)}" fill="${chart1}"/>`;
    if (bin.count > 0) body += text((left + right) / 2, topY - 7, num(bin.count), "mark-label", "middle");
  });

  return svg(entry, width, height, body);
}

function quantile(sorted, fraction) {
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function drawBoxPlot(entry) {
  const groups = [];
  const lookup = new Map();
  entry.rows.forEach(([branch, , value]) => {
    if (!lookup.has(branch)) {
      lookup.set(branch, []);
      groups.push(branch);
    }
    lookup.get(branch).push(Number(value));
  });
  const stats = groups.map((branch) => {
    const sorted = lookup.get(branch).slice().sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const median = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const lowFence = q1 - 1.5 * iqr;
    const highFence = q3 + 1.5 * iqr;
    const inside = sorted.filter((value) => value >= lowFence && value <= highFence);
    return {
      branch,
      q1,
      median,
      q3,
      low: inside[0],
      high: inside[inside.length - 1],
      outliers: sorted.filter((value) => value < lowFence || value > highFence)
    };
  });
  const width = 420;
  const height = 320;
  const margin = { left: 82, right: 20, top: 20, bottom: 50 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = axisTicks(Math.max(...stats.map((stat) => stat.high)), 5);
  const top = ticks[ticks.length - 1];
  const x = scale(0, top, margin.left, margin.left + plotWidth);
  const band = plotHeight / stats.length;
  const boxHeight = Math.min(24, band * 0.46);
  const bottom = margin.top + plotHeight;

  let body = ticks
    .map((tick) => line("grid", x(tick), margin.top, x(tick), bottom) + text(x(tick), bottom + 16, num(tick), "tick", "middle"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Thousands of checkouts per quarter", "tick", "middle");

  stats.forEach((stat, index) => {
    const center = margin.top + band * index + band / 2;
    const cap = band * 0.18;
    body += text(margin.left - 8, center, stat.branch, "tick", "end");
    body += `<line x1="${q(x(stat.low))}" y1="${q(center)}" x2="${q(x(stat.high))}" y2="${q(center)}" stroke="${chart1}" stroke-width="1.4"/>`;
    body += `<line x1="${q(x(stat.low))}" y1="${q(center - cap)}" x2="${q(x(stat.low))}" y2="${q(center + cap)}" stroke="${chart1}" stroke-width="1.4"/>`;
    body += `<line x1="${q(x(stat.high))}" y1="${q(center - cap)}" x2="${q(x(stat.high))}" y2="${q(center + cap)}" stroke="${chart1}" stroke-width="1.4"/>`;
    body += `<rect x="${q(x(stat.q1))}" y="${q(center - boxHeight / 2)}" width="${q(x(stat.q3) - x(stat.q1))}" height="${q(boxHeight)}" fill="${chart1}" fill-opacity="0.2" stroke="${chart1}" stroke-width="1.4"/>`;
    body += `<line x1="${q(x(stat.median))}" y1="${q(center - boxHeight / 2)}" x2="${q(x(stat.median))}" y2="${q(center + boxHeight / 2)}" stroke="${chart1}" stroke-width="2.6"/>`;
    stat.outliers.forEach((value) => {
      body += `<circle cx="${q(x(value))}" cy="${q(center)}" r="3" fill="${chart1}"/>`;
    });
    body += text(x(stat.high) + 6, center, num(stat.median), "mark-label");
  });

  return svg(entry, width, height, body);
}

function drawStrip(entry) {
  const groups = [];
  const lookup = new Map();
  entry.rows.forEach(([branch, value]) => {
    if (!lookup.has(branch)) {
      lookup.set(branch, []);
      groups.push(branch);
    }
    lookup.get(branch).push(Number(value));
  });
  const width = 420;
  const height = 320;
  const margin = { left: 82, right: 38, top: 20, bottom: 50 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const top = Math.max(25, Math.ceil(Math.max(...entry.rows.map(([, value]) => Number(value))) / 5) * 5);
  const ticks = [];
  for (let tick = 0; tick <= top; tick += 5) ticks.push(tick);
  const x = scale(0, top, margin.left, margin.left + plotWidth);
  const band = plotHeight / groups.length;
  const bottom = margin.top + plotHeight;
  const jitter = [-0.21, -0.15, -0.09, -0.03, 0.03, 0.09, 0.15, 0.21];
  const medianX = margin.left + plotWidth + 10;

  let body = ticks
    .map((tick) => line("grid", x(tick), margin.top, x(tick), bottom) + text(x(tick), bottom + 16, num(tick), "tick", "middle"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Wait (minutes); vertical tick marks the median", "tick", "middle");

  groups.forEach((branch, index) => {
    const values = lookup.get(branch).slice().sort((a, b) => a - b);
    const center = margin.top + band * index + band / 2;
    const median = quantile(values, 0.5);
    body += text(margin.left - 8, center, branch, "tick", "end");
    body += `<line x1="${q(x(median))}" y1="${q(center - band * 0.32)}" x2="${q(x(median))}" y2="${q(center + band * 0.32)}" stroke="${chartInk}" stroke-width="2"/>`;
    values.forEach((value, valueIndex) => {
      const offset = jitter[valueIndex % jitter.length] * band;
      body += `<circle cx="${q(x(value))}" cy="${q(center + offset)}" r="4.2" fill="${chart1}" fill-opacity="0.78"/>`;
    });
    body += text(medianX, center, num(median), "mark-label");
  });

  return svg(entry, width, height, body);
}

function drawProportionalStacked(entry) {
  const seriesNames = entry.columns.slice(1);
  const rows = entry.rows.map((row) => ({ name: String(row[0]), values: row.slice(1).map(Number) }));
  const width = 420;
  const height = 320;
  const margin = { left: 44, right: 16, top: 58, bottom: 52 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = [0, 25, 50, 75, 100];
  const y = scale(0, 100, margin.top + plotHeight, margin.top);
  const band = plotWidth / rows.length;
  const barWidth = band * 0.58;
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Share of checkouts (%)", "tick");
  seriesNames.forEach((name, index) => {
    const x = margin.left + index * 88;
    body += `<rect x="${q(x)}" y="26" width="9" height="9" rx="1" fill="${series[index]}"/>`;
    body += text(x + 14, 31, name, "tick");
  });
  body += ticks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), `${tick}%`, "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Year", "tick", "middle");

  rows.forEach((row, index) => {
    const center = margin.left + band * index + band / 2;
    let running = 0;
    row.values.forEach((value, valueIndex) => {
      const topY = y(running + value);
      const heightValue = y(running) - topY;
      const colorIndex = valueIndex;
      body += `<rect x="${q(center - barWidth / 2)}" y="${q(topY)}" width="${q(barWidth)}" height="${q(heightValue)}" fill="${series[colorIndex]}"/>`;
      if (value >= 10) {
        const inverse = colorIndex === 0 || colorIndex === 3;
        body += text(center, topY + heightValue / 2, `${value}%`, inverse ? "mark-label inverse" : "mark-label", "middle");
      }
      running += value;
    });
    body += text(center, bottom + 16, row.name, "tick", "middle");
  });

  return svg(entry, width, height, body);
}

function drawStackedBars(entry) {
  const seriesNames = entry.columns.slice(1);
  const rows = entry.rows.map((row) => ({ name: String(row[0]), values: row.slice(1).map(Number) }));
  const totals = rows.map((row) => row.values.reduce((sum, value) => sum + value, 0));
  const width = 420;
  const height = 320;
  const margin = { left: 48, right: 16, top: 58, bottom: 52 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = axisTicks(Math.max(...totals), 5);
  const top = ticks[ticks.length - 1];
  const y = scale(0, top, margin.top + plotHeight, margin.top);
  const band = plotWidth / rows.length;
  const barWidth = band * 0.56;
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Program visits", "tick");
  seriesNames.forEach((name, index) => {
    const x = margin.left + index * 82;
    body += `<rect x="${q(x)}" y="26" width="9" height="9" rx="1" fill="${series[index]}"/>`;
    body += text(x + 14, 31, name, "tick");
  });
  body += ticks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), num(tick), "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Quarter", "tick", "middle");

  rows.forEach((row, index) => {
    const center = margin.left + band * index + band / 2;
    let running = 0;
    row.values.forEach((value, valueIndex) => {
      const topY = y(running + value);
      const heightValue = y(running) - topY;
      body += `<rect x="${q(center - barWidth / 2)}" y="${q(topY)}" width="${q(barWidth)}" height="${q(heightValue)}" fill="${series[valueIndex]}"/>`;
      if (heightValue >= 18) {
        const inverse = valueIndex === 0 || valueIndex === 3;
        body += text(center, topY + heightValue / 2, num(value), inverse ? "mark-label inverse" : "mark-label", "middle");
      }
      running += value;
    });
    body += text(center, y(totals[index]) - 7, num(totals[index]), "mark-label", "middle");
    body += text(center, bottom + 16, row.name, "tick", "middle");
  });

  return svg(entry, width, height, body);
}

function drawScatter(entry) {
  const rows = entry.rows.map(([name, xValue, yValue]) => ({ name: String(name), xValue: Number(xValue), yValue: Number(yValue) }));
  const width = 420;
  const height = 330;
  const margin = { left: 48, right: 34, top: 28, bottom: 58 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const xTicks = axisTicks(Math.max(...rows.map((row) => row.xValue)), 5);
  const yTicks = axisTicks(Math.max(...rows.map((row) => row.yValue)), 5);
  const xTop = xTicks[xTicks.length - 1];
  const yTop = yTicks[yTicks.length - 1];
  const x = scale(0, xTop, margin.left, margin.left + plotWidth);
  const y = scale(0, yTop, margin.top + plotHeight, margin.top);
  const bottom = margin.top + plotHeight;
  const short = new Map([
    ["Central", "Cen"],
    ["Eastgate", "Eas"],
    ["Northpoint", "Nor"],
    ["Riverside", "Riv"],
    ["Southbank", "Sou"],
    ["Westfield", "Wes"],
    ["Maple", "Map"],
    ["Oakridge", "Oak"],
    ["Pinecrest", "Pin"],
    ["Cedar", "Ced"],
    ["Lakeview", "Lak"],
    ["Hilltop", "Hil"]
  ]);

  let body = text(8, 10, "Checkouts per resident", "tick");
  body += xTicks
    .map((tick) => line("grid", x(tick), margin.top, x(tick), bottom) + text(x(tick), bottom + 16, num(tick), "tick", "middle"))
    .join("");
  body += yTicks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), num(tick), "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += text(margin.left + plotWidth / 2, height - 10, "Visits per resident", "tick", "middle");

  const offsets = new Map([
    ["Central", [7, -9, "start"]],
    ["Eastgate", [-7, -8, "end"]],
    ["Maple", [7, 8, "start"]],
    ["Northpoint", [7, -8, "start"]],
    ["Oakridge", [-7, -8, "end"]],
    ["Riverside", [-7, -8, "end"]],
    ["Southbank", [7, 8, "start"]],
    ["Hilltop", [-7, -8, "end"]],
    ["Lakeview", [7, 8, "start"]],
    ["Pinecrest", [-7, -8, "end"]],
    ["Westfield", [7, 8, "start"]],
    ["Cedar", [-7, 8, "end"]]
  ]);

  rows.forEach((row) => {
    const pointX = x(row.xValue);
    const pointY = y(row.yValue);
    const [dx, dy, anchor] = offsets.get(row.name) ?? [7, -9, "start"];
    body += `<circle cx="${q(pointX)}" cy="${q(pointY)}" r="5" fill="${chart1}"/>`;
    body += text(
      pointX + dx,
      pointY + dy,
      short.get(row.name) ?? row.name.slice(0, 3),
      "mark-label",
      anchor
    );
  });

  return svg(entry, width, height, body);
}

function drawHeatmap(entry) {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const hours = [10, 11, 12, 13, 14, 15, 16, 17];
  const lookup = new Map();
  entry.rows.forEach(([day, hour, value]) => {
    lookup.set(`${day}-${hour}`, Number(value));
  });
  const binWidth = 8;
  const width = 420;
  const height = 370;
  const margin = { left: 54, right: 16, top: 16, bottom: 92 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const cellWidth = plotWidth / hours.length;
  const cellHeight = plotHeight / days.length;
  const bottom = margin.top + plotHeight;

  let body = "";
  days.forEach((day, rowIndex) => {
    body += text(margin.left - 8, margin.top + cellHeight * rowIndex + cellHeight / 2, day, "tick", "end");
    hours.forEach((hour, columnIndex) => {
      const value = lookup.get(`${day}-${hour}`) ?? 0;
      const bin = Math.min(4, Math.floor(value / binWidth));
      const cellX = margin.left + cellWidth * columnIndex;
      const cellY = margin.top + cellHeight * rowIndex;
      body += `<rect x="${q(cellX)}" y="${q(cellY)}" width="${q(cellWidth)}" height="${q(cellHeight)}" fill="${sequential[bin]}" stroke="var(--chart-grid)" stroke-width="0.6"/>`;
      body += text(
        cellX + cellWidth / 2,
        cellY + cellHeight / 2,
        num(value),
        bin >= 3 ? "mark-label inverse" : "mark-label",
        "middle"
      );
    });
  });

  hours.forEach((hour, index) => {
    body += text(margin.left + cellWidth * index + cellWidth / 2, bottom + 16, String(hour), "tick", "middle");
  });
  body += text(margin.left + plotWidth / 2, bottom + 34, "Hour of day (24-hour clock)", "tick", "middle");

  const labels = [`0–${binWidth - 1}`, `${binWidth}–${binWidth * 2 - 1}`, `${binWidth * 2}–${binWidth * 3 - 1}`, `${binWidth * 3}–${binWidth * 4 - 1}`, `${binWidth * 4}–${binWidth * 5 - 1}`];
  labels.forEach((label, index) => {
    const x = margin.left + index * 66;
    body += `<rect x="${q(x)}" y="${q(height - 30)}" width="10" height="10" rx="1" fill="${sequential[index]}"/>`;
    body += text(x + 15, height - 25, label, "tick");
  });

  return svg(entry, width, height, body);
}

function drawDivergingBars(entry) {
  const rows = entry.rows.map(([name, value]) => ({ name: String(name), value: Number(value) }));
  const width = 420;
  const height = 340;
  const margin = { left: 82, right: 24, top: 20, bottom: 50 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = [-20, -10, 0, 10, 20];
  const x = scale(-20, 20, margin.left, margin.left + plotWidth);
  const band = plotHeight / rows.length;
  const barHeight = Math.min(22, band * 0.56);
  const bottom = margin.top + plotHeight;
  const zero = x(0);

  let body = ticks
    .map((tick) => line("grid", x(tick), margin.top, x(tick), bottom) + text(x(tick), bottom + 16, `${tick}%`, "tick", "middle"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);
  body += `<line x1="${q(zero)}" y1="${q(margin.top)}" x2="${q(zero)}" y2="${q(bottom)}" stroke="${chartInk}" stroke-width="1.2"/>`;
  body += text(margin.left + plotWidth / 2, height - 10, "Change in visits from 2023 (%)", "tick", "middle");

  rows.forEach((row, index) => {
    const center = margin.top + band * index + band / 2;
    const valueX = x(row.value);
    const color = row.value >= 0 ? chartPositive : chartNegative;
    body += text(margin.left - 8, center, row.name, "tick", "end");
    body += `<rect x="${q(Math.min(zero, valueX))}" y="${q(center - barHeight / 2)}" width="${q(Math.abs(valueX - zero))}" height="${q(barHeight)}" fill="${color}"/>`;
    const label = `${row.value > 0 ? "+" : ""}${row.value.toFixed(1)}%`;
    body += text(row.value >= 0 ? valueX + 6 : valueX - 6, center, label, "mark-label", row.value >= 0 ? "start" : "end");
  });

  return svg(entry, width, height, body);
}

function drawWaterfall(entry) {
  const steps = entry.rows.map(([name, kind, value]) => ({ name: String(name), kind: String(kind), value: Number(value) }));
  let running = 0;
  const bars = steps.map((step, index) => {
    if (step.kind === "total") {
      const bar = { ...step, start: 0, end: step.value, running: step.value };
      running = step.value;
      return bar;
    }
    const bar = { ...step, start: running, end: running + step.value, running: running + step.value };
    running = bar.end;
    return bar;
  });
  const width = 420;
  const height = 340;
  const margin = { left: 40, right: 16, top: 28, bottom: 62 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const ticks = axisTicks(Math.max(...bars.map((bar) => Math.max(bar.start, bar.end))), 5);
  const top = ticks[ticks.length - 1];
  const y = scale(0, top, margin.top + plotHeight, margin.top);
  const band = plotWidth / bars.length;
  const barWidth = band * 0.62;
  const bottom = margin.top + plotHeight;

  let body = text(8, 10, "Thousands of visits", "tick");
  body += ticks
    .map((tick) => line("grid", margin.left, y(tick), margin.left + plotWidth, y(tick)) + text(margin.left - 8, y(tick), num(tick), "tick", "end"))
    .join("");
  body += path("axis", `M${q(margin.left)} ${q(margin.top)}V${q(bottom)}H${q(margin.left + plotWidth)}`);

  bars.forEach((bar, index) => {
    if (!index) return;
    const previous = bars[index - 1];
    const previousCenter = margin.left + band * (index - 1) + band / 2;
    const center = margin.left + band * index + band / 2;
    body += `<line x1="${q(previousCenter)}" y1="${q(y(previous.running))}" x2="${q(center)}" y2="${q(y(previous.running))}" stroke="${chartMuted}" stroke-width="1" stroke-dasharray="3 3"/>`;
  });

  bars.forEach((bar, index) => {
    const center = margin.left + band * index + band / 2;
    const topY = y(Math.max(bar.start, bar.end));
    const heightValue = Math.abs(y(bar.start) - y(bar.end));
    const color = bar.kind === "total" ? (index === 0 ? chartMuted : chart1) : bar.value >= 0 ? chartPositive : chartNegative;
    body += `<rect x="${q(center - barWidth / 2)}" y="${q(topY)}" width="${q(barWidth)}" height="${q(heightValue)}" fill="${color}"/>`;
    if (bar.kind === "total") {
      body += text(center, topY - 7, num(bar.value), "mark-label", "middle");
    } else {
      const label = `${bar.value > 0 ? "+" : ""}${num(bar.value)}`;
      if (bar.value >= 0) {
        body += text(center, topY - 7, label, "mark-label", "middle");
      } else {
        body += text(center, y(bar.end) + 12, label, "mark-label", "middle");
      }
    }
    body += text(center, bottom + 18, bar.name, "tick", "middle");
  });

  return svg(entry, width, height, body);
}

function drawSmallMultiples(entry) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const groups = [];
  const lookup = new Map();
  entry.rows.forEach(([month, branch, value]) => {
    if (!lookup.has(branch)) {
      lookup.set(branch, new Map());
      groups.push(branch);
    }
    lookup.get(branch).set(month, Number(value));
  });
  const width = 420;
  const height = 540;
  const outer = { left: 38, right: 10, top: 30, bottom: 28 };
  const gapX = 16;
  const gapY = 20;
  const columns = 2;
  const rowsCount = Math.ceil(groups.length / columns);
  const panelWidth = (width - outer.left - outer.right - gapX * (columns - 1)) / columns;
  const panelHeight = (height - outer.top - outer.bottom - gapY * (rowsCount - 1)) / rowsCount;
  const y = scale(0, 50, 1, 0);
  const ticks = [0, 25, 50];
  const plotTopOffset = 24;
  const plotBottomOffset = 22;
  const plotHeight = panelHeight - plotTopOffset - plotBottomOffset;
  const yPosition = (value, panelTop) => panelTop + plotTopOffset + y(value) * plotHeight;

  let body = text(8, 12, "Visits (thousands)", "tick");
  groups.forEach((branch, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const panelLeft = outer.left + column * (panelWidth + gapX);
    const panelTop = outer.top + row * (panelHeight + gapY);
    const plotLeft = panelLeft + (column === 0 ? 24 : 6);
    const plotRight = panelLeft + panelWidth - 6;
    const x = scale(0, 11, plotLeft, plotRight);
    const plotBottom = panelTop + plotTopOffset + plotHeight;
    const values = months.map((month) => lookup.get(branch).get(month));

    body += text(panelLeft + 2, panelTop + 9, branch);
    ticks.forEach((tick) => {
      const ty = yPosition(tick, panelTop);
      body += line("grid", plotLeft, ty, plotRight, ty);
      if (column === 0) body += text(plotLeft - 4, ty, String(tick), "tick", "end");
    });
    body += path("axis", `M${q(plotLeft)} ${q(plotTopOffset + panelTop)}V${q(plotBottom)}H${q(plotRight)}`);

    const d = values.map((value, monthIndex) => `${monthIndex ? "L" : "M"}${q(x(monthIndex))} ${q(yPosition(value, panelTop))}`).join(" ");
    body += `<path d="${d}" fill="none" stroke="${chart1}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    const lastValue = values[values.length - 1];
    body += `<circle cx="${q(x(11))}" cy="${q(yPosition(lastValue, panelTop))}" r="2.8" fill="${chart1}"/>`;
    body += text(x(11), yPosition(lastValue, panelTop) - 8, num(lastValue), "mark-label", "end");

    [0, 3, 6, 11].forEach((monthIndex) => {
      body += text(x(monthIndex), plotBottom + 12, months[monthIndex], "tick", "middle");
    });
  });

  return svg(entry, width, height, body);
}

const hierarchyIds = new Set([
  "treemap-holdings",
  "sunburst-holdings",
  "marimekko-format-branch",
  "sankey-transfers",
  "upset-services"
]);

const timeIds = new Set(["bump-rank", "horizon-branches", "ridgeline-hours", "bullet-target"]);

const mapIds = new Set(["choropleth-europe", "bivariate-europe", "proportional-symbol-uk", "flow-map-uk", "dorling-cartogram-europe"]);

export function draw(entry) {
  switch (entry.id) {
    case "bar-horizontal":
      return drawHorizontalBar(entry);
    case "column-weekday":
      return drawColumns(entry);
    case "bar-grouped-format":
      return drawGroupedBars(entry);
    case "dot-plot-wait":
      return drawDotPlot(entry);
    case "line-quarterly":
      return drawLine(entry);
    case "slope-digital-share":
      return drawSlope(entry);
    case "histogram-daily":
      return drawHistogram(entry);
    case "box-plot-branch":
      return drawBoxPlot(entry);
    case "strip-plot-wait":
      return drawStrip(entry);
    case "bar-100-stacked-format":
      return drawProportionalStacked(entry);
    case "bar-stacked-audience":
      return drawStackedBars(entry);
    case "scatter-branch":
      return drawScatter(entry);
    case "heatmap-hours":
      return drawHeatmap(entry);
    case "bar-diverging-visits":
      return drawDivergingBars(entry);
    case "waterfall-visits":
      return drawWaterfall(entry);
    case "small-multiples-branch":
      return drawSmallMultiples(entry);
    default:
      if (hierarchyIds.has(entry.id)) return drawHierarchy(entry);
      if (timeIds.has(entry.id)) return drawTime(entry);
      if (mapIds.has(entry.id)) return drawMaps(entry);
      return `<p>No illustration for ${esc(entry.id)}.</p>`;
  }
}
