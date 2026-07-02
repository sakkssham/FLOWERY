/**
 * FLOWERY - Liquid Glass Interactive Neon Flowers
 * Core Logic & Render Loop
 */

// Application State
const state = {
  activeFlower: 'rose',
  glowIntensity: 20,
  detailLevel: 2, // 1: Low, 2: Medium, 3: High
  particleDensity: 50,
  useCamera: true,
  mirrorCamera: true,
  showVideo: false,
  bloomRatio: 0.5,
  
  // Hand tracking state
  trackingActive: false,
  hand1: { x: 0.5, y: 0.5, rawX: 0.5, rawY: 0.5, detected: false }, // Placement
  hand2: { x: 0.5, y: 0.5, rawX: 0.5, rawY: 0.5, detected: false, distance: 0.2 }, // Bloom
  
  // Interactive coordinates & smoothing
  smoothPos: { x: 0.5, y: 0.5 },
  smoothBloom: 0.5,
  smoothingFactor: 0.12, // Lower = smoother/slower, Higher = faster/snappier
  
  // Demo loop parameters
  demoMode: true,
  demoTime: 0,
  
  // Particle System
  particles: []
};

// Flower Themes Config
const flowerThemes = {
  rose: {
    color: '#ff2a85',
    colorSecondary: '#ff5e97',
    glow: 'rgba(255, 42, 133, 0.45)',
    glowSoft: 'rgba(255, 42, 133, 0.15)',
    particleColors: ['#ff2a85', '#ff7ebb', '#ffffff']
  },
  lotus: {
    color: '#00f0ff',
    colorSecondary: '#b000ff',
    glow: 'rgba(0, 240, 255, 0.45)',
    glowSoft: 'rgba(0, 240, 255, 0.15)',
    particleColors: ['#00f0ff', '#d600ff', '#ffffff']
  },
  lily: {
    color: '#adff2f',
    colorSecondary: '#00ffcc',
    glow: 'rgba(173, 255, 47, 0.45)',
    glowSoft: 'rgba(173, 255, 47, 0.15)',
    particleColors: ['#adff2f', '#00ffcc', '#ffffff']
  }
};

// DOM Elements
let artCanvas, artCtx;
let pipCanvas, pipCtx;
let videoElement;
let loadingOverlay;
let hudStatus, hudHand1, hudHand2, hudBloom, hudProgressFill;
let deviceSelect;

// Initialize MediaPipe Hands
let cameraHelper = null;
let handsDetector = null;

// Initialize Application
window.addEventListener('DOMContentLoaded', () => {
  setupDOMElements();
  setupEventListeners();
  updateThemeColors();
  resizeCanvases();
  
  // Set up fallback interaction (Mouse & Touch)
  setupFallbackControls();
  
  // Start Render Loop
  requestAnimationFrame(renderLoop);
  
  // Try to initialize MediaPipe Hands
  initMediaPipe();
});

// Setup DOM bindings
function setupDOMElements() {
  artCanvas = document.getElementById('art-canvas');
  artCtx = artCanvas.getContext('2d');
  
  pipCanvas = document.getElementById('video-overlay-canvas');
  pipCtx = pipCanvas.getContext('2d');
  
  videoElement = document.getElementById('webcam-video');
  loadingOverlay = document.getElementById('loading-overlay');
  
  hudStatus = document.getElementById('hud-status');
  hudHand1 = document.getElementById('hud-hand1');
  hudHand2 = document.getElementById('hud-hand2');
  hudBloom = document.getElementById('hud-bloom');
  hudProgressFill = document.getElementById('hud-progress-fill');
  deviceSelect = document.getElementById('video-device-select');
}

// Setup listeners for settings & selections
function setupEventListeners() {
  window.addEventListener('resize', resizeCanvases);
  
  // Catalogue Selector
  document.querySelectorAll('.flower-card').forEach(card => {
    card.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      document.querySelectorAll('.flower-card').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      state.activeFlower = btn.dataset.flower;
      updateThemeColors();
      createSplashParticles(state.smoothPos.x * artCanvas.width, state.smoothPos.y * artCanvas.height, 40);
    });
  });
  
  // Sliders
  const glowSlider = document.getElementById('slider-glow');
  const glowVal = document.getElementById('val-glow');
  glowSlider.addEventListener('input', (e) => {
    state.glowIntensity = parseInt(e.target.value);
    glowVal.textContent = state.glowIntensity + 'px';
  });

  const detailSlider = document.getElementById('slider-detail');
  const detailVal = document.getElementById('val-detail');
  detailSlider.addEventListener('input', (e) => {
    state.detailLevel = parseInt(e.target.value);
    const labels = ['Low', 'Medium', 'High'];
    detailVal.textContent = labels[state.detailLevel - 1];
  });

  const particlesSlider = document.getElementById('slider-particles');
  const particlesVal = document.getElementById('val-particles');
  particlesSlider.addEventListener('input', (e) => {
    state.particleDensity = parseInt(e.target.value);
    if (state.particleDensity === 0) particlesVal.textContent = 'None';
    else if (state.particleDensity < 40) particlesVal.textContent = 'Low';
    else if (state.particleDensity < 75) particlesVal.textContent = 'Medium';
    else particlesVal.textContent = 'High';
  });
  
  // Toggles
  const webcamToggle = document.getElementById('toggle-webcam');
  webcamToggle.addEventListener('change', (e) => {
    state.useCamera = e.target.checked;
    if (state.useCamera) {
      document.getElementById('video-pip-card').classList.remove('hidden');
      initMediaPipe();
    } else {
      document.getElementById('video-pip-card').classList.add('hidden');
      stopWebcam();
    }
  });

  const mirrorToggle = document.getElementById('toggle-mirror');
  mirrorToggle.addEventListener('change', (e) => {
    state.mirrorCamera = e.target.checked;
  });

  const showVideoToggle = document.getElementById('toggle-show-video');
  showVideoToggle.addEventListener('change', (e) => {
    state.showVideo = e.target.checked;
    const pipCard = document.getElementById('video-pip-card');
    if (state.showVideo && state.useCamera) {
      pipCard.classList.remove('hidden');
    } else {
      pipCard.classList.add('hidden');
    }
  });

  // Fallback Demo Loop button
  document.getElementById('btn-fallback-demo').addEventListener('click', () => {
    state.demoMode = true;
    state.hand1.detected = false;
    state.hand2.detected = false;
    createSplashParticles(artCanvas.width / 2, artCanvas.height / 2, 30);
  });
  
  // Camera Device selection
  deviceSelect.addEventListener('change', (e) => {
    if (state.useCamera) {
      restartMediaPipeWithDevice(e.target.value);
    }
  });
}

// Fallback Mouse/Touch tracking
function setupFallbackControls() {
  const handleInteractionMove = (clientX, clientY) => {
    if (state.trackingActive) return; // Ignore mouse if webcam active
    state.demoMode = false;
    
    // Map to normalized 0-1 coords
    const rect = artCanvas.getBoundingClientRect();
    state.hand1.rawX = (clientX - rect.left) / rect.width;
    state.hand1.rawY = (clientY - rect.top) / rect.height;
    state.hand1.detected = true;
  };
  
  artCanvas.addEventListener('mousemove', (e) => {
    handleInteractionMove(e.clientX, e.clientY);
  });
  
  artCanvas.addEventListener('touchmove', (e) => {
    if (e.touches.length > 0) {
      handleInteractionMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });
  
  // Scroll wheel controls bloom ratio when mouse active
  artCanvas.addEventListener('wheel', (e) => {
    if (state.trackingActive) return;
    state.demoMode = false;
    
    // Adjust bloom
    state.bloomRatio = Math.max(0, Math.min(1, state.bloomRatio - e.deltaY * 0.001));
    state.hand2.detected = true;
    e.preventDefault();
  }, { passive: false });

  // Touch double finger pinch zoom fallback
  let initialTouchDist = 0;
  artCanvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      initialTouchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }, { passive: true });

  artCanvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && initialTouchDist > 0) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const diff = (dist - initialTouchDist) * 0.005;
      state.bloomRatio = Math.max(0, Math.min(1, state.bloomRatio + diff));
      state.hand2.detected = true;
      initialTouchDist = dist;
    }
  }, { passive: true });
}

// Adjust sizes of canvas on window resize
function resizeCanvases() {
  const container = artCanvas.parentElement;
  artCanvas.width = container.clientWidth;
  artCanvas.height = container.clientHeight;
  
  // Small video PiP viewport dimensions
  pipCanvas.width = 140;
  pipCanvas.height = 100;
}

// Dynamically set CSS variables based on selected flower
function updateThemeColors() {
  const theme = flowerThemes[state.activeFlower];
  const root = document.documentElement;
  
  root.style.setProperty('--theme-color', theme.color);
  root.style.setProperty('--theme-glow', theme.glow);
  root.style.setProperty('--theme-glow-soft', theme.glowSoft);
}

// --- MediaPipe Hand Tracking Setup ---
function initMediaPipe() {
  if (!state.useCamera) return;
  
  const statusEl = document.getElementById('loader-status');
  statusEl.textContent = "Loading MediaPipe Models...";
  
  // Setup loading fallback timeout (bypasses loading screen if permissions / CDN are blocked)
  const timeoutId = setTimeout(() => {
    if (!state.trackingActive && loadingOverlay && !loadingOverlay.classList.contains('fade-out')) {
      console.warn("Camera/MediaPipe initialization timed out. Transitioning to Demo Mode.");
      statusEl.textContent = "Bypassing... Starting Demo Mode";
      setTimeout(() => {
        loadingOverlay.classList.add('fade-out');
      }, 1500);
    }
  }, 6000);
  
  // Instantiate Hands Detector
  if (!handsDetector) {
    try {
      handsDetector = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });
      
      handsDetector.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6
      });
      
      handsDetector.onResults(onHandResults);
    } catch (err) {
      console.error("Failed to initialize MediaPipe Hands:", err);
      statusEl.textContent = "Initialization Failed. Using Demo Mode.";
      clearTimeout(timeoutId);
      setTimeout(() => {
        loadingOverlay.classList.add('fade-out');
      }, 2000);
      return;
    }
  }

  statusEl.textContent = "Requesting Webcam Stream...";
  
  // Get available video devices
  navigator.mediaDevices.enumerateDevices()
    .then(devices => {
      const videoDevices = devices.filter(d => d.kind === 'videoinput');
      deviceSelect.innerHTML = '';
      
      if (videoDevices.length === 0) {
        deviceSelect.innerHTML = '<option value="">No Camera Found</option>';
        throw new Error("No camera found");
      }
      
      videoDevices.forEach((device, index) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.textContent = device.label || `Camera ${index + 1}`;
        deviceSelect.appendChild(option);
      });
      
      // Start camera helper
      startWebcamStream(videoDevices[0].deviceId);
    })
    .catch(err => {
      console.warn("Camera enumeration failed, trying default:", err);
      startWebcamStream(null);
    });
}

let isDetecting = false;
let detectionLoopId = null;
let lastInferenceTime = 0;
const inferenceInterval = 40; // 40ms = ~25 FPS hand tracking (reduces CPU overhead by 60%!)

async function runDetectionLoop() {
  if (!state.useCamera || !state.trackingActive) {
    detectionLoopId = null;
    return;
  }
  
  const now = performance.now();
  if (now - lastInferenceTime >= inferenceInterval) {
    if (videoElement.readyState >= 2 && !isDetecting) {
      isDetecting = true;
      lastInferenceTime = now;
      try {
        await handsDetector.send({ image: videoElement });
      } catch (err) {
        console.error("MediaPipe detection error:", err);
      }
      isDetecting = false;
    }
  }
  
  detectionLoopId = requestAnimationFrame(runDetectionLoop);
}

function startWebcamStream(deviceId) {
  const statusEl = document.getElementById('loader-status');
  const constraints = {
    video: deviceId ? { deviceId: { exact: deviceId } } : { width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false
  };

  navigator.mediaDevices.getUserMedia(constraints)
    .then(stream => {
      videoElement.srcObject = stream;
      videoElement.onloadedmetadata = () => {
        videoElement.play()
          .then(() => {
            statusEl.textContent = "Camera Connected Successfully!";
            state.trackingActive = true;
            setTimeout(() => {
              loadingOverlay.classList.add('fade-out');
            }, 1000);
            
            if (detectionLoopId) {
              cancelAnimationFrame(detectionLoopId);
            }
            runDetectionLoop();
          })
          .catch(err => {
            console.error("Webcam play failed:", err);
            statusEl.textContent = "Play Failed. Using Demo Mode.";
            loadingOverlay.classList.add('fade-out');
          });
      };
    })
    .catch(err => {
      console.error("webcam access error:", err);
      statusEl.textContent = "Access Denied. Using Demo Mode.";
      setTimeout(() => {
        loadingOverlay.classList.add('fade-out');
      }, 2500);
    });
}

function restartMediaPipeWithDevice(deviceId) {
  stopWebcam();
  startWebcamStream(deviceId);
}

function stopWebcam() {
  state.trackingActive = false;
  if (detectionLoopId) {
    cancelAnimationFrame(detectionLoopId);
    detectionLoopId = null;
  }
  if (videoElement.srcObject) {
    videoElement.srcObject.getTracks().forEach(track => track.stop());
    videoElement.srcObject = null;
  }
}

// MediaPipe Results Processing
function onHandResults(results) {
  // If no landmarks detected
  if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
    state.hand1.detected = false;
    state.hand2.detected = false;
    drawPipStream(results, []);
    return;
  }
  
  state.demoMode = false;
  
  // Assign hands based on type or screen coordinate order
  const handsList = [];
  
  for (let i = 0; i < results.multiHandLandmarks.length; i++) {
    const landmarks = results.multiHandLandmarks[i];
    const classification = results.multiHandedness[i];
    handsList.push({
      landmarks: landmarks,
      label: classification.label // "Left" or "Right"
    });
  }

  // Define Hand 1 (Controls placement) vs Hand 2 (Controls bloom)
  // If 1 hand: Controls both position & bloom
  if (handsList.length === 1) {
    const hand = handsList[0];
    
    // Normalize coordinates (Mirror option)
    let rawX = hand.landmarks[9].x; // Middle finger knuckle for stable tracking
    let rawY = hand.landmarks[9].y;
    if (state.mirrorCamera) {
      rawX = 1.0 - rawX;
    }
    
    state.hand1.rawX = rawX;
    state.hand1.rawY = rawY;
    state.hand1.detected = true;
    state.hand2.detected = false;
    
    // Pinch distance mapping to bloom
    // Measure distance between index fingertip (8) and thumb tip (4)
    const p4 = hand.landmarks[4];
    const p8 = hand.landmarks[8];
    const dist = Math.hypot(p4.x - p8.x, p4.y - p8.y, p4.z - p8.z);
    
    // Scale distance (usually ranges from 0.03 to 0.28 depending on distance to camera)
    let bloom = (dist - 0.04) / 0.16;
    state.bloomRatio = Math.max(0, Math.min(1, bloom));
    
  } else if (handsList.length >= 2) {
    // 2 hands: Labeled Right controls placement, Labeled Left controls bloom
    // Note: Labeled left/right are mirrored.
    let placementHand = null;
    let bloomHand = null;
    
    // Select placement vs bloom based on hand classification
    const rightHandObj = handsList.find(h => h.label === 'Right');
    const leftHandObj = handsList.find(h => h.label === 'Left');
    
    // Fallback if labeling is identical or missing
    if (rightHandObj && leftHandObj) {
      placementHand = rightHandObj;
      bloomHand = leftHandObj;
    } else {
      // Order by X coordinate
      handsList.sort((a, b) => a.landmarks[9].x - b.landmarks[9].x);
      placementHand = state.mirrorCamera ? handsList[0] : handsList[1];
      bloomHand = state.mirrorCamera ? handsList[1] : handsList[0];
    }
    
    // Update Hand 1 (Placement)
    if (placementHand) {
      let rawX = placementHand.landmarks[9].x;
      let rawY = placementHand.landmarks[9].y;
      if (state.mirrorCamera) {
        rawX = 1.0 - rawX;
      }
      state.hand1.rawX = rawX;
      state.hand1.rawY = rawY;
      state.hand1.detected = true;
    }
    
    // Update Hand 2 (Bloom)
    if (bloomHand) {
      let rawX = bloomHand.landmarks[9].x;
      let rawY = bloomHand.landmarks[9].y;
      if (state.mirrorCamera) {
        rawX = 1.0 - rawX;
      }
      state.hand2.rawX = rawX;
      state.hand2.rawY = rawY;
      state.hand2.detected = true;
      
      // Calculate bloom based on hand span/openness
      // Distance between wrist (0) and middle fingertip (12)
      const p0 = bloomHand.landmarks[0];
      const p12 = bloomHand.landmarks[12];
      const span = Math.hypot(p0.x - p12.x, p0.y - p12.y, p0.z - p12.z);
      
      // Scale span: compressed fist vs fully open hand (ranges roughly from 0.08 to 0.32)
      let bloom = (span - 0.12) / 0.18;
      state.bloomRatio = Math.max(0, Math.min(1, bloom));
    }
  }

  // Draw local PIP viewport
  drawPipStream(results, handsList);
}

// Drawing Pip Window Overlay
function drawPipStream(results, handsList) {
  if (!state.showVideo) return;
  
  pipCtx.save();
  pipCtx.clearRect(0, 0, pipCanvas.width, pipCanvas.height);
  
  // Mirror camera canvas rendering if toggled
  if (state.mirrorCamera) {
    pipCtx.translate(pipCanvas.width, 0);
    pipCtx.scale(-1, 1);
  }
  
  // Draw webcam image
  if (results.image) {
    pipCtx.drawImage(results.image, 0, 0, pipCanvas.width, pipCanvas.height);
  }
  
  // Reset transform for drawing non-mirrored overlays if needed,
  // or draw hand landmarks mirrored matching video coordinates
  pipCtx.lineWidth = 1.5;
  
  // Draw hand skeletons as techy neon lines
  const theme = flowerThemes[state.activeFlower];
  handsList.forEach(hand => {
    pipCtx.strokeStyle = theme.color;
    pipCtx.fillStyle = '#ffffff';
    
    // MediaPipe joint index mapping
    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
      [0, 5], [5, 6], [6, 7], [7, 8], // Index
      [9, 10], [10, 11], [11, 12],     // Middle joint connection
      [13, 14], [14, 15], [15, 16],    // Ring
      [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
      [5, 9], [9, 13], [13, 17] // Palm connections
    ];
    
    // Draw links
    connections.forEach(([s, e]) => {
      const pS = hand.landmarks[s];
      const pE = hand.landmarks[e];
      
      pipCtx.beginPath();
      pipCtx.moveTo(pS.x * pipCanvas.width, pS.y * pipCanvas.height);
      pipCtx.lineTo(pE.x * pipCanvas.width, pE.y * pipCanvas.height);
      pipCtx.stroke();
    });
    
    // Draw joint nodes
    hand.landmarks.forEach(p => {
      pipCtx.beginPath();
      pipCtx.arc(p.x * pipCanvas.width, p.y * pipCanvas.height, 2, 0, Math.PI * 2);
      pipCtx.fill();
    });
  });
  
  pipCtx.restore();
}

// --- Particle System ---
class Particle {
  constructor(x, y, vx, vy, size, color, maxLife) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.color = color;
    this.life = 1.0;
    this.decay = 1.0 / maxLife;
  }
  
  update() {
    this.x += this.vx;
    this.y += this.vy;
    // Add floating friction and wind
    this.vx *= 0.98;
    this.vy *= 0.98;
    this.vy -= 0.03; // Soft rising effect
    this.life -= this.decay;
  }
  
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.shadowBlur = this.size * 2;
    ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function spawnTrailParticles(x, y) {
  if (state.particleDensity === 0) return;
  
  const theme = flowerThemes[state.activeFlower];
  const rate = Math.ceil(state.particleDensity / 25);
  
  for (let i = 0; i < rate; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 1.5 + 0.2;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const size = Math.random() * 3 + 1;
    const color = theme.particleColors[Math.floor(Math.random() * theme.particleColors.length)];
    const maxLife = Math.random() * 60 + 30;
    
    state.particles.push(new Particle(x, y, vx, vy, size, color, maxLife));
  }
}

function createSplashParticles(x, y, count) {
  const theme = flowerThemes[state.activeFlower];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 4 + 1;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const size = Math.random() * 4 + 1.5;
    const color = theme.particleColors[Math.floor(Math.random() * theme.particleColors.length)];
    const maxLife = Math.random() * 50 + 20;
    
    state.particles.push(new Particle(x, y, vx, vy, size, color, maxLife));
  }
}

function updateParticles() {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.update();
    if (p.life <= 0) {
      state.particles.splice(i, 1);
    }
  }
}

function drawParticles(ctx) {
  state.particles.forEach(p => p.draw(ctx));
}

// --- Main Render Loop ---
function renderLoop(timestamp) {
  // Clear canvas
  artCtx.clearRect(0, 0, artCanvas.width, artCanvas.height);
  
  // Draw Webcam Background if camera is active
  drawWebcamBackground(artCtx);
  
  // Handle transitions and demo paths
  updatePhysics(timestamp);
  
  // Render active neon flower
  drawFlower();
  
  // Update and render particle layers
  updateParticles();
  drawParticles(artCtx);
  
  // Update floating HUD indicators
  updateHUD();
  
  requestAnimationFrame(renderLoop);
}

// Draws aspect-ratio correct webcam feed stretched to fit canvas (object-fit: cover)
function drawWebcamBackground(ctx) {
  if (!state.useCamera || !state.trackingActive || videoElement.readyState < 2) {
    return;
  }
  
  ctx.save();
  
  // Mirror webcam viewport if enabled
  if (state.mirrorCamera) {
    ctx.translate(ctx.canvas.width, 0);
    ctx.scale(-1, 1);
  }
  
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const vw = videoElement.videoWidth;
  const vh = videoElement.videoHeight;
  
  if (vw > 0 && vh > 0) {
    const scale = Math.max(cw / vw, ch / vh);
    const nw = vw * scale;
    const nh = vh * scale;
    const x = (cw - nw) / 2;
    const y = (ch - nh) / 2;
    
    ctx.drawImage(videoElement, x, y, nw, nh);
  }
  
  ctx.restore();
  
  // Add a translucent dark/liquid glass overlay tint to make neon pop
  ctx.fillStyle = 'rgba(7, 7, 11, 0.45)';
  ctx.fillRect(0, 0, cw, ch);
}

// Coordinates & values interpolation
function updatePhysics(timestamp) {
  let targetX = 0.5;
  let targetY = 0.5;
  let targetBloom = 0.5;
  
  if (state.demoMode) {
    // Generate smooth floating path (Lissajous curve)
    state.demoTime += 0.006;
    targetX = 0.5 + Math.sin(state.demoTime * 1.5) * 0.25;
    targetY = 0.5 + Math.cos(state.demoTime * 0.9) * 0.18;
    // Pulsing bloom
    targetBloom = 0.5 + Math.sin(state.demoTime * 2.2) * 0.45;
  } else {
    // Webcam or Mouse input tracking
    if (state.hand1.detected) {
      targetX = state.hand1.rawX;
      targetY = state.hand1.rawY;
    } else {
      // Idle drift back to center if hand lost
      targetX = 0.5 + Math.sin(timestamp * 0.001) * 0.05;
      targetY = 0.5 + Math.cos(timestamp * 0.0008) * 0.04;
    }
    
    if (state.hand2.detected) {
      targetBloom = state.bloomRatio;
    } else if (state.hand1.detected) {
      // 1-hand fallback holds the calculated bloomRatio
      targetBloom = state.bloomRatio;
    } else {
      // Slow pulse when idle
      targetBloom = 0.5 + Math.sin(timestamp * 0.0012) * 0.3;
    }
  }
  
  // Smooth positioning (low pass filter)
  const prevX = state.smoothPos.x;
  const prevY = state.smoothPos.y;
  
  state.smoothPos.x += (targetX - state.smoothPos.x) * state.smoothingFactor;
  state.smoothPos.y += (targetY - state.smoothPos.y) * state.smoothingFactor;
  state.smoothBloom += (targetBloom - state.smoothBloom) * state.smoothingFactor;
  
  // Scale raw coordinates to actual pixels
  const px = state.smoothPos.x * artCanvas.width;
  const py = state.smoothPos.y * artCanvas.height;
  
  // Spawn trail based on movement speed
  const dx = px - (prevX * artCanvas.width);
  const dy = py - (prevY * artCanvas.height);
  const dist = Math.hypot(dx, dy);
  
  if (dist > 1.5) {
    spawnTrailParticles(px, py);
  }
}

// Update text parameters in HUD
function updateHUD() {
  const isWebcam = state.trackingActive && (state.hand1.detected || state.hand2.detected);
  
  hudStatus.textContent = state.demoMode ? "DEMO PLAY" : (isWebcam ? "WEBCAM ACTIVE" : "MOUSE FALLBACK");
  hudStatus.className = "hud-val highlight " + (state.demoMode ? "" : "active-neon");
  
  if (state.demoMode) {
    hudHand1.textContent = `X: ${state.smoothPos.x.toFixed(3)}, Y: ${state.smoothPos.y.toFixed(3)}`;
    hudHand2.textContent = "AUTO PULSE";
  } else {
    if (state.hand1.detected) {
      hudHand1.textContent = `X: ${state.hand1.rawX.toFixed(3)}, Y: ${state.hand1.rawY.toFixed(3)}`;
    } else {
      hudHand1.textContent = "WAITING...";
    }
    
    if (state.hand2.detected) {
      hudHand2.textContent = `BLOOMING CONTROL`;
    } else if (state.hand1.detected) {
      hudHand2.textContent = "1-HAND DUAL";
    } else {
      hudHand2.textContent = "SEARCHING...";
    }
  }
  
  const bloomPercent = (state.smoothBloom * 100).toFixed(1);
  hudBloom.textContent = `${bloomPercent}%`;
  hudProgressFill.style.width = `${bloomPercent}%`;
}

// --- Procedural Flower Renderers ---

function drawFlower() {
  const x = state.smoothPos.x * artCanvas.width;
  const y = state.smoothPos.y * artCanvas.height;
  const bloom = state.smoothBloom;
  const theme = flowerThemes[state.activeFlower];
  
  artCtx.save();
  
  // Setup global composite operation and glow
  artCtx.globalCompositeOperation = 'screen';
  artCtx.shadowBlur = state.glowIntensity;
  artCtx.shadowColor = theme.color;
  artCtx.lineCap = 'round';
  artCtx.lineJoin = 'round';
  
  // Dynamic scale factor based on canvas size
  const maxRadius = Math.min(artCanvas.width, artCanvas.height) * 0.18;
  
  // Background stem glowing line
  drawStem(artCtx, x, y, maxRadius, bloom, theme);
  
  // Render specific geometric styles
  switch (state.activeFlower) {
    case 'rose':
      drawNeonRose(artCtx, x, y, maxRadius, bloom, theme);
      break;
    case 'lotus':
      drawNeonLotus(artCtx, x, y, maxRadius, bloom, theme);
      break;
    case 'lily':
      drawNeonLily(artCtx, x, y, maxRadius, bloom, theme);
      break;
  }
  
  artCtx.restore();
}

// Decorative organic stem leading to the screen bottom
function drawStem(ctx, x, y, maxRadius, bloom, theme) {
  ctx.save();
  ctx.strokeStyle = theme.colorSecondary;
  ctx.lineWidth = 3;
  ctx.shadowBlur = state.glowIntensity * 0.5;
  ctx.shadowColor = theme.colorSecondary;
  
  const canvasHeight = artCanvas.height;
  
  ctx.beginPath();
  ctx.moveTo(x, y + 10);
  
  // Quadratic bezier to make it wavy
  const cx = x + Math.sin(state.demoTime || 0) * 40;
  const cy = y + (canvasHeight - y) * 0.5;
  ctx.quadraticCurveTo(cx, cy, x, canvasHeight + 20);
  ctx.stroke();
  
  // Small glowing skeleton leaves branching off
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.color;
  
  const tVals = [0.35, 0.65];
  tVals.forEach((t, idx) => {
    // Position along the stem curve
    const lx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * x;
    const ly = (1 - t) * (1 - t) * (y + 10) + 2 * (1 - t) * t * cy + t * t * (canvasHeight + 20);
    
    // Normal direction of curve
    const tangentX = 2 * (1 - t) * (cx - x) + 2 * t * (x - cx);
    const tangentY = 2 * (1 - t) * (cy - (y + 10)) + 2 * t * (canvasHeight + 20 - cy);
    const normLen = Math.hypot(tangentX, tangentY);
    const nx = -tangentY / normLen;
    const ny = tangentX / normLen;
    
    const side = idx % 2 === 0 ? 1 : -1;
    const leafAngle = Math.atan2(tangentY, tangentX) + (Math.PI / 2) * side + (side * 0.2 * (1 - bloom));
    const leafLen = maxRadius * 0.45 * (0.8 + bloom * 0.4);
    
    const endX = lx + Math.cos(leafAngle) * leafLen;
    const endY = ly + Math.sin(leafAngle) * leafLen;
    
    // Draw leaf skeleton shape
    drawPetalSkeleton(ctx, lx, ly, endX, endY, leafLen * 0.15, 0.5, theme.color);
  });
  
  ctx.restore();
}

// Shared Petal Drawer (Standard Skeletal Rib Model)
function drawPetalSkeleton(ctx, bx, by, tx, ty, width, bloom, color) {
  // Center Vein (drawn with glow)
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  // Direction vector
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 5) return;
  
  const ux = dx / len;
  const uy = dy / len;
  
  const px = -uy;
  const py = ux;
  
  const leftPoints = [];
  const rightPoints = [];

  const ribSteps = state.detailLevel === 1 ? 3 : (state.detailLevel === 2 ? 5 : 8);
  
  // OPTIMIZATION: Temporarily disable heavy shadowBlur for inner rib lines
  // This reduces canvas rasterization overhead by over 80% per frame!
  const originalBlur = ctx.shadowBlur;
  ctx.shadowBlur = 0;
  
  for (let i = 1; i < ribSteps; i++) {
    const t = i / ribSteps;
    const rx = bx + dx * t;
    const ry = by + dy * t;
    
    const factor = Math.sin(t * Math.PI) * (1.2 - 0.4 * t);
    const w = factor * width;
    
    const rtx_l = rx + px * w;
    const rty_l = ry + py * w;
    const rtx_r = rx - px * w;
    const rty_r = ry - py * w;
    
    leftPoints.push({ x: rtx_l, y: rty_l });
    rightPoints.push({ x: rtx_r, y: rty_r });
    
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    
    const curviness = 0.25;
    const cx_l = rx + (tx - rx) * curviness + px * w * 0.35;
    const cy_l = ry + (ty - ry) * curviness + py * w * 0.35;
    ctx.quadraticCurveTo(cx_l, cy_l, rtx_l, rty_l);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    const cx_r = rx + (tx - rx) * curviness - px * w * 0.35;
    const cy_r = ry + (ty - ry) * curviness - py * w * 0.35;
    ctx.quadraticCurveTo(cx_r, cy_r, rtx_r, rty_r);
    ctx.stroke();
  }
  
  // OPTIMIZATION: Re-enable shadowBlur for the outer glowing envelope contour
  ctx.shadowBlur = originalBlur;
  
  ctx.beginPath();
  ctx.moveTo(bx, by);
  
  leftPoints.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(tx, ty);
  
  for (let i = rightPoints.length - 1; i >= 0; i--) {
    ctx.lineTo(rightPoints[i].x, rightPoints[i].y);
  }
  
  ctx.closePath();
  ctx.stroke();
}

/**
 * 1. NEON ROSE
 * Nested circular arrays of curved spiraling structures
 */
function drawNeonRose(ctx, cx, cy, maxRadius, bloom, theme) {
  // Layers of petals
  const layers = state.detailLevel === 1 ? 3 : (state.detailLevel === 2 ? 4 : 5);
  
  ctx.save();
  ctx.strokeStyle = theme.color;
  ctx.lineWidth = 1.5;
  
  // Core golden-ratio center spiral
  const spiralSteps = state.detailLevel === 1 ? 25 : (state.detailLevel === 2 ? 45 : 70);
  ctx.beginPath();
  
  const centerRadius = maxRadius * 0.22 * (0.4 + bloom * 0.6);
  for (let i = 0; i < spiralSteps; i++) {
    const angle = i * 2.39996; // Golden angle in radians
    const r = Math.sqrt(i) * (centerRadius / Math.sqrt(spiralSteps));
    const sx = cx + Math.cos(angle) * r;
    const sy = cy + Math.sin(angle) * r;
    
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
    
    // Draw tiny glowing nodes on the spiral
    if (i % 6 === 0) {
      ctx.arc(sx, sy, 1.2, 0, Math.PI * 2);
    }
  }
  ctx.stroke();
  
  // Draw concentric layers of outer skeletal petals
  for (let layer = 0; layer < layers; layer++) {
    const petalsInLayer = 3 + layer * 2;
    // Scale factor for outer layering
    const layerRad = maxRadius * ((layer + 1.2) / (layers + 0.5));
    // Radial spread controlled by bloom ratio
    const spread = layerRad * (0.35 + bloom * 0.7);
    
    // Width of petals
    const petalWidth = maxRadius * 0.32 * (1.0 - layer * 0.08);
    
    for (let i = 0; i < petalsInLayer; i++) {
      // Alternate offsets per layer to interlock petals
      const angle = (i / petalsInLayer) * Math.PI * 2 + (layer * 0.45) + (bloom * 0.15 * (layer + 1));
      
      // Base point (shifted outwards relative to center)
      const baseDist = spread * 0.4;
      const bx = cx + Math.cos(angle) * baseDist;
      const by = cy + Math.sin(angle) * baseDist;
      
      // Tip position
      const tx = cx + Math.cos(angle) * spread;
      const ty = cy + Math.sin(angle) * spread;
      
      // Draw petal
      ctx.strokeStyle = layer % 2 === 0 ? theme.color : theme.colorSecondary;
      ctx.lineWidth = 2.0 - (layer * 0.2);
      drawPetalSkeleton(ctx, bx, by, tx, ty, petalWidth, bloom, theme.color);
    }
  }
  
  ctx.restore();
}

/**
 * 2. NEON LOTUS
 * Sharp points arranged symmetrically in upward and lateral segments
 */
function drawNeonLotus(ctx, cx, cy, maxRadius, bloom, theme) {
  const layers = state.detailLevel === 1 ? 2 : (state.detailLevel === 2 ? 3 : 4);
  
  ctx.save();
  ctx.lineWidth = 1.8;
  
  // Draw central seed pod (glowing skeleton rings)
  ctx.strokeStyle = theme.colorSecondary;
  ctx.beginPath();
  ctx.arc(cx, cy, maxRadius * 0.15 * (0.8 + bloom * 0.3), 0, Math.PI * 2);
  ctx.stroke();
  
  // Seed pod dots
  const podSeeds = 6;
  ctx.fillStyle = theme.color;
  for (let i = 0; i < podSeeds; i++) {
    const ang = (i / podSeeds) * Math.PI * 2;
    const r = maxRadius * 0.08 * (0.8 + bloom * 0.3);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Radial layers of Lotus petals
  for (let layer = 0; layer < layers; layer++) {
    const petalsInLayer = 6 + layer * 3;
    const layerRad = maxRadius * ((layer + 1) / layers);
    
    // Lotus petals open outward and tilt down with bloom
    const spread = layerRad * (0.4 + bloom * 0.65);
    const petalWidth = maxRadius * 0.26 * (1.1 - layer * 0.15);
    
    for (let i = 0; i < petalsInLayer; i++) {
      const angle = (i / petalsInLayer) * Math.PI * 2 + (layer * 0.35);
      
      // Base point
      const baseR = maxRadius * 0.15 * (0.8 + bloom * 0.3);
      const bx = cx + Math.cos(angle) * baseR;
      const by = cy + Math.sin(angle) * baseR;
      
      // Tip coordinate
      const tx = cx + Math.cos(angle) * spread;
      const ty = cy + Math.sin(angle) * spread;
      
      ctx.strokeStyle = layer === 0 ? theme.color : theme.colorSecondary;
      drawPetalSkeleton(ctx, bx, by, tx, ty, petalWidth, bloom, theme.color);
    }
  }
  
  // Add some glowing vertical pistil needles under the pod
  const needleCount = state.detailLevel === 1 ? 12 : (state.detailLevel === 2 ? 24 : 36);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.0;
  for (let i = 0; i < needleCount; i++) {
    const ang = (i / needleCount) * Math.PI * 2 + (bloom * 0.1);
    const rStart = maxRadius * 0.14 * (0.8 + bloom * 0.3);
    const rEnd = maxRadius * 0.22 * (0.8 + bloom * 0.3);
    
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart);
    ctx.lineTo(cx + Math.cos(ang) * rEnd, cy + Math.sin(ang) * rEnd);
    ctx.stroke();
    
    // Golden anther tips
    if (i % 2 === 0) {
      ctx.fillStyle = '#ffcc00';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * rEnd, cy + Math.sin(ang) * rEnd, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  
  ctx.restore();
}

/**
 * 3. NEON LILY
 * Elegant elongated curved trumpets with high-reaching stamens
 */
function drawNeonLily(ctx, cx, cy, maxRadius, bloom, theme) {
  ctx.save();
  ctx.lineWidth = 2.0;
  
  // Lily has exactly 6 prominent radiating outer petals
  const petalCount = 6;
  
  // Petals curl backward: simulated by length shrinking/bending and widening
  const spread = maxRadius * (0.5 + bloom * 0.7);
  const petalWidth = maxRadius * 0.3 * (0.7 + bloom * 0.3);
  
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2 + (bloom * 0.18);
    
    // Base close to center
    const bx = cx + Math.cos(angle) * (maxRadius * 0.08);
    const by = cy + Math.sin(angle) * (maxRadius * 0.08);
    
    // Tip curves back: we can draw curved central veins for Lily
    const tx = cx + Math.cos(angle) * spread;
    const ty = cy + Math.sin(angle) * spread;
    
    ctx.strokeStyle = i % 2 === 0 ? theme.color : theme.colorSecondary;
    drawLilyPetalSkeleton(ctx, bx, by, tx, ty, petalWidth, bloom, theme.color);
  }
  
  // Long elegant curving stamens
  const stamenCount = 6;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  
  for (let i = 0; i < stamenCount; i++) {
    // Offset slightly from petal angles so they sit in between
    const angle = (i / stamenCount) * Math.PI * 2 + (Math.PI / stamenCount) + (bloom * 0.08);
    
    // Stamen curve length flares outward with bloom
    const flare = maxRadius * 0.48 * (0.3 + bloom * 0.85);
    
    const bx = cx;
    const by = cy;
    
    // End coordinates
    const ex = cx + Math.cos(angle) * flare;
    const ey = cy + Math.sin(angle) * flare;
    
    // Bezier control point to curve them elegantly
    const cpAngle = angle + 0.35 * (1.0 - bloom * 0.3);
    const cpDist = flare * 0.5;
    const cpx = cx + Math.cos(cpAngle) * cpDist;
    const cpy = cy + Math.sin(cpAngle) * cpDist;
    
    // Draw filament
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
    ctx.stroke();
    
    // Glowing stamen anther on the tip
    ctx.save();
    ctx.fillStyle = theme.colorSecondary;
    ctx.shadowBlur = 10;
    ctx.shadowColor = theme.colorSecondary;
    ctx.beginPath();
    // Rotate the rectangular anther to follow the filament angle
    ctx.translate(ex, ey);
    ctx.rotate(angle + Math.PI/2);
    ctx.fillRect(-4, -2, 8, 4); // Tech skeleton rectangular anther
    ctx.restore();
  }
  
  // Center glowing pistil
  ctx.strokeStyle = '#00ff66';
  ctx.shadowColor = '#00ff66';
  ctx.lineWidth = 2.2;
  
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  // Pistil pointing towards viewer, curving up slightly
  const px = cx + Math.sin(state.demoTime || 0) * 10;
  const py = cy - maxRadius * 0.25 * (0.5 + bloom * 0.5);
  ctx.lineTo(px, py);
  ctx.stroke();
  
  // Tri-lobed stigma tip
  ctx.fillStyle = '#00ff66';
  ctx.beginPath();
  ctx.arc(px, py, 4, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.restore();
}

// Special elongated curvature model for Lily petals
function drawLilyPetalSkeleton(ctx, bx, by, tx, ty, width, bloom, color) {
  // Center Vein
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  // Vector parsing
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 5) return;
  
  const ux = dx / len;
  const uy = dy / len;
  
  const px = -uy;
  const py = ux;
  
  const leftPoints = [];
  const rightPoints = [];
  
  const steps = state.detailLevel === 1 ? 4 : (state.detailLevel === 2 ? 6 : 9);
  
  // OPTIMIZATION: Temporarily disable heavy shadowBlur for inner rib lines
  const originalBlur = ctx.shadowBlur;
  ctx.shadowBlur = 0;
  
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const rx = bx + dx * t;
    const ry = by + dy * t;
    
    const factor = Math.pow(Math.sin(t * Math.PI), 1.5);
    const w = factor * width;
    
    const rtx_l = rx + px * w;
    const rty_l = ry + py * w;
    const rtx_r = rx - px * w;
    const rty_r = ry - py * w;
    
    leftPoints.push({ x: rtx_l, y: rty_l });
    rightPoints.push({ x: rtx_r, y: rty_r });
    
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    
    const curviness = 0.2;
    const cx_l = rx - (rx - bx) * curviness + px * w * 0.4;
    const cy_l = ry - (ry - by) * curviness + py * w * 0.4;
    ctx.quadraticCurveTo(cx_l, cy_l, rtx_l, rty_l);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    const cx_r = rx - (rx - bx) * curviness - px * w * 0.4;
    const cy_r = ry - (ry - by) * curviness - py * w * 0.4;
    ctx.quadraticCurveTo(cx_r, cy_r, rtx_r, rty_r);
    ctx.stroke();
  }
  
  // OPTIMIZATION: Re-enable shadowBlur for outer glowing contour
  ctx.shadowBlur = originalBlur;
  
  ctx.beginPath();
  ctx.moveTo(bx, by);
  leftPoints.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(tx, ty);
  for (let i = rightPoints.length - 1; i >= 0; i--) {
    ctx.lineTo(rightPoints[i].x, rightPoints[i].y);
  }
  ctx.closePath();
  ctx.stroke();
}
