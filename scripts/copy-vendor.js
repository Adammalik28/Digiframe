'use strict';

const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');

const root = path.join(__dirname, '..');
const src = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision');
const dest = path.join(root, 'public', 'vendor', 'mediapipe');
const destWasm = path.join(dest, 'wasm');
const modelDir = path.join(root, 'public', 'vendor', 'models');
const modelPath = path.join(modelDir, 'face_landmarker.task');

if (!fs.existsSync(src)) {
  console.log('tasks-vision not installed, skipping copy-vendor');
  process.exit(0);
}

fs.mkdirSync(destWasm, { recursive: true });
fs.mkdirSync(modelDir, { recursive: true });

// Copy bundle
fs.copyFileSync(path.join(src, 'vision_bundle.mjs'), path.join(dest, 'vision_bundle.mjs'));

// Copy wasm files
const wasmFiles = fs.readdirSync(path.join(src, 'wasm'));
for (const file of wasmFiles) {
  fs.copyFileSync(path.join(src, 'wasm', file), path.join(destWasm, file));
}

console.log('MediaPipe vendor assets copied successfully.');

// Download model if missing
if (!fs.existsSync(modelPath) || fs.statSync(modelPath).size < 1000000) {
  console.log('Downloading face_landmarker.task model...');
  const url = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  const file = fs.createWriteStream(modelPath);
  https.get(url, (res) => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      https.get(res.headers.location, (redr) => {
        redr.pipe(file);
        file.on('finish', () => {
          file.close();
          console.log('Model download finished.');
        });
      });
    } else {
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log('Model download finished.');
      });
    }
  }).on('error', (err) => {
    console.error('Failed to download model:', err);
  });
}
