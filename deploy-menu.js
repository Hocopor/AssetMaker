import rle from 'readline';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const MODELS = [
  { id: 'hy-world-2.0', name: 'HY-World 2.0 (Tencent Games)', size: 14.5 },
  { id: 'lyra-2.0', name: 'Lyra 2.0 (Sony AI)', size: 12.0 },
  { id: 'hunyuan3d-2.1', name: 'Hunyuan3D 2.1 (Tencent ARC)', size: 18.2 },
  { id: 'pixal3d', name: 'Pixal3D (Tencent ARC Research)', size: 9.8 },
  { id: 'anigen', name: 'AniGen Asset Suite', size: 11.2 },
  { id: 'wan2.2-animate', name: 'Wan2.2-Animate High-Res', size: 22.0 },
  { id: 'hunyuanvideo-avatar', name: 'HunyuanVideo-Avatar Animator', size: 24.5 },
  { id: 'puppeteer', name: 'Puppeteer Engine (NeurIPS 2025 Spotlight)', size: 15.0 },
  { id: 'hy-motion-1.0', name: 'HY-Motion 1.0 (Tencent)', size: 8.5 },
  { id: 'kimodo', name: 'Kimodo 3D (NVIDIA Research)', size: 16.0 },
  { id: 'actionmesh', name: 'ActionMesh (Meta GenAI)', size: 13.4 },
  { id: 'animus3d', name: 'Animus3D (SIGGRAPH Asia 2025)', size: 19.1 },
  { id: 'promptvfx', name: 'PromptVFX System (arXiv 2025/2026)', size: 10.5 },
  { id: 'woosh', name: 'Woosh VFX (Sony AI)', size: 7.2 },
  { id: 'musicgen', name: 'MusicGen Audio Synthesizer', size: 6.8 },
];

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function main() {
  console.clear();
  console.log('\x1b[1;36m================================================================');
  console.log('      INTELION CLOUD - GAME ASSET INTERACTIVITY PLATFORM        ');
  console.log('                  DEPLOYMENT SETUP WIZARD                       ');
  console.log('================================================================\x1b[0m\n');

  // Ensure database folder exists
  const dbDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  // Ensure assets folder exists
  const assetsDir = path.join(dbDir, 'assets');
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  // Define defaults
  let adminUser = 'admin';
  let adminPass = 'intelion2026';
  let shaHash = hashPassword(adminPass);

  // Read current .env if it exists
  const envPath = path.join(process.cwd(), '.env');
  let currentEnv = '';
  if (fs.existsSync(envPath)) {
    currentEnv = fs.readFileSync(envPath, 'utf8');
    const userMatch = currentEnv.match(/ADMIN_USERNAME=(.+)/);
    const hashMatch = currentEnv.match(/ADMIN_PASSWORD_HASH=(.+)/);
    if (userMatch) adminUser = userMatch[1].trim();
    if (hashMatch) shaHash = hashMatch[1].trim();
  }

  console.log(`\x1b[33m[!] Administrator Accounts Settings\x1b[0m`);
  console.log(`Current Admin User: \x1b[1m${adminUser}\x1b[0m`);
  console.log(`Password Hash pre-configured: \x1b[2m${shaHash}\x1b[0m\n`);

  console.log('\x1b[1;32m=== CHOOSE MODELS TO INITIALIZE / DOWNLOAD ===\x1b[0m');
  console.log('(Use \x1b[33mArrow Keys [▲/▼]\x1b[0m to navigate, \x1b[33m[Space]\x1b[0m to toggle, and \x1b[33m[Enter]\x1b[0m to confirm)\n');

  let activeIndex = 0;
  const checked = new Set(['hy-world-2.0', 'hunyuan3d-2.1', 'musicgen']); // Default selections

  function renderList() {
    // Move cursor up to redraw
    for (let i = 0; i < MODELS.length + 1; i++) {
      process.stdout.write('\x1b[1A\x1b[2K');
    }

    for (let i = 0; i < MODELS.length; i++) {
      const model = MODELS[i];
      const isActive = i === activeIndex;
      const isChecked = checked.has(model.id);

      const marker = isActive ? '\x1b[1;33m▶\x1b[0m' : ' ';
      const checkbox = isChecked 
        ? '\x1b[1;32m[●] [Installed]\x1b[0m' 
        : '\x1b[1;30m[ ] [Not Inst.]\x1b[0m';
      
      const label = isActive
        ? `\x1b[1;4;37m${model.name.padEnd(46)}\x1b[0m \x1b[1;33m(${model.size} GB)\x1b[0m`
        : `\x1b[37m${model.name.padEnd(46)}\x1b[0m \x1b[30m(${model.size} GB)\x1b[0m`;

      console.log(` ${marker} ${checkbox} ${label}`);
    }
    const totalRequired = [...checked].reduce((acc, id) => {
      const item = MODELS.find(m => m.id === id);
      return acc + (item ? item.size : 0);
    }, 0);
    console.log(`\n\x1b[1mSelected: ${checked.size} models. Total download size: \x1b[33m${totalRequired.toFixed(1)} GB\x1b[0m / 256.0 GB NVMe\x1b[0m`);
  }

  // Print initial spacing for redraws
  for (let i = 0; i < MODELS.length + 1; i++) {
    console.log();
  }
  renderList();

  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');

  return new Promise((resolve) => {
    process.stdin.on('data', function handleKey(key) {
      if (key === '\u0003') { // Ctrl+C
        process.exit();
      }

      if (key === '\u001b[A' || key === 'k') { // Up arrow
        activeIndex = (activeIndex - 1 + MODELS.length) % MODELS.length;
        renderList();
      } else if (key === '\u001b[B' || key === 'j') { // Down arrow
        activeIndex = (activeIndex + 1) % MODELS.length;
        renderList();
      } else if (key === ' ') { // Space
        const modelId = MODELS[activeIndex].id;
        if (checked.has(modelId)) {
          checked.delete(modelId);
        } else {
          checked.add(modelId);
        }
        renderList();
      } else if (key === '\r' || key === '\n') { // Enter
        process.stdin.setRawMode(false);
        process.stdin.pause();

        console.log('\n\x1b[32m✔ Selections saved successfully!\x1b[0m');
        console.log('\x1b[36m⚡ Simulating installer asset allocations on Intelion Cloud...\x1b[0m');

        // Write configuration
        const dbPath = path.join(dbDir, 'db.json');
        let dbData = {
          projects: [
            { id: 'proj-demo-1', name: 'Project Overhaul 2026', description: 'Next-gen cyberpunk shooter elements', createdAt: '2026-05-20T10:00:00Z' },
            { id: 'proj-demo-2', name: 'Medieval RPG', description: 'Procedural castles and soundscapes', createdAt: '2026-05-25T14:30:00Z' }
          ],
          assets: [
            { id: 'ast-1', name: 'Cyberpunk Drone Shell.obj', type: 'mesh3d', description: 'High-poly flight drone chassis', url: '/data/assets/drone.obj', projectId: 'proj-demo-1', size: '24.2 MB', timestamp: '2026-05-27T18:00:00Z' },
            { id: 'ast-2', name: 'Background Cyber Ambient.wav', type: 'audio', description: 'Somatic synth humming loop', url: '/data/assets/ambient.wav', projectId: 'proj-demo-1', size: '4.8 MB', timestamp: '2026-05-27T18:15:00Z' },
            { id: 'ast-3', name: 'Medieval Castle Tower Mesh', type: 'mesh3d', description: 'Procedurally generated keep', url: '/data/assets/castle_keep.obj', projectId: 'proj-demo-2', size: '36.1 MB', timestamp: '2026-05-27T19:00:00Z' },
            { id: 'ast-4', name: 'Magic Spell VFX Particle', type: 'vfx', description: 'Arcane prompt shader sparks', url: '/data/assets/magic_vfx.json', projectId: 'proj-demo-2', size: '1.2 MB', timestamp: '2026-05-27T19:22:00Z' }
          ],
          installedModels: Array.from(checked),
          runningModels: ['musicgen'] // Start musicgen as running default
        };

        // If exist, merge
        if (fs.existsSync(dbPath)) {
          try {
            const ext = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
            dbData.projects = ext.projects || dbData.projects;
            dbData.assets = ext.assets || dbData.assets;
            dbData.installedModels = Array.from(checked);
            dbData.runningModels = ext.runningModels || dbData.runningModels;
          } catch (e) {}
        }

        fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2));

        // Create sample actual simulated assets if not exist
        createSimulatedFile('drone.obj', 'v 0.0 0.0 0.0\nv 1.0 0.0 0.0\nv 0.0 1.0 0.0\nf 1 2 3');
        createSimulatedFile('ambient.wav', 'RIFF....WAVEfmt ....data....');
        createSimulatedFile('castle_keep.obj', 'v 0 0 0\nv 2 0 0\nv 2 2 0\nv 0 2 0');
        createSimulatedFile('magic_vfx.json', '{"particles": 500, "speed": 10}');

        // Ensure .env has appropriate hash password set up
        if (!fs.existsSync(envPath)) {
          const envTemplate = `ADMIN_USERNAME=${adminUser}
ADMIN_PASSWORD_HASH=${shaHash}
GEMINI_API_KEY=""
APP_URL="https://game-ass.mak-o.ru"
`;
          fs.writeFileSync(envPath, envTemplate);
          console.log('\x1b[32m✔ .env created with credentials.\x1b[0m');
        } else {
          let envContent = fs.readFileSync(envPath, 'utf8');
          if (!envContent.includes('ADMIN_PASSWORD_HASH')) {
            envContent += `\nADMIN_USERNAME=${adminUser}\nADMIN_PASSWORD_HASH=${shaHash}\n`;
            fs.writeFileSync(envPath, envContent);
            console.log('\x1b[32m✔ .env updated with secure administrative hash credentials.\x1b[0m');
          }
        }

        console.log('\n\x1b[1;32m[SUCCESS] Deployment configurations written successfully in /data/db.json!\x1b[0m');
        console.log('You can run the full-stack server now using \x1b[33mnpm run dev\x1b[0m or compile via \x1b[33mnpm run build\x1b[0m.\n');
        resolve();
      }
    });
  });
}

function createSimulatedFile(filename, content) {
  try {
    const filePath = path.join(process.cwd(), 'data', 'assets', filename);
    if (!fs.existsSync(path.dirname(filePath))) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    fs.writeFileSync(filePath, content);
  } catch(e) {}
}

main();
