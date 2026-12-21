// GALE COAST: CROSSWIND COURIER — camera and perspective projection (own
// math, no library). The chase camera sits low and close behind the plane:
// at the default 10.8 m the 15.2 m wingspan fills about 70% of the frame
// width, the horizon rides near 38% height, and the terrain runs full-bleed
// to a bright horizon — the rear-chase language the whole game is framed in.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export function makeCamera() {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 1.05 };
}

// Place the camera for a chase view: low behind the plane, sharing a little
// of its bank so the nose line stays centred while the wings tilt.
export function chaseCamera(cam, plane, dist = 11.8, height = 3.5, rollShare = 0.3) {
  const back = {
    x: -Math.sin(plane.yaw) * Math.cos(plane.pitch),
    y: -Math.sin(plane.pitch),
    z: -Math.cos(plane.yaw) * Math.cos(plane.pitch),
  };
  cam.x = plane.x + back.x * dist;
  cam.y = plane.y + back.y * dist + height;
  cam.z = plane.z + back.z * dist;
  cam.yaw = plane.yaw;
  cam.pitch = plane.pitch * 0.8 - 0.16;
  cam.roll = plane.roll * rollShare;
  return cam;
}

// Chase view aligned to the ground track instead of the heading: the camera
// sits on the track line behind the plane and looks along it, while the
// plane is drawn at its heading, so a crosswind crab reads in the frame.
export function chaseCameraTrack(cam, plane, trackYaw, dist = 12.5, height = 5.5, rollShare = 0.3) {
  cam.x = plane.x - Math.sin(trackYaw) * Math.cos(plane.pitch) * dist;
  cam.y = plane.y - Math.sin(plane.pitch) * dist + height;
  cam.z = plane.z - Math.cos(trackYaw) * Math.cos(plane.pitch) * dist;
  cam.yaw = trackYaw;
  cam.pitch = plane.pitch * 0.8 - 0.34;
  cam.roll = plane.roll * rollShare;
  return cam;
}

export function cockpitCamera(cam, plane) {
  cam.x = plane.x + Math.sin(plane.yaw) * 2.2;
  cam.y = plane.y + 1.6;
  cam.z = plane.z + Math.cos(plane.yaw) * 2.2;
  cam.yaw = plane.yaw;
  cam.pitch = plane.pitch;
  cam.roll = plane.roll * 0.9;
  return cam;
}

// Project a world point. Returns {x, y, depth, scale} in canvas pixels, or null behind the camera.
export function projectPoint(cam, wx, wy, wz) {
  let dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
  // World -> camera: undo yaw (forward is (sin yaw, cos yaw) in xz), then pitch, then roll.
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  let x1 = dx * cy - dz * sy;
  let z1 = dx * sy + dz * cy;
  let y1 = dy;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  let y2 = y1 * cp - z1 * sp;
  let z2 = y1 * sp + z1 * cp;
  const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
  const x3 = x1 * cr - y2 * sr;
  const y3 = x1 * sr + y2 * cr;
  if (z2 < 1.2) return null;
  const f = (VIEW_H / 2) / Math.tan(cam.fov / 2);
  return {
    x: VIEW_W / 2 + (x3 / z2) * f,
    y: VIEW_H / 2 - (y3 / z2) * f,
    depth: z2,
    scale: f / z2,
  };
}

// Terrain-mesh variant: points just under or beside the camera clamp to a
// minimum depth instead of vanishing, so the mesh still covers the frame
// edges on low cameras. Only points well behind the camera return null.
export function projectPointNear(cam, wx, wy, wz) {
  const dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const x1 = dx * cy - dz * sy;
  const z1 = dx * sy + dz * cy;
  if (z1 < -80) return null;
  const zc = Math.max(z1, 1.2);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const y2 = dy * cp - zc * sp;
  const z2 = dy * sp + zc * cp;
  if (z2 < 0.6) return null;
  const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
  const x3 = x1 * cr - y2 * sr;
  const y3 = x1 * sr + y2 * cr;
  const f = (VIEW_H / 2) / Math.tan(cam.fov / 2);
  return {
    x: VIEW_W / 2 + (x3 / z2) * f,
    y: VIEW_H / 2 - (y3 / z2) * f,
    depth: z2,
    scale: f / z2,
  };
}

export function hazeMix(depth, strength = 2100) {
  return depth / (depth + strength);
}

export function mixColor(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function css(c, alpha = 1) {
  return alpha >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

export function shadeColor(base, light) {
  const k = 0.38 + 0.72 * Math.max(0, Math.min(1, light));
  return [
    Math.min(255, Math.round(base[0] * k)),
    Math.min(255, Math.round(base[1] * k)),
    Math.min(255, Math.round(base[2] * k)),
  ];
}
