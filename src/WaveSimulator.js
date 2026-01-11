import React, { useEffect, useRef, useState } from 'react';

const VISIBLE_SIZE = 150;
const MARGIN = 150;          
const FULL_GRID_SIZE = VISIBLE_SIZE + 2 * MARGIN; 
const CANVAS_SIZE = 600; 
const MAX_AMPLITUDE = 1.0;

function initializeGrid(initialValue = 0) {
  return Array.from({ length: FULL_GRID_SIZE }, () =>
    new Float32Array(FULL_GRID_SIZE).fill(initialValue)
  );
}

function valueToColor(vNorm) {
  let r, g, b;
  
  if (vNorm < 0.5) {
    const t = vNorm / 0.5; 
    r = 255 * t;
    g = 255 * t;
    b = 255;
  } else {
    const t = (vNorm - 0.5) / 0.5;
    r = 255;
    g = 255 * (1 - t);
    b = 255 * (1 - t);
  }
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
}

function WaveSimulator() {
  const canvasRef = useRef(null);
  const gridRef = useRef(null);
  const prevGridRef = useRef(null);
  const nextGridRef = useRef(null);
  const wallsRef = useRef(null);
  const sourcesRef = useRef([]);
  const animationRef = useRef(null);
  const timeRef = useRef(0);
  const pauseRef = useRef(false);

  const simParamsRef = useRef({
    damping: 0.005,
    waveSpeed: 0.2,
    frequency: 4.0,
    contrast: 1.0,
    boundaryType: 'absorbing',
    phase: 0
  });

  const [simParamsUI, setSimParamsUI] = useState({
    damping: 0.005,
    waveSpeed: 0.2,
    frequency: 4.0,
    contrast: 1.0,
    boundaryType: 'absorbing',
    phase: 0
  });

  const [drawMode, setDrawMode] = useState('source');
  const [isPaused, setIsPaused] = useState(false);

  const updateParameter = (key, value) => {
    const val = (key === 'boundaryType') ? value : parseFloat(value);
    
    setSimParamsUI((prev) => ({ ...prev, [key]: val }));
    simParamsRef.current[key] = val;

    if (key === 'frequency') {
      sourcesRef.current.forEach((s) => (s.frequency = val));
    }
  };

  const togglePause = () => {
    const newState = !isPaused;
    setIsPaused(newState);
    pauseRef.current = newState;
  };

  useEffect(() => {
    gridRef.current = initializeGrid(0);
    prevGridRef.current = initializeGrid(0);
    nextGridRef.current = initializeGrid(0);

    wallsRef.current = Array.from({ length: FULL_GRID_SIZE }, () =>
      new Array(FULL_GRID_SIZE).fill(false)
    );

    sourcesRef.current = [
      { 
        x: Math.floor(FULL_GRID_SIZE / 2), 
        y: Math.floor(FULL_GRID_SIZE / 2), 
        frequency: 4.0, 
        amplitude: 0.8, 
        phase: 0 
      }
    ];

    const canvas = canvasRef.current;
    canvas.width = VISIBLE_SIZE;
    canvas.height = VISIBLE_SIZE;
    const ctx = canvas.getContext('2d');

    function calculateNextFrame() {
      if (!pauseRef.current) {
        const grid = gridRef.current;
        const prevGrid = prevGridRef.current;
        const nextGrid = nextGridRef.current;
        const walls = wallsRef.current;
        const sources = sourcesRef.current;
        const { damping, waveSpeed, boundaryType } = simParamsRef.current;

        timeRef.current += 0.016; //approx 60 FPS

        for (let y = 1; y < FULL_GRID_SIZE - 1; y++) {
          const row = grid[y];
          const prevRow = prevGrid[y];
          const nextRow = nextGrid[y];
          const rowUp = grid[y - 1];
          const rowDown = grid[y + 1];
          const wallRow = walls[y];

          for (let x = 1; x < FULL_GRID_SIZE - 1; x++) {
            if (wallRow[x]) {
              nextRow[x] = row[x] * 0.1; //energy loss inside the walls
              continue;
            }

            //2D discrete Laplacian
            const laplacian = rowUp[x] + rowDown[x] + row[x - 1] + row[x + 1] - 4 * row[x];
            
            let newValue = (2 - damping) * row[x] - (1 - damping) * prevRow[x] + waveSpeed * laplacian;
            nextRow[x] = newValue;
          }
        }

        if (boundaryType === 'reflective') {
            const start = MARGIN;
            const end = FULL_GRID_SIZE - MARGIN - 1;
            for(let x = start; x <= end; x++) { nextGrid[start][x] = 0; nextGrid[end][x] = 0; }
            for(let y = start; y <= end; y++) { nextGrid[y][start] = 0; nextGrid[y][end] = 0; }
        } else {
            for(let k = 0; k < FULL_GRID_SIZE; k++) {
                nextGrid[0][k] *= 0.5; nextGrid[FULL_GRID_SIZE - 1][k] *= 0.5;
                nextGrid[k][0] *= 0.5; nextGrid[k][FULL_GRID_SIZE - 1] *= 0.5;
            }
        }

        for (const s of sources) {
            if (s.vx || s.vy) {
                s.floatX = (s.floatX ?? s.x) + s.vx;
                s.floatY = (s.floatY ?? s.y) + s.vy;
                s.x = Math.round(s.floatX);
                s.y = Math.round(s.floatY);

                if (s.vx > 0 && s.x > FULL_GRID_SIZE - MARGIN + 20) { 
                    s.floatX = MARGIN - 20; s.x = MARGIN - 20; 
                }
            }

            const freq = s.fixedFrequency ? s.frequency : simParamsRef.current.frequency;
            const phase = s.phase || 0; 
            
            if (s.x > 1 && s.x < FULL_GRID_SIZE - 1 && s.y > 1 && s.y < FULL_GRID_SIZE - 1) {
                nextGrid[s.y][s.x] += s.amplitude * Math.sin(timeRef.current * freq + phase);
            }
        }

        const temp = prevGridRef.current;
        prevGridRef.current = gridRef.current;
        gridRef.current = nextGridRef.current;
        nextGridRef.current = temp;
      }

      renderCanvas(ctx);
      animationRef.current = requestAnimationFrame(calculateNextFrame);
    }

    function renderCanvas(ctx) {
      const grid = gridRef.current;
      const walls = wallsRef.current;
      const sources = sourcesRef.current;
      const { contrast } = simParamsRef.current;
      
      const imageData = ctx.createImageData(VISIBLE_SIZE, VISIBLE_SIZE);
      const pixels = imageData.data;

      let i = 0;
      for (let y = MARGIN; y < VISIBLE_SIZE + MARGIN; y++) {
        const row = grid[y];
        const wallRow = walls[y];

        for (let x = MARGIN; x < VISIBLE_SIZE + MARGIN; x++) {
          if (wallRow[x]) {
            pixels[i++] = 60; pixels[i++] = 60; pixels[i++] = 60; pixels[i++] = 255;
            continue;
          }
          
          let value = row[x] * contrast;
          if (value > MAX_AMPLITUDE) value = MAX_AMPLITUDE;
          if (value < -MAX_AMPLITUDE) value = -MAX_AMPLITUDE;
          
          const norm = (value + MAX_AMPLITUDE) / (2 * MAX_AMPLITUDE); 
          const { r, g, b } = valueToColor(norm);
          
          pixels[i++] = r; pixels[i++] = g; pixels[i++] = b; pixels[i++] = 255;
        }
      }
      ctx.putImageData(imageData, 0, 0);

      ctx.fillStyle = '#00ff00';
      for (const s of sources) {
        if (s.x >= MARGIN && s.x < FULL_GRID_SIZE - MARGIN && s.y >= MARGIN && s.y < FULL_GRID_SIZE - MARGIN) {
            ctx.fillRect(s.x - MARGIN, s.y - MARGIN, 1, 1);
        }
      }
    }

    animationRef.current = requestAnimationFrame(calculateNextFrame);
    return () => cancelAnimationFrame(animationRef.current);
  }, []);

  const handleCanvasClick = (event) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    const scaleX = VISIBLE_SIZE / rect.width;
    const scaleY = VISIBLE_SIZE / rect.height;

    const clickX = Math.floor((event.clientX - rect.left) * scaleX);
    const clickY = Math.floor((event.clientY - rect.top) * scaleY);
    
    const physX = clickX + MARGIN;
    const physY = clickY + MARGIN;

    if (physX < MARGIN || physX >= FULL_GRID_SIZE - MARGIN || physY < MARGIN || physY >= FULL_GRID_SIZE - MARGIN) return;

    if (drawMode === 'wall') {
      const walls = wallsRef.current;
      walls[physY][physX] = !walls[physY][physX];
    } else if (drawMode === 'source') {
      const sources = sourcesRef.current;
      const index = sources.findIndex((s) => Math.abs(s.x - physX) < 3 && Math.abs(s.y - physY) < 3);
      if (index !== -1) {
        sources.splice(index, 1);
      } else {
        const phaseRad = (simParamsRef.current.phase * Math.PI) / 180;
        sources.push({ 
            x: physX, 
            y: physY, 
            frequency: simParamsRef.current.frequency, 
            amplitude: 0.8, 
            phase: phaseRad 
        });
      }
    }
  };

  const resetSimulation = () => {
    gridRef.current = initializeGrid(0);
    prevGridRef.current = initializeGrid(0);
    nextGridRef.current = initializeGrid(0);
    wallsRef.current = Array.from({ length: FULL_GRID_SIZE }, () => new Array(FULL_GRID_SIZE).fill(false));
    sourcesRef.current = [];
  };

  const loadYoungsExperiment = () => {
    resetSimulation();
    updateParameter('waveSpeed', 0.2);
    updateParameter('frequency', 10);
    updateParameter('contrast', 2.0);
    updateParameter('boundaryType', 'absorbing');
    
    const walls = wallsRef.current;
    const centerX = MARGIN + Math.floor(VISIBLE_SIZE / 3); 
    const centerY = Math.floor(FULL_GRID_SIZE / 2);
    
    for(let y = 0; y < FULL_GRID_SIZE; y++) walls[y][centerX] = true;
    
    const gap = 3; const separation = 10;
    for(let y = centerY - separation - gap; y < centerY - separation + gap; y++) walls[y][centerX] = false;
    for(let y = centerY + separation - gap; y < centerY + separation + gap; y++) walls[y][centerX] = false;
    
    sourcesRef.current = [{ x: MARGIN + 15, y: centerY, amplitude: 1.5, phase: 0 }];
  };

  const loadDopplerEffect = () => {
    resetSimulation();
    updateParameter('waveSpeed', 0.2);
    updateParameter('frequency', 6);
    updateParameter('contrast', 1.0);
    updateParameter('boundaryType', 'absorbing');
    
    const centerY = Math.floor(FULL_GRID_SIZE / 2);
    sourcesRef.current = [{ 
        x: MARGIN + 10, y: centerY, amplitude: 1.5, 
        vx: 0.3, vy: 0, floatX: MARGIN + 10, floatY: centerY, fixedFrequency: false, phase: 0  
    }];
  };

  const loadANCScenario = () => {
    resetSimulation();
    updateParameter('waveSpeed', 0.2);
    updateParameter('frequency', 6);
    updateParameter('contrast', 1.5);
    updateParameter('boundaryType', 'absorbing');
    
    const centerX = Math.floor(FULL_GRID_SIZE / 2);
    const centerY = Math.floor(FULL_GRID_SIZE / 2);
    sourcesRef.current = [
        { x: centerX, y: centerY - 5, amplitude: 1.0, fixedFrequency: false, phase: 0 },
        { x: centerX, y: centerY + 5, amplitude: 1.0, fixedFrequency: false, phase: Math.PI } 
    ];
  };

  const loadDiffractionScenario = () => {
    resetSimulation();
    updateParameter('waveSpeed', 0.15);
    updateParameter('frequency', 10);
    updateParameter('contrast', 3);
    updateParameter('boundaryType', 'absorbing');
    
    const walls = wallsRef.current;
    const centerX = Math.floor(FULL_GRID_SIZE / 2);
    const centerY = Math.floor(FULL_GRID_SIZE / 2);
    
    for(let y = 0; y < centerY; y++) walls[y][centerX] = true;
    sourcesRef.current = [{ x: centerX - 25, y: centerY - 20, amplitude: 1.0, phase: 0 }];
  };

  const loadPhasedArrayScenario = () => {
      resetSimulation();
      updateParameter('waveSpeed', 0.2);
      updateParameter('frequency', 5);
      updateParameter('contrast', 3);
      updateParameter('boundaryType', 'absorbing');
      
      const startX = MARGIN + 20;
      const spacing = 12;
      const antennaCount = 8;
      const bottomY = MARGIN + VISIBLE_SIZE - 25; 

      const walls = wallsRef.current;

      for(let i = 0; i < antennaCount; i++) {
          const y = bottomY - (i * spacing);
          
          sourcesRef.current.push({
              x: startX - 2,
              y: y, 
              amplitude: 1,
              phase: (antennaCount - 1 - i) * 0.8
          });

          if(startX - 4 >= 0) walls[y][startX - 4] = true;
          if(startX - 3 >= 0) { walls[y - 1][startX - 3] = true; walls[y + 1][startX - 3] = true; }
          if(startX - 2 >= 0) { walls[y - 2][startX - 2] = true; walls[y + 2][startX - 2] = true; }
          if(startX - 1 >= 0) { walls[y - 3][startX - 1] = true; walls[y + 3][startX - 1] = true; }
      }
  };

  return (
    <div className="simulation-container">
      <div className="side-panel">
        <h3>Control Panel</h3>
        
        <div className="control-group">
            <label>Wave Speed</label>
            <input type="range" min="0.01" max="0.45" step="0.01" value={simParamsUI.waveSpeed} onChange={(e) => updateParameter('waveSpeed', e.target.value)} />
            <span>{simParamsUI.waveSpeed.toFixed(2)} px/step</span>
        </div>
        
        <div className="control-group">
            <label>Medium Damping</label>
            <input type="range" min="0" max="0.1" step="0.001" value={simParamsUI.damping} onChange={(e) => updateParameter('damping', e.target.value)} />
             <span>{simParamsUI.damping.toFixed(3)} (coef)</span>
        </div>
        
        <div className="control-group">
            <label>Frequency</label>
            <input type="range" min="1.0" max="15.0" step="0.5" value={simParamsUI.frequency} onChange={(e) => updateParameter('frequency', e.target.value)} />
             <span>{simParamsUI.frequency.toFixed(1)} rad/s</span>
        </div>
        
        <div className="control-group">
            <label>Phase (New sources)</label>
            <input type="range" min="0" max="360" step="15" value={simParamsUI.phase} onChange={(e) => updateParameter('phase', e.target.value)} />
             <span>{simParamsUI.phase}°</span>
        </div>
        
        <div className="control-group" style={{borderTop: '1px solid #444', paddingTop: '10px'}}>
            <label style={{color: '#4caf50'}}>👁️ Visual Contrast</label>
            <input type="range" min="0.5" max="5.0" step="0.1" value={simParamsUI.contrast} onChange={(e) => updateParameter('contrast', e.target.value)} />
            <span>x{simParamsUI.contrast.toFixed(1)}</span>
        </div>
        
        <div className="control-group">
            <label>Screen Boundaries</label>
            <select value={simParamsUI.boundaryType} onChange={(e) => updateParameter('boundaryType', e.target.value)} style={{background: '#333', color: 'white', border: '1px solid #555', padding: '5px', borderRadius: '4px'}}>
                <option value="reflective">Reflective (Walls)</option>
                <option value="absorbing">Absorbing (Free space)</option>
            </select>
        </div>
        
        <div className="separator"></div>
        
        <h3>Experiments</h3>
        <div className="button-grid">
            <button onClick={loadYoungsExperiment}>Young's Double Slit</button>
            <button onClick={loadDopplerEffect}>Doppler Effect</button>
            <button onClick={loadANCScenario}>ANC Noise Cancellation</button>
            <button onClick={loadDiffractionScenario}>Corner Diffraction</button>
            <button onClick={loadPhasedArrayScenario}>Phased Array Radar</button>
        </div>
        
        <div className="separator"></div>
        
        <div className="button-grid tool-grid">
            <button className={drawMode === 'source' ? 'active' : ''} onClick={() => setDrawMode('source')}>📍 Source</button>
            <button className={drawMode === 'wall' ? 'active' : ''} onClick={() => setDrawMode('wall')}>🧱 Wall</button>
            <button onClick={togglePause} style={{backgroundColor: isPaused ? '#e67e22' : '#2ecc71', color: 'white'}}>{isPaused ? '▶ Play' : '⏸ Pause'}</button>
            <button onClick={resetSimulation} className="btn-danger">🗑️ Reset</button>
        </div>
      </div>
      
      {/* CANVAS CONTAINER */}
      <div className="canvas-container">
        <canvas ref={canvasRef} onClick={handleCanvasClick} style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }} />
        <p className="hint-text">Use the "Phase" slider to add sources with different delays.</p>
      </div>
    </div>
  );
}

export default WaveSimulator;