export type AssetType = 'mesh3d' | 'graphic' | 'audio' | 'video' | 'vfx';

export interface GameAsset {
  id: string;
  name: string;
  type: AssetType;
  description: string;
  url: string;
  projectId?: string; // Empty means unassigned (or in general pool)
  size: string; // e.g., "4.2 MB"
  timestamp: string;
  meta?: any; // Additional model-specific parameters
}

export interface GameProject {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export type ModelInstallStatus = 'installed' | 'not_installed' | 'installing' | 'uninstalling';
export type ModelRunStatus = 'running' | 'stopped';

export interface ModelDetail {
  id: string;
  name: string;
  developer: string;
  type: AssetType;
  description: string;
  vramRequired: number; // in GB
  diskSize: number; // in GB
  tags: string[];
  installStatus: ModelInstallStatus;
  runStatus: ModelRunStatus;
  progress?: number;
  supportedInputs: string[]; // e.g. ['text', 'image', 'video', 'audio', 'mesh3d']
}

export interface ResourceMetric {
  used: number;
  total: number;
  percentage: number;
}

export interface TelemetryData {
  cpu: ResourceMetric & { cores: number; temp: number; speedGHz: number };
  ram: ResourceMetric;
  vram: ResourceMetric & { activeGpu: string; temp: number };
  ssd: ResourceMetric & { type: string; speedReadWrite: string };
  cpuPinning: boolean;
  numaPinning: boolean;
}
