const MESH_COLORS = [
  '#4a5568', '#718096', '#2d3748', '#4c51bf', '#553c9a',
  '#744210', '#c05621', '#2c7a7b', '#276749', '#9b2c2c',
  '#702459', '#2a4365',
];

// Simple LCG for deterministic pseudo-random numbers
function createLCG(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function stringToSeed(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

export interface Blob {
  x: number;
  y: number;
  size: number;
  color: string;
  opacity: number;
  animationClass: string;
}

export function generateMeshBlobs(articleId: string): Blob[] {
  const seed = stringToSeed(articleId);
  const rng = createLCG(seed);
  const blobs: Blob[] = [];

  for (let i = 0; i < 4; i++) {
    blobs.push({
      x: Math.floor(rng() * 100),
      y: Math.floor(rng() * 100),
      size: 40 + Math.floor(rng() * 80),
      color: MESH_COLORS[Math.floor(rng() * MESH_COLORS.length)],
      opacity: 0.3 + rng() * 0.4,
      animationClass: `animate-drift-${(i % 3) + 1}`,
    });
  }

  return blobs;
}

export function darkenColor(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.floor((num >> 16) * (1 - percent)));
  const g = Math.max(0, Math.floor(((num >> 8) & 0x00ff) * (1 - percent)));
  const b = Math.max(0, Math.floor((num & 0x0000ff) * (1 - percent)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
