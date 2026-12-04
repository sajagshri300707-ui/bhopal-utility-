import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.resolve('node_modules/cesium/Build/Cesium');
const dstDir = path.resolve('public/cesium');
const dirs = ['Workers', 'ThirdParty', 'Assets', 'Widgets'];

fs.mkdirSync(dstDir, { recursive: true });
fs.copyFileSync(path.join(srcDir, 'Cesium.js'), path.join(dstDir, 'Cesium.js'));
console.log('Copied Cesium.js -> public/cesium/Cesium.js');

for (const d of dirs) {
  const from = path.join(srcDir, d);
  const to = path.join(dstDir, d);
  fs.cpSync(from, to, { recursive: true, force: true });
  console.log(`Copied ${d} -> public/cesium/${d}`);
}
