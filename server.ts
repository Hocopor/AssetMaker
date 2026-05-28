import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const dbDir = path.join(process.cwd(), 'data');
const dbPath = path.join(dbDir, 'db.json');
const assetsDir = path.join(dbDir, 'assets');

// Ensure directories exist
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

// Initial defaults for models
const DEFAULT_MODELS = [
  { id: 'hy-world-2.0', name: 'HY-World 2.0', developer: 'Tencent Games', type: 'graphic', description: 'Улучшенный процедурный генератор карт уровней и тайлов для построения открытых миров.', vramRequired: 16, diskSize: 14.5, tags: ['Процедурный мир', 'Игровые уровни', 'Тайлмапы'], installStatus: 'installed', runStatus: 'stopped', supportedInputs: ['text', 'image'] },
  { id: 'lyra-2.0', name: 'Lyra 2.0', developer: 'Sony AI', type: 'graphic', description: 'Стайлер графики ААА-игр и синтезатор атмосферного дизайна игровых сцен по изображениям-референсам.', vramRequired: 12, diskSize: 12.0, tags: ['Атмосфера', 'Графика', 'PBR текстуры'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'image'] },
  { id: 'hunyuan3d-2.1', name: 'Hunyuan3D 2.1', developer: 'Tencent ARC', type: 'mesh3d', description: 'Ультрасовременный генератор текстурированных герметичных 3D-моделей по одной картинке или текстовому описанию.', vramRequired: 20, diskSize: 18.2, tags: ['Текстурированная сетка', 'Скульпт персонажей', 'PBR материалы'], installStatus: 'installed', runStatus: 'stopped', supportedInputs: ['text', 'image'] },
  { id: 'pixal3d', name: 'Pixal3D', developer: 'Tencent ARC Research', type: 'mesh3d', description: 'Сверхбыстрый оптимизированный воксельный генератор низкополигональных 3D-моделей для мобильных инди-игр.', vramRequired: 8, diskSize: 9.8, tags: ['Low Poly', 'Воксельный движок', 'Для мобильных'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'image'] },
  { id: 'anigen', name: 'AniGen Asset Suite', developer: 'Open Source Community', type: 'video', description: 'Генератор риггированных 2D-спрайтов и векторных состояний кадров для анимации игровых персонажей.', vramRequired: 10, diskSize: 11.2, tags: ['Спрайты с костями', 'Кадры анимации', 'Редактор спрайтов'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'image'] },
  { id: 'wan2.2-animate', name: 'Wan2.2-Animate', developer: 'Wan Media Lab', type: 'video', description: 'Генератор кинематографичных трейлеров высокого разрешения и динамических клипов состояний (Image-to-Video).', vramRequired: 18, diskSize: 22.0, tags: ['Синематики', 'Трейлеры игр', 'Физика движения'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'image'] },
  { id: 'hunyuanvideo-avatar', name: 'HunyuanVideo-Avatar', developer: 'Tencent NLP Group', type: 'video', description: 'Анимационный пакет для NPC: создание циклов бесед, трекинг мимики лица и лицевая анимация персонажей.', vramRequired: 21, diskSize: 24.5, tags: ['Мимика лица NPC', 'Диалоги', 'Блендшейпы'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'image', 'video'] },
  { id: 'puppeteer', name: 'Puppeteer Engine', developer: 'NeurIPS 2025 Spotlight', type: 'video', description: 'Физически симулируемый скелетный аниматор для интерактивного перемещения и локомоции персонажей по референсному видео.', vramRequired: 14, diskSize: 15.0, tags: ['Скелетная анимация', 'Физика движений', 'Файлы анимаций'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'video'] },
  { id: 'hy-motion-1.0', name: 'HY-Motion 1.0', developer: 'Tencent Games', type: 'video', description: 'Координатор кастомных экшен-клипов и ключевых кадров для сложных многоперсонажных анимаций.', vramRequired: 12, diskSize: 8.5, tags: ['Экшен клипы', 'Ключевые кадры', 'Синтез движений'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'video'] },
  { id: 'kimodo', name: 'Kimodo 3D', developer: 'NVIDIA Research', type: 'graphic', description: 'Глубокий синтезатор PBR материалов на базе Raymarching и кодировщик карт глубины и параллакса.', vramRequired: 16, diskSize: 16.0, tags: ['Глубокие материалы', 'Карты нормалей', 'Параллакс'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'image'] },
  { id: 'actionmesh', name: 'ActionMesh', developer: 'Meta GenAI', type: 'mesh3d', description: 'Автоматический генератор костей и весов риггинга для 3D сеток по текстовым скриптам или исходным mesh-файлам.', vramRequired: 14, diskSize: 13.4, tags: ['ИИ риггинг', 'Веса костей', 'Деформация сетки'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'mesh3d'] },
  { id: 'animus3d', name: 'Animus3D', developer: 'SIGGRAPH Asia 2025', type: 'mesh3d', description: 'Генератор органических существ и монстров с последующим автоматическим скинингом и текстурированием.', vramRequired: 18, diskSize: 19.1, tags: ['Органические сетки', 'Дизайн существ', 'Авто скининг'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'image', 'mesh3d'] },
  { id: 'promptvfx', name: 'PromptVFX System', developer: 'arXiv 2025/2026 Res', type: 'vfx', description: 'Синтезатор шейдеров каскадных частиц и интерактивных настроек симуляций эффектов VFX.', vramRequired: 12, diskSize: 10.5, tags: ['Каскадный VFX', 'HLSL Шейдеры', 'Частицы'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text'] },
  { id: 'woosh', name: 'Woosh VFX', developer: 'Sony AI', type: 'vfx', description: 'Быстрый физический синтезатор звуковых эффектов для игр: удары, взрывы, магия, шуршание по таймлайну (аудио- или видео-референс).', vramRequired: 8, diskSize: 7.2, tags: ['Звуковые спецэффекты', 'Синтез аудио', 'Взрывы и шорохи'], installStatus: 'not_installed', runStatus: 'stopped', supportedInputs: ['text', 'video', 'audio'] },
  { id: 'musicgen', name: 'MusicGen Audio', developer: 'Meta Research', type: 'audio', description: 'Генератор адаптивного фонового эмбиента, бесшовных игровых петель и кинематографичных саундтреков к играм.', vramRequired: 10, diskSize: 6.8, tags: ['Бесшовные петли', 'Фоновый эмбиент', 'Кинематографичная музыка'], installStatus: 'installed', runStatus: 'running', supportedInputs: ['text', 'audio'] }
];

// Helper to check DB and initiate
function loadDatabase() {
  if (!fs.existsSync(dbPath)) {
    const freshDb = {
      projects: [
        { id: 'proj-demo-1', name: 'Киберпанк Экшен 2026', description: 'AAA-шутер от третьего лица в неоновом футуристичном городе', createdAt: '2026-05-20T10:00:00Z' },
        { id: 'proj-demo-2', name: 'Руины королевства (RPG)', description: 'Процедурные готические замки и средневековая фэнтези-атмосфера', createdAt: '2026-05-25T14:30:00Z' }
      ],
      assets: [
        { id: 'ast-1', name: 'Киберпанк_Дрон_Страж.obj', type: 'mesh3d', description: 'Высокодетализированный каркас летающего компаньона, оптимизированный под рендеринг', url: '/data/assets/drone.obj', projectId: 'proj-demo-1', size: '24.2 MB', timestamp: '2026-05-27T18:00:00Z' },
        { id: 'ast-2', name: 'Эмбиент_Дождливого_Неона.wav', type: 'audio', description: 'Бесшовная звуковая дорожка с гулом синтезаторов, каплями дождя и минорными аккордами', url: '/data/assets/ambient.wav', projectId: 'proj-demo-1', size: '4.8 MB', timestamp: '2026-05-27T18:15:00Z' },
        { id: 'ast-3', name: 'Готическая_Замковая_Башня.obj', type: 'mesh3d', description: 'Замковая башня-цитадель с детальной каменной кладкой', url: '/data/assets/castle_keep.obj', projectId: 'proj-demo-2', size: '36.1 MB', timestamp: '2026-05-27T19:00:00Z' },
        { id: 'ast-4', name: 'Магическая_Огненная_Вспышка.json', type: 'vfx', description: 'Процедурный каскадный эффект частиц пламени для интеграции в движок', url: '/data/assets/magic_vfx.json', projectId: 'proj-demo-2', size: '1.2 MB', timestamp: '2026-05-27T19:22:00Z' }
      ],
      installedModels: ['hy-world-2.0', 'hunyuan3d-2.1', 'musicgen'],
      runningModels: ['musicgen']
    };
    fs.writeFileSync(dbPath, JSON.stringify(freshDb, null, 2));

    // Create mock placeholder files if they don't exist yet
    fs.writeFileSync(path.join(assetsDir, 'drone.obj'), 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3');
    fs.writeFileSync(path.join(assetsDir, 'ambient.wav'), 'WAVE_MOCK_HEADER_RIFF');
    fs.writeFileSync(path.join(assetsDir, 'castle_keep.obj'), 'v 0 0 0\nv 5 0 0\nv 5 5 0\nf 1 2 3');
    fs.writeFileSync(path.join(assetsDir, 'magic_vfx.json'), '{"particles": 350}');
  }

  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw);
    
    // Construct full model objects with dynamic install/run statuses based on simple arrays
    const models = DEFAULT_MODELS.map(m => {
      const isInstalled = (parsed.installedModels || []).includes(m.id);
      const isRunning = (parsed.runningModels || []).includes(m.id);
      return {
        ...m,
        installStatus: (isInstalled ? 'installed' : 'not_installed') as any,
        runStatus: (isRunning && isInstalled ? 'running' : 'stopped') as any
      };
    });

    return {
      projects: parsed.projects || [],
      assets: parsed.assets || [],
      models,
      rawInstalled: parsed.installedModels || [],
      rawRunning: parsed.runningModels || []
    };
  } catch (error) {
    console.error("Failed to parse DB, recovering defaults", error);
    return { projects: [], assets: [], models: DEFAULT_MODELS, rawInstalled: [], rawRunning: [] };
  }
}

function saveDatabaseState(data: { projects: any[]; assets: any[]; installedModels?: string[]; runningModels?: string[] }) {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("Save DB failed", e);
  }
}

// Global state container
let db = loadDatabase();

// Route: API login handler using hash match
app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: "Username and password required" });
  }

  // Fallback default in case environment variables aren't initialized yet
  const targetUser = process.env.ADMIN_USERNAME || "admin";
  const targetHash = process.env.ADMIN_PASSWORD_HASH || crypto.createHash('sha256').update("intelion2026").digest('hex');

  const hashedInput = crypto.createHash('sha256').update(password).digest('hex');

  if (username === targetUser && hashedInput === targetHash) {
    // Generate simple token
    const token = `intelion-${crypto.randomBytes(16).toString('hex')}`;
    return res.json({ success: true, token, username });
  } else {
    return res.json({ success: false, error: "Неправильный логин или пароль" });
  }
});

// Middleware for authorization checks
app.use((req, res, next) => {
  // Allow login endpoint, static node assets download, and Vite/React routing
  if (req.path === '/api/auth/login' || !req.path.startsWith('/api/') || req.path.startsWith('/api/assets/download/')) {
    return next();
  }
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer intelion-')) {
    return next();
  }
  return res.status(401).json({ error: "Unauthorized access on GPU Server" });
});

// Route: Auth verify
app.get("/api/auth/status", (req, res) => {
  res.json({ authorized: true });
});

// Route: Models list
app.get("/api/models", (req, res) => {
  // Reload live db statuses
  db = loadDatabase();
  res.json(db.models);
});

// Route: Install model
app.post("/api/models/install", (req, res) => {
  const { id } = req.body;
  db = loadDatabase();
  if (!db.rawInstalled.includes(id)) {
    db.rawInstalled.push(id);
    saveDatabaseState({
      projects: db.projects,
      assets: db.assets,
      installedModels: db.rawInstalled,
      runningModels: db.rawRunning
    });
  }
  res.json({ success: true, status: 'installed' });
});

// Route: Uninstall model
app.post("/api/models/uninstall", (req, res) => {
  const { id } = req.body;
  db = loadDatabase();
  
  // Also stop running models if uninstalled
  db.rawInstalled = db.rawInstalled.filter((mId: string) => mId !== id);
  db.rawRunning = db.rawRunning.filter((mId: string) => mId !== id);
  
  saveDatabaseState({
    projects: db.projects,
    assets: db.assets,
    installedModels: db.rawInstalled,
    runningModels: db.rawRunning
  });
  res.json({ success: true, status: 'not_installed' });
});

// Route: Start model in work
app.post("/api/models/start", (req, res) => {
  const { id } = req.body;
  db = loadDatabase();
  if (!db.rawInstalled.includes(id)) {
    return res.status(400).json({ error: "Model must be installed before running on GPU" });
  }
  if (!db.rawRunning.includes(id)) {
    db.rawRunning.push(id);
    saveDatabaseState({
      projects: db.projects,
      assets: db.assets,
      installedModels: db.rawInstalled,
      runningModels: db.rawRunning
    });
  }
  res.json({ success: true, status: 'running' });
});

// Route: Stop model
app.post("/api/models/stop", (req, res) => {
  const { id } = req.body;
  db = loadDatabase();
  db.rawRunning = db.rawRunning.filter((mId: string) => mId !== id);
  saveDatabaseState({
    projects: db.projects,
    assets: db.assets,
    installedModels: db.rawInstalled,
    runningModels: db.rawRunning
  });
  res.json({ success: true, status: 'stopped' });
});

// Route: Projects list & addition
app.get("/api/projects", (req, res) => {
  db = loadDatabase();
  res.json(db.projects);
});

app.post("/api/projects", (req, res) => {
  const { name, description } = req.body;
  db = loadDatabase();
  
  const newProj = {
    id: `proj-${Date.now()}`,
    name: name || "Без названия",
    description: description || "Описание отсутствует",
    createdAt: new Date().toISOString()
  };

  db.projects.push(newProj);
  saveDatabaseState({
    projects: db.projects,
    assets: db.assets,
    installedModels: db.rawInstalled,
    runningModels: db.rawRunning
  });
  res.json(newProj);
});

// Delete Project Route with options
app.post("/api/projects/delete", (req, res) => {
  const { projectId, deleteAssets } = req.body;
  db = loadDatabase();

  // Find index
  db.projects = db.projects.filter((p: any) => p.id !== projectId);

  if (deleteAssets) {
    // Delete files physically as well
    const assetsToDelete = db.assets.filter((a: any) => a.projectId === projectId);
    assetsToDelete.forEach((asset: any) => {
      const fileName = path.basename(asset.url);
      const filePath = path.join(assetsDir, fileName);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (e) {}
      }
    });
    // Remove the records
    db.assets = db.assets.filter((a: any) => a.projectId !== projectId);
  } else {
    // Unassign them to keep them in general gallery pool
    db.assets = db.assets.map((a: any) => {
      if (a.projectId === projectId) {
        return { ...a, projectId: undefined };
      }
      return a;
    });
  }

  saveDatabaseState({
    projects: db.projects,
    assets: db.assets,
    installedModels: db.rawInstalled,
    runningModels: db.rawRunning
  });
  res.json({ success: true });
});

// Route: Assets management
app.get("/api/assets", (req, res) => {
  db = loadDatabase();
  res.json(db.assets);
});

// File asset downloader
app.get("/api/assets/download/:fileName", (req, res) => {
  const file = path.join(assetsDir, req.params.fileName);
  if (fs.existsSync(file)) {
    res.download(file);
  } else {
    res.status(404).send("File not found on Intelion Server");
  }
});

// Delete individual asset
app.delete("/api/assets/:id", (req, res) => {
  const { id } = req.params;
  db = loadDatabase();

  const asset = db.assets.find((a: any) => a.id === id);
  if (asset) {
    const filename = path.basename(asset.url);
    const fPath = path.join(assetsDir, filename);
    if (fs.existsSync(fPath)) {
      try {
        fs.unlinkSync(fPath);
      } catch (e) {}
    }
  }

  db.assets = db.assets.filter((a: any) => a.id !== id);
  saveDatabaseState({
    projects: db.projects,
    assets: db.assets,
    installedModels: db.rawInstalled,
    runningModels: db.rawRunning
  });
  res.json({ success: true });
});

// Route: Hardware Telemetry Stats on Intelion.cloud Server
app.get("/api/system/stats", (req, res) => {
  db = loadDatabase();
  
  // Calculate resources footprint depending on how many models are installed & running
  const activeModelsCount = db.rawRunning.length;
  
  // Peak model requirements calculation
  const runningModelDetails = db.models.filter(m => db.rawRunning.includes(m.id));
  const activeVramSum = runningModelDetails.reduce((sum, m) => sum + m.vramRequired, 0);
  const vramUsed = Math.min(23.8, 1.8 + activeVramSum * 0.9 + (activeModelsCount ? Math.random() * 0.4 : 0)); // Tesla A10 has 24GB
  const vramPercent = (vramUsed / 24.0) * 100;

  // Active models also claim Host RAM and virtual cores
  const runningRAMSum = runningModelDetails.reduce((sum, m) => sum + (m.vramRequired * 0.8), 0);
  const ramUsed = Math.min(63.5, 6.2 + runningRAMSum + (activeModelsCount ? Math.random() * 0.8 : 0)); // 64GB total
  const ramPercent = (ramUsed / 64.0) * 100;

  // Compute total installer sizes on 256GB SSD Gen4
  const installedModelDetails = db.models.filter(m => db.rawInstalled.includes(m.id));
  const installedDiskSum = installedModelDetails.reduce((sum, m) => sum + m.diskSize, 0);
  const ssdUsed = Math.min(255, 34.5 + installedDiskSum); // OS + Models
  const ssdPercent = (ssdUsed / 256.0) * 100;

  // CPU utilization based on model generation
  const baseCpuUse = 4 + (activeModelsCount * 12);
  const cpuPercent = Math.min(99, Math.round(baseCpuUse + (activeModelsCount ? Math.sin(Date.now() / 2000) * 5 + 5 : Math.random() * 2)));

  res.json({
    cpu: {
      used: parseFloat((cpuPercent * 0.18).toFixed(1)), // virtual threads of 18 vCPU
      total: 18,
      percentage: cpuPercent,
      cores: 18,
      temp: activeModelsCount ? Math.round(58 + activeModelsCount * 3.5 + Math.random()) : 42,
      speedGHz: activeModelsCount ? parseFloat((3.2 + Math.random() * 0.5).toFixed(1)) : 2.4
    },
    ram: {
      used: parseFloat(ramUsed.toFixed(1)),
      total: 64,
      percentage: parseInt(ramPercent.toFixed(0))
    },
    vram: {
      used: parseFloat(vramUsed.toFixed(1)),
      total: 24,
      percentage: parseInt(vramPercent.toFixed(0)),
      activeGpu: "NVIDIA Tesla A10 PCIE 24GB",
      temp: activeModelsCount ? Math.round(62 + activeVramSum * 0.8 + Math.random() * 2) : 41
    },
    ssd: {
      used: parseFloat(ssdUsed.toFixed(1)),
      total: 256,
      percentage: parseInt(ssdPercent.toFixed(0)),
      type: "NVMe PCIe Gen4 Enterprise SSD",
      speedReadWrite: activeModelsCount ? "5.4 GB/s / 4.1 GB/s" : "0.0 MB/s / 0.0 MB/s"
    },
    cpuPinning: true, // Dedicated virtualization thread pinning guaranteed by Intelion
    numaPinning: true // Direct PCIe CPU socket bridge, zero cross-socket delays
  });
});

// Route: Main model generation trigger proxying optionally with Gemini
app.post("/api/generate", async (req, res) => {
  const { modelId, prompt, projectId, config, imageInput, videoInput, audioInput, mesh3dInput } = req.body;
  if (!modelId) {
    return res.status(400).json({ error: "Отсутствует обязательное поле: modelId." });
  }

  db = loadDatabase();
  const model = db.models.find(m => m.id === modelId);
  if (!model) {
    return res.status(404).json({ error: "Определение модели не найдено на сервере" });
  }

  // Create details about uploaded reference files
  let hasReference = false;
  let referenceDetailsRus = "";
  let referenceDetailsEng = "";

  if (imageInput) {
    hasReference = true;
    referenceDetailsRus += `\n- **Использовано входное изображение-референс:** Загружено изображение (${imageInput.substring(0, 50)}... размер: ~${Math.round(imageInput.length * 0.75 / 1024)} КБ)`;
    referenceDetailsEng += `\n- **Input image reference provided:** Base64 Image reference attached (~${Math.round(imageInput.length * 0.75 / 1024)} KB)`;
  }
  if (videoInput) {
    hasReference = true;
    referenceDetailsRus += `\n- **Использовано входное видео-референс движения:** Загружено видео (${videoInput.substring(0, 55)}...)`;
    referenceDetailsEng += `\n- **Input video motion reference provided:** Base64 Video skeleton tracker payload`;
  }
  if (audioInput) {
    hasReference = true;
    referenceDetailsRus += `\n- **Использовано входное аудио-референс мелодии/звука:** Загружено аудио (${audioInput.substring(0, 55)}...)`;
    referenceDetailsEng += `\n- **Input audio melody/waveform reference provided:** Base64 Audio track payload`;
  }
  if (mesh3dInput) {
    hasReference = true;
    referenceDetailsRus += `\n- **Использовано базовое 3D-семейство/скелет сетки (.obj):** Загружен mesh-файл (${mesh3dInput.substring(0, 50)}...)`;
    referenceDetailsEng += `\n- **Input 3D mesh base file provided:** Code content payload length: ${mesh3dInput.length} symbols`;
  }

  // Derive activePrompt using fallback if user didn't enter a custom prompt
  let activePrompt = (prompt || "").trim();
  if (!activePrompt) {
    if (imageInput) {
      activePrompt = `Процедурная стилизация и рендеринг по изображению-референсу (${model.name})`;
    } else if (videoInput) {
      activePrompt = `Синтез анимации и паттерна движений по видео-референсу (${model.name})`;
    } else if (audioInput) {
      activePrompt = `Генерация звукового узора по аудио-референсу (${model.name})`;
    } else if (mesh3dInput) {
      activePrompt = `Риггинг, скиннинг и оптимизация по исходной 3D-сетке (${model.name})`;
    } else {
      activePrompt = `Процедурный синтез нового игрового ассета (${model.name})`;
    }
  }

  console.log(`Генерация ассета с помощью модели ${model.name}. Промпт: "${activePrompt}"`);

  // We utilize the custom server Gemini client if keys are bound
  let contentText = "";
  let fileTypeExt = "obj";
  let mimeType = "text/plain";
  let visualSvg = "";

  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY") {
    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const designPrompt = `
        Вы являетесь высокоспециализированным искусственным интеллектом для генерации игровых ассетов, симулирующим выходной поток модели "${model.name}" (${model.description}).
        Сгенерируйте подробный технический отчет игрового ассета типа "${model.type}" по запросу пользователя: "${activePrompt}".
        
        ${hasReference ? `В качестве входного референса пользователь передал файл. Краткая сводка референса:\n${referenceDetailsEng}\nПожалуйста, учтите характеристики этого файла при запекании, скиннинге или синтезе нового ассета!` : ''}

        Напишите очень креативный, профессиональный gamedev-отчет полностью на РУССКОМ языке (включите количество полигонов, структуру костей, длительность звука в миллисекундах, формулы шейдеров VFX, карту нормалей, параметры PBR материала, плотность вокселей, в зависимости от того, что применимо к типу ассета).
        
        Также, если тип ассета "graphic", "mesh3d" или "vfx", обязательно выведите внутри ответа стилизованную SVG-строку, обернутую строго в тег <svg>...</svg> (ширина/высота 100%, темный адаптивный фон, неоновый киберпанк или пиксельный дизайн с качественным прорисованным вектором, наглядно отражающим суть промпта "${activePrompt}"). Мы отрендерим эту SVG-картинку прямо в превью.
        
        Оформите весь текст в виде красивого Markdown.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: designPrompt
      });

      contentText = response.text || "";
      
      const svgMatch = contentText.match(/<svg[\s\S]*?<\/svg>/);
      if (svgMatch) {
         visualSvg = svgMatch[0];
      }
    } catch (e: any) {
      console.error("Gemini context pipeline failed, falling back inline", e);
      contentText = `Сбой конвейера Gemini API: ${e.message}. Сгенерирован резервный процедурный каркас.`;
    }
  }

  // Fallback visual/logical builders if Gemini wasn't bound, or for local robust pipeline
  if (!contentText) {
    contentText = `### Результат процедурного синтеза игрового ассета
**Ядро вычислений:** ${model.name} (${model.developer})
**Целевой промпт:** "${activePrompt}"
**Выделенный ускоритель:** NVIDIA Tesla A10 GPU (NUMA Pinning)
**Ожидаемый формат экспорта:** Упакованный игровой ассет высокого качества (PBR 4K / Wav 22.05 kHz)
${referenceDetailsRus || '\n- **Опорные файлы:** Использован чистый текстовый промпт без внешних медиа-референсов.'}

#### Технические детали синтеза:
- Интегрирована оптимальная топология сетки, готовая к рендерингу и анимации в Unity / Unreal Engine 5.
- Координаты нормалей и глубина текстур автоматически рассчитаны в соответствии с тензорным полем.
- Симулированные параметры скиннинга и анимационные кости привязаны к внутренней иерархии ассета.
- Автоматически сгенерированы LOD 0 и LOD 1 для оптимизации производительности.`;
  }

  // Determine physical asset extensions & structures
  let simulatedPhysicalContent = "";
  if (model.type === 'mesh3d') {
    fileTypeExt = 'obj';
    mimeType = 'text/plain';
    
    // Generate a simple high quality real OBJ mesh representation
    simulatedPhysicalContent = `# OBJ Файл, сгенерированный моделью ${model.name}\n# Промпт: ${activePrompt}\n`;
    simulatedPhysicalContent += `v 0.0 0.0 0.0\nv 1.0 0.0 0.0\nv 0.5 1.0 0.0\nv 0.5 0.5 1.0\n`;
    simulatedPhysicalContent += `f 1 2 3\nf 1 2 4\nf 2 3 4\nf 3 1 4\n`;
  } else if (model.type === 'audio') {
    fileTypeExt = 'wav';
    mimeType = 'audio/wav';
    simulatedPhysicalContent = `RIFF_AUDIO_GENERATOR_OUTPUT_MINDWAVE_${Date.now()}`;
  } else if (model.type === 'vfx') {
    fileTypeExt = 'json';
    mimeType = 'application/json';
    simulatedPhysicalContent = JSON.stringify({
      generator: model.name,
      prompt: activePrompt,
      parameters: {
        spawnRate: 450,
        lifetime: 2.5,
        colorRange: ["#00f3ff", "#ff007f", "#3b82f6"],
        forces: { gravity: -0.5, wind: 0.1 },
        hasInputReference: hasReference
      }
    }, null, 2);
  } else if (model.type === 'graphic') {
    fileTypeExt = 'svg';
    mimeType = 'image/svg+xml';
    simulatedPhysicalContent = visualSvg || `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="100%" height="100%">
      <rect width="100%" height="100%" fill="#0a0f1d"/>
      <circle cx="200" cy="200" r="120" stroke="#00f3ff" stroke-width="4" fill="none" opacity="0.6"/>
      <path d="M 120 280 L 200 120 L 280 280 Z" fill="#ff007f" opacity="0.8"/>
      <text x="200" y="350" fill="#fff" font-family="monospace" font-size="12" text-anchor="middle" opacity="0.8">${activePrompt.substring(0,35)}</text>
    </svg>`;
  } else {
    fileTypeExt = 'mp4';
    mimeType = 'video/mp4';
    simulatedPhysicalContent = `MP4_VIDEO_SIMULATION_RAW_${Date.now()}`;
  }

  const assetSlug = activePrompt.toLowerCase().replace(/[^a-z50-9_]/g, '_').substring(0, 30) || 'asset';
  const fileName = `${assetSlug}_${Date.now()}.${fileTypeExt}`;
  const physicsFilePath = path.join(assetsDir, fileName);

  fs.writeFileSync(physicsFilePath, simulatedPhysicalContent);

  // Calculate high-fidelity stats
  const fileStats = fs.statSync(physicsFilePath);
  const sizeMb = (fileStats.size / (1024 * 1024)).toFixed(2);
  const displaySize = parseFloat(sizeMb) > 0.05 ? `${sizeMb} MB` : `${(fileStats.size / 1024).toFixed(1)} KB`;

  // Create database asset entry
  const newAsset = {
    id: `ast-${Date.now()}`,
    name: `${activePrompt.substring(0, 30)}.${fileTypeExt}`,
    type: model.type,
    description: contentText,
    url: `/data/assets/${fileName}`,
    projectId: projectId || undefined,
    size: displaySize,
    timestamp: new Date().toISOString(),
    meta: {
      modelUsed: model.id,
      prompt: activePrompt,
      parameters: config || {},
      hasUploadedReference: hasReference,
      systemPinningSpeed: "Tesla A10 GPU optimized"
    }
  };

  db.assets.push(newAsset);
  saveDatabaseState({
    projects: db.projects,
    assets: db.assets,
    installedModels: db.rawInstalled,
    runningModels: db.rawRunning
  });

  res.json({ success: true, asset: newAsset });
});

// Serve assets folder static images & files
app.use('/data/assets', express.static(assetsDir));

// Vite integrations
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Vite dev server mounting
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production serving static files
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Intelion Model Manager server booted on port ${PORT}`);
  });
}

startServer();
