const fs = require('fs');
const path = require('path');
const os = require('os');
const puppeteer = require('puppeteer');
const sharp = require('sharp');
const archiver = require('archiver');

async function generateThumbsAndZips(MAIN_FOLDER, log = console.log) {
  const ZIP_OUTPUT_FOLDER = path.join(path.dirname(MAIN_FOLDER), 'zips');
  const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new'
});

  const page = await browser.newPage();

  await page.setUserAgent(
    "Mozilla/5.0 (iPad; CPU OS 13_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1 Mobile/15E148 Safari/604.1"
  );

  if (!fs.existsSync(ZIP_OUTPUT_FOLDER)) {
    fs.mkdirSync(ZIP_OUTPUT_FOLDER);
  }

  const subfolders = fs.readdirSync(MAIN_FOLDER).filter(file => {
    const fullPath = path.join(MAIN_FOLDER, file);
    return fs.statSync(fullPath).isDirectory();
  });

  log(`✅ Starting with ${subfolders.length} folders...`);

  for (const folder of subfolders) {
    const subfolderPath = path.join(MAIN_FOLDER, folder);
    const indexPath = path.join(subfolderPath, 'index.html');

    if (!fs.existsSync(indexPath)) {
      log(`⚠️ Skipped ${folder} — no index.html`);
      continue;
    }

    const fileUrl = `file://${indexPath}`;
    const tempScreenshot = path.join(os.tmpdir(), 'temp.png');
    const thumbPath = path.join(subfolderPath, 'thumb.png');
    const zipPath = path.join(ZIP_OUTPUT_FOLDER, `${folder}.zip`);

    try {
      const isVertical = folder.toLowerCase().includes('vertical');

      await page.setViewport({
        width: isVertical ? 768 : 1024,
        height: isVertical ? 1024 : 768,
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        isLandscape: !isVertical,
      });

      await page.goto(fileUrl, { waitUntil: 'networkidle2', timeout: 0 });

      await page.evaluate(() => {
        document.body.style.background = 'white';
        window.scrollTo(0, 0);
      });

      await new Promise(resolve => setTimeout(resolve, 1500));

      const bodyHandle = await page.$('body');
      const boundingBox = await bodyHandle.boundingBox();

      await page.screenshot({
        path: tempScreenshot,
        clip: {
          x: boundingBox.x,
          y: boundingBox.y,
          width: Math.min(boundingBox.width, isVertical ? 768 : 1024),
          height: Math.min(boundingBox.height, isVertical ? 1024 : 768)
        }
      });

      await bodyHandle.dispose();

      await sharp(tempScreenshot)
        .resize(isVertical ? 768 : 1024, isVertical ? 1024 : 768, {
          fit: 'contain',
          background: 'white'
        })
        .toFile(thumbPath);

      try {
        fs.unlinkSync(tempScreenshot);
      } catch (err) {
        console.warn(`⚠️ Could not delete temp file: ${err.message}`);
      }

      log(`✅ Thumb created: ${thumbPath}`);

      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        log(`📦 Zipped to: ${zipPath} (${archive.pointer()} bytes)`);
      });

      archive.on('error', err => { throw err; });
      archive.pipe(output);

      const files = fs.readdirSync(subfolderPath);
      for (const file of files) {
        const full = path.join(subfolderPath, file);
        const stat = fs.statSync(full);
        if (stat.isFile()) {
          archive.file(full, { name: file });
        } else if (stat.isDirectory()) {
          archive.directory(full, file);
        }
      }

      await archive.finalize();

    } catch (err) {
      log(`❌ Error in ${folder}: ${err.message}`);
    }
  }

  log('🎉 ALL_DONE');
  await browser.close();
}

module.exports = generateThumbsAndZips;
