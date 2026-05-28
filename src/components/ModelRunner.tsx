import React, { useState, useEffect, useRef } from 'react';
import { ModelDetail, GameProject, GameAsset } from '../types';
import { Command, Sparkles, FolderPlus, Download, RotateCw, CheckCircle2, ChevronRight, Upload, Play, Pause, RefreshCw, Layers, AlertTriangle } from 'lucide-react';

interface ModelRunnerProps {
  token: string | null;
  runningModels: ModelDetail[];
  projects: GameProject[];
  initialSelectedModelId?: string;
  onAssetSaved: () => void;
}

export default function ModelRunner({ token, runningModels, projects, initialSelectedModelId, onAssetSaved }: ModelRunnerProps) {
  const [selectedModelId, setSelectedModelId] = useState(initialSelectedModelId || '');
  const [prompt, setPrompt] = useState('');
  const [projectId, setProjectId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [generatedAsset, setGeneratedAsset] = useState<GameAsset | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Settings configs
  const [numSteps, setNumSteps] = useState(50);
  const [gridSize, setGridSize] = useState('1024x1024');
  const [polyCount, setPolyCount] = useState('mid-poly');
  const [audioType, setAudioType] = useState('Ambient Loop');
  const [vfxType, setVfxType] = useState('Unity HLSL Cascade');

  // Multi-modal source parameters states
  const [imageInput, setImageInput] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [videoInput, setVideoInput] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string>('');
  const [audioInput, setAudioInput] = useState<string | null>(null);
  const [audioName, setAudioName] = useState<string>('');
  const [mesh3dInput, setMesh3dInput] = useState<string | null>(null);
  const [mesh3dName, setMesh3dName] = useState<string>('');

  // Interactive previews states
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [rotation3d, setRotation3d] = useState(0);
  const [particleSpeed, setParticleSpeed] = useState(1);
  const [particleCount, setParticleCount] = useState(250);

  // References
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const synthIntervalRef = useRef<any>(null);

  const activeModel = runningModels.find(m => m.id === selectedModelId) || runningModels[0];

  const handleFileDrop = (type: 'image' | 'video' | 'audio' | 'mesh3d', file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = reader.result as string;
      if (type === 'image') {
        setImageInput(resultStr);
        setImageName(file.name);
      } else if (type === 'video') {
        setVideoInput(resultStr);
        setVideoName(file.name);
      } else if (type === 'audio') {
        setAudioInput(resultStr);
        setAudioName(file.name);
      } else if (type === 'mesh3d') {
        setMesh3dInput(resultStr);
        setMesh3dName(file.name);
      }
    };
    if (type === 'mesh3d') {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
  };

  const supportedInputs = activeModel?.supportedInputs || ['text'];
  const showImageUpload = supportedInputs.includes('image');
  const showVideoUpload = supportedInputs.includes('video');
  const showAudioUpload = supportedInputs.includes('audio');
  const showMeshUpload = supportedInputs.includes('mesh3d');
  const hasUploadableInputs = showImageUpload || showVideoUpload || showAudioUpload || showMeshUpload;

  useEffect(() => {
    if (initialSelectedModelId) {
      setSelectedModelId(initialSelectedModelId);
    } else if (runningModels.length > 0 && !selectedModelId) {
      setSelectedModelId(runningModels[0].id);
    }
  }, [initialSelectedModelId, runningModels]);

  // Loading state cycle messages (reassuring prompt messages)
  const stepsMessages = [
    "Связывание с сокетом NUMA и выделение VRAM на Tesla A10...",
    "Загрузка весов базовой модели в FP16 тензорные ядра...",
    "CUDA компиляция специализированных текстурных конвейеров...",
    "Итерация диффузионных латентных слоев (шаг 15 из 50)...",
    "Итерация деноизинга векторов и построения каркаса ассета...",
    "Запекание нормалей и упаковка текстурного атласа...",
    "Финализация экспорта в локальную систему хранения NVMe..."
  ];

  useEffect(() => {
    let interval: any;
    if (generating) {
      setLoadingStep(0);
      interval = setInterval(() => {
        setLoadingStep(s => {
          if (s < stepsMessages.length - 1) return s + 1;
          return s;
        });
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [generating]);

  // Handle asset generation pipeline
  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const hasAnyUploadedFile = !!(imageInput || videoInput || audioInput || mesh3dInput);
    if (!activeModel) return;
    if (!prompt.trim() && !hasAnyUploadedFile) return;

    setGenerating(true);
    setGeneratedAsset(null);
    setError(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          modelId: activeModel.id,
          prompt,
          projectId: projectId || undefined,
          config: {
            steps: numSteps,
            resolution: gridSize,
            polyType: polyCount,
            audioType,
            vfxType
          },
          imageInput,
          videoInput,
          audioInput,
          mesh3dInput
        })
      });

      if (res.ok) {
        const data = await res.json();
        setGeneratedAsset(data.asset);
        setError(null);
        onAssetSaved();
      } else {
        const errData = await res.json().catch(() => ({}));
        setError(errData.error || `Ошибка сервера (HTTP ${res.status})`);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Сбой подключения к серверу генерации');
    } finally {
      setGenerating(false);
    }
  }

  // Pure Canvas particle simulator for VFX Shaders live dashboard interaction
  useEffect(() => {
    if (activeModel?.type === 'vfx' && generatedAsset && particleCanvasRef.current) {
      const canvas = particleCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let animationFrameId: number;
      let particles: Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number }> = [];

      const colors = ['#00f3ff', '#ff007f', '#a855f7', '#3b82f6'];

      const initParticles = () => {
        particles = [];
        for (let i = 0; i < particleCount; i++) {
          particles.push({
            x: canvas.width / 2,
            y: canvas.height / 2,
            vx: (Math.random() - 0.5) * 8 * particleSpeed,
            vy: (Math.random() - 0.5) * 8 * particleSpeed,
            color: colors[Math.floor(Math.random() * colors.length)],
            size: Math.random() * 3 + 1
          });
        }
      };

      initParticles();

      const draw = () => {
        ctx.fillStyle = 'rgba(10, 15, 30, 0.2)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // draw center source
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00f3ff';
        ctx.beginPath();
        ctx.arc(canvas.width / 2, canvas.height / 2, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.shadowBlur = 0;

        particles.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;

          // bounce or respawn
          if (p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) {
            p.x = canvas.width / 2;
            p.y = canvas.height / 2;
            p.vx = (Math.random() - 0.5) * 8 * particleSpeed;
            p.vy = (Math.random() - 0.5) * 8 * particleSpeed;
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        });

        animationFrameId = requestAnimationFrame(draw);
      };

      draw();
      return () => {
        cancelAnimationFrame(animationFrameId);
      };
    }
  }, [activeModel, generatedAsset, particleSpeed, particleCount]);

  // Interactive 3D Mesh rotate simulator timer
  useEffect(() => {
    let timer: any;
    if (activeModel?.type === 'mesh3d' && generatedAsset) {
      timer = setInterval(() => {
        setRotation3d(r => (r + 1) % 360);
      }, 30);
    }
    return () => clearInterval(timer);
  }, [activeModel, generatedAsset]);

  // Interactive Web Audio Synth for loops
  function toggleSynthAudio() {
    if (isPlayingAudio) {
      clearInterval(synthIntervalRef.current);
      setIsPlayingAudio(false);
      return;
    }

    try {
      // Lazy init AudioContext
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioContextRef.current = ctx;

      setIsPlayingAudio(true);
      let stepCounter = 0;
      const notes = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25]; // C major scale

      synthIntervalRef.current = setInterval(() => {
        if (!audioContextRef.current) return;
        const osc = audioContextRef.current.createOscillator();
        const gain = audioContextRef.current.createGain();

        // Cyclic progression
        const note = notes[(stepCounter + Math.floor(Math.random() * 2)) % notes.length];
        osc.frequency.setValueAtTime(note, audioContextRef.current.currentTime);
        osc.type = 'sawtooth';

        const filter = audioContextRef.current.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800 + Math.sin(stepCounter * 0.5) * 400, audioContextRef.current.currentTime);

        gain.gain.setValueAtTime(0.08, audioContextRef.current.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioContextRef.current.currentTime + 0.4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(audioContextRef.current.destination);

        osc.start();
        osc.stop(audioContextRef.current.currentTime + 0.4);

        stepCounter++;
      }, 250);

    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    return () => {
      if (synthIntervalRef.current) clearInterval(synthIntervalRef.current);
    };
  }, []);

  if (runningModels.length === 0) {
    return (
      <div id="no-active-models-warning" className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center max-w-xl mx-auto space-y-4">
        <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-100">Нет активных нейросетей в работе</h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          Для запуска полного цикла генерации сначала перейдите в панель управления моделями и запустите (включите) хотя бы одну нейросеть. Ускоритель Tesla A10 мгновенно выделит VRAM память.
        </p>
      </div>
    );
  }

  return (
    <div id="model-runner-workspace" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      
      {/* Parameter Control Panel (Left Side of layout) */}
      <div className="lg:col-span-5 bg-slate-900/40 border border-slate-800/70 rounded-xl p-5 space-y-5">
        <h3 className="text-xs font-semibold font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          Входные параметры генерации
        </h3>

        {/* Model quick select dropdown */}
        <div>
          <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wide mb-1.5">Активная модель на сервере</label>
          <select 
            value={selectedModelId}
            onChange={(e) => {
              setSelectedModelId(e.target.value);
              setGeneratedAsset(null);
              setImageInput(null);
              setImageName('');
              setVideoInput(null);
              setVideoName('');
              setAudioInput(null);
              setAudioName('');
              setMesh3dInput(null);
              setMesh3dName('');
            }}
            className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            {runningModels.map(m => (
              <option key={m.id} value={m.id}>{m.name} ({m.developer})</option>
            ))}
          </select>
        </div>

        {activeModel && (
          <div className="bg-slate-950/60 p-3.5 rounded border border-slate-800/60 text-xs">
            <div className="font-semibold text-slate-200">{activeModel.name}</div>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{activeModel.description}</p>
            <div className="flex gap-2.5 mt-2.5 text-[10px] font-mono text-slate-500">
              <span>VRAM: {activeModel.vramRequired} GB</span>
              <span>•</span>
              <span>Модель: {activeModel.type.toUpperCase()}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-4">
          {/* Main prompt box */}
          <div>
            <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wide mb-1.5 flex items-baseline justify-between">
              <span>Текстовое описание ассета (Prompt)</span>
              {hasUploadableInputs && (
                <span className="text-slate-400/60 font-sans text-[10px] lowercase normal-case italic select-none">
                  (необязательно при загрузке медиа-файла)
                </span>
              )}
            </label>
            <textarea
              required={!imageInput && !videoInput && !audioInput && !mesh3dInput}
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={hasUploadableInputs ? "Введите текстовое описание ассета ИЛИ загрузите требуемый медиа-референс ниже..." : "Нарисуйте киберпанк дрона с неоновыми двигателями, низкополигонального, с высокой детализацией элементов..."}
              className="w-full bg-slate-950 border border-slate-850 rounded p-3 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500 font-sans leading-relaxed"
            />
          </div>

          {/* Multi-modal payload upload blocks based on supported model inputs */}
          {activeModel && hasUploadableInputs && (
            <div className="border-t border-slate-850/80 pt-3 space-y-2.5">
              <label className="block text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                Требуемые медиа-референсы для модели
              </label>
              
              <div className="grid grid-cols-1 gap-2.5">
                {/* Image Upload Zone */}
                {showImageUpload && (
                  <div className="bg-slate-950/85 border border-slate-850 p-2.5 rounded relative overflow-hidden transition-all hover:border-slate-800/80">
                    <span className="text-[9px] uppercase font-mono text-slate-500 block mb-1 flex items-center gap-1">
                      <Layers className="w-2.5 h-2.5 text-pink-400" /> Изображение-референс стилевой запечки
                    </span>
                    {imageInput ? (
                      <div className="flex items-center justify-between gap-2 bg-slate-900/60 p-1.5 rounded border border-slate-800">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <img src={imageInput} alt="preview" className="w-8 h-8 object-cover rounded border border-slate-750 shrink-0" />
                          <div className="text-[10px] text-slate-350 font-mono truncate">{imageName}</div>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => { setImageInput(null); setImageName(''); }}
                          className="text-[9px] font-mono text-pink-500 hover:text-pink-400 cursor-pointer px-2 py-0.5 bg-slate-950 rounded border border-slate-800 shrink-0 active:scale-95 transition-all"
                        >
                          Удалить
                        </button>
                      </div>
                    ) : (
                      <div 
                        onDragOver={(e) => { e.preventDefault(); }}
                        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) handleFileDrop('image', e.dataTransfer.files[0]); }}
                        className="border border-dashed border-slate-850 hover:border-slate-800 rounded transition-all bg-slate-950 p-3 text-center flex flex-col items-center justify-center cursor-pointer group"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = (e: any) => { if (e.target.files[0]) handleFileDrop('image', e.target.files[0]); };
                          input.click();
                        }}
                      >
                        <Upload className="w-4 h-4 text-slate-650 mb-0.5 group-hover:text-cyan-400 transition-colors" />
                        <span className="text-[10px] font-mono text-slate-450 group-hover:text-slate-350 transition-colors">Выбрать или перетащить скриншот/рисунок</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Video Upload Zone */}
                {showVideoUpload && (
                  <div className="bg-slate-950/85 border border-slate-850 p-2.5 rounded relative overflow-hidden transition-all hover:border-slate-800/80">
                    <span className="text-[9px] uppercase font-mono text-slate-500 block mb-1 flex items-center gap-1">
                      <Play className="w-2.5 h-2.5 text-emerald-400" /> Референсный клип движений (Video-to-Motion)
                    </span>
                    {videoInput ? (
                      <div className="flex items-center justify-between gap-2 bg-slate-900/60 p-1.5 rounded border border-slate-800">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <div className="w-8 h-8 flex items-center justify-center bg-slate-950 rounded border border-slate-755 text-emerald-400 font-mono text-[8px] shrink-0">MP4</div>
                          <div className="text-[10px] text-slate-350 font-mono truncate">{videoName}</div>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => { setVideoInput(null); setVideoName(''); }}
                          className="text-[9px] font-mono text-pink-500 hover:text-pink-400 cursor-pointer px-2 py-0.5 bg-slate-950 rounded border border-slate-800 shrink-0 active:scale-95 transition-all"
                        >
                          Удалить
                        </button>
                      </div>
                    ) : (
                      <div 
                        onDragOver={(e) => { e.preventDefault(); }}
                        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) handleFileDrop('video', e.dataTransfer.files[0]); }}
                        className="border border-dashed border-slate-855 hover:border-slate-800 rounded transition-all bg-slate-950 p-3 text-center flex flex-col items-center justify-center cursor-pointer group"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'video/*';
                          input.onchange = (e: any) => { if (e.target.files[0]) handleFileDrop('video', e.target.files[0]); };
                          input.click();
                        }}
                      >
                        <Upload className="w-4 h-4 text-slate-650 mb-0.5 group-hover:text-emerald-400 transition-colors" />
                        <span className="text-[10px] font-mono text-slate-450 group-hover:text-slate-350 transition-colors">Выбрать опорный видео файл мимики/скелета</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Audio Upload Zone */}
                {showAudioUpload && (
                  <div className="bg-slate-950/85 border border-slate-855 p-2.5 rounded relative overflow-hidden transition-all hover:border-slate-800/80">
                    <span className="text-[9px] uppercase font-mono text-slate-500 block mb-1 flex items-center gap-1">
                      <RefreshCw className="w-2.5 h-2.5 text-cyan-400" /> Направляющая мелодия или звук
                    </span>
                    {audioInput ? (
                      <div className="flex items-center justify-between gap-2 bg-slate-900/60 p-1.5 rounded border border-slate-800">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <div className="w-8 h-8 flex items-center justify-center bg-slate-950 rounded border border-slate-755 text-cyan-400 font-mono text-[8px] shrink-0">WAV</div>
                          <div className="text-[10px] text-slate-350 font-mono truncate">{audioName}</div>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => { setAudioInput(null); setAudioName(''); }}
                          className="text-[9px] font-mono text-pink-500 hover:text-pink-400 cursor-pointer px-2 py-0.5 bg-slate-950 rounded border border-slate-800 shrink-0 active:scale-95 transition-all"
                        >
                          Удалить
                        </button>
                      </div>
                    ) : (
                      <div 
                        onDragOver={(e) => { e.preventDefault(); }}
                        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) handleFileDrop('audio', e.dataTransfer.files[0]); }}
                        className="border border-dashed border-slate-855 hover:border-slate-800 rounded transition-all bg-slate-950 p-3 text-center flex flex-col items-center justify-center cursor-pointer group"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'audio/*';
                          input.onchange = (e: any) => { if (e.target.files[0]) handleFileDrop('audio', e.target.files[0]); };
                          input.click();
                        }}
                      >
                        <Upload className="w-4 h-4 text-slate-655 mb-0.5 group-hover:text-cyan-400 transition-colors" />
                        <span className="text-[10px] font-mono text-slate-450 group-hover:text-slate-355 transition-colors">Выбрать аудио файл (мелодия/звуковой FX)</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Mesh3D File Upload Zone */}
                {showMeshUpload && (
                  <div className="bg-slate-950/85 border border-slate-855 p-2.5 rounded relative overflow-hidden transition-all hover:border-slate-800/80">
                    <span className="text-[9px] uppercase font-mono text-slate-500 block mb-1 flex items-center gap-1">
                      <Layers className="w-2.5 h-2.5 text-indigo-400" /> Исходная 3D сетка для риггинга/скиннинга (.obj)
                    </span>
                    {mesh3dInput ? (
                      <div className="flex items-center justify-between gap-2 bg-slate-900/60 p-1.5 rounded border border-slate-800">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <div className="w-8 h-8 flex items-center justify-center bg-slate-950 rounded border border-slate-755 text-indigo-400 font-mono text-[8px] shrink-0">OBJ</div>
                          <div className="text-[10px] text-slate-350 font-mono truncate">{mesh3dName}</div>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => { setMesh3dInput(null); setMesh3dName(''); }}
                          className="text-[9px] font-mono text-pink-500 hover:text-pink-400 cursor-pointer px-2 py-0.5 bg-slate-950 rounded border border-slate-800 shrink-0 active:scale-95 transition-all"
                        >
                          Удалить
                        </button>
                      </div>
                    ) : (
                      <div 
                        onDragOver={(e) => { e.preventDefault(); }}
                        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) handleFileDrop('mesh3d', e.dataTransfer.files[0]); }}
                        className="border border-dashed border-slate-855 hover:border-slate-800 rounded transition-all bg-slate-950 p-3 text-center flex flex-col items-center justify-center cursor-pointer group"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = '.obj';
                          input.onchange = (e: any) => { if (e.target.files[0]) handleFileDrop('mesh3d', e.target.files[0]); };
                          input.click();
                        }}
                      >
                        <Upload className="w-4 h-4 text-slate-655 mb-0.5 group-hover:text-indigo-400 transition-colors" />
                        <span className="text-[10px] font-mono text-slate-450 group-hover:text-slate-355 transition-colors">Загрузить базовую 3D модель (.obj)</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Conditional model properties configurations */}
          {activeModel?.type === 'graphic' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Разрешение</label>
                <select value={gridSize} onChange={(e) => setGridSize(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300">
                  <option value="512x512">512 px (Low)</option>
                  <option value="1024x1024">1024 px (M-Res)</option>
                  <option value="2048x2048">2048 px (2K UHD)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Шагов диффузии</label>
                <input type="number" min="10" max="150" value={numSteps} onChange={(e) => setNumSteps(parseInt(e.target.value))} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300" />
              </div>
            </div>
          )}

          {activeModel?.type === 'mesh3d' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Сложность сетки</label>
                <select value={polyCount} onChange={(e) => setPolyCount(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300">
                  <option value="low-poly">Low-Poly (Indie)</option>
                  <option value="mid-poly">Mid-Poly AAA</option>
                  <option value="high-sculpt">Subdivided Sculpt</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Разрешение PBR</label>
                <select value={gridSize} onChange={(e) => setGridSize(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300">
                  <option value="1024x1024">1K standard</option>
                  <option value="2048x2048">2K High res</option>
                </select>
              </div>
            </div>
          )}

          {activeModel?.type === 'audio' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Формат петли</label>
                <select value={audioType} onChange={(e) => setAudioType(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300">
                  <option value="Ambient Loop">Ambient Soundscape</option>
                  <option value="Synthwave Theme">Synthwave Loop</option>
                  <option value="SFX Sweep">Sweep Orchestra</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Длительность</label>
                <select className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300">
                  <option>10 сек (Короткий)</option>
                  <option>30 сек (Стандарт)</option>
                  <option>60 сек (Длинная петля)</option>
                </select>
              </div>
            </div>
          )}

          {activeModel?.type === 'vfx' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Платформа экспорта</label>
                <select value={vfxType} onChange={(e) => setVfxType(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300">
                  <option value="Unity HLSL Cascade">Unity Cascade Shader</option>
                  <option value="Unreal Niagara HLSL">Unreal Niagara</option>
                  <option value="Godot GLSL">Godot GLSL Code</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Сложность частиц</label>
                <select className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-300">
                  <option>250 (Быстро)</option>
                  <option>500 (Стандарт)</option>
                  <option>1500 (Тяжелые каскады)</option>
                </select>
              </div>
            </div>
          )}

          {/* Project Bind Selector */}
          <div>
            <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wide mb-1.5">Привязать к проекту</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-xs font-mono text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">Общая галерея (без привязки)</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-3 px-4 bg-gradient-to-r from-cyan-500 via-indigo-500 to-brand-magenta text-white font-semibold rounded text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 shadow-lg active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            {generating ? (
              <>
                <RotateCw className="w-4.5 h-4.5 animate-spin" />
                Расчет весов модели...
              </>
            ) : (
              <>
                <Sparkles className="w-4.5 h-4.5" />
                Запустить генерацию ассета
              </>
            )}
          </button>
        </form>
      </div>

      {/* Generation Workspace Interactive Outputs Screen */}
      <div className="lg:col-span-7 bg-slate-950 border border-slate-800/80 rounded-xl p-5 flex flex-col items-center justify-center min-h-[440px] relative overflow-hidden">
        
        {/* Absolute design aesthetic grids alignment for full console workspace structure */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-35" />

        {/* Empty State */}
        {!generating && !generatedAsset && !error && (
          <div className="text-center z-10 max-w-sm space-y-3">
            <div className="w-14 h-14 bg-slate-900 border border-slate-800/80 rounded-2xl flex items-center justify-center mx-auto shadow-inner text-cyan-400">
              <Command className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-semibold text-slate-100">Терминал готов к генерации</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Выберите модель из запущенных в левом селекторе, задайте желаемые параметры и отправьте промпт. Кодер CUDA и SM-пайплайны инициализируются автоматически.
            </p>
          </div>
        )}

        {/* Error State */}
        {!generating && error && (
          <div className="text-center z-10 max-w-md space-y-4 p-5 bg-red-950/20 border border-red-900/30 rounded-xl relative">
            <div className="w-14 h-14 bg-red-950/80 border border-red-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-inner text-red-400">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-semibold text-red-400">Ошибка генерации ассета</h4>
            <p className="text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap bg-slate-950/80 p-3 rounded border border-slate-900">
              {error}
            </p>
            <div className="text-[10px] text-slate-500 leading-relaxed">
              Убедитесь, что модель установлена и запущена в разделе <strong className="text-cyan-400">"Модели"</strong>. Загрузка весов во VRAM происходит по нажатию кнопки запуска.
            </div>
          </div>
        )}

        {/* Generating Loading States */}
        {generating && (
          <div className="text-center z-10 max-w-md space-y-5 animate-pulse">
            <div className="w-16 h-16 rounded-full border-t-2 border-r-2 border-cyan-400 animate-spin mx-auto pb-1" />
            <div className="space-y-2">
              <h5 className="text-xs font-mono text-cyan-400 uppercase tracking-widest font-semibold">Идет обсчет тензоров</h5>
              <div className="text-sm font-semibold text-slate-200 duration-1000">
                {stepsMessages[loadingStep]}
              </div>
              <p className="text-[11px] font-mono text-slate-500">
                Шаг {loadingStep + 1} из {stepsMessages.length} • Tesla A10 GPU Temperature: 68°C
              </p>
            </div>
          </div>
        )}

        {/* SUCCESS State: Generated Interactive Canvas & Models outputs */}
        {!generating && generatedAsset && (
          <div className="w-full z-10 flex flex-col h-full justify-between space-y-4">
            
            {/* Header info */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
              <div>
                <span className="text-[10px] font-mono text-cyan-450 uppercase font-semibold">Ассет успешно сгенерирован</span>
                <h4 className="text-xs font-mono text-slate-100 font-semibold">{generatedAsset.name}</h4>
              </div>
              <div className="flex gap-2 text-[11px] font-mono text-slate-500">
                <span>Размер: {generatedAsset.size}</span>
                <span>•</span>
                <span>Экспортирован</span>
              </div>
            </div>

            {/* Special Interactive Visualizers depending on selected type */}
            <div className="flex-1 flex items-center justify-center py-4 relative">
              
              {/* Mesh 3D spinning skeleton wireframe */}
              {activeModel?.type === 'mesh3d' && (
                <div className="w-full max-w-[280px] h-[180px] bg-slate-900/60 border border-slate-800/75 rounded-lg flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-slate-950/20" />
                  <div 
                    style={{ transform: `rotateY(${rotation3d}deg) rotateX(15deg)` }}
                    className="w-32 h-32 border border-dashed border-cyan-400 rotate-45 flex items-center justify-center transition-transform duration-75 relative rounded"
                  >
                    <div className="absolute inset-4 border border-indigo-400 flex items-center justify-center">
                      <div className="w-8 h-8 rounded-full border-2 border-pink-500 animate-ping" />
                    </div>
                    {/* Corner coordinates simulation */}
                    <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-cyan-400 rounded-full" />
                    <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-brand-magenta rounded-full" />
                    <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-pink-400 rounded-full" />
                    <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-emerald-400 rounded-full" />
                  </div>
                  <div className="absolute bottom-2 left-2 text-[9px] font-mono text-slate-500 space-y-0.5">
                    <div>Polygons: ~14.2K</div>
                    <div>Vertices: ~8.1K</div>
                    <div>Y-rotation: {rotation3d}°</div>
                  </div>
                </div>
              )}

              {/* Graphic SVG visualizer */}
              {activeModel?.type === 'graphic' && (
                <div className="w-full max-w-[280px] h-[180px] border border-slate-800 rounded bg-[#090d16] flex items-center justify-center overflow-hidden">
                  <iframe
                    title="visual-graphic-renderer"
                    src={generatedAsset.url}
                    className="w-full h-full border-none"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}

              {/* Cascade VFX Shaders simulator code */}
              {activeModel?.type === 'vfx' && (
                <div className="w-full max-w-md space-y-4">
                  <div className="flex gap-4">
                    <canvas 
                      ref={particleCanvasRef}
                      width={220}
                      height={140}
                      className="border border-slate-800 rounded bg-slate-950 shrink-0"
                    />
                    <div className="flex flex-col justify-center space-y-3 flex-1">
                      <div>
                        <label className="text-[10px] font-mono text-slate-500 uppercase block mb-1">Количество частиц: {particleCount}</label>
                        <input 
                          type="range" 
                          min="50" 
                          max="400" 
                          value={particleCount} 
                          onChange={(e) => setParticleCount(parseInt(e.target.value))}
                          className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-slate-500 uppercase block mb-1">Связывание физики: {particleSpeed}x</label>
                        <input 
                          type="range" 
                          min="0.5" 
                          max="3" 
                          step="0.1" 
                          value={particleSpeed} 
                          onChange={(e) => setParticleSpeed(parseFloat(e.target.value))}
                          className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Loop Synthesizer waveforms player */}
              {activeModel?.type === 'audio' && (
                <div className="w-full max-w-[280px] bg-slate-900 border border-slate-800 rounded-lg p-5 text-center space-y-3">
                  <div className="flex items-center justify-center gap-1.5 h-10 w-full mb-2">
                    {/* Animated Wave Indicator bars */}
                    {[1,2,3,4,5,6,7,8,9,10].map(i => (
                      <div 
                        key={i} 
                        style={{ height: isPlayingAudio ? `${Math.floor(Math.random() * 25) + 12}px` : '3px' }}
                        className="w-1 bg-cyan-400 rounded-full transition-all duration-300"
                      />
                    ))}
                  </div>
                  <button 
                    onClick={toggleSynthAudio}
                    className="px-4 py-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded font-mono text-xs text-cyan-400 flex items-center gap-1.5 mx-auto active:scale-95 transition-all cursor-pointer"
                  >
                    {isPlayingAudio ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Остановить воспроизведение
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-cyan-400" /> Прослушать петлю
                      </>
                    )}
                  </button>
                  <div className="text-[10px] font-mono text-slate-500">22.05 kHz Wav Export, Tile loop compliant</div>
                </div>
              )}

              {/* Video frame render controller preview */}
              {activeModel?.type === 'video' && (
                <div id="video-frame-clip" className="w-full max-w-[320px] bg-slate-950 border border-slate-800 rounded-lg h-[180px] relative overflow-hidden flex items-center justify-center">
                  {/* Dynamic background scanner grid */}
                  <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,243,255,0.03)_1px,transparent_1px)] bg-[size:100%_4px] animate-pulse pointer-events-none" />
                  
                  {/* Real-time wireframe animation depending on type */}
                  <div className="z-10 flex flex-col items-center justify-center space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      <span className="text-[9px] font-mono text-red-500 uppercase tracking-widest font-bold">ПОТОК ДВИЖЕНИЙ [PLAYING]</span>
                    </div>

                    {/* Character motion bones simulation */}
                    <div className="relative w-20 h-20 flex items-center justify-center">
                      {/* Body core */}
                      <div className="w-2.5 h-2.5 bg-cyan-400 rounded-full animate-bounce" />
                      {/* Animated limb lines */}
                      <svg className="absolute inset-0 w-full h-full stroke-cyan-400/50 stroke-2 fill-none">
                        <path d="M 40 22 L 40 45 M 40 30 L 25 38 M 40 30 L 55 38 M 40 45 L 30 65 M 40 45 L 50 65" className="animate-pulse" />
                        <circle cx="40" cy="18" r="5" stroke="#00e1ff" className="animate-bounce" />
                      </svg>
                      {/* Interactive face tracker points */}
                      <div className="absolute top-1 w-6 h-6 rounded-full border border-dashed border-pink-500/40 animate-spin" />
                    </div>

                    <div className="bg-slate-900/90 px-2.5 py-1 rounded border border-slate-800 text-[10px] font-mono text-cyan-400">
                      {activeModel.name} • Стабильный захват костей NPC
                    </div>
                  </div>

                  <span className="absolute bottom-2.5 right-2.5 bg-slate-950/80 font-mono text-[9px] text-slate-500 px-1.5 py-0.5 border border-slate-850 rounded">
                    00:00:04s [60 FPS]
                  </span>
                </div>
              )}

            </div>

            {/* Markdown description view or details */}
            <div className="bg-slate-900/60 p-4 rounded border border-slate-850 max-h-[120px] overflow-y-auto no-scrollbar">
              <div className="text-slate-300 text-xs font-sans space-y-1 leading-relaxed">
                <div className="font-semibold font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-1">Спецификация от Сниффера ядра:</div>
                <div className="whitespace-pre-line text-[11px] leading-relaxed font-mono">
                  {generatedAsset.description.split('<svg')[0]}
                </div>
              </div>
            </div>

            {/* Downloader toolbar */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
              <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Физический файл: {generatedAsset.url.replace('/data/assets/', '')}
              </span>
              <a 
                href={`/api/assets/download/${generatedAsset.url.replace('/data/assets/', '')}`}
                download
                className="px-4 py-2 bg-cyan-950 border border-cyan-500/20 hover:border-cyan-500/40 text-cyan-400 font-semibold rounded text-xs tracking-wider uppercase flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Скачать в ZIP/Формате
              </a>
            </div>

          </div>
        )}

      </div>

    </div>
  );
}
