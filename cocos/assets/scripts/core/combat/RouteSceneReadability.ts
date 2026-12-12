import type { RouteDefinition, RouteSceneTheme } from '../contracts/content-schema';

export type RouteSceneTone = 'accent' | 'secondary';
export type RouteScenePrimitive =
  | { kind: 'line'; tone: RouteSceneTone; x1: number; y1: number; x2: number; y2: number; width: number }
  | { kind: 'ring'; tone: RouteSceneTone; x: number; y: number; radius: number; width: number }
  | { kind: 'rect'; tone: RouteSceneTone; x: number; y: number; width: number; height: number; strokeWidth: number };

export interface RouteSceneProfile {
  theme: RouteSceneTheme;
  patternLabel: string;
  baseColor: readonly [number, number, number];
  accentColor: readonly [number, number, number];
  secondaryColor: readonly [number, number, number];
  decorativeOnly: true;
  affectsCollision: false;
  primitives: readonly RouteScenePrimitive[];
}

const line = (x1: number, y1: number, x2: number, y2: number, tone: RouteSceneTone = 'secondary', width = 1): RouteScenePrimitive => ({ kind: 'line', tone, x1, y1, x2, y2, width });
const ring = (x: number, y: number, radius: number, tone: RouteSceneTone = 'secondary', width = 1): RouteScenePrimitive => ({ kind: 'ring', tone, x, y, radius, width });
const rect = (x: number, y: number, width: number, height: number, tone: RouteSceneTone = 'secondary', strokeWidth = 1): RouteScenePrimitive => ({ kind: 'rect', tone, x, y, width, height, strokeWidth });

const PROFILES: Readonly<Record<RouteSceneTheme, Omit<RouteSceneProfile, 'theme' | 'decorativeOnly' | 'affectsCollision'>>> = Object.freeze({
  'scrap-lanes': {
    patternLabel: '断裂货运轨与残骸框', baseColor: [25, 18, 14], accentColor: [251, 146, 60], secondaryColor: [120, 82, 54],
    primitives: [line(-450, -170, 450, 50, 'secondary', 2), line(-450, -120, 450, 100), rect(-340, 75, 110, 62, 'accent', 2), rect(230, -155, 145, 72), rect(-35, -35, 72, 40), line(-390, 190, -215, 145), line(175, 185, 385, 125)],
  },
  'rift-veins': {
    patternLabel: '裂隙分叉与双层风暴眼', baseColor: [20, 12, 29], accentColor: [192, 132, 252], secondaryColor: [92, 64, 136],
    primitives: [line(-430, 180, -120, 35, 'accent', 2), line(-120, 35, 160, 120, 'accent', 2), line(-120, 35, 30, -210), line(160, 120, 410, -90), line(30, -210, 270, -145), ring(-120, 35, 58, 'secondary', 2), ring(270, -145, 78, 'secondary', 2)],
  },
  'crater-rings': {
    patternLabel: '寂静同心陨坑', baseColor: [14, 22, 24], accentColor: [103, 232, 249], secondaryColor: [54, 96, 103],
    primitives: [ring(-250, 80, 46, 'accent', 2), ring(-250, 80, 88), ring(260, -105, 64, 'accent', 2), ring(260, -105, 112), ring(40, 145, 36), line(-460, -205, 460, -205), line(-460, 205, 460, 205)],
  },
  'growth-cells': {
    patternLabel: '温室培养舱与蔓生环', baseColor: [12, 24, 19], accentColor: [110, 231, 183], secondaryColor: [55, 111, 80],
    primitives: [rect(-390, -150, 160, 105, 'secondary', 2), rect(-170, 35, 150, 120), rect(100, -185, 190, 95), rect(210, 75, 145, 110), ring(-310, -95, 28, 'accent', 2), ring(-95, 95, 34, 'accent', 2), line(-230, -45, -170, 35), line(-20, 95, 210, 130)],
  },
  'relay-traces': {
    patternLabel: '折断通讯走线与节点', baseColor: [12, 19, 28], accentColor: [96, 165, 250], secondaryColor: [52, 82, 122],
    primitives: [line(-430, 160, -180, 160, 'accent', 2), line(-180, 160, -180, -45, 'accent', 2), line(-180, -45, 90, -45), line(90, -45, 90, -170), line(90, -45, 390, 110), ring(-180, 160, 18, 'accent', 2), ring(90, -45, 22, 'accent', 2), ring(390, 110, 30)],
  },
  'reactor-leaks': {
    patternLabel: '偏心反应堆与泄压通道', baseColor: [27, 22, 10], accentColor: [250, 204, 21], secondaryColor: [135, 95, 36],
    primitives: [ring(-285, 35, 44, 'accent', 3), ring(-285, 35, 92, 'secondary', 2), ring(-285, 35, 132), line(-153, 35, 430, 35, 'accent', 2), line(80, 35, 80, -210), rect(220, -170, 150, 70), rect(215, 105, 160, 55), line(-410, -190, -285, -97)],
  },
  'ash-strata': {
    patternLabel: '风切灰层', baseColor: [26, 21, 18], accentColor: [214, 160, 112], secondaryColor: [108, 80, 61],
    primitives: [line(-460, 175, -120, 130, 'secondary', 2), line(-70, 125, 460, 175), line(-460, 65, 70, 20), line(120, 15, 460, 50), line(-460, -65, -80, -105), line(-25, -110, 460, -65), line(-460, -190, 110, -155, 'accent', 2), line(160, -150, 460, -180)],
  },
  'ice-fractures': {
    patternLabel: '冻结甲板裂纹', baseColor: [11, 24, 31], accentColor: [125, 211, 252], secondaryColor: [66, 116, 139],
    primitives: [line(-420, -190, -80, 25, 'accent', 2), line(-80, 25, 180, 205, 'accent', 2), line(-80, 25, 130, -210), line(-80, 25, 420, 10), line(130, -210, 270, -70), line(180, 205, 300, 85), line(-310, 120, -80, 25), ring(-80, 25, 26, 'secondary', 2)],
  },
  'dock-bays': {
    patternLabel: '静默泊位框与引导线', baseColor: [13, 21, 24], accentColor: [94, 234, 212], secondaryColor: [55, 94, 99],
    primitives: [rect(-430, -190, 220, 130, 'secondary', 2), rect(-175, -190, 220, 130), rect(80, -190, 220, 130), rect(335, -190, 90, 130), line(-430, 95, 430, 95, 'accent', 2), line(-310, 95, -310, 210), line(0, 95, 0, 210), line(310, 95, 310, 210)],
  },
  'canyon-strata': {
    patternLabel: '赤红峡谷断层', baseColor: [29, 13, 14], accentColor: [248, 113, 113], secondaryColor: [128, 52, 52],
    primitives: [line(-420, 230, -310, -230, 'accent', 3), line(-300, 230, -205, -230), line(-95, 230, 10, -230, 'accent', 2), line(35, 230, 125, -230), line(240, 230, 325, -230, 'accent', 3), line(355, 230, 425, -230), line(-460, 80, 460, 20), line(-460, -70, 460, -125)],
  },
  'signal-rings': {
    patternLabel: '双信号塔扫描环', baseColor: [12, 17, 29], accentColor: [129, 140, 248], secondaryColor: [72, 77, 139],
    primitives: [ring(-250, 35, 34, 'accent', 2), ring(-250, 35, 86), ring(-250, 35, 138), ring(265, -45, 38, 'accent', 2), ring(265, -45, 94), ring(265, -45, 150), line(-250, 35, 265, -45, 'accent', 2), line(-250, 35, -390, 210)],
  },
  'boss-concentric': {
    patternLabel: '核心锁定同心阵列', baseColor: [24, 8, 12], accentColor: [255, 72, 72], secondaryColor: [122, 40, 52],
    primitives: [ring(0, 0, 58, 'accent', 3), ring(0, 0, 116, 'secondary', 2), ring(0, 0, 178), ring(0, 0, 235), line(-440, 0, 440, 0, 'accent', 2), line(0, -245, 0, 245, 'accent', 2), line(-310, -180, 310, 180), line(-310, 180, 310, -180)],
  },
});

export function resolveRouteSceneProfile(route: RouteDefinition): RouteSceneProfile {
  const profile = PROFILES[route.sceneTheme];
  return {
    theme: route.sceneTheme,
    patternLabel: profile.patternLabel,
    baseColor: profile.baseColor,
    accentColor: profile.accentColor,
    secondaryColor: profile.secondaryColor,
    decorativeOnly: true,
    affectsCollision: false,
    primitives: profile.primitives,
  };
}
