// Classic worker: MediaPipe's WASM loader uses importScripts.
self.exports = {};
importScripts("vision.js");
const { FaceLandmarker, ImageSegmenter } = self.exports;
const files = {
  wasmLoaderPath: "/portrait/vision_wasm_internal.js",
  wasmBinaryPath: "/portrait/vision_wasm_internal.wasm",
};
self.onmessage = async ({ data: image }) => {
  try {
    const face = await FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/portrait/face.task" },
      numFaces: 1,
    });
    const [points] = face.detect(image).faceLandmarks;
    face.close();
    if (!points) return self.postMessage({ missing: true });
    const segment = await ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/portrait/selfie.tflite" },
      outputConfidenceMasks: true,
    });
    segment.segment(image, ({ confidenceMasks: masks }) => {
      const { width, height } = masks[0];
      const hair = masks[1].getAsFloat32Array(),
        skin = masks[3].getAsFloat32Array(),
        extra = masks[5].getAsFloat32Array();
      const alpha = new Uint8ClampedArray(width * height);
      // Interpolate the lower facial contour per column. Hair remains unconstrained.
      const jaw = [
        234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361,
        323, 454,
      ];
      const limit = new Float32Array(width);
      const pad = Math.max(1, (points[152].y - points[10].y) * height * 0.012);
      for (let j = 1; j < jaw.length; j++) {
        let a = points[jaw[j - 1]],
          b = points[jaw[j]];
        if (a.x > b.x) [a, b] = [b, a];
        const start = Math.max(0, Math.ceil(a.x * width)),
          end = Math.min(width, b.x * width);
        for (let x = start; x < end; x++) {
          const t = (x / width - a.x) / (b.x - a.x);
          limit[x] = Math.max(limit[x], height * (a.y + t * (b.y - a.y)) + pad);
        }
      }
      for (let i = 0; i < alpha.length; i++) {
        const y = Math.floor(i / width);
        const boundary = limit[i % width] || points[13].y * height;
        const upper = Math.min(1, Math.max(0, (boundary - y) / pad));
        const p = hair[i] + upper * (skin[i] + extra[i]);
        alpha[i] = (p - 0.22) * 470;
      }
      self.postMessage({ points, width, height, alpha }, [alpha.buffer]);
    });
    segment.close();
  } catch (e) {
    self.postMessage({ error: String(e) });
  } finally {
    image.close();
  }
};
