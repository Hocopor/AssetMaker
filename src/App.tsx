import React, { useState, useEffect } from 'react';
import { ModelDetail, GameProject, GameAsset } from './types';
import Dashboard from './components/Dashboard';
import ModelRunner from './components/ModelRunner';
import AssetGallery from './components/AssetGallery';
import DeployGuide from './components/DeployGuide';
import { Cpu, HardDrive, LayoutDashboard, Sliders, Play, Settings, LogOut, Lock, KeyRound, Sparkles, FolderOpen, RotateCw, CheckCircle2, ChevronRight, Ban } from 'lucide-react';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('intelion-token-2026'));
  const [activeTab, setActiveTab] = useState<'dashboard' | 'models' | 'workspace' | 'gallery' | 'guide'>('dashboard');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Loaded database state
  const [models, setModels] = useState<ModelDetail[]>([]);
  const [projects, setProjects] = useState<GameProject[]>([]);
  const [assets, setAssets] = useState<GameAsset[]>([]);
  const [loadingDb, setLoadingDb] = useState(true);

  // Quick navigation shortcut passes to workspace
  const [shortcutModelId, setShortcutModelId] = useState<string>('');

  // Polling tracker for model installations
  const [installingIds, setInstallingIds] = useState<Set<string>>(new Set());

  // Reload handler calls
  async function loadBackendData() {
    if (!token) return;
    try {
      // Reload models
      const mRes = await fetch('/api/models', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (mRes.ok) {
        const mData = await mRes.json();
        setModels(mData);
      } else if (mRes.status === 401) {
        // Token expired/invalidated
        handleLogout();
        return;
      }

      // Reload projects
      const pRes = await fetch('/api/projects', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (pRes.ok) {
        const pData = await pRes.json();
        setProjects(pData);
      }

      // Reload assets
      const aRes = await fetch('/api/assets', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (aRes.ok) {
        const aData = await aRes.json();
        setAssets(aData);
      }
    } catch (e) {
      console.error("Failed to load server database objects", e);
    } finally {
      setLoadingDb(false);
    }
  }

  useEffect(() => {
    if (token) {
      loadBackendData();
    } else {
      setLoadingDb(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;

    const anyInstalling = models.some(m => m.installStatus === 'installing') || installingIds.size > 0;

    if (anyInstalling) {
      const interval = setInterval(async () => {
        try {
          const response = await fetch('/api/models', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            const freshModels = await response.json();
            setModels(freshModels);
            
            setInstallingIds(prev => {
              const next = new Set(prev);
              freshModels.forEach((m: any) => {
                if (m.installStatus === 'installed' || m.installStatus === 'not_installed') {
                  next.delete(m.id);
                }
              });
              return next;
            });
          }
        } catch (e) {
          console.warn("Progress update failed", e);
        }
      }, 2500);

      return () => clearInterval(interval);
    }
  }, [token, models, installingIds]);

  // Auth form submissions
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;

    setSubmittingAuth(true);
    setAuthError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();
      if (data.success && data.token) {
        localStorage.setItem('intelion-token-2026', data.token);
        setToken(data.token);
        setAuthError(null);
      } else {
        setAuthError(data.error || 'Сбой аутентификации');
      }
    } catch (err) {
      setAuthError('Не удалось подключиться к серверу аутентификации Express');
    } finally {
      setSubmittingAuth(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('intelion-token-2026');
    setToken(null);
    setModels([]);
    setProjects([]);
    setAssets([]);
  }

  // Model states actions
  async function toggleInstallModel(modelId: string, currentStatus: string) {
    const isInstalled = currentStatus === 'installed';
    const endpoint = isInstalled ? '/api/models/uninstall' : '/api/models/install';
    
    setInstallingIds(prev => {
      const copy = new Set(prev);
      if (isInstalled) {
        copy.delete(modelId);
      } else {
        copy.add(modelId);
      }
      return copy;
    });

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ id: modelId })
      });

      if (res.ok) {
        await loadBackendData();
      }
    } catch {
      setInstallingIds(prev => {
        const copy = new Set(prev);
        copy.delete(modelId);
        return copy;
      });
    }
  }

  async function toggleRunModel(modelId: string, currentStatus: string) {
    const isRunning = currentStatus === 'running';
    const endpoint = isRunning ? '/api/models/stop' : '/api/models/start';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ id: modelId })
      });

      if (res.ok) {
        await loadBackendData();
      }
    } catch (e) {
      console.error(e);
    }
  }

  const runningModels = models.filter(m => m.runStatus === 'running');
  const totalNVMeSize = 256.0;
  const installedSum = models.filter(m => m.installStatus === 'installed').reduce((acc, current) => acc + current.diskSize, 0);

  // Authentication Screen Layout
  if (!token) {
    return (
      <div id="login-frame" className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden font-sans">
        {/* Sleek cyber grids */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:32px_32px] opacity-25" />
        <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] rounded-full bg-gradient-to-tr from-cyan-400/10 to-indigo-500/0 blur-[130px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full bg-gradient-to-bl from-brand-magenta/10 to-purple-500/0 blur-[130px]" />

        <div className="bg-slate-900 border border-slate-800/80 w-full max-w-sm p-8 rounded-2xl space-y-6 shadow-2xl relative z-10 transition-all">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-slate-955 border border-slate-800 rounded-xl flex items-center justify-center mx-auto text-cyan-400 shadow-inner">
              <Cpu className="w-6 h-6 animate-pulse" />
            </div>
            <h2 className="text-sm font-bold font-mono text-slate-100 uppercase tracking-widest leading-none pt-1">Intelion Cloud Node</h2>
            <p className="text-xs text-slate-500 font-sans">Вход в панель управления игровыми ассетами</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-450">Имя администратора (Username)</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-600" />
                <input 
                  type="text" 
                  required
                  placeholder="admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded px-10 py-2.5 text-xs text-slate-200 placeholder-slate-700 font-sans focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-450">Пароль (SHA-255 SHA256 SHA-Hash Check)</label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3 w-4 h-4 text-slate-600" />
                <input 
                  type="password" 
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded px-10 py-2.5 text-xs text-slate-200 placeholder-slate-700 font-sans focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {authError && (
              <div className="p-3 bg-red-950/45 border border-red-500/20 rounded text-[11px] font-mono text-red-400">
                ⚠️ {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-3 bg-gradient-to-r from-cyan-600 via-indigo-600 to-indigo-700 hover:from-cyan-500 hover:to-indigo-500 text-white font-semibold rounded text-xs uppercase tracking-wider font-mono flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {submittingAuth ? 'Проверка хэша...' : 'Подключиться к ноде'}
            </button>
          </form>

          <div className="text-[10px] font-mono text-center text-slate-600 border-t border-slate-850/60 pt-4 leading-relaxed">
            По умолчанию настроено:<br />
            User: <span className="text-slate-500">admin</span> • Pass: <span className="text-slate-500">intelion2026</span><br />
            Локальные хэши считываются из реестра .env
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="fullstack-applet" className="min-h-screen bg-slate-950 text-slate-200 font-sans flex flex-col justify-between">
      
      {/* Top Banner Navigation */}
      <header className="border-b border-slate-900 bg-slate-900/40 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          
          {/* Logo brand and metadata stats link */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-cyan-950/70 border border-cyan-500/30 rounded-lg flex items-center justify-center text-cyan-400 font-bold shadow-inner">
              <Cpu className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-xs font-mono font-bold text-slate-100 uppercase tracking-widest">INTELION CLOUD</span>
              <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono mt-0.5 leading-none">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Tesla A10 SM-Online
              </span>
            </div>
          </div>

          {/* Inner 5 views active switchers */}
          <nav className="flex items-center overflow-x-auto gap-1 p-1 bg-slate-950/50 border border-slate-850/80 rounded-lg max-w-full no-scrollbar">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all cursor-pointer ${activeTab === 'dashboard' ? 'bg-cyan-950/80 text-cyan-400 border border-cyan-500/10' : 'text-slate-450 hover:text-slate-200 hover:bg-slate-900/50'}`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" /> Телеметрия ({runningModels.length})
            </button>
            <button 
              onClick={() => setActiveTab('models')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all cursor-pointer ${activeTab === 'models' ? 'bg-cyan-950/80 text-cyan-400 border border-cyan-500/10' : 'text-slate-450 hover:text-slate-200 hover:bg-slate-900/50'}`}
            >
              <Sliders className="w-3.5 h-3.5" /> Модели ({models.length})
            </button>
            <button 
              onClick={() => {
                setActiveTab('workspace');
                // clear select helper
                setShortcutModelId('');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all cursor-pointer ${activeTab === 'workspace' ? 'bg-cyan-950/80 text-cyan-400 border border-cyan-500/10' : 'text-slate-450 hover:text-slate-200 hover:bg-slate-900/50'}`}
            >
              <Play className="w-3.5 h-3.5" /> Генератор
            </button>
            <button 
              onClick={() => setActiveTab('gallery')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all cursor-pointer ${activeTab === 'gallery' ? 'bg-cyan-950/80 text-cyan-400 border border-cyan-500/10' : 'text-slate-450 hover:text-slate-200 hover:bg-slate-900/50'}`}
            >
              <FolderOpen className="w-3.5 h-3.5" /> Галерея
            </button>
            <button 
              onClick={() => setActiveTab('guide')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all cursor-pointer ${activeTab === 'guide' ? 'bg-cyan-950/80 text-cyan-400 border border-cyan-500/10' : 'text-slate-450 hover:text-slate-200 hover:bg-slate-900/50'}`}
            >
              <Settings className="w-3.5 h-3.5" /> Деплой / Caddy
            </button>
          </nav>

          {/* Right logout side */}
          <div className="flex gap-2.5 items-center">
            <span className="text-[10px] font-mono text-slate-450 uppercase tracking-widest hidden sm:inline">Admin User: info</span>
            <button 
              onClick={handleLogout}
              className="p-1.5 h-8.5 w-8.5 text-slate-500 hover:text-red-400 bg-slate-950/40 hover:bg-red-950/10 border border-slate-850/60 rounded flex items-center justify-center transition-colors cursor-pointer"
              title="Выйти из платформы"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

        </div>
      </header>

      {/* Main Core Router Workspace Wrapper */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 flex-1 w-full relative">
        {loadingDb ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 select-none">
            <RotateCw className="w-10 h-10 animate-spin text-cyan-400 mb-3" />
            <p className="text-sm font-mono tracking-widest uppercase">Загрузка реестров базы данных...</p>
          </div>
        ) : (
          <div className="transition-all animate-fade-in duration-300">
            {activeTab === 'dashboard' && (
              <Dashboard token={token} activeModelCount={runningModels.length} />
            )}

            {activeTab === 'models' && (
              <div id="models-checklist-control" className="space-y-6">
                
                {/* Visual model parameters description header */}
                <div className="flex flex-col sm:flex-row items-baseline gap-4 justify-between border-b border-slate-900 pb-3">
                  <div>
                    <h3 className="text-sm font-semibold font-mono text-slate-100 uppercase tracking-wider">Панель управления деплоем по сокетам</h3>
                    <p className="text-xs text-slate-500 font-sans mt-0.5">Качественная установка моделей во внутренний NVMe каталог без cross-socket задержек.</p>
                  </div>
                  <div className="flex gap-4 font-mono text-xs text-slate-400">
                    <span>Выделено NVMe: <strong>{installedSum.toFixed(1)} GB</strong> / {totalNVMeSize} GB</span>
                    <span>•</span>
                    <span>В работе: <strong>{runningModels.length}</strong></span>
                  </div>
                </div>

                {/* Main 15 Neural networks status Checklist cards elements */}
                <div id="models-checklist-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {models.map(model => {
                    const isInstalling = installingIds.has(model.id) || model.installStatus === 'installing';
                    const isInstalled = model.installStatus === 'installed';
                    const isRunning = model.runStatus === 'running';

                    return (
                      <div 
                        key={model.id}
                        className={`border rounded-xl p-5 flex flex-col justify-between h-[230px] transition-all relative ${isRunning ? 'bg-indigo-950/20 border-indigo-500/30' : 'bg-slate-900/30 border-slate-850/60 hover:border-slate-800'}`}
                      >
                        {/* Dynamic background lighting for running computes */}
                        {isRunning && (
                          <div className="absolute inset-0 bg-cyan-400/2 rounded-xl blur-lg pointer-events-none" />
                        )}

                        <div className="space-y-2">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">{model.developer}</span>
                              <h4 className="text-xs font-mono font-bold text-slate-100 mt-0.5">{model.name}</h4>
                            </div>
                            
                            {/* Detailed status Badge */}
                            {isInstalling ? (
                              <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-500/20 text-[9px] font-mono font-semibold animate-pulse flex items-center gap-1">
                                <RotateCw className="w-2.5 h-2.5 animate-spin" /> Загрузка {model.progress ? `${model.progress}%` : "0%"}...
                              </span>
                            ) : isRunning ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-500/20 text-[9px] font-mono font-semibold flex items-center gap-1">
                                <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" /> В РАБОТЕ
                              </span>
                            ) : isInstalled ? (
                              <span className="px-2 py-0.5 rounded bg-slate-850 text-slate-400 border border-slate-800 text-[9px] font-mono font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-slate-500" /> УСТАНОВЛЕНА
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-950 text-slate-600 text-[9px] font-mono border border-slate-900 font-semibold">НЕ УСТАНОВЛЕНА</span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-400 leading-relaxed font-sans line-clamp-2" title={model.description}>
                            {model.description}
                          </p>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {model.tags.map((tag, i) => (
                              <span key={i} className="text-[9px] font-mono bg-slate-900 border border-slate-850/80 px-2 py-0.5 text-slate-500 rounded">
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Interactive install and run actions elements tools */}
                        <div className="pt-4 border-t border-slate-900/60 flex items-center justify-between gap-2 text-xs">
                          <div className="font-mono text-[10px] text-slate-500 space-y-0.5">
                            <div>Размер: {model.diskSize} ГБ</div>
                            <div>CPU-Pin: {model.vramRequired} ГБ VRAM</div>
                          </div>

                          <div className="flex gap-2">
                            {/* Toggle Install checkbox */}
                            <button
                              disabled={isInstalling}
                              onClick={() => toggleInstallModel(model.id, model.installStatus)}
                              className={`px-3 py-1.5 rounded text-[10px] uppercase font-mono font-semibold tracking-wider transition-colors cursor-pointer ${isInstalled ? 'bg-red-950/20 text-red-400 border border-red-900/40 hover:bg-red-950/50' : 'bg-cyan-950 text-cyan-400 border border-cyan-500/20 hover:bg-cyan-900/50'}`}
                            >
                              {isInstalling ? 'Деплой...' : isInstalled ? 'Удалить веса' : 'Установить веса'}
                            </button>

                            {/* Toggle Start Compute pipeline */}
                            {isInstalled && (
                              <button
                                onClick={() => toggleRunModel(model.id, model.runStatus)}
                                className={`px-3 py-1.5 rounded text-[10px] uppercase font-mono font-semibold tracking-wider transition-colors cursor-pointer flex items-center gap-1 ${isRunning ? 'bg-slate-800 text-slate-350 hover:bg-slate-750' : 'bg-emerald-950 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-900/50'}`}
                              >
                                {isRunning ? 'Выключить' : 'В работу'}
                              </button>
                            )}

                            {/* Shortcut launcher interface links if starts */}
                            {isRunning && (
                              <button
                                onClick={() => {
                                  setShortcutModelId(model.id);
                                  setActiveTab('workspace');
                                }}
                                className="p-1.5 rounded bg-cyan-900/50 text-cyan-400 border border-cyan-500/30 hover:border-cyan-400/50 flex items-center justify-center transition-colors cursor-pointer"
                                title="Перейти в интерфейс взаимодействия"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={activeTab === 'workspace' ? 'block' : 'hidden'}>
              <ModelRunner 
                token={token} 
                runningModels={runningModels} 
                projects={projects} 
                initialSelectedModelId={shortcutModelId}
                onAssetSaved={loadBackendData}
              />
            </div>

            {activeTab === 'gallery' && (
              <AssetGallery 
                token={token} 
                assets={assets} 
                projects={projects} 
                onReload={loadBackendData} 
              />
            )}

            {activeTab === 'guide' && (
              <DeployGuide />
            )}
          </div>
        )}
      </main>

      {/* humble developer copyright footnotes */}
      <footer className="border-t border-slate-900/80 bg-slate-950/50 py-5">
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] font-mono text-slate-600">
          <div>© 2026 Intelion.cloud Node Pipeline. Все права сохранены.</div>
          <div>Масштабируемый распределенный хостинг ИИ-моделей Tesla A10 PCIE</div>
        </div>
      </footer>

    </div>
  );
}
