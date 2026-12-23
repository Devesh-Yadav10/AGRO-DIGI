(function () {
  'use strict';

  const uploadArea = document.getElementById('cropUploadArea');
  if (!uploadArea || window.__freeCropDiagnoser) return;
  window.__freeCropDiagnoser = true;

  const SIZE = 224;
  const MODEL_ROOT = '/models/tomato';
  const fileInput = document.getElementById('cropFileInput');
  const preview = document.getElementById('uploadPreview');
  const placeholder = document.getElementById('uploadPlaceholder');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const changeBtn = document.getElementById('changePhotoBtn');
  const loading = document.getElementById('diagnosisLoading');
  const results = document.getElementById('diagnosisResults');
  const progressBar = document.getElementById('progressBar');
  let currentFile = null;
  let modelPromise = null;

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>'"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch];
    });
  }

  function setProgress(value) {
    if (progressBar) progressBar.style.width = value + '%';
  }

  function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Sirf JPG, PNG ya camera image upload karein.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('File bohat bari hai. Maximum 5 MB.', 'error');
      return;
    }
    currentFile = file;
    const reader = new FileReader();
    reader.onload = function (event) {
      document.getElementById('previewImg').src = event.target.result;
      placeholder.style.display = 'none';
      preview.style.display = 'block';
      results.style.display = 'none';
      loading.style.display = 'none';
    };
    reader.readAsDataURL(file);
  }

  uploadArea.addEventListener('dragover', function (event) {
    event.preventDefault();
    uploadArea.style.borderColor = '#1a6b2a';
  });
  uploadArea.addEventListener('dragleave', function () { uploadArea.style.borderColor = '#ccc'; });
  uploadArea.addEventListener('drop', function (event) {
    event.preventDefault();
    uploadArea.style.borderColor = '#ccc';
    handleFile(event.dataTransfer.files[0]);
  });
  uploadArea.addEventListener('click', function (event) {
    if (event.target === uploadArea || event.target.closest('#uploadPlaceholder')) fileInput.click();
  });
  fileInput.addEventListener('change', function () { handleFile(fileInput.files[0]); });
  if (changeBtn) changeBtn.addEventListener('click', function () { fileInput.value = ''; fileInput.click(); });
  if (analyzeBtn) analyzeBtn.addEventListener('click', function () { if (currentFile) diagnose(currentFile); });

  async function loadModel() {
    if (modelPromise) return modelPromise;
    modelPromise = (async function () {
      if (!window.ort) throw new Error('Diagnosis engine load nahi hua. Internet check karke refresh karein.');
      window.ort.env.wasm.numThreads = 1;
      const data = await Promise.all([
        fetch(MODEL_ROOT + '/classes.json').then(checkResponse).then(function (r) { return r.json(); }),
        fetch(MODEL_ROOT + '/rules.json').then(checkResponse).then(function (r) { return r.json(); }),
        window.ort.InferenceSession.create(MODEL_ROOT + '/model.onnx', { executionProviders: ['wasm'] })
      ]);
      return { classes: data[0], rules: data[1], session: data[2] };
    })();
    try { return await modelPromise; } catch (error) { modelPromise = null; throw error; }
  }

  function checkResponse(response) {
    if (!response.ok) throw new Error('Diagnosis model file load nahi hui.');
    return response;
  }

  function imagePixels(image) {
    const maxSide = 2048;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, width, height);
    const source = context.getImageData(0, 0, width, height).data;
    const output = new Float32Array(SIZE * SIZE * 3);
    const sx = width / SIZE, sy = height / SIZE;
    for (let oy = 0, outIndex = 0; oy < SIZE; oy++) {
      const fy = Math.max(0, (oy + 0.5) * sy - 0.5), y0 = Math.min(height - 1, Math.floor(fy));
      const y1 = Math.min(height - 1, y0 + 1), dy = fy - y0;
      for (let ox = 0; ox < SIZE; ox++) {
        const fx = Math.max(0, (ox + 0.5) * sx - 0.5), x0 = Math.min(width - 1, Math.floor(fx));
        const x1 = Math.min(width - 1, x0 + 1), dx = fx - x0;
        const a = (y0 * width + x0) * 4, b = (y0 * width + x1) * 4;
        const c = (y1 * width + x0) * 4, d = (y1 * width + x1) * 4;
        for (let channel = 0; channel < 3; channel++) {
          const top = source[a + channel] + (source[b + channel] - source[a + channel]) * dx;
          const bottom = source[c + channel] + (source[d + channel] - source[c + channel]) * dx;
          output[outIndex++] = top + (bottom - top) * dy;
        }
      }
    }
    return output;
  }

  function leafSimilarity(pooled, rules) {
    let norm = 0;
    for (const value of pooled) norm += value * value;
    norm = Math.sqrt(norm) + 1e-8;
    let best = -1;
    for (const centroid of rules.centroids) {
      let dot = 0;
      for (let i = 0; i < centroid.length; i++) dot += centroid[i] * pooled[i];
      best = Math.max(best, dot / norm);
    }
    return best;
  }

  function verdict(probabilities, pooled, rules) {
    if (leafSimilarity(pooled, rules) < rules.min_similarity) return { status: 'not_leaf' };
    const order = probabilities.map(function (p, i) { return [p, i]; }).sort(function (a, b) { return b[0] - a[0]; });
    if (order[0][1] === rules.healthy_index && order[0][0] < rules.healthy_min_prob) {
      return { status: 'not_healthy', index: order[1][1], confidence: order[1][0], healthyConfidence: order[0][0] };
    }
    if (order[0][0] < rules.unsure_below) return { status: 'unsure', index: order[0][1], confidence: order[0][0] };
    return { status: 'ok', index: order[0][1], confidence: order[0][0] };
  }

  async function diagnose(file) {
    placeholder.style.display = 'none'; preview.style.display = 'none';
    loading.style.display = 'block'; results.style.display = 'none'; setProgress(10);
    try {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image(); image.src = objectUrl;
      try { await image.decode(); } finally { URL.revokeObjectURL(objectUrl); }
      setProgress(30);
      const model = await loadModel();
      setProgress(70);
      const pixels = imagePixels(image);
      const output = await model.session.run({
        [model.session.inputNames[0]]: new window.ort.Tensor('float32', pixels, [1, SIZE, SIZE, 3])
      });
      const probabilities = Array.from(output.probs.data);
      const decision = verdict(probabilities, output.pooled.data, model.rules);
      setProgress(100);
      renderResult(decision, probabilities, model.classes, model.rules);
      loading.style.display = 'none'; results.style.display = 'block';
      results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      console.error('Local diagnosis error:', error);
      loading.style.display = 'none'; placeholder.style.display = 'block';
      showToast(error.message || 'Diagnosis nahi ho saki. Dobara try karein.', 'error');
    }
  }

  function renderResult(decision, probabilities, classes, rules) {
    const retry = '<div style="text-align:center;margin-top:16px"><button id="diagnoseAgainBtn" style="padding:12px 28px;background:#1a6b2a;color:#fff;border:0;border-radius:10px;font-weight:700;cursor:pointer">Diagnose Another Photo</button></div>';
    if (decision.status === 'not_leaf') {
      results.innerHTML = '<div style="padding:24px"><h3 style="color:#b45309">Diagnosis inconclusive</h3><p style="line-height:1.7">Yeh photo saaf single tomato leaf jaisi nahi lag rahi. Model koi disease guess nahi karega. Ek tomato leaf ko plain background par, achhi roshni mein, frame ke zyada hissay mein rakh kar photo lein.</p><div style="margin-top:16px;padding:12px;background:#fff3cd;border-left:4px solid #ff9800;border-radius:8px">Photo device se bahar upload nahi hui.</div>' + retry + '</div>';
      bindRetry(); return;
    }
    const item = classes[decision.index];
    const confidence = Math.round(decision.confidence * 100);
    const healthy = decision.index === rules.healthy_index && decision.status === 'ok';
    const uncertain = decision.status === 'unsure' || decision.status === 'not_healthy';
    const heading = healthy ? 'Tomato leaf appears healthy' : uncertain ? 'Diagnosis inconclusive — possible ' + item.name : 'Possible ' + item.name;
    const warning = decision.status === 'not_healthy'
      ? 'Model healthy ki taraf lean karta hai, lekin safe healthy threshold poora nahi hua. Neeche wali disease sirf second-check hai.'
      : decision.status === 'unsure' ? 'Confidence safe threshold se kam hai. Isay diagnosis ya spray instruction na samjhein.' : 'AI result ko leaf ke symptoms aur local agriculture expert se confirm karein.';
    const topThree = probabilities.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 3)
      .map(function (x) { return '<li>' + escapeHtml(classes[x.i].name) + ': ' + (x.p * 100).toFixed(1) + '%</li>'; }).join('');
    results.innerHTML = '<div style="padding:24px"><div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap"><div><h3 style="font-size:1.35rem;color:#1c2b1e">' + escapeHtml(heading) + '</h3><p style="color:#5a7a5e">Tomato-only local AI model</p></div><div style="font-size:2rem;font-weight:900;color:' + (uncertain ? '#b45309' : '#1a6b2a') + '">' + confidence + '%</div></div>' +
      '<div style="margin-top:16px;padding:12px;background:' + (uncertain ? '#fff3cd' : '#e8f5e9') + ';border-left:4px solid ' + (uncertain ? '#ff9800' : '#1a6b2a') + ';border-radius:8px">' + escapeHtml(warning) + '</div>' +
      '<div style="margin-top:16px"><h4>Top model results</h4><ol style="line-height:1.8">' + topThree + '</ol></div>' +
      (!healthy ? '<div style="margin-top:16px"><h4>Cause</h4><p>' + escapeHtml(item.cause) + '</p><h4 style="margin-top:12px">Symptoms to check</h4><p>' + escapeHtml(item.symptoms) + '</p><h4 style="margin-top:12px">Prevention / next step</h4><p>' + escapeHtml(item.prevention) + '</p></div>' : '') +
      '<div style="margin-top:20px;padding:12px;background:#e3f2fd;border-left:4px solid #1565c0;border-radius:8px;font-size:.83rem">100% free on-device inference: image browser ke andar process hui. Model sirf tomato leaf ki 10 classes support karta hai; medicine dose prescribe nahi karta.</div>' + retry + '</div>';
    bindRetry();
    showToast(uncertain ? 'Result inconclusive — clear photo ya expert check karein.' : 'Local AI analysis complete.', uncertain ? 'error' : 'success');
  }

  function bindRetry() {
    document.getElementById('diagnoseAgainBtn').addEventListener('click', function () {
      results.style.display = 'none'; preview.style.display = 'none'; placeholder.style.display = 'block';
      fileInput.value = ''; currentFile = null;
    });
  }
})();
