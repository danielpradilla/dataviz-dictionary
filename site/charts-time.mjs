import { entries } from "./catalog-time.mjs";

export { entries };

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
  `<svg class="plot" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(entry.title)}. ${esc(entry.subtitle)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const series = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-muted)"
];

function drawBump(entry) {
  const rows = entry.rows.map(([year, branch, rank]) => ({
    year: String(year),
    branch: String(branch),
    rank: Number(rank)
  }));
  const years = [...new Set(rows.map((row) => row.year))].sort();
  const branches = [...new Set(rows.map((row) => row.branch))];
  const rankOf = new Map(rows.map((row) => [`${row.year}|${row.branch}`, row.rank]));
  const width = 420;
  const height = 300;
  const left = 52;
  const right = 300;
  const top = 32;
  const bottom = 262;
  const x = scale(0, years.length - 1, left, right);
  const y = scale(1, branches.length, top, bottom);

  let body = text(8, 14, "Rank (1 = most visits)", "tick");

  for (let rank = 1; rank <= branches.length; rank += 1) {
    body += line("grid", left, y(rank), right, y(rank));
  }
  years.forEach((year, index) => {
    body += line("grid", x(index), top, x(index), bottom);
    body += text(x(index), bottom + 16, year, "tick", "middle");
  });
  body += path("axis", `M${q(left)} ${q(top)}V${q(bottom)}H${q(right)}`);

  branches.forEach((branch, branchIndex) => {
    const color = series[branchIndex % series.length];
    const d = years
      .map((year, index) => `${index ? "L" : "M"}${q(x(index))} ${q(y(rankOf.get(`${year}|${branch}`)))}`)
      .join(" ");
    body += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  });

  branches.forEach((branch, branchIndex) => {
    years.forEach((year, index) => {
      const rank = rankOf.get(`${year}|${branch}`);
      body += `<circle cx="${q(x(index))}" cy="${q(y(rank))}" r="8.5" fill="var(--chart-ink)"/>`;
      body += text(x(index), y(rank) + 0.5, rank, "mark-label inverse", "middle");
    });
    const lastRank = rankOf.get(`${years[years.length - 1]}|${branch}`);
    body += text(right + 13, y(lastRank), branch, "mark-label");
  });

  return svg(entry, width, height, body);
}

function drawHorizon(entry) {
  const rows = entry.rows.map(([branch, month, visits]) => ({
    branch: String(branch),
    month: String(month),
    visits: Number(visits)
  }));
  const branches = [...new Set(rows.map((row) => row.branch))];
  const months = [...new Set(rows.map((row) => row.month))];
  const visitOf = new Map(rows.map((row) => [`${row.branch}|${row.month}`, row.visits]));
  const values = rows.map((row) => row.visits);
  const max = Math.max(...values);
  const bandStep = Math.ceil(max / 3 / 5) * 5;
  const width = 420;
  const height = 336;
  const left = 72;
  const right = 406;
  const top = 24;
  const rowHeight = 36;
  const rowStep = 42;
  const bandHeight = rowHeight / 3;
  const x = scale(0, months.length - 1, left, right);
  const bandColors = ["var(--seq-2)", "var(--seq-4)", "var(--seq-5)"];

  let body = text(8, 14, "Visits per month (thousands)", "tick");

  branches.forEach((branch, branchIndex) => {
    const baseline = top + rowHeight + branchIndex * rowStep;
    body += line("grid", left, baseline, right, baseline);

    for (let band = 0; band < 3; band += 1) {
      const slotBottom = baseline - band * bandHeight;
      const points = months.map((month, index) => {
        const value = visitOf.get(`${branch}|${month}`) ?? 0;
        const clipped = Math.min(Math.max(value - band * bandStep, 0), bandStep);
        return `${q(x(index))} ${q(slotBottom - (clipped / bandStep) * bandHeight)}`;
      });
      const d = `M${q(x(0))} ${q(slotBottom)} L${points.join(" L")} L${q(x(months.length - 1))} ${q(slotBottom)} Z`;
      body += `<path d="${d}" fill="${bandColors[band]}"/>`;
    }

    body += text(left - 8, baseline - rowHeight / 2, branch, "mark-label", "end");
  });

  const lastBaseline = top + rowHeight + (branches.length - 1) * rowStep;
  body += path("axis", `M${q(left)} ${q(lastBaseline)}H${q(right)}`);
  [0, 3, 6, 9, 11].forEach((index) => {
    body += text(x(index), lastBaseline + 14, months[index], "tick", "middle");
  });

  const legendY = 322;
  body += text(8, legendY, "Band (thousands)", "tick");
  bandColors.forEach((color, band) => {
    const swatchX = 122 + band * 58;
    body += `<rect x="${swatchX}" y="${legendY - 4.5}" width="9" height="9" fill="${color}"/>`;
    body += text(swatchX + 14, legendY, `${band * bandStep}–${(band + 1) * bandStep}`, "tick");
  });

  return svg(entry, width, height, body);
}

function drawRidgeline(entry) {
  const rows = entry.rows.map(([branch, hour, visits]) => ({
    branch: String(branch),
    hour: Number(hour),
    visits: Number(visits)
  }));
  const branches = [...new Set(rows.map((row) => row.branch))];
  const hours = [...new Set(rows.map((row) => row.hour))].sort((a, b) => a - b);
  const visitOf = new Map(rows.map((row) => [`${row.branch}|${row.hour}`, row.visits]));
  const max = Math.max(...rows.map((row) => row.visits));
  const width = 420;
  const height = 300;
  const left = 80;
  const right = 406;
  const top = 24;
  const amplitude = 52;
  const rowStep = 34;
  const lowHour = hours[0] - 0.5;
  const highHour = hours[hours.length - 1] + 0.5;
  const x = scale(lowHour, highHour, left, right);
  const baselineOf = (index) => top + amplitude + index * rowStep;

  let body = text(8, 14, "Visits per hour", "tick");
  body += path("axis", `M${q(left)} ${q(top)}V${q(baselineOf(branches.length - 1))}H${q(right)}`);

  branches.forEach((branch, branchIndex) => {
    const baseline = baselineOf(branchIndex);
    let d = `M${q(x(lowHour))} ${q(baseline)}`;
    hours.forEach((hour) => {
      const value = visitOf.get(`${branch}|${hour}`) ?? 0;
      d += ` L${q(x(hour))} ${q(baseline - (value / max) * amplitude)}`;
    });
    d += ` L${q(x(highHour))} ${q(baseline)} Z`;
    body += `<path d="${d}" fill="var(--seq-2)" fill-opacity="0.55" stroke="var(--seq-5)" stroke-width="1.5" stroke-linejoin="round"/>`;
  });

  branches.forEach((branch, branchIndex) => {
    body += text(left - 8, baselineOf(branchIndex) - 2, branch, "mark-label", "end");
  });

  const lastBaseline = baselineOf(branches.length - 1);
  hours.filter((hour) => hour % 2 === 1).forEach((hour) => {
    body += text(x(hour), lastBaseline + 14, hour, "tick", "middle");
  });
  body += text((left + right) / 2, height - 16, "Hour of day", "tick", "middle");

  return svg(entry, width, height, body);
}

function drawBullet(entry) {
  const rows = entry.rows.map(([branch, value, target]) => ({
    branch: String(branch),
    value: Number(value),
    target: Number(target)
  }));
  const width = 420;
  const height = 284;
  const left = 80;
  const right = 368;
  const top = 46;
  const rowStep = 32;
  const rowHeight = 22;
  const maxBand = Math.max(...rows.map((row) => Math.max(row.value, row.target * 1.3)));
  const ticks = axisTicks(maxBand, 5);
  const axisMax = ticks[ticks.length - 1];
  const x = scale(0, axisMax, left, right);
  const bands = [
    [0, 0.7, "var(--seq-1)"],
    [0.7, 1, "var(--seq-2)"],
    [1, 1.3, "var(--seq-3)"]
  ];

  let body = `<rect x="8" y="9" width="9" height="9" fill="var(--seq-1)"/>`;
  body += text(22, 14, "0–70%", "tick");
  body += `<rect x="72" y="9" width="9" height="9" fill="var(--seq-2)"/>`;
  body += text(86, 14, "70–100%", "tick");
  body += `<rect x="148" y="9" width="9" height="9" fill="var(--seq-3)"/>`;
  body += text(162, 14, "100–130% of target", "tick");

  const axisY = top + (rows.length - 1) * rowStep + rowHeight;
  ticks.forEach((tick) => {
    body += line("grid", x(tick), top, x(tick), axisY);
    body += text(x(tick), axisY + 14, num(tick), "tick", "middle");
  });

  rows.forEach((row, index) => {
    const center = top + rowHeight / 2 + index * rowStep;
    body += text(left - 8, center, row.branch, "tick", "end");

    bands.forEach(([from, to, color]) => {
      const start = x(row.target * from);
      body += `<rect x="${q(start)}" y="${q(center - rowHeight / 2)}" width="${q(x(row.target * to) - start)}" height="${rowHeight}" fill="${color}"/>`;
    });

    const labelX = Math.max(x(row.value), x(row.target * 1.3)) + 6;
    body += `<rect x="${q(left)}" y="${q(center - 6)}" width="${q(x(row.value) - left)}" height="12" fill="var(--chart-1)"/>`;
    body += text(labelX, center, num(row.value), "mark-label");
    body += `<line x1="${q(x(row.target))}" y1="${q(center - 7)}" x2="${q(x(row.target))}" y2="${q(center + 7)}" stroke="var(--chart-ink)" stroke-width="2"/>`;
  });

  body += path("axis", `M${q(left)} ${q(axisY)}H${q(right)}`);
  body += text((left + right) / 2, height - 12, "Visits (thousands)", "tick", "middle");

  return svg(entry, width, height, body);
}

const drawers = {
  "bump-rank": drawBump,
  "horizon-branches": drawHorizon,
  "ridgeline-hours": drawRidgeline,
  "bullet-target": drawBullet
};

export function draw(entry) {
  const drawer = drawers[entry.id];
  return drawer ? drawer(entry) : `<p>No illustration for ${esc(entry.id)}.</p>`;
}
