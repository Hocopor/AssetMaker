import React from 'react';
import { Terminal, Copy, Check, FileText, ChevronRight } from 'lucide-react';

export default function DeployGuide() {
  const [copiedIndex, setCopiedIndex] = React.useState<number | null>(null);

  function copyToClipboard(text: string, index: number) {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }

  const steps = [
    {
      title: "1. Клонирование на сервер Intelion",
      desc: "Подключитесь к вашей Ubuntu 24.04 VM через SSH и склонируйте этот репозиторий:",
      code: "git clone https://github.com/mak-o/intelion-ass-manager.git\ncd intelion-ass-manager"
    },
    {
      title: "2. Запуск интерактивного шелла деплоя",
      desc: "Запустите скрипт деплоя. Он спросит у вас логин, пароль, и выведет красивый терминальный интерактивный опросник моделей (выбирайте пробелом, перемещаясь стрелками!):",
      code: "chmod +x deploy.sh\n./deploy.sh"
    },
    {
      title: "3. Настройка реверс-прокси Caddy",
      desc: "Установите Caddy и примените конфигурационный файл из корня репозитория для доменного имени game-ass.mak-o.ru:",
      code: "sudo apt install -y caddy\nsudo cp Caddyfile /etc/caddy/Caddyfile\nsudo systemctl restart caddy"
    },
    {
      title: "4. PM2 Фоновый запуск ноды",
      desc: "Чтобы управляющая панель запускалась при перезагрузках и постоянно висела в памяти сокета 3000, используйте PM2:",
      code: "npm install pm2 -g\npm2 start server.ts --interpreter tsx --name \"intelion-manager\"\npm2 startup\npm2 save"
    }
  ];

  return (
    <div id="deployment-instructions-workspace" className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-5 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Terminal className="w-5 h-5 text-cyan-400" />
        <h3 className="text-sm font-semibold font-mono uppercase tracking-wider text-slate-200">Быстрый деплой и руководство по инсталляции</h3>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed font-sans">
        Архитектура приложения создана для бесшовной установки на виртуальные машины хостинга <strong>Intelion.cloud</strong>. Весь процесс интерактивной калибровки весов моделей перенесен в CLI.
      </p>

      <div className="space-y-4 pt-2">
        {steps.map((step, idx) => (
          <div key={idx} className="space-y-2">
            <h4 className="text-xs font-mono font-semibold text-slate-200 flex items-center gap-1">
              <ChevronRight className="w-4 h-4 text-cyan-400" /> {step.title}
            </h4>
            <p className="text-xs text-slate-450 ml-5 font-sans leading-relaxed">{step.desc}</p>
            <div className="relative ml-5 group bg-slate-950/90 border border-slate-850 p-3 rounded-lg font-mono text-[11px] text-slate-350">
              <pre className="overflow-x-auto whitespace-pre no-scrollbar">{step.code}</pre>
              <button
                onClick={() => copyToClipboard(step.code, idx)}
                className="absolute right-2 top-2 p-1.5 rounded bg-slate-900 border border-slate-850 hover:border-slate-700 text-slate-450 hover:text-cyan-400 transition-colors shadow-inner cursor-pointer"
                title="Скопировать команду"
              >
                {copiedIndex === idx ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 bg-cyan-950/45 border border-cyan-500/20 rounded-lg flex items-center gap-3 text-cyan-300">
        <FileText className="w-5 h-5 shrink-0" />
        <p className="text-[11px] font-sans leading-relaxed">
          <strong>Полезная подсказка:</strong> Настройки безопасности VM в Ubuntu 24.04 требуют открытого порта 3000 или 443 во внешнем фаерволе Intelion. Не забудьте убедиться, что входящий трафик разрешен (ufw allow 3000/tcp, ufw allow 80/tcp, ufw allow 443/tcp).
        </p>
      </div>
    </div>
  );
}
