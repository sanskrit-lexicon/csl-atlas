import fs from "node:fs";
import path from "node:path";

const STATIC_FILES = [
  "manifest.json",
  "sw.js",
  "favicon.svg",
  "robots.txt",
  "sitemap.xml",
  "atlas-card.png",
];

for (const file of STATIC_FILES) {
  fs.copyFileSync(path.join("src", file), path.join("dist", file));
}

function walkJson(dir) {
  let savedBytes = 0;
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = walkJson(fullPath);
      savedBytes += sub.savedBytes;
      count += sub.count;
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      const raw = fs.readFileSync(fullPath, "utf8");
      const min = JSON.stringify(JSON.parse(raw));
      if (min.length < raw.length) {
        fs.writeFileSync(fullPath, min);
        savedBytes += raw.length - min.length;
      }
      count += 1;
    }
  }
  return { savedBytes, count };
}

const { savedBytes, count } = walkJson("dist");
console.log(`postbuild: minified ${count} JSON files in dist/ (saved ${(savedBytes / 1e6).toFixed(2)} MB)`);
