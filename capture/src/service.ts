import type { ServiceCapture } from './types';

/**
 * サービスの撮影の定義。`run.ts` はこれだけを読む。
 * テンプレートの値は、テンプレートから作ったリポジトリで、サービスの値に書き換える。
 * 画面ごとのシナリオを `scenarios` に並べ、状態を足したら、カードの「画面の見た目」にも同じ名前で足す。
 */
export const service: ServiceCapture = {
  service: 'service-template',
  devices: ['mobile', 'desktop'],
  server: {
    cwd: 'web',
    build: ['npm', 'run', 'build'],
    command: ['npm', 'run', 'start', '--'],
    port: 3100,
    healthPath: '/api/health',
    requiredBuilds: [],
  },
  fixedTime: '2026-01-01T00:00:00Z',
  defaultRoles: [],
  scenarios: [],
};
