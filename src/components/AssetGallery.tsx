import React, { useState } from 'react';
import { GameAsset, GameProject, AssetType } from '../types';
import { Folder, HardDrive, Filter, Trash2, Download, Eye, Plus, Calendar, AlertTriangle, X, Check, Grid, List, Search, Volume2, Sparkles } from 'lucide-react';
import { Wireframe3DViewer, AudioGeneratorPreview, VFXParticlePreview, BoneMotionPreview, VectorRenderingView } from './AssetPreviews';

interface AssetGalleryProps {
  token: string | null;
  assets: GameAsset[];
  projects: GameProject[];
  onReload: () => void;
}

export default function AssetGallery({ token, assets, projects, onReload }: AssetGalleryProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all'); // 'all', 'unassigned', or projId
  const [selectedType, setSelectedType] = useState<string>('all'); // 'all' or AssetType
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals / dialog states
  const [showNewProj, setShowNewProj] = useState(false);
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');

  // Proj deletion double choices state
  const [deleteProjState, setDeleteProjState] = useState<GameProject | null>(null);

  // Asset viewer modal
  const [viewingAsset, setViewingAsset] = useState<GameAsset | null>(null);

  // Custom asset deletion state to bypass native window.confirm blocked by iframes
  const [deleteAssetChoice, setDeleteAssetChoice] = useState<GameAsset | null>(null);

  const assetTypesList: Array<{ value: string; label: string }> = [
    { value: 'all', label: 'Все форматы' },
    { value: 'mesh3d', label: '3D Модели (.obj)' },
    { value: 'graphic', label: 'Текстуры / Графика' },
    { value: 'audio', label: 'Музыка / Звуки' },
    { value: 'video', label: 'Анимации / Трейлеры' },
    { value: 'vfx', label: 'Эффекты VFX' }
  ];

  // Filters calculation
  const filteredAssets = assets.filter(a => {
    // Project filter
    if (selectedProjectId === 'unassigned' && a.projectId) return false;
    if (selectedProjectId !== 'all' && selectedProjectId !== 'unassigned' && a.projectId !== selectedProjectId) return false;
    
    // Type filter
    if (selectedType !== 'all' && a.type !== selectedType) return false;
    
    // Search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const nameMatch = a.name.toLowerCase().includes(query);
      const descMatch = a.description.toLowerCase().includes(query);
      return nameMatch || descMatch;
    }

    return true;
  });

  // Handle create project
  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projName.trim()) return;

    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: projName,
          description: projDesc
        })
      });

      if (res.ok) {
        setProjName('');
        setProjDesc('');
        setShowNewProj(false);
        onReload();
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Handle project remove
  async function handleConfirmDeleteProject(deleteAssets: boolean) {
    if (!deleteProjState) return;

    try {
      const res = await fetch('/api/projects/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          projectId: deleteProjState.id,
          deleteAssets
        })
      });

      if (res.ok) {
        setDeleteProjState(null);
        setSelectedProjectId('all');
        onReload();
      }
    } catch (e) {
      console.error(e);
    }
  }

  // Handle single asset delete from custom safe modal
  async function handleDeleteAsset(assetId: string) {
    try {
      const res = await fetch(`/api/assets/${assetId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (res.ok) {
        if (viewingAsset?.id === assetId) setViewingAsset(null);
        onReload();
      }
    } catch (e) {
      console.error("Asset deletion failed", e);
    }
  }

  async function handleConfirmDeleteAsset() {
    if (!deleteAssetChoice) return;
    await handleDeleteAsset(deleteAssetChoice.id);
    setDeleteAssetChoice(null);
  }

  return (
    <div id="assets-management-suite" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      
      {/* SIDEBAR: Projects structure control (Left 3-grid) */}
      <div className="lg:col-span-3 space-y-4">
        
        {/* Projects card frame */}
        <div className="bg-slate-900/40 border border-slate-800/70 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400">Проекты ассетов</span>
            <button 
              onClick={() => setShowNewProj(true)}
              className="p-1 hover:bg-slate-800/80 rounded h-6 w-6 text-cyan-400 hover:text-cyan-300 transition-colors flex items-center justify-center cursor-pointer"
              title="Создать новый проект"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Quick List select projects */}
          <div className="space-y-1 font-mono text-xs">
            <button 
              onClick={() => setSelectedProjectId('all')}
              className={`w-full text-left px-3 py-2 rounded flex items-center justify-between transition-colors cursor-pointer ${selectedProjectId === 'all' ? 'bg-cyan-950/70 text-cyan-400 border border-cyan-500/20' : 'text-slate-400 hover:bg-slate-850 hover:text-slate-200'}`}
            >
              <span className="flex items-center gap-2"><Grid className="w-3.5 h-3.5" /> Вся галерея</span>
              <span className="text-[10px] bg-slate-800 px-1 rounded text-slate-500">{assets.length}</span>
            </button>
            <button 
              onClick={() => setSelectedProjectId('unassigned')}
              className={`w-full text-left px-3 py-2 rounded flex items-center justify-between transition-colors cursor-pointer ${selectedProjectId === 'unassigned' ? 'bg-cyan-950/70 text-cyan-400 border border-cyan-500/20' : 'text-slate-400 hover:bg-slate-850 hover:text-slate-200'}`}
            >
              <span className="flex items-center gap-2"><Folder className="w-3.5 h-3.5" /> Без проекта (общие)</span>
              <span className="text-[10px] bg-slate-800 px-1 rounded text-slate-500">{assets.filter(a => !a.projectId).length}</span>
            </button>

            {projects.map(p => {
              const projAssetsCount = assets.filter(a => a.projectId === p.id).length;
              const isSelected = selectedProjectId === p.id;
              return (
                <div key={p.id} className="relative group/proj flex items-center">
                  <button 
                    onClick={() => setSelectedProjectId(p.id)}
                    className={`w-full text-left pl-3 pr-8 py-2 rounded flex items-center justify-between transition-colors cursor-pointer truncate ${isSelected ? 'bg-indigo-950/70 text-indigo-300 border border-indigo-500/20' : 'text-slate-450 hover:bg-slate-850 hover:text-slate-200'}`}
                  >
                    <span className="flex items-center gap-2 truncate text-xs">
                      <Folder className="w-3.5 h-3.5 text-indigo-400 grow-0 shrink-0" />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="text-[10px] bg-slate-800 px-1 rounded text-slate-500 ml-1">{projAssetsCount}</span>
                  </button>
                  <button 
                    onClick={() => setDeleteProjState(p)}
                    className="absolute right-1 text-slate-500 hover:text-red-400 opacity-0 group-hover/proj:opacity-100 p-1 rounded transition-opacity cursor-pointer"
                    title="Удалить проект"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dynamic active info card for selected project scope */}
        {selectedProjectId !== 'all' && selectedProjectId !== 'unassigned' && (
          <div className="bg-slate-900/10 border border-slate-850/60 rounded-xl p-4 space-y-2">
            {(() => {
              const pr = projects.find(p => p.id === selectedProjectId);
              if (!pr) return null;
              return (
                <>
                  <div className="text-xs font-semibold text-slate-100">{pr.name}</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-sans">{pr.description}</p>
                  <div className="text-[9px] font-mono text-slate-500 flex items-center gap-1.5 pt-1.5 border-t border-slate-800">
                    <Calendar className="w-3.5 h-3.5" /> Создан: {new Date(pr.createdAt).toLocaleDateString()}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>

      {/* CORE FRAME: Bento layouts (Right 9-grid) */}
      <div className="lg:col-span-9 space-y-4">
        
        {/* Search and Filters headers */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-550" />
            <input 
              type="text"
              placeholder="Поиск по названию или промпту..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900/65 border border-slate-850 rounded px-9 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Formats Tabs switcher */}
          <div className="flex overflow-x-auto gap-1 w-full sm:w-auto p-1 bg-slate-900/40 border border-slate-850/70 rounded-lg no-scrollbar">
            {assetTypesList.map(type => (
              <button
                key={type.value}
                onClick={() => setSelectedType(type.value)}
                className={`px-3 py-1.5 rounded-md text-[11px] font-mono truncate transition-all cursor-pointer ${selectedType === type.value ? 'bg-cyan-950 text-cyan-400 font-semibold' : 'text-slate-400 hover:text-slate-250 hover:bg-slate-850/50'}`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        {/* Empty matching filters state */}
        {filteredAssets.length === 0 && (
          <div className="text-center py-16 bg-slate-900/20 border border-dashed border-slate-850 rounded-xl max-w-md mx-auto space-y-2 mt-4">
            <HardDrive className="w-10 h-10 text-slate-500 mx-auto" />
            <h4 className="text-xs font-mono font-semibold text-slate-400">Галерея пуста</h4>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
              По заданным критериям фильтра проектов и форматов файлов ассетов не обнаружено. Сгенерируйте и экспортируйте файлы!
            </p>
          </div>
        )}

        {/* Dynamic Bento grid of assets */}
        {filteredAssets.length > 0 && (
          <div id="artifacts-grid" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {filteredAssets.map(asset => {
              const proj = projects.find(p => p.id === asset.projectId);
              return (
                <div 
                  key={asset.id} 
                  className="bg-slate-900/50 hover:bg-slate-900/80 border border-slate-850/60 rounded-xl p-4 flex flex-col justify-between h-[180px] group transition-all hover:scale-[1.01] overflow-hidden relative shadow-md"
                >
                  {/* Subtle category badge indicators absolute top */}
                  <div className="flex items-center justify-between z-10">
                    <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-950 border border-slate-850 uppercase text-slate-450 tracking-wider">
                      {asset.type.toUpperCase() === 'MESH3D' ? '3D MESH' : asset.type}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">{asset.size}</span>
                  </div>

                  {/* Body preview area */}
                  <div className="my-2 select-none overflow-hidden grow flex flex-col justify-center gap-1">
                    <div className="font-semibold text-xs text-slate-200 truncate group-hover:text-cyan-400 transition-colors" title={asset.name}>
                      {asset.name}
                    </div>
                    
                    {/* Inline small preview placeholder or snippet prompt */}
                    <p className="text-[10px] text-slate-500 line-clamp-2 leading-relaxed italic pr-2">
                      &ldquo;{asset.meta?.prompt || asset.description}&rdquo;
                    </p>
                  </div>

                  {/* Absolute metadata bottom */}
                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 z-10">
                    <span className="text-[9px] font-mono text-indigo-400 truncate max-w-[110px]" title={proj ? proj.name : 'Свободный ассет'}>
                      {proj ? `▶ ${proj.name}` : 'Общая галерея'}
                    </span>
                    
                    {/* Actions toolbar */}
                    <div className="flex gap-1">
                      <button 
                        onClick={() => setViewingAsset(asset)}
                        className="p-1.5 bg-slate-955 border border-slate-800 hover:border-slate-700 hover:text-cyan-400 rounded text-slate-400 transition-colors cursor-pointer"
                        title="Просмотреть спецификацию"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <a 
                        href={`/api/assets/download/${path.basename(asset.url)}`}
                        download
                        className="p-1.5 bg-slate-955 border border-slate-800 hover:border-slate-700 hover:text-emerald-400 rounded text-slate-400 transition-colors cursor-pointer"
                        title="Скачать на ПК"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button 
                        onClick={() => setDeleteAssetChoice(asset)}
                        className="p-1.5 bg-slate-955 border border-slate-800 hover:border-red-500 hover:text-red-400 rounded text-slate-400 transition-colors cursor-pointer"
                        title="Удалить с диска"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* MODAL: Creating New Project Dialog */}
      {showNewProj && (
        <div className="fixed inset-0 bg-slate-950/80 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <span className="text-xs font-mono font-bold text-cyan-400 uppercase">Новый виртуальный проект</span>
              <button onClick={() => setShowNewProj(false)} className="text-slate-450 hover:text-slate-300 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wide mb-1.5">Название проекта</label>
                <input 
                  type="text" 
                  required
                  placeholder="Medieval RPG Remake"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-200 placeholder-slate-650 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wide mb-1.5">Описание / Цель</label>
                <textarea 
                  rows={3}
                  placeholder="Генерация атмосферных элементов замка и фоновых лупов..."
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-200 placeholder-slate-650 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => setShowNewProj(false)} className="px-3.5 py-1.5 bg-slate-800 text-slate-300 rounded text-xs hover:bg-slate-750 transition-all font-mono">Отмена</button>
                <button type="submit" className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs transition-all font-mono font-semibold shadow-lg">Создать</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Project Deletion Dual options (As mandated!) */}
      {deleteProjState && (
        <div className="fixed inset-0 bg-slate-950/85 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl w-full max-w-md space-y-4 shadow-2xl relative">
            <div className="flex gap-3 text-amber-400 items-start pb-2 border-b border-slate-800">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-xs font-mono uppercase tracking-wide text-slate-200">Параметры удаления проекта</h4>
                <p className="text-[11px] font-mono text-amber-300/80 mt-1">Проект: {deleteProjState.name}</p>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed font-sans">
              При удалении проекта из системы вы можете выбрать, что сделать со сгенерированными ассетами, которые были привязаны к нему:
            </p>

            <div className="space-y-2.5 pt-1.5">
              {/* Option 1: Delete project & physically delete files */}
              <button 
                onClick={() => handleConfirmDeleteProject(true)}
                className="w-full py-3 px-4 bg-red-950/40 border border-red-500/20 hover:border-red-500/40 text-red-200 hover:bg-red-950/60 rounded text-left flex items-start gap-3 transition-all cursor-pointer"
              >
                <div className="mt-0.5 font-bold uppercase text-[10px] bg-red-900 px-1.5 rounded shrink-0">ОПЦИЯ A</div>
                <div className="space-y-0.5">
                  <div className="text-[11px] font-semibold font-mono">Удалить проект вместе со всеми ассетами</div>
                  <div className="text-[10px] font-sans text-red-300/70">Физически удалит файлы ассетов с раздела NVMe Intelion. Освободит место!</div>
                </div>
              </button>

              {/* Option 2: Delete project only, keep assets in unassigned */}
              <button 
                onClick={() => handleConfirmDeleteProject(false)}
                className="w-full py-3 px-4 bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-200 rounded text-left flex items-start gap-3 transition-all cursor-pointer"
              >
                <div className="mt-0.5 font-bold uppercase text-[10px] bg-slate-800 px-1.5 rounded shrink-0">ОПЦИЯ B</div>
                <div className="space-y-0.5">
                  <div className="text-[11px] font-semibold font-mono">Удалить только проект (название)</div>
                  <div className="text-[10px] font-sans text-slate-400">Сохранит все ассеты. Они будут отвязаны и перенесены в Общую галерею.</div>
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-3 text-xs">
              <button onClick={() => setDeleteProjState(null)} className="px-4 py-2 bg-slate-800 text-slate-300 hover:bg-slate-750 font-mono rounded cursor-pointer">Отмена</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Full Asset viewer inspect spec info */}
      {viewingAsset && (
        <div className="fixed inset-0 bg-slate-950/85 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-2xl p-6 rounded-xl space-y-4 shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <div>
                <span className="text-[9px] font-mono text-cyan-400 uppercase px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/20 mr-2">{viewingAsset.type}</span>
                <span className="font-mono text-slate-300 text-xs font-semibold">{viewingAsset.name}</span>
              </div>
              <button onClick={() => setViewingAsset(null)} className="text-slate-450 hover:text-slate-250 cursor-pointer"><X className="w-4.5 h-4.5" /></button>
            </div>

            {/* Dynamic Interactive Render Previews depending on Asset Type */}
            <div className="space-y-1.5">
              <span className="block text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest">Интерактивный плеер ассета</span>
              {viewingAsset.type === 'mesh3d' && (
                <Wireframe3DViewer url={viewingAsset.url} objText={viewingAsset.description} />
              )}
              {viewingAsset.type === 'audio' && (
                <AudioGeneratorPreview url={viewingAsset.url} name={viewingAsset.name} />
              )}
              {viewingAsset.type === 'vfx' && (
                <VFXParticlePreview configText={viewingAsset.description} />
              )}
              {viewingAsset.type === 'video' && (
                <BoneMotionPreview />
              )}
              {viewingAsset.type === 'graphic' && (
                <VectorRenderingView url={viewingAsset.url} svgSource={viewingAsset.description} />
              )}
            </div>

            {/* Spec breakdown details info */}
            <div className="space-y-3 font-mono text-xs text-slate-400 bg-slate-950/70 p-4 rounded border border-slate-850/60 leading-relaxed">
              <div className="text-slate-200 text-sm font-semibold border-b border-slate-900 pb-1.5 font-sans mb-2">Технические данные ассета</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2 border-b border-slate-900">
                <div>Метка файла: <span className="text-slate-100">{viewingAsset.id}</span></div>
                <div>Размер диска: <span className="text-slate-100">{viewingAsset.size}</span></div>
                <div>Модель создатель: <span className="text-slate-100 capitalize">{viewingAsset.meta?.modelUsed || 'Не указана'}</span></div>
                <div>Время генерации: <span className="text-slate-100">{new Date(viewingAsset.timestamp).toLocaleTimeString()}</span></div>
              </div>
              {viewingAsset.meta?.prompt && (
                <div className="py-1">
                  <div className="text-slate-500 text-[10px] uppercase">Промпт синтезатора:</div>
                  <div className="text-slate-350 italic">&ldquo;{viewingAsset.meta.prompt}&rdquo;</div>
                </div>
              )}
              <div className="pt-2">
                <div className="text-slate-500 text-[10px] uppercase mb-1">Спецификация и весовые кодовые каркасы:</div>
                <div className="bg-slate-900 p-3 rounded font-mono text-[11px] text-slate-300 overflow-x-auto whitespace-pre-line max-h-[160px] no-scrollbar leading-relaxed">
                  {viewingAsset.description}
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-3">
              <button onClick={() => setViewingAsset(null)} className="px-4 py-2 bg-slate-800 text-slate-350 hover:bg-slate-750 font-mono text-xs rounded cursor-pointer">Закрыть</button>
              <a 
                href={`/api/assets/download/${path.basename(viewingAsset.url)}`}
                className="px-4 py-2 bg-cyan-700 hover:bg-cyan-600 text-white font-mono text-xs rounded flex items-center gap-1.5 cursor-pointer font-semibold"
                download
              >
                <Download className="w-3.5 h-3.5" /> Скачать в ZIP
              </a>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Custom Asset Deletion Confirm bypass native confirm */}
      {deleteAssetChoice && (
        <div className="fixed inset-0 bg-slate-950/85 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl w-full max-w-sm space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 bg-red-950/40 text-red-500 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
              <Trash2 className="w-5 h-5 shadow-[0_0_12px_rgba(239,68,68,0.2)]" />
            </div>
            
            <div className="space-y-1">
              <h4 className="font-semibold text-xs font-mono uppercase tracking-wide text-slate-200">Безвозвратное удаление</h4>
              <p className="text-[11px] font-mono text-red-400 truncate max-w-full px-2" title={deleteAssetChoice.name}>
                {deleteAssetChoice.name}
              </p>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
              Вы действительно хотите удалить этот файл ассета со всенаправленного хранилища Intelion? Операция удаления окончательна.
            </p>

            <div className="flex gap-2.5 pt-1.5 justify-center">
              <button 
                onClick={() => setDeleteAssetChoice(null)}
                className="px-4 py-2 border border-slate-800 hover:border-slate-700 bg-slate-950 text-slate-300 font-mono text-xs rounded cursor-pointer active:scale-95 transition-all"
              >
                Отмена
              </button>
              <button 
                onClick={handleConfirmDeleteAsset}
                className="px-5 py-2 bg-red-950 hover:bg-red-800 text-red-100 font-mono text-xs font-semibold rounded cursor-pointer active:scale-95 transition-all"
              >
                Удалить (.ext)
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// Helper to get active filename
const path = {
  basename: function(p: string) {
    if (!p) return '';
    return p.substring(p.lastIndexOf('/') + 1);
  }
};
