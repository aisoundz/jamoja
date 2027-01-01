// Reads the joints out of every exercise drawing in app/workouts.js and writes app/poses.js for the moving 3D partner.
// Run after rebuilding workouts.js:  node tools/poses_gen.mjs
import fs from 'fs';
const src = fs.readFileSync(new URL('../app/workouts.js', import.meta.url), 'utf8');
const { WEX } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const out = {};
for (const [k, e] of Object.entries(WEX)) {
  const s = e.svg, rects = [...s.matchAll(/<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"/g)].map(m => m.slice(1).map(Number));
  const floor = rects.find(r => r[2] > r[3] && r[3] < 5), wall = rects.find(r => r[3] > r[2]);
  const body = s.replace(/<circle[^>]*r="9\.0"[^>]*>/g, '');
  const c = [...body.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)"/g)].map(m => [+m[1], +m[2], +m[3]]);
  if (!floor || c.length % 29) throw new Error(k + ' ' + c.length);
  const gy = floor[1], P = [];
  for (let i = 0; i < c.length; i += 29) {
    const q = c.slice(i, i + 29), at = j => [+q[j][0].toFixed(1), +(gy - q[j][1]).toFixed(1)];
    if (q[0][2] !== 7 || q[5][2] !== 10 || q[17][2] !== 11.5) throw new Error('order ' + k);
    // H hip, S shoulder, N head, then far (f) and near (n): elbow, wrist, knee, ankle, toe
    P.push({ H: at(11), S: at(12), N: at(17), f: [at(1), at(3), at(6), at(8), at(10)], n: [at(25), at(27), at(19), at(21), at(23)] });
  }
  out[k] = { P, ...(wall ? { wall: [+(wall[0] + wall[2] / 2).toFixed(1), wall[3]] } : {}) };
}
fs.writeFileSync(new URL('../app/poses.js', import.meta.url), '// Made by tools/poses_gen.mjs from the drawings in workouts.js. Joint positions, y is height above the floor.\nexport const POSES = ' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).length, 'moves', fs.statSync(new URL('../app/poses.js', import.meta.url)).size);
