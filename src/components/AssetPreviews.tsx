import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Sparkles } from 'lucide-react';

// ==========================================
// 1. WIREFRAME 3D VIEWER COMPONENT (.obj parsing and orthographic matrix camera)
// ==========================================
interface Wireframe3DViewerProps {
  objText?: string;
  url?: string;
}

export function Wireframe3DViewer({ objText = '', url }: Wireframe3DViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewMode, setViewMode] = useState<'wireframe' | 'solid' | 'points'>('wireframe');
  const [autoRotate, setAutoRotate] = useState(true);
  const [rotation, setRotation] = useState({ x: 0.5, y: 0.5 });
  const [zoom, setZoom] = useState(1.0);
  const isDragging = useRef(false);
  const prevMouse = useRef({ x: 0, y: 0 });
  const [fetchedText, setFetchedText] = useState('');

  useEffect(() => {
    if (url) {
      fetch(url)
        .then(r => r.text())
        .then(t => setFetchedText(t))
        .catch(e => console.error("Error fetching obj model", e));
    }
  }, [url]);

  const activeText = url ? fetchedText : objText;

  // Parsing OBJ points
  const parsedMesh = useMemo(() => {
    const lines = (activeText || '').split('\n');
    const vertices: number[][] = [];
    const faces: number[][] = [];

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts[0] === 'v') {
        const x = parseFloat(parts[1]);
        const y = parseFloat(parts[2]);
        const z = parseFloat(parts[3]);
        if (!isNaN(x) && !isNaN(y) && !isNaN(z)) {
          vertices.push([x, y, z]);
        }
      } else if (parts[0] === 'f') {
        const faceIndices: number[] = [];
        for (let i = 1; i < parts.length; i++) {
          const vIndex = parseInt(parts[i].split('/')[0]);
          if (!isNaN(vIndex)) {
            faceIndices.push(vIndex >= 0 ? vIndex - 1 : vertices.length + vIndex);
          }
        }
        if (faceIndices.length >= 3) {
          faces.push(faceIndices);
        }
      }
    }

    if (vertices.length > 3) {
      return { vertices, faces };
    }

    // High quality procedural backup mesh: Orbital Cyberfighter Drone
    const fallbackVerts: number[][] = [];
    const fallbackFaces: number[][] = [];
    const sphereStacks = 10;
    const sphereSlices = 14;

    for (let r = 0; r <= sphereStacks; r++) {
      const phi = (r * Math.PI) / sphereStacks;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      for (let c = 0; c < sphereSlices; c++) {
        const theta = (c * 2 * Math.PI) / sphereSlices;
        const cosTheta = Math.cos(theta);
        const sinTheta = Math.sin(theta);

        // Scaled disk structure resembling UFO or Drone
        const radiusModifier = 1.0 + 0.6 * Math.sin(phi) * (1.0 - Math.abs(cosPhi));
        const px = sinPhi * cosTheta * radiusModifier * 1.2;
        const py = cosPhi * 0.95;
        const pz = sinPhi * sinTheta * radiusModifier * 1.2;
        fallbackVerts.push([px, py, pz]);
      }
    }

    // Adding lateral wing engines
    fallbackVerts.push([-1.8, 0, 0]); // Left thruster tip
    fallbackVerts.push([1.8, 0, 0]);  // Right thruster tip
    const leftWingIdx = fallbackVerts.length - 2;
    const rightWingIdx = fallbackVerts.length - 1;

    for (let r = 0; r < sphereStacks; r++) {
      for (let c = 0; c < sphereSlices; c++) {
        const nextC = (c + 1) % sphereSlices;
        const i1 = r * sphereSlices + c;
        const i2 = r * sphereSlices + nextC;
        const i3 = (r + 1) * sphereSlices + c;
        const i4 = (r + 1) * sphereSlices + nextC;

        fallbackFaces.push([i1, i2, i4]);
        fallbackFaces.push([i1, i4, i3]);
      }
    }

    // Connect wing structures to several torso nodes
    fallbackFaces.push([sphereSlices * 3, sphereSlices * 4, leftWingIdx]);
    fallbackFaces.push([sphereSlices * 4, sphereSlices * 5, leftWingIdx]);
    fallbackFaces.push([sphereSlices * 3, sphereSlices * 4, rightWingIdx]);
    fallbackFaces.push([sphereSlices * 4, sphereSlices * 5, rightWingIdx]);

    return { vertices: fallbackVerts, faces: fallbackFaces };
  }, [activeText]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let internalRotY = rotation.y;
    let internalRotX = rotation.x;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (autoRotate && !isDragging.current) {
        internalRotY += 0.009;
      } else {
        internalRotY = rotation.y;
        internalRotX = rotation.x;
      }

      const { vertices, faces } = parsedMesh;
      if (!vertices.length) return;

      const projected: Array<{ x: number; y: number; depth: number }> = [];
      const sinX = Math.sin(internalRotX);
      const cosX = Math.cos(internalRotX);
      const sinY = Math.sin(internalRotY);
      const cosY = Math.cos(internalRotY);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const fov = 170 * zoom;
      const cameraDistance = 3.2;

      for (const v of vertices) {
        const x1 = v[0] * cosY - v[2] * sinY;
        const z1 = v[0] * sinY + v[2] * cosY;
        const y2 = v[1] * cosX - z1 * sinX;
        const z2 = v[1] * sinX + z1 * cosX;

        const depth = z2 + cameraDistance;
        const screenX = (x1 * fov) / depth + cx;
        const screenY = (y2 * fov) / depth + cy;

        projected.push({ x: screenX, y: screenY, depth: z2 });
      }

      if (viewMode === 'points') {
        ctx.fillStyle = '#06b6d4';
        for (const p of projected) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2, 0, 2 * Math.PI);
          ctx.fill();
        }
      } else if (viewMode === 'wireframe') {
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.65)';
        ctx.lineWidth = 0.7;
        for (const f of faces) {
          ctx.beginPath();
          const p0 = projected[f[0]];
          if (!p0) continue;
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < f.length; i++) {
            const p = projected[f[i]];
            if (p) ctx.lineTo(p.x, p.y);
          }
          ctx.closePath();
          ctx.stroke();
        }
      } else {
        const faceDepths = faces.map((f, idx) => {
          const depthSum = f.reduce((acc, currentIdx) => acc + (projected[currentIdx]?.depth || 0), 0);
          return { index: idx, depth: depthSum / f.length };
        });

        faceDepths.sort((a, b) => b.depth - a.depth);

        for (const fd of faceDepths) {
          const f = faces[fd.index];
          ctx.beginPath();
          const p0 = projected[f[0]];
          if (!p0) continue;
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < f.length; i++) {
            const p = projected[f[i]];
            if (p) ctx.lineTo(p.x, p.y);
          }
          ctx.closePath();

          const greenCoeff = Math.floor(Math.max(10, Math.min(230, 110 + fd.depth * 140)));
          ctx.fillStyle = `rgba(16, ${greenCoeff - 20}, ${greenCoeff + 25}, 0.3)`;
          ctx.fill();

          ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
          ctx.lineWidth = 0.55;
          ctx.stroke();
        }
      }

      ctx.fillStyle = 'rgba(100, 116, 139, 0.85)';
      ctx.font = '9px monospace';
      ctx.fillText(`VERTS: ${vertices.length}`, 15, 20);
      ctx.fillText(`POLYS: ${faces.length}`, 15, 33);
      ctx.fillText(`ZOOM: ${zoom.toFixed(1)}x`, 15, 46);

      animId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animId);
  }, [parsedMesh, viewMode, autoRotate, rotation, zoom]);

  const handleMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    prevMouse.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    const dx = e.clientX - prevMouse.current.x;
    const dy = e.clientY - prevMouse.current.y;

    setRotation(prev => ({
      x: prev.x + dy * 0.015,
      y: prev.y + dx * 0.015
    }));

    prevMouse.current = { x: e.clientX, y: e.clientY };
  };

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex flex-col items-center w-full">
      <div 
        className="w-full h-[220px] relative overflow-hidden bg-slate-950/60 rounded cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={() => { isDragging.current = false; }}
        onMouseLeave={() => { isDragging.current = false; }}
      >
        <canvas 
          ref={canvasRef} 
          width={400} 
          height={220} 
          className="w-full h-full block"
        />
        <div className="absolute right-3 top-3 bg-slate-900/85 border border-slate-800 text-[9px] font-mono p-1 rounded uppercase text-slate-500 tracking-wider">
          Intelion 3D Engine v2.0
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between w-full mt-2 pt-2 border-t border-slate-900 gap-2">
        <div className="flex gap-1">
          {(['wireframe', 'solid', 'points'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-all cursor-pointer ${viewMode === mode ? 'bg-cyan-950 text-cyan-400 border-cyan-500/30' : 'bg-slate-900 text-slate-500 border-slate-850 hover:text-slate-350'}`}
            >
              {mode === 'wireframe' ? 'Сетка' : mode === 'solid' ? 'Фасеты' : 'Точки'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[10px] font-mono text-slate-500 flex items-center gap-1.5 cursor-pointer">
            <input 
              type="checkbox" 
              checked={autoRotate} 
              onChange={() => setAutoRotate(!autoRotate)}
              className="accent-cyan-500 rounded cursor-pointer"
            />
            Автоспин
          </label>

          <div className="flex items-center gap-1">
            <button 
              onClick={() => setZoom(z => Math.max(0.5, z - 0.2))}
              className="w-5 h-5 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 font-mono text-xs cursor-pointer"
            >
              -
            </button>
            <button 
              onClick={() => setZoom(z => Math.min(2.5, z + 0.2))}
              className="w-5 h-5 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 font-mono text-xs cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. AUDIO SYNTHESIZER WAVE PLAYER COMPONENT (.wav spectral waveforms)
// ==========================================
interface AudioGeneratorPreviewProps {
  url: string;
  name: string;
}

export function AudioGeneratorPreview({ url, name }: AudioGeneratorPreviewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [speed, setSpeed] = useState(1.0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [frequencies, setFrequencies] = useState<number[]>(Array.from({ length: 32 }, () => Math.random()));

  useEffect(() => {
    let animId: number;
    const updateWaveform = () => {
      if (isPlaying) {
        setFrequencies(prev => prev.map(f => Math.max(0.05, Math.min(1.0, f + (Math.random() - 0.5) * 0.35))));
      }
      animId = requestAnimationFrame(updateWaveform);
    };
    animId = requestAnimationFrame(updateWaveform);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.volume = volume;
      el.playbackRate = speed;
    }
  }, [volume, speed]);

  const handlePlayToggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-3 w-full">
      <div className="h-[90px] bg-slate-950/70 border border-slate-900 rounded flex items-center justify-around px-4 relative overflow-hidden">
        {frequencies.map((val, idx) => {
          const heightCoeff = isPlaying ? val : 0.08 + 0.06 * Math.sin(idx * 0.3);
          const h = Math.round(heightCoeff * 65) + 6;
          return (
            <div 
              key={idx}
              style={{ height: `${h}%` }}
              className={`w-[3px] rounded transition-all duration-100 ${isPlaying ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.3)]' : 'bg-slate-700'}`}
            />
          );
        })}
        <audio 
          ref={audioRef} 
          src={url} 
          onEnded={() => setIsPlaying(false)}
          loop
          className="hidden"
        />
        <div className="absolute left-3 top-2 text-[9px] font-mono text-slate-500 uppercase tracking-widest">
          Waveform Analyzer v1.2
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <button
          onClick={handlePlayToggle}
          className={`px-4 py-1.5 rounded font-sans font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 text-[11px] ${isPlaying ? 'bg-pink-600 hover:bg-pink-500 text-white shadow-[0_0_12px_rgba(219,39,119,0.2)]' : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_12px_rgba(8,145,178,0.2)]'}`}
        >
          {isPlaying ? (
            <>
              <div className="w-2.5 h-2.5 bg-white rounded-xs" />
              <span>СТОП</span>
            </>
          ) : (
            <>
              <div className="w-0 h-0 border-t-[5px] border-t-transparent border-b-[5px] border-b-transparent border-l-[8px] border-l-white ml-0.5" />
              <span>ВОСПРОИЗВЕСТИ</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1 bg-slate-900 border border-slate-850 p-1 rounded">
          <span className="text-[9px] text-slate-500 uppercase mr-1 px-1">Скорость</span>
          {([0.75, 1.0, 1.5] as const).map(s => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${speed === s ? 'bg-cyan-950 text-cyan-400' : 'text-slate-500 hover:text-slate-350'}`}
            >
              {s}x
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-850 px-2 py-1 rounded">
          <span className="text-[9px] text-slate-500 uppercase">Громкость</span>
          <input 
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-16 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 3. VFX PARTICLE SYSTEM SIMULATION (.json structures)
// ==========================================
interface VFXParticlePreviewProps {
  configText: string;
}

export function VFXParticlePreview({ configText }: VFXParticlePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [spawnRate, setSpawnRate] = useState(250);
  const [gravity, setGravity] = useState(-0.1);
  const [particleSpeed, setParticleSpeed] = useState(1.2);
  const [vfxColor, setVfxColor] = useState('#00f3ff');

  useEffect(() => {
    try {
      const idxStart = configText.indexOf('{');
      const idxEnd = configText.lastIndexOf('}');
      if (idxStart !== -1 && idxEnd !== -1) {
        const payload = JSON.parse(configText.substring(idxStart, idxEnd + 1));
        if (payload?.parameters) {
          const p = payload.parameters;
          if (p.spawnRate) setSpawnRate(p.spawnRate);
          if (p.forces?.gravity) setGravity(p.forces.gravity);
          if (p.colorRange && p.colorRange[0]) setVfxColor(p.colorRange[0]);
        }
      }
    } catch (e) {}
  }, [configText]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      size: number;
      color: string;
    }> = [];

    const colorPalette = [vfxColor, '#ff007f', '#4f46e5', '#10b981'];

    const render = () => {
      ctx.fillStyle = 'rgba(10, 15, 29, 0.25)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const toSpawn = Math.ceil(spawnRate / 60);
      for (let i = 0; i < toSpawn; i++) {
        const maxLife = Math.random() * 35 + 22;
        particles.push({
          x: canvas.width / 2 + (Math.random() - 0.5) * 16,
          y: canvas.height * 0.72,
          vx: (Math.random() - 0.5) * 2.3 * particleSpeed,
          vy: (Math.random() - 1.1) * 3.1 * particleSpeed,
          life: maxLife,
          maxLife,
          size: Math.random() * 3.2 + 0.8,
          color: colorPalette[Math.floor(Math.random() * colorPalette.length)]
        });
      }

      particles = particles.filter(p => {
        p.life -= 1;
        p.vy += gravity * 0.12;
        p.x += p.vx;
        p.y += p.vy;

        if (p.life <= 0) return false;

        const alpha = p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1.0;
        return true;
      });

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height * 0.72, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(100, 116, 139, 0.85)';
      ctx.font = '9px monospace';
      ctx.fillText(`NODES: ${particles.length}`, 15, 20);

      animId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animId);
  }, [spawnRate, gravity, particleSpeed, vfxColor]);

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-3 w-full">
      <div className="w-full h-[180px] bg-[#0a0f1d] rounded overflow-hidden relative border border-slate-900">
        <canvas ref={canvasRef} width={400} height={180} className="w-full h-full block" />
        <div className="absolute right-3 top-3 bg-slate-900/85 border border-slate-800 text-[9px] font-mono p-1 rounded uppercase text-slate-500 tracking-wider">
          Node VFX Cascader v2.0
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs font-mono pt-1.5 border-t border-slate-900">
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-500 uppercase">Spawn Node Rate</span>
            <span className="text-cyan-400">{spawnRate} cps</span>
          </div>
          <input 
            type="range"
            min={40}
            max={600}
            value={spawnRate}
            onChange={(e) => setSpawnRate(parseInt(e.target.value))}
            className="w-full h-1 bg-slate-905 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-500 uppercase">Kinematic Gravity</span>
            <span className="text-indigo-450">{gravity.toFixed(2)}</span>
          </div>
          <input 
            type="range"
            min={-0.8}
            max={0.4}
            step={0.05}
            value={gravity}
            onChange={(e) => setGravity(parseFloat(e.target.value))}
            className="w-full h-1 bg-slate-905 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 4. BONE RIG TIMELINE ANATOMICAL VIEWER (.mp4 trackers)
// ==========================================
export function BoneMotionPreview() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [motion, setMotion] = useState<'stance' | 'sprint' | 'jump' | 'victory'>('stance');
  const [stepSpeed, setStepSpeed] = useState(1.0);
  const [isRunningAnimation, setIsRunningAnimation] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let clock = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (isRunningAnimation) {
        clock += 0.05 * stepSpeed;
      }

      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 15;

      let hip: [number, number] = [cx, cy - 25];
      let spine: [number, number] = [cx, cy - 65];
      let shoulder: [number, number] = [cx, cy - 60];
      let neck: [number, number] = [cx, cy - 75];
      let head: [number, number] = [cx, cy - 85];

      let lShoulder: [number, number] = [cx - 15, cy - 62];
      let rShoulder: [number, number] = [cx + 15, cy - 62];

      let lElbow: [number, number] = [cx - 24, cy - 42];
      let rElbow: [number, number] = [cx + 24, cy - 42];
      let lHand: [number, number] = [cx - 28, cy - 24];
      let rHand: [number, number] = [cx + 28, cy - 24];

      let lFoot: [number, number] = [cx - 18, cy + 24];
      let rFoot: [number, number] = [cx + 18, cy + 24];
      let lKnee: [number, number] = [cx - 14, cy + 1];
      let rKnee: [number, number] = [cx + 14, cy + 1];

      if (motion === 'sprint') {
        const sVal = Math.sin(clock * 1.6);
        const cVal = Math.cos(clock * 1.6);

        hip = [cx + 6, cy - 20];
        spine = [cx + 19, cy - 60];
        shoulder = [cx + 21, cy - 54];
        neck = [cx + 26, cy - 69];
        head = [cx + 29, cy - 79];

        lShoulder = [shoulder[0] - 10 * cVal, shoulder[1] - 3];
        rShoulder = [shoulder[0] + 10 * cVal, shoulder[1] + 3];

        lElbow = [lShoulder[0] - 11 + 9 * sVal, lShoulder[1] + 11];
        rElbow = [rShoulder[0] + 11 - 9 * sVal, rShoulder[1] + 11];

        lHand = [lElbow[0] + 4, lElbow[1] + 9];
        rHand = [rElbow[0] - 4, rElbow[1] + 9];

        lKnee = [hip[0] - 8 + 14 * sVal, hip[1] + 16 + 7 * cVal];
        rKnee = [hip[0] + 8 - 14 * sVal, hip[1] + 16 - 7 * cVal];

        lFoot = [lKnee[0] - 5 + 17 * cVal, lKnee[1] + 19 + 4 * sVal];
        rFoot = [rKnee[0] + 5 - 17 * cVal, rKnee[1] + 19 - 4 * sVal];
      } else if (motion === 'jump') {
        const heightVal = Math.max(-28, Math.sin(clock) * 32);

        hip[1] += heightVal;
        spine[1] += heightVal;
        shoulder[1] += heightVal;
        neck[1] += heightVal;
        head[1] += heightVal;
        lShoulder[1] += heightVal;
        rShoulder[1] += heightVal;

        lElbow = [lShoulder[0] - 7, lShoulder[1] - 22];
        rElbow = [rShoulder[0] + 7, rShoulder[1] - 22];
        lHand = [lElbow[0] - 3, lElbow[1] - 18];
        rHand = [rElbow[0] + 3, rElbow[1] - 18];

        lKnee = [hip[0] - 13, hip[1] + 11];
        rKnee = [hip[0] + 13, hip[1] + 11];
        lFoot = [lKnee[0] - 8, lKnee[1] + 11];
        rFoot = [rKnee[0] + 8, rKnee[1] + 11];
      } else if (motion === 'victory') {
        const sideSwing = Math.sin(clock * 2.8) * 14;

        rElbow = [rShoulder[0] + 11, rShoulder[1] - 18];
        rHand = [rElbow[0] + sideSwing, rElbow[1] - 18];

        lElbow = [lShoulder[0] - 9, lShoulder[1] + 14];
        lHand = [lElbow[0] + 4, lElbow[1] + 14];
      } else {
        const swell = Math.sin(clock) * 2.2;

        hip[1] += swell * 0.25;
        shoulder[1] += swell * 0.75;
        head[1] += swell * 0.85;

        lElbow = [lShoulder[0] - 7, lShoulder[1] + 17];
        rElbow = [rShoulder[0] + 7, rShoulder[1] + 17];

        lHand = [lElbow[0] + 7, lElbow[1] - 9 + Math.sin(clock * 2) * 4];
        rHand = [rElbow[0] - 7, rElbow[1] - 9 + Math.cos(clock * 2) * 4];

        lKnee[0] -= 4;
        lFoot[0] -= 8;
        rKnee[0] += 4;
        rFoot[0] += 4;
      }

      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#34d399';

      const connect = (pA: [number, number], pB: [number, number]) => {
        ctx.beginPath();
        ctx.moveTo(pA[0], pA[1]);
        ctx.lineTo(pB[0], pB[1]);
        ctx.stroke();
      };

      connect(hip, spine);
      connect(spine, neck);
      connect(neck, head);
      connect(lShoulder, rShoulder);

      connect(lShoulder, lElbow);
      connect(lElbow, lHand);
      connect(rShoulder, rElbow);
      connect(rElbow, rHand);

      const lHip: [number, number] = [hip[0] - 8, hip[1]];
      const rHip: [number, number] = [hip[0] + 8, hip[1]];
      connect(lHip, rHip);

      connect(lHip, lKnee);
      connect(lKnee, lFoot);
      connect(rHip, rKnee);
      connect(rKnee, rFoot);

      ctx.fillStyle = '#06b6d4';
      const drawJointSpheres = (pText: [number, number], r = 4.2) => {
        ctx.beginPath();
        ctx.arc(pText[0], pText[1], r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      };

      drawJointSpheres(head, 6.5);
      drawJointSpheres(neck, 3);
      drawJointSpheres(lShoulder);
      drawJointSpheres(rShoulder);
      drawJointSpheres(lElbow);
      drawJointSpheres(rElbow);
      drawJointSpheres(lHand);
      drawJointSpheres(rHand);
      drawJointSpheres(hip, 5);
      drawJointSpheres(lKnee);
      drawJointSpheres(rKnee);
      drawJointSpheres(lFoot, 3.5);
      drawJointSpheres(rFoot, 3.5);

      ctx.fillStyle = 'rgba(100, 116, 139, 0.9)';
      ctx.font = '9px monospace';
      ctx.fillText(`MOTION DECK: ${motion.toUpperCase()}`, 15, 20);

      animId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animId);
  }, [motion, stepSpeed, isRunningAnimation]);

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-3 w-full">
      <div className="w-full h-[180px] bg-[#090d16] rounded overflow-hidden relative border border-slate-900">
        <canvas ref={canvasRef} width={400} height={180} className="w-full h-full block" />
        <div className="absolute right-3 top-3 bg-slate-900/85 border border-slate-800 text-[9px] font-mono p-1 rounded uppercase text-slate-500 tracking-wider">
          Bone Tracker Rig v1.1
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center justify-between text-xs font-mono pt-1.5 border-t border-slate-900">
        <div className="flex gap-1 flex-wrap">
          {(['stance', 'sprint', 'jump', 'victory'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMotion(m)}
              className={`px-2 py-0.5 rounded text-[10px] uppercase cursor-pointer border transition-all ${motion === m ? 'bg-emerald-950 text-emerald-400 border-emerald-500/30' : 'bg-slate-900 text-slate-500 border-slate-850 hover:text-slate-350'}`}
            >
              {m === 'stance' ? 'Стойка' : m === 'sprint' ? 'Бег' : m === 'jump' ? 'Прыжок' : 'Победа'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setIsRunningAnimation(!isRunningAnimation)}
            className="px-2 py-0.5 rounded text-[10px] bg-slate-900 border border-slate-850 hover:text-slate-300 cursor-pointer"
          >
            {isRunningAnimation ? 'Пауза' : 'Пуск'}
          </button>
          <div className="flex items-center gap-1">
            <button 
              onClick={() => setStepSpeed(s => Math.max(0.5, s - 0.25))}
              className="w-5 h-5 flex items-center justify-center rounded bg-slate-900 border border-slate-800 text-slate-400 font-mono text-[10px] cursor-pointer"
            >
              -
            </button>
            <span className="text-[10px] text-slate-450 font-mono w-7 text-center">{stepSpeed.toFixed(1)}x</span>
            <button 
              onClick={() => setStepSpeed(s => Math.min(2.0, s + 0.25))}
              className="w-5 h-5 flex items-center justify-center rounded bg-slate-900 border border-slate-800 text-slate-400 font-mono text-[10px] cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 5. VECTOR SCALED SVG CONTAINER (.svg visualizers)
// ==========================================
interface VectorRenderingViewProps {
  svgSource?: string;
  url?: string;
}

export function VectorRenderingView({ svgSource = '', url }: VectorRenderingViewProps) {
  const [fetchedSvg, setFetchedSvg] = useState('');

  useEffect(() => {
    if (url) {
      fetch(url)
        .then(r => r.text())
        .then(t => setFetchedSvg(t))
        .catch(e => console.error("Error fetching SVG image", e));
    }
  }, [url]);

  const activeHeader = url ? fetchedSvg : svgSource;

  const parsedSvgPayload = useMemo(() => {
    if (!activeHeader) return null;
    const startIdx = activeHeader.indexOf('<svg');
    const endIdx = activeHeader.lastIndexOf('</svg>');
    if (startIdx !== -1 && endIdx !== -1) {
      return activeHeader.substring(startIdx, endIdx + 6);
    }
    return null;
  }, [activeHeader]);

  if (parsedSvgPayload) {
    return (
      <div className="bg-slate-950 border border-slate-800 p-2 text-center rounded-lg w-full">
        <div 
          className="w-full h-[180px] bg-slate-950 hover:bg-slate-950/90 rounded flex items-center justify-center p-2 relative overflow-hidden text-clip border border-slate-900 [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto [&>svg]:mx-auto"
          dangerouslySetInnerHTML={{ __html: parsedSvgPayload }}
        />
        <div className="text-[9px] font-mono text-slate-500 mt-1 uppercase">Прямой векторный рендер (.svg)</div>
      </div>
    );
  }

  return (
    <div className="bg-slate-950 border border-slate-800 p-2 flex flex-col items-center rounded-lg w-full">
      <div className="w-full h-[180px] bg-[#0a0f1d] rounded overflow-hidden flex flex-col items-center justify-center p-4 border border-slate-900 text-center relative">
        <Sparkles className="w-8 h-8 text-cyan-400 animate-pulse mb-1.5" />
        <span className="text-[10px] font-mono text-cyan-400 font-bold border border-cyan-500/20 px-1.5 py-0.5 rounded uppercase font-sans">Текстуры / Графика</span>
        <p className="text-[10px] text-slate-500 max-w-xs mt-1.5 font-sans leading-relaxed">
          Процедурные текстуры запекания в шейдерном узле. Сжатый SVG-вектор упакован в ZIP спецификации.
        </p>
        <div className="absolute right-3 top-3 bg-slate-900/85 border border-slate-800 text-[9px] font-mono p-1 rounded uppercase text-slate-500 tracking-wider">
          Visual Vector Scaler v1.0
        </div>
      </div>
    </div>
  );
}
