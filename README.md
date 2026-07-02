# FLOWERY 🌹🪷🪻

FLOWERY is an interactive, web-based augmented-reality generative art experience that lets you control and bloom glowing neon skeleton flowers using hand gestures caught through your webcam. Built with a stunning, premium **Liquid Glass** aesthetic.

## Features

- 🎥 **Augmented Reality Webcam Mirror**: Your live video feed is rendered fullscreen in the background of the main canvas. Fitted proportionally without stretching, and overlaid with a translucent dark glass mask so neon colors stand out.
- 🖐️ **Dual-Hand Control (MediaPipe)**:
  - **Hand 1 (Placement)**: Moves the center positioning and petal paths of the flower based on your hand coordinates.
  - **Hand 2 (Bloom)**: Controls the degree of flower opening/blossoming from 0% to 100% by measuring the span of your hand or pinch width.
- 🌹 **3 Neon Skeleton Flower Models**:
  - **Neon Rose**: Layered spiraling outlines forming golden-ratio geometries.
  - **Neon Lotus**: Ray-like pointed petals arranged symmetrically around an anther seed-pod.
  - **Neon Lily**: Slender trumpeting petals curling backwards, complete with curving filaments and glowing tech-anthers.
- ✨ **Particle Trail Engine**: Movement spawns trailing physics-based neon sparks that float upward and fade.
- 🎛️ **Floating Liquid Glass HUD**: Elegant real-time diagnostics displaying tracking coordinates, bloom ratios, and styling selectors floating above the viewport.
- 🖱️ **Full Fallback Options**: Supports 1-hand pinch gestures, mouse cursor tracking, mouse scroll-wheel blooming, and an automatic pulsing standby demo path.

## Technology Stack

- **Core**: HTML5, Canvas, and Vanilla JavaScript.
- **Styling**: Modern CSS3 utilizing HSL tokens, backdrop-filter glassmorphism, and keyframe mesh animations.
- **Hand Tracking**: [MediaPipe Hands](https://github.com/google/mediapipe) loaded dynamically over CDN.

## Running Locally

Simply run a local HTTP server in the directory and load the page:

### Python 3
```bash
python -m http.server 3000
```
Open [http://localhost:3000](http://localhost:3000) in your web browser.

### Node.js (npx)
```bash
npx serve
```

## Structure

```
├── index.html     # Immersive UI structure and CDNs
├── style.css      # Glassmorphic overlay styling & drift animations
├── app.js         # Math drawing coordinates, particles, & MediaPipe handlers
└── .gitignore     # Git ignored directories
```
