// AURELIA RESIDENCES walkthrough - a person in the building: body size, collision with the real geometry, steps, doors
const BODY = {r: .21, eye: 1.62, h: 1.74, step: .28, walk: 1.55, fast: 3.1, slow: .75};
class World {
  constructor(buf){ const h = new Uint32Array(buf, 0, 5), f = new Float32Array(buf, 20, 5); this.nt = h[0]; [this.nx, this.ny, this.nz] = [h[2], h[3], h[4]]; [this.x0, this.y0, this.z0, this.cs, this.cz] = f;
    let o = 40; this.t = new Float32Array(buf, o, this.nt*9); o += this.nt*36; this.st = new Uint32Array(buf, o, this.nx*this.ny*this.nz+1); o += this.st.byteLength; this.id = new Uint32Array(buf, o, h[1]); this.mark = new Uint32Array(this.nt); this.stamp = 0; this.out = []; }
  near(x0, y0, z0, x1, y1, z1){ const c = (v, m) => Math.max(0, Math.min(m-1, v)), O = this.out; O.length = 0; const s = ++this.stamp;
    const a = c(Math.floor((x0-this.x0)/this.cs), this.nx), b = c(Math.floor((x1-this.x0)/this.cs), this.nx), d = c(Math.floor((y0-this.y0)/this.cs), this.ny), e = c(Math.floor((y1-this.y0)/this.cs), this.ny), f = c(Math.floor((z0-this.z0)/this.cz), this.nz), g = c(Math.floor((z1-this.z0)/this.cz), this.nz);
    for(let k = f; k <= g; k++) for(let j = d; j <= e; j++) for(let i = a; i <= b; i++){ const q = (k*this.ny+j)*this.nx+i; for(let n = this.st[q]; n < this.st[q+1]; n++){ const t = this.id[n]; if(this.mark[t] !== s){ this.mark[t] = s; O.push(t); } } } return O; }
  // highest surface under (x,y) between z0 and z1 whose slope can be stood on
  floor(x, y, z1, z0){ let best = -1e9; const T = this.t; for(const i of this.near(x-.01, y-.01, z0, x+.01, y+.01, z1)){ const o = i*9, ax = T[o]-x, ay = T[o+1]-y, bx = T[o+3]-x, by = T[o+4]-y, cx = T[o+6]-x, cy = T[o+7]-y; const u = bx*cy-cx*by, v = cx*ay-ax*cy, w = ax*by-bx*ay; if((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue; const s = u+v+w; if(Math.abs(s) < 1e-9) continue; const z = (u*T[o+2]+v*T[o+5]+w*T[o+8])/s; if(z <= z1 && z >= z0 && z > best) best = z; } return best; }
}
// closest points between a vertical segment (x,y,z0..z1) and a triangle, tested on clipped slices: robust for walls and furniture
function pushOut(W, p, z0, z1, r, doors){ const T = W.t; let hit = false;
  for(let it = 0; it < 5; it++){ let bx = 0, by = 0, bd = 0; const L = W.near(p.x-r, p.y-r, z0, p.x+r, p.y+r, z1);
    for(const i of L){ const o = i*9; const za = T[o+2], zb = T[o+5], zc = T[o+8]; if(Math.max(za,zb,zc) <= z0 || Math.min(za,zb,zc) >= z1) continue;
      // polygon of the triangle inside the height band, projected to plan
      let P = [[T[o],T[o+1],za],[T[o+3],T[o+4],zb],[T[o+6],T[o+7],zc]];
      for(const [lim, sg] of [[z0,1],[z1,-1]]){ const Q = []; for(let k = 0; k < P.length; k++){ const a = P[k], b = P[(k+1)%P.length], da = (a[2]-lim)*sg, db = (b[2]-lim)*sg; if(da >= 0) Q.push(a); if((da >= 0) !== (db >= 0)){ const t = da/(da-db); Q.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, lim]); } } P = Q; if(!P.length) break; }
      if(!P.length) continue; let inside = P.length > 2, sgn = 0, cd = 1e9, cx = 0, cy = 0;
      for(let k = 0; k < P.length; k++){ const a = P[k], b = P[(k+1)%P.length], ex = b[0]-a[0], ey = b[1]-a[1], px = p.x-a[0], py = p.y-a[1], c = ex*py-ey*px; if(Math.abs(c) > 1e-9){ if(!sgn) sgn = Math.sign(c); else if(Math.sign(c) !== sgn) inside = false; } const l = ex*ex+ey*ey, t = l > 1e-12 ? Math.max(0, Math.min(1, (px*ex+py*ey)/l)) : 0, qx = px-ex*t, qy = py-ey*t, d = qx*qx+qy*qy; if(d < cd){ cd = d; cx = qx; cy = qy; } }
      if(!sgn) inside = false; cd = Math.sqrt(cd); if(inside) continue; if(cd < r && cd > 1e-6){ const pen = r-cd; if(pen > bd){ bd = pen; bx = cx/cd; by = cy/cd; } } }
    for(const d of doors){ const c = Math.cos(-d.ang), s = Math.sin(-d.ang), qx = p.x-d.p[0], qy = p.y-d.p[1]; if(z1 < d.z || z0 > d.z+2.6) continue; const lx = c*qx-s*qy, ly = s*qx+c*qy, hx = Math.max(d.lo[0], Math.min(d.hi[0], lx)), hy = Math.max(-.03, Math.min(.03, ly)); let ex = lx-hx, ey = ly-hy, l = Math.hypot(ex,ey); if(l < 1e-6){ ex = 0; ey = ly >= 0 ? 1 : -1; l = 1e-6; } if(l < r){ const pen = Math.min(r-l, d.moving ? .03 : 1); if(pen > bd){ bd = pen; const nx = ex/Math.max(l,1e-6), ny = ey/Math.max(l,1e-6), m = Math.hypot(nx,ny) || 1; bx = (c*nx+s*ny)/m; by = (-s*nx+c*ny)/m; } } }
    if(bd < 1e-5) break; p.x += bx*(bd+1e-5); p.y += by*(bd+1e-5); hit = true; }
  return hit; }
class Player {
  constructor(W){ this.W = W; this.p = {x: 0, y: -10, z: 0}; this.v = {x: 0, y: 0}; this.vz = 0; this.yaw = 0; this.pitch = 0; this.eyeZ = 0; this.bob = 0; this.doors = []; this.ground = true; }
  place(x, y, z, yaw, pitch = 0){ const f = this.W.floor(x, y, z+.6, z-1.5); Object.assign(this.p, {x, y, z: f > -1e8 ? f : z}); this.v.x = this.v.y = this.vz = 0; this.yaw = yaw; this.pitch = pitch; this.eyeZ = this.p.z; }
  clear(x, y, z){ const q = {x, y}; return !pushOut(this.W, q, z+BODY.step, z+BODY.h, BODY.r*.96, []) ; }
  update(dt, f, s, mode){ dt = Math.min(dt, .1); const n = Math.max(1, Math.ceil(dt/.012)); for(let i = 0; i < n; i++) this.tick(dt/n, f, s, mode); }
  tick(dt, f, s, mode){ const l = Math.hypot(f, s) || 1, sp = BODY[mode]*Math.min(1, Math.hypot(f, s)), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), wx = (sy*f+cy*s)/l*sp, wy = (cy*f-sy*s)/l*sp, k = 1-Math.exp(-dt*(f || s ? 9 : 13)); this.v.x += (wx-this.v.x)*k; this.v.y += (wy-this.v.y)*k;
    const p = this.p, ox = p.x, oy = p.y, oz = p.z; p.x += this.v.x*dt; p.y += this.v.y*dt; pushOut(this.W, p, p.z+BODY.step, p.z+BODY.h, BODY.r, this.doors);
    p.x = Math.max(-30.1, Math.min(30.1, p.x)); p.y = Math.max(-30.2, Math.min(25.6, p.y));
    // still overlapping something (squeezed between two pieces): stay where we were
    const q = {x: p.x, y: p.y}; if(pushOut(this.W, q, p.z+BODY.step, p.z+BODY.h, BODY.r*.9, []) && Math.hypot(q.x-p.x, q.y-p.y) > .02){ p.x = ox; p.y = oy; }
    let g = -1e9; for(const [a, b] of [[0,0],[.1,0],[-.1,0],[0,.1],[0,-.1]]) g = Math.max(g, this.W.floor(p.x+a, p.y+b, p.z+BODY.step+.03, p.z-.45));
    if(g < -1e8 && this.W.floor(p.x, p.y, p.z+.3, p.z-1.3) < -1e8){ p.x = ox; p.y = oy; g = oz; this.v.x = this.v.y = 0; }        // never step into a void
    if(g > -1e8 && this.vz <= 0 && p.z-g < .45){ p.z = g; this.vz = 0; this.ground = true; } else { this.vz -= 9.81*dt; p.z += this.vz*dt; const h = this.W.floor(p.x, p.y, oz+.3, p.z-.02); if(h > p.z){ p.z = h; this.vz = 0; } this.ground = false; }
    const rx = (p.x-ox)/dt, ry = (p.y-oy)/dt; if(Math.hypot(rx, ry) < Math.hypot(this.v.x, this.v.y)*.98){ this.v.x = rx; this.v.y = ry; }
    this.speed = Math.hypot(this.v.x, this.v.y); this.bob += this.speed*dt; const e = p.z-this.eyeZ; this.eyeZ = Math.abs(e) > 1.2 ? p.z : this.eyeZ+e*(1-Math.exp(-dt*13)); }
  get eye(){ const a = Math.min(1, this.speed/1.5 || 0)*.010; return [this.p.x, this.p.y, this.eyeZ+BODY.eye+Math.sin(this.bob*8.6)*a]; }
}

// doors swing open when you walk up to them; the entrance door closes again behind you
class Doors {
  constructor(list, levels, hz){ this.all = []; for(const d of list) for(let l = 0; l < 9; l++){ if(!(d.core ? l > 0 : l === 0)) continue; const dz = d.core ? levels[l]-hz : 0, half = (d.lo[0]+d.hi[0])/2; this.all.push({c: d.c, core: d.core, dz, p: d.p, z: d.p[2]+dz, lo: d.lo, hi: d.hi, rz: d.rz, a: d.a, r: d.r, o: d.o, to: d.o, get ang(){ return this.rz+this.a*this.o; }, mid: [d.p[0]+Math.cos(d.rz)*half, d.p[1]+Math.sin(d.rz)*half], hold: false, moving: false, swing: !d.o, main: d.c.endsWith('Door_Main')}); } }
  gap(d, p, o){ const t = d.rz+d.a*o, x = p.x-d.p[0], y = p.y-d.p[1], c = Math.cos(t), s = Math.sin(t), lx = c*x+s*y, ly = -s*x+c*y; return Math.hypot(lx-Math.max(d.lo[0], Math.min(d.hi[0], lx)), ly-Math.max(-.03, Math.min(.03, ly))); }
  tick(dt, pl){ const p = pl.p, sx = Math.sin(pl.yaw), cy = Math.cos(pl.yaw); pl.doors = []; for(const d of this.all){ if(Math.abs(d.z-p.z) > 2.5) continue; const x = d.mid[0]-p.x, y = d.mid[1]-p.y, l = Math.hypot(x, y); if(l > 6) continue; const face = (x*sx+y*cy)/Math.max(l, .01); if(l > 2.6) d.hold = false;
      if(!d.hold && l < 1.55 && face > .3 && Math.abs(d.z-p.z) < 1) d.to = 1; else if(d.main && d.to && !d.hold && l > .75 && face < .15) d.to = 0;
      if(d.swing && d.to && d.o < .001 && !d.moving){ const s2 = -Math.sin(d.rz)*(p.x-d.p[0])+Math.cos(d.rz)*(p.y-d.p[1]); d.a = Math.abs(d.a)*(s2 > 0 ? -1 : 1)*(d.hi[0] > -d.lo[0] ? 1 : -1); }      // away from the visitor
      const e = d.to-d.o; d.moving = Math.abs(e) > .002; if(d.moving){ const n = d.o+Math.sign(e)*Math.min(Math.abs(e), dt*1.5*(.35+Math.min(1, 5*Math.min(d.o+.05, 1.05-d.o)))); const g = this.gap(d, p, n); if(g > BODY.r+.015 || g > this.gap(d, p, d.o)) d.o = n; } else d.o = d.to; if(Math.hypot(d.p[0]-p.x, d.p[1]-p.y) < 2.5) pl.doors.push(d); } }
}
