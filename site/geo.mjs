const radians = Math.PI / 180;
const phi0 = 52 * radians;
const sin0 = Math.sin(phi0);
const cos0 = Math.cos(phi0);

export function europeEqualArea([lon, lat]) {
  const lambda = (lon - 10) * radians;
  const phi = lat * radians;
  const sin = Math.sin(phi);
  const cos = Math.cos(phi);
  const k = Math.sqrt(2 / (1 + sin0 * sin + cos0 * cos * Math.cos(lambda)));
  return [k * cos * Math.sin(lambda), k * (sin0 * cos * Math.cos(lambda) - cos0 * sin)];
}

export function mercator([lon, lat]) {
  return [lon * radians, -Math.log(Math.tan(Math.PI / 4 + lat * radians / 2))];
}

export function fitProjection(projection, rings, x, y, width, height) {
  const points = rings.flatMap((ring) => ring.map(projection));
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const scale = Math.min(width / (right - left), height / (bottom - top));
  return (point) => {
    const [px, py] = projection(point);
    return [x + width / 2 + (px - (left + right) / 2) * scale, y + height / 2 + (py - (top + bottom) / 2) * scale];
  };
}

export function pathFromRings(rings, project) {
  return rings.map((ring) => `M${ring.slice(0, -1).map((point) => project(point).map((v) => Math.round(v * 10) / 10).join(',')).join('L')}Z`).join('');
}

export function centroid(rings, project) {
  let area = 0;
  let x = 0;
  let y = 0;
  for (const ring of rings) {
    const points = ring.map(project);
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const cross = x0 * y1 - x1 * y0;
      area += cross;
      x += (x0 + x1) * cross;
      y += (y0 + y1) * cross;
    }
  }
  return [x / (3 * area), y / (3 * area)];
}
