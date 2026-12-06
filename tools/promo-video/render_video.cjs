const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright-core');
const ffmpegPath = require('ffmpeg-static');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const STAGE_PATH = path.join(__dirname, 'stage.html');
const BGM_PATH = path.join(__dirname, 'bgm.wav');
const OUT_MP4 = 'C:\\Users\\Administrator\\Downloads\\伊瑟利亚大陆3.9_宣传介绍片.mp4';
const KF_DIR = path.join(__dirname, 'keyframes');
fs.mkdirSync(KF_DIR, { recursive: true });

const FPS = 24;
const DURATION = 90;
const TOTAL_FRAMES = FPS * DURATION; // 2160 frames
const KEYFRAME_SECS = { 6: 'kf_act1.png', 20: 'kf_act2.png', 36: 'kf_act3.png', 54: 'kf_act4.png', 71: 'kf_act5.png', 84: 'kf_act6.png' };

async function main() {
  const t0 = Date.now();
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-web-security', '--disable-gpu-vsync']
  });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('file:///' + STAGE_PATH.replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.waitForTimeout(800);

  // Start ffmpeg reading MJPEG frames from stdin + WAV audio
  const ff = spawn(ffmpegPath, [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(FPS),
    '-i', 'pipe:0',
    '-i', BGM_PATH,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '20',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    OUT_MP4
  ], { stdio: ['pipe', 'inherit', 'pipe'] });

  let ffErr = '';
  ff.stderr.on('data', d => { ffErr += d.toString(); });

  const cdp = await ctx.newCDPSession(page);

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const sec = f / FPS;
    await page.evaluate((t) => window.renderAt(t), sec);

    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 92,
      fromSurface: true
    });
    const buf = Buffer.from(data, 'base64');

    const secInt = Math.round(sec);
    if (f === secInt * FPS && KEYFRAME_SECS[secInt]) {
      fs.writeFileSync(path.join(KF_DIR, KEYFRAME_SECS[secInt].replace('.png', '.jpg')), buf);
    }

    if (!ff.stdin.write(buf)) {
      await new Promise(res => ff.stdin.once('drain', res));
    }

    if (f % (FPS * 10) === 0 || f === TOTAL_FRAMES - 1) {
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`Rendered frame ${f + 1}/${TOTAL_FRAMES} (${sec.toFixed(1)}s / ${DURATION}s) - elapsed ${elapsed}s`);
    }
  }

  ff.stdin.end();
  const exitCode = await new Promise(res => ff.on('close', res));
  await browser.close();

  if (exitCode !== 0) {
    console.error('ffmpeg failed:', ffErr.slice(-1200));
    process.exit(1);
  }
  const st = fs.statSync(OUT_MP4);
  console.log(`SUCCESS! Output MP4: ${OUT_MP4} | ${(st.size / 1024 / 1024).toFixed(2)} MB | total ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main().catch(err => { console.error(err); process.exit(1); });
