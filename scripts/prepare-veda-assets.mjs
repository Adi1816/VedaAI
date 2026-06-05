import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const root = "/Users/adityasrivastava/Desktop";
const outDir = path.resolve("apps/web/public/assets/veda");

const files = {
  wordmark: "Screenshot 2026-06-04 at 3.00.37 AM.png",
  empty: "Screenshot 2026-06-04 at 3.00.56 AM.png",
  logo: "Screenshot 2026-06-04 at 3.01.38 AM.png",
  sparkle: "Screenshot 2026-06-04 at 3.01.53 AM.png",
  home: "Screenshot 2026-06-04 at 3.02.19 AM.png",
  groups: "Screenshot 2026-06-04 at 3.03.03 AM.png",
  assignments: "Screenshot 2026-06-04 at 3.03.18 AM.png",
  toolkit: "Screenshot 2026-06-04 at 3.04.00 AM.png",
  library: "Screenshot 2026-06-04 at 3.04.26 AM.png",
  settings: "Screenshot 2026-06-04 at 3.05.27 AM.png",
  crest: "Screenshot 2026-06-04 at 3.06.05 AM.png",
  avatar: "Screenshot 2026-06-04 at 3.07.09 AM.png"
};

await mkdir(outDir, { recursive: true });

await cleanEmpty("empty", "empty-assignments.png", { width: 620 });
await copyPng("avatar", "avatar.png", { width: 256 });
await copyPng("crest", "school-crest.png", { width: 256 });

await cleanLogo("logo", "veda-logo.png", { width: 96 });
await cleanMask("sparkle", "sparkle.png", { width: 42 });
await cleanMask("home", "icon-home.png", { width: 26 });
await cleanMask("groups", "icon-groups.png", { width: 26 });
await cleanMask("assignments", "icon-assignments.png", { width: 26 });
await cleanMask("toolkit", "icon-toolkit.png", { width: 26 });
await cleanMask("library", "icon-library.png", { width: 26 });
await cleanMask("settings", "icon-settings.png", { width: 26 });

async function copyPng(key, output, resize = {}) {
  let image = sharp(path.join(root, files[key])).png();
  if (resize.width) image = image.resize({ width: resize.width });
  await image.toFile(path.join(outDir, output));
}

async function cleanMask(key, output, { width }) {
  const source = path.join(root, files[key]);
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = new Uint8Array(info.width * info.height);
  const rgba = Buffer.alloc(info.width * info.height * 4);

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    const darkOrGray = a > 0 && r < 205 && g < 205 && b < 205 && Math.max(r, g, b) - Math.min(r, g, b) < 34;
    mask[p] = darkOrGray ? 255 : 0;
    rgba[i] = 255;
    rgba[i + 1] = 255;
    rgba[i + 2] = 255;
    rgba[i + 3] = mask[p];
  }

  const { left, top, right, bottom } = bounds(mask, info.width, info.height);
  const cropWidth = Math.max(1, right - left + 1);
  const cropHeight = Math.max(1, bottom - top + 1);

  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left, top, width: cropWidth, height: cropHeight })
    .resize({ width, fit: "inside" })
    .png()
    .toFile(path.join(outDir, output));
}

async function cleanLogo(key, output, { width }) {
  const source = path.join(root, files[key]);
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = new Uint8Array(info.width * info.height);
  const rgba = Buffer.alloc(info.width * info.height * 4);

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    const lightBackground = r > 226 && g > 226 && b > 226;
    const keep = a > 0 && !lightBackground;
    mask[p] = keep ? 255 : 0;
    if (keep && r < 120 && g < 120 && b < 120) {
      rgba[i] = 47;
      rgba[i + 1] = 47;
      rgba[i + 2] = 47;
    } else if (keep) {
      const luminance = Math.round((r + g + b) / 3);
      const normalized = luminance > 220 ? 255 : Math.max(210, luminance);
      rgba[i] = normalized;
      rgba[i + 1] = normalized;
      rgba[i + 2] = normalized;
    } else {
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
    }
    rgba[i + 3] = keep ? 255 : 0;
  }

  const { left, top, right, bottom } = bounds(mask, info.width, info.height);
  const cropWidth = Math.max(1, right - left + 1);
  const cropHeight = Math.max(1, bottom - top + 1);

  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left, top, width: cropWidth, height: cropHeight })
    .resize({ width, fit: "inside" })
    .png()
    .toFile(path.join(outDir, output));
}

async function cleanEmpty(key, output, { width }) {
  const source = path.join(root, files[key]);
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.from(data);
  const sample = [data[0], data[1], data[2]];
  const visited = new Uint8Array(info.width * info.height);
  const queue = [];

  function isCanvasPixel(pixel) {
    const i = pixel * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const distance = Math.abs(r - sample[0]) + Math.abs(g - sample[1]) + Math.abs(b - sample[2]);
    const neutral = Math.max(r, g, b) - Math.min(r, g, b) < 8;
    return distance < 48 && neutral;
  }

  function push(x, y) {
    if (x < 0 || y < 0 || x >= info.width || y >= info.height) return;
    const pixel = y * info.width + x;
    if (visited[pixel] || !isCanvasPixel(pixel)) return;
    visited[pixel] = 1;
    queue.push(pixel);
  }

  for (let x = 0; x < info.width; x += 1) {
    push(x, 0);
    push(x, info.height - 1);
  }
  for (let y = 0; y < info.height; y += 1) {
    push(0, y);
    push(info.width - 1, y);
  }

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const pixel = queue[cursor];
    const x = pixel % info.width;
    const y = Math.floor(pixel / info.width);
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  for (let pixel = 0; pixel < visited.length; pixel += 1) {
    if (visited[pixel]) {
      rgba[pixel * 4 + 3] = 0;
    }
  }

  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .resize({ width, fit: "inside" })
    .png()
    .toFile(path.join(outDir, output));
}

function bounds(mask, width, height) {
  let left = width - 1;
  let top = height - 1;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[y * width + x]) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  return { left, top, right, bottom };
}
