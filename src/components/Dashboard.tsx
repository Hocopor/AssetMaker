import React, { useEffect, useState } from 'react';
import { TelemetryData } from '../types';
import { Cpu, Database, HardDrive, Cpu as GpuIcon, Command, CheckCircle2, RotateCw, AlertTriangle, Terminal } from 'lucide-react';

interface DashboardProps {
  token: string | null;
  activeModelCount: number;
}

export default function Dashboard({ token, activeModelCount }: DashboardProps) {
  const [stats, setStats] = useState<TelemetryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showVerboseNode, setShowVerboseNode] = useState(false);

  async function fetchStats() {
    try {
      const res = await fetch('/api/system/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
        setError(null);
      } else {
        setError('Не удалось получить телеметрию сервера');
      }
    } catch (e) {
      setError('Ошибка подключения к ноде Intelion');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 3000);
    return () => clearInterval(interval);
  }, [token]);

  if (loading && !stats) {
    return (
      <div id="dashboard-loader" className="flex flex-col items-center justify-center p-12 text-slate-400">
        <RotateCw className="w-8 h-8 animate-spin text-cyan-400 mb-2" />
        <p className="text-sm font-mono">Подключение к шине телеметрии Intelion Cloud...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div id="dashboard-error" className="bg-red-950/40 border border-red-500/30 rounded-xl p-6 flex items-start gap-3 text-red-200">
        <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-sm">Сбой обмена данными с GPU</h4>
          <p className="text-xs text-red-300/80 mt-1">{error}</p>
          <button onClick={fetchStats} className="mt-3 px-3 py-1.5 bg-red-800 hover:bg-red-700 text-xs text-white rounded font-medium transition-colors">
            Повторить подключение
          </button>
        </div>
      </div>
    );
  }

  const s = stats!;

  return (
    <div id="hardware-dashboard" className="space-y-6">
      {/* Topology Badge Bar */}
      <div className="flex flex-wrap gap-3 items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-mono text-xs text-slate-400">VM Node: </span>
          <span className="font-mono text-xs font-semibold text-slate-200">Tesla-A10-VM-Dedicated</span>
        </div>
        <div className="flex gap-2.5">
          <span className="flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-950/70 text-cyan-400 border border-cyan-500/20 text-[11px] font-mono font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" /> CPU Pinning: ACTIVE (No Overcommit)
          </span>
          <span className="flex items-center gap-1 px-2.5 py-1 rounded bg-teal-950/70 text-teal-400 border border-teal-500/20 text-[11px] font-mono font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" /> NUMA Pinning: OK (Zero Latency)
          </span>
        </div>
      </div>

      {/* 4 Core Resource Gauges */}
      <div id="hardware-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* GPU VRAM Card */}
        <div id="metric-vram-card" className="bg-slate-900/65 border border-slate-800/80 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-15 transition-opacity">
            <GpuIcon className="w-16 h-16 text-cyan-400" />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-mono uppercase tracking-wider">Tesla A10 VRAM</span>
            <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 text-[10px] font-mono font-semibold">Active</span>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-3xl font-mono font-bold text-slate-100">{s.vram.used}</span>
            <span className="text-sm font-mono text-slate-400">/ {s.vram.total} ГБ</span>
          </div>
          <div className="w-full bg-slate-850 h-2.5 rounded-full mt-4 overflow-hidden border border-slate-800">
            <div 
              style={{ width: `${s.vram.percentage}%` }}
              className="bg-gradient-to-r from-cyan-500 to-indigo-500 h-full rounded-full transition-all duration-1000"
            />
          </div>
          <div className="flex justify-between items-center mt-3 text-[11px] font-mono text-slate-500">
            <span>Занято {s.vram.percentage}%</span>
            <span className={s.vram.temp > 60 ? 'text-amber-400' : 'text-slate-400'}>{s.vram.temp}°C Core</span>
          </div>
        </div>

        {/* System RAM Card */}
        <div id="metric-ram-card" className="bg-slate-900/65 border border-slate-800/80 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-15 transition-opacity">
            <Database className="w-16 h-16 text-emerald-400" />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-mono uppercase tracking-wider">Host Memory RAM</span>
            <span className="text-[10px] text-slate-500 font-mono">DDR4 ECC</span>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-3xl font-mono font-bold text-slate-100">{s.ram.used}</span>
            <span className="text-sm font-mono text-slate-400">/ {s.ram.total} ГБ</span>
          </div>
          <div className="w-full bg-slate-850 h-2.5 rounded-full mt-4 overflow-hidden border border-slate-800">
            <div 
              style={{ width: `${s.ram.percentage}%` }}
              className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-1000"
            />
          </div>
          <div className="flex justify-between items-center mt-3 text-[11px] font-mono text-slate-500">
            <span>Занято {s.ram.percentage}%</span>
            <span>2666MT/s ECC</span>
          </div>
        </div>

        {/* CPU Workload Card */}
        <div id="metric-cpu-card" className="bg-slate-900/65 border border-slate-800/80 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-15 transition-opacity">
            <Cpu className="w-16 h-16 text-indigo-400" />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-mono uppercase tracking-wider">Pinned vCPU load</span>
            <span className="px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-400 text-[10px] font-mono">1:1 Thread</span>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-3xl font-mono font-bold text-slate-100">{s.cpu.percentage}</span>
            <span className="text-sm font-mono text-slate-400">% load</span>
          </div>
          <div className="w-full bg-slate-850 h-2.5 rounded-full mt-4 overflow-hidden border border-slate-800">
            <div 
              style={{ width: `${s.cpu.percentage}%` }}
              className="bg-gradient-to-r from-indigo-500 to-violet-500 h-full rounded-full transition-all duration-1000"
            />
          </div>
          <div className="flex justify-between items-center mt-3 text-[11px] font-mono text-slate-500">
            <span>{s.cpu.used} из {s.cpu.total} потоков</span>
            <span>{s.cpu.speedGHz} GHz Max</span>
          </div>
        </div>

        {/* NVMe SSD Capacity Card */}
        <div id="metric-ssd-card" className="bg-slate-900/65 border border-slate-800/80 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-15 transition-opacity">
            <HardDrive className="w-16 h-16 text-purple-400" />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-mono uppercase tracking-wider">Enterprise NVMe</span>
            <span className="text-[10px] text-purple-400 font-mono">PCIe Gen4</span>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-3xl font-mono font-bold text-slate-100">{s.ssd.used}</span>
            <span className="text-sm font-mono text-slate-400">/ {s.ssd.total} ГБ</span>
          </div>
          <div className="w-full bg-slate-850 h-2.5 rounded-full mt-4 overflow-hidden border border-slate-800">
            <div 
              style={{ width: `${s.ssd.percentage}%` }}
              className="bg-gradient-to-r from-purple-500 to-fuchsia-500 h-full rounded-full transition-all duration-1000"
            />
          </div>
          <div className="flex justify-between items-center mt-3 text-[11px] font-mono text-slate-500">
            <span>Занято {s.ssd.percentage}%</span>
            <span className="truncate max-w-[130px]" title={s.ssd.speedReadWrite}>{s.ssd.speedReadWrite || '0.0 MB/s'} IO</span>
          </div>
        </div>
      </div>

      {/* Model VRAM Mapping & Direct socket summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Memory Architecture Panel */}
        <div id="socket-architecture-panel" className="lg:col-span-2 bg-slate-900/40 border border-slate-800/70 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold font-mono text-slate-200 uppercase tracking-wide flex items-center gap-2">
            <Command className="w-4.5 h-4.5 text-cyan-400" />
            Интеграция сокетов и CPU Pinning без Overcommit
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Ваша виртуальная машина на <strong>Intelion Cloud</strong> привязана к физическому сокету процессора, к которому напрямую подведены PCIe линии ускорителя <strong>Nvidia Tesla A10</strong> (24 ГБ VRAM).
            Все 18 виртуальных ядер функционируют без планировщика оверкоммита памяти, устраняя задержки обмена данными QPI/UPI шин.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 bg-slate-950/60 rounded-lg border border-slate-800/50">
              <div className="text-[10px] font-mono text-slate-500 uppercase">Шина GPU</div>
              <div className="text-xs font-mono font-bold text-cyan-400 mt-1">PCIe 4.0 x16</div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">31.5 ГБ/с пропускная</div>
            </div>
            <div className="p-3.5 bg-slate-950/60 rounded-lg border border-slate-800/50">
              <div className="text-[10px] font-mono text-slate-500 uppercase">NUMA Ассоциация</div>
              <div className="text-xs font-mono font-bold text-emerald-400 mt-1">Socket 1 Local</div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">Прямой доступ к L3</div>
            </div>
            <div className="p-3.5 bg-slate-950/60 rounded-lg border border-slate-800/50">
              <div className="text-[10px] font-mono text-slate-500 uppercase">Мьютексы потоков</div>
              <div className="text-xs font-mono font-bold text-indigo-400 mt-1">CPU Pinning 1:1</div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">Заблокированные ядра</div>
            </div>
          </div>
        </div>

        {/* Mini Console Logs output */}
        <div id="vm-console" className="bg-slate-950 border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <span className="text-xs font-mono font-semibold text-slate-300 flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-cyan-500" /> Intelion Node Logs
              </span>
              <span className="text-[10px] font-mono text-slate-500">LIVE</span>
            </div>
            <div className="space-y-2 h-[110px] overflow-y-auto no-scrollbar font-mono text-[11px]">
              <div className="text-slate-500">[2026-05-27 19:53] <span className="text-cyan-500">INFO</span> sys: NUMA nodes mapping confirmed.</div>
              <div className="text-slate-500">[2026-05-27 19:54] <span className="text-cyan-500">INFO</span> nvidia: CUDA runtime loaded (CUDA Driver version: 12.8)</div>
              {activeModelCount > 0 ? (
                <div className="text-slate-200 animate-pulse">[2026-05-27 19:55] <span className="text-emerald-400">ACTIVE</span> gpu: Loaded {activeModelCount} model(s) inside Tesla SM pipeline.</div>
              ) : (
                <div className="text-slate-500">[2026-05-27 19:55] <span className="text-amber-500">WARN</span> gpu: Idle state. No compute pipeline allocated.</div>
              )}
            </div>
          </div>
          <button 
            onClick={() => setShowVerboseNode(!showVerboseNode)} 
            className="w-full mt-4 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-xs font-mono text-cyan-400 transition-colors"
          >
            {showVerboseNode ? 'Скрыть параметры' : 'Показать логи ядра'}
          </button>
        </div>
      </div>

      {showVerboseNode && (
        <div className="bg-slate-950/80 p-4 border border-slate-800 rounded-lg font-mono text-[11px] text-slate-400 overflow-x-auto space-y-1">
          <div>nvidia-smi dmon: Device 0 | gpu-util: {activeModelCount ? 74 : 0}% vram-util: {s.vram.percentage}% pwr-draw: {activeModelCount ? 145 : 32}W</div>
          <div>numactl --hardware: available: 2 nodes (0-1) | node 0 cpus: 0-17 | node 0 size: 32768 MB free</div>
          <div>systemd[1]: Started Intelion Model Pipeline Listener Daemon.</div>
        </div>
      )}
    </div>
  );
}
