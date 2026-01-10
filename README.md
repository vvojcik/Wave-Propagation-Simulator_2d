# 2D Acoustic Wave Simulator

A highly interactive, real-time 2D wave propagation simulator built with React and HTML5 Canvas. The project utilizes a cellular automata approach to solve the 2D wave equation, allowing users to visualize complex acoustic phenomena directly in the browser.

## 🚀 Features

- **Real-time Wave Equation Engine:** Computes wave propagation iteratively using the Laplacian of the grid.
- **Interactive Canvas:** Users can dynamically draw absorbing/reflective walls and place wave sources with custom phases.
- **Adjustable Parameters:** Real-time control over wave velocity, medium damping, frequency, and visual contrast.
- **Boundary Conditions:** Toggle between reflective (hard walls) and absorbing (free space) grid boundaries.
- **Pre-built Physics Scenarios:**
  - *Young's Double Slit Experiment* (Interference)

    ![Young's Double Slit Experiment](images/1.png)
  - *Doppler Effect* (Moving sources)
  - *Active Noise Cancellation (ANC)* (Destructive interference via phase inversion)
  - *Corner Diffraction*
  - *Phased Array Radar* (Beam steering via phase delay)

## 🛠️ Technology Stack

- **Frontend Library:** React.js (Hooks: `useState`, `useEffect`, `useRef`)
- **Rendering:** HTML5 `<canvas>` and `CanvasRenderingContext2D.putImageData` for high-performance pixel manipulation.
- **Styling:** Pure CSS (Flexbox/Grid layout)

## 🧠 Technical Details

To ensure 60 FPS performance, the simulation bypasses standard React state updates for the grid calculation. Instead, it utilizes direct `Float32Array` mutations housed within `useRef` hooks. The wave equation step calculates the Laplacian for each point and applies custom damping and velocity factors without triggering unnecessary DOM re-renders.

## ⚙️ How to Run

1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm start
   ```
4. Open http://localhost:3000 to view it in the browser.