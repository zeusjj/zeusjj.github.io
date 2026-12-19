const assets = new URL('./vendor/guild-ocr/', import.meta.url);
const maxPixels = 6_000_000;
const maxSide = 4096;

// Sharpen interpolated glyph edges only on high-contrast screenshots.
// Keep the original tones if a fixed threshold would erase faint text.
function sharpenText(ctx, width, height) {
  const pixels = ctx.getImageData(0, 0, width, height);
  const { data } = pixels;
  let lights = 0;
  let darks = 0;
  for (let i = 0; i < data.length; i += 4) {
    const gray = (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) >> 8;
    if (gray < 64) darks++;
    if (gray > 192) lights++;
    data[i] = data[i + 1] = data[i + 2] = gray < 120 ? 0 : 255;
  }
  if (Math.min(lights, darks) > width * height * 0.01 &&
      (lights + darks) > width * height * 0.9) {
    ctx.putImageData(pixels, 0, 0);
  }
}

async function prepareImage(file) {
  if (!(file instanceof File) || file.size > 25_000_000) {
    throw new Error('25MB 이하의 이미지 파일을 선택해 주세요.');
  }
  const image = await createImageBitmap(file);
  try {
    const { width, height } = image;
    const longest = Math.max(width, height);
    const scale = Math.min(
      3, Math.max(1, 2000 / longest),
      maxSide / longest, Math.sqrt(maxPixels / (width * height)),
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(width * scale));
    canvas.height = Math.max(1, Math.floor(height * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (scale > 1) sharpenText(ctx, canvas.width, canvas.height);
    return canvas;
  } finally {
    image.close();
  }
}

async function startWorker(logger, language) {
  const { default: ocr } = await import('./vendor/guild-ocr/tesseract.esm.min.js');
  // v6 reports some language initialization failures only via errorHandler.
  return new Promise((resolve, reject) => {
    ocr.createWorker(language, ocr.OEM.LSTM_ONLY, {
      workerPath: new URL('worker.min.js', assets).href,
      workerBlobURL: false,
      corePath: new URL('tesseract-core-lstm.wasm.js', assets).href,
      langPath: assets.href,
      cacheMethod: 'none',
      logger,
      errorHandler: error => reject(new Error(String(error))),
    }).then(resolve, reject);
  });
}

/** @param {File[]} files @param {(fraction: number) => void} [onProgress] */
export async function recognizeGuildImages(files, onProgress, koreanOnly=false) {
  const batch = Array.from(files);
  const texts = [];
  let last = -1;
  function report(value) {
    if (value > last && value <= 1) {
      last = value;
      onProgress?.(value);
    }
  }
  report(0);
  let worker;
  try {
    for (const file of batch) {
      const canvas = await prepareImage(file);
      try {
        worker ??= await startWorker(({ status, progress }) => {
          if (status === 'recognizing text' && progress < 1) {
            report((texts.length + progress) / batch.length);
          }
        }, koreanOnly?'kor':'kor+eng');
        const { data } = await worker.recognize(canvas);
        texts.push(data.text.trim());
        report(texts.length / batch.length);
      } finally {
        canvas.width = canvas.height = 0;
      }
    }
    report(1);
    return texts.join('\n');
  } finally {
    await worker?.terminate();
  }
}
