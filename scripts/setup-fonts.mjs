import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';

const FONTS_DIR = path.join(process.cwd(), 'public', 'fonts');

const FONT_FILES = [
  {
    name: 'Shabnam-Regular.woff2',
    url: 'https://raw.githubusercontent.com/rastikerdar/shabnam-font/master/dist/Shabnam.woff2',
  },
  {
    name: 'Shabnam-Medium.woff2',
    url: 'https://raw.githubusercontent.com/rastikerdar/shabnam-font/master/dist/Shabnam-Medium.woff2',
  },
  {
    name: 'Shabnam-Bold.woff2',
    url: 'https://raw.githubusercontent.com/rastikerdar/shabnam-font/master/dist/Shabnam-Bold.woff2',
  },
];

function downloadFile(url, dest, redirectDepth = 0) {
  return new Promise((resolve) => {
    if (redirectDepth > 5) {
      resolve(false);
      return;
    }

    const req = https.get(url, { timeout: 12000 }, (res) => {
      if (
        res.statusCode &&
        res.statusCode >= 300 &&
        res.statusCode < 400 &&
        res.headers.location
      ) {
        res.resume();
        resolve(downloadFile(res.headers.location, dest, redirectDepth + 1));
        return;
      }

      if (res.statusCode !== 200) {
        res.resume();
        resolve(false);
        return;
      }

      const tempPath = `${dest}.tmp`;
      const fileStream = fs.createWriteStream(tempPath);
      res.pipe(fileStream);

      fileStream.on('finish', () => {
        fileStream.close(() => {
          try {
            const stat = fs.statSync(tempPath);
            if (stat.size > 1000) {
              fs.renameSync(tempPath, dest);
              resolve(true);
            } else {
              fs.unlinkSync(tempPath);
              resolve(false);
            }
          } catch {
            resolve(false);
          }
        });
      });

      fileStream.on('error', () => {
        try {
          if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        } catch {
          // ignore cleanup errors
        }
        resolve(false);
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });

    req.on('error', () => {
      resolve(false);
    });
  });
}

async function main() {
  try {
    fs.mkdirSync(FONTS_DIR, { recursive: true });
    for (const font of FONT_FILES) {
      const target = path.join(FONTS_DIR, font.name);
      if (fs.existsSync(target) && fs.statSync(target).size > 1000) {
        continue;
      }
      const ok = await downloadFile(font.url, target);
      if (ok) {
        console.log(`[setup-fonts] Downloaded ${font.name}`);
      } else {
        console.warn(
          `[setup-fonts] Could not fetch ${font.name} (offline or unavailable); continuing build gracefully.`
        );
      }
    }
  } catch (err) {
    console.warn('[setup-fonts] Non-fatal error:', err instanceof Error ? err.message : err);
  }
}

main();
