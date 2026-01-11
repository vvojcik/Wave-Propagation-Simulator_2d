import React from 'react';
import './App.css';
import WaveSimulator from './WaveSimulator';

function App() {
  return (
    <div className="app">
      <h1>2D Acoustic Wave Simulation</h1>
      
      <p className="subtitle">
        Click on the grid to place <b>wave sources</b> or draw <b>walls</b>.
      </p>
      
      <WaveSimulator />
    </div>
  );
}

export default App;