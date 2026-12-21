// Classic worker: MediaPipe's WASM loader uses importScripts.
// Only small landmark arrays return to the UI. Camera pixels never leave this worker/device.
let face, hand;
self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      const { FilesetResolver, FaceLandmarker, HandLandmarker } = await import('../vendor/mediapipe/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(new URL('../vendor/mediapipe/wasm', self.location.href).href);
      const options = (model) => ({ baseOptions: { modelAssetPath: new URL('../vendor/mediapipe/models/' + model + '.task', self.location.href).href, delegate: 'CPU' }, runningMode: 'VIDEO' });
      face = await FaceLandmarker.createFromOptions(files, { ...options('face_landmarker'), numFaces: 1 });
      hand = await HandLandmarker.createFromOptions(files, { ...options('hand_landmarker'), numHands: 2 });
      self.postMessage({ type: 'ready' });
    } catch (error) { self.postMessage({ type: 'error', message: String(error.message || error) }); }
  } else if (data.type === 'frame') {
    try {
      const f = face.detectForVideo(data.bitmap, data.time).faceLandmarks[0];
      const h = data.hands ? hand.detectForVideo(data.bitmap, data.time).landmarks : [];
      self.postMessage({ type: 'result', face: f ? [f[234], f[454], f[10], f[152]] : null, hands: h, time: data.time });
    } catch (error) { self.postMessage({ type: 'error', message: String(error.message || error) }); }
    finally { data.bitmap.close(); }
  }
};
