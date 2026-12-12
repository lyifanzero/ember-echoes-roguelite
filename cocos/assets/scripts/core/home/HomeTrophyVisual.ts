import type { TrophySourceType } from './TrophyCollection';
import type { RouteSceneTheme } from '../contracts/content-schema';

export type HomeTrophyShape = 'empty' | 'core' | 'star' | 'signal' | 'crystal';
export type HomeTrophyColor = readonly [red: number, green: number, blue: number, alpha: number];
export type HomeTrophySignalGlyph = Exclude<RouteSceneTheme, 'boss-concentric'> | null;

export interface HomeTrophyVisualRecord {
  sourceType: TrophySourceType;
  visualVariant: string;
}

export interface HomeTrophyVisualStyle {
  shape: HomeTrophyShape;
  fill: HomeTrophyColor;
  glow: HomeTrophyColor;
  radius: number;
  identity: string;
  signalGlyph: HomeTrophySignalGlyph;
}

const ROUTE_SIGNAL_GLYPHS: readonly Exclude<RouteSceneTheme, 'boss-concentric'>[] = Object.freeze([
  'scrap-lanes',
  'rift-veins',
  'crater-rings',
  'growth-cells',
  'relay-traces',
  'reactor-leaks',
  'ash-strata',
  'ice-fractures',
  'dock-bays',
  'canyon-strata',
  'signal-rings',
]);

const SOURCE_SHAPES: Readonly<Record<TrophySourceType, Exclude<HomeTrophyShape, 'empty'>>> = Object.freeze({
  boss: 'core',
  achievement: 'star',
  expedition: 'signal',
  research: 'crystal',
});

const SOURCE_COLORS: Readonly<Record<TrophySourceType, { fill: HomeTrophyColor; glow: HomeTrophyColor }>> = Object.freeze({
  boss: { fill: [255, 151, 72, 255], glow: [255, 92, 42, 82] },
  achievement: { fill: [255, 220, 108, 255], glow: [255, 198, 64, 72] },
  expedition: { fill: [94, 220, 224, 255], glow: [62, 184, 211, 72] },
  research: { fill: [177, 133, 255, 255], glow: [132, 93, 220, 72] },
});

export function resolveHomeTrophyVisual(record: HomeTrophyVisualRecord | null | undefined): HomeTrophyVisualStyle {
  if (!record) {
    return { shape: 'empty', fill: [100, 91, 84, 180], glow: [0, 0, 0, 0], radius: 4, identity: 'empty', signalGlyph: null };
  }
  const variant = record.visualVariant.trim().toLowerCase();
  const source = record.sourceType;
  const colors = SOURCE_COLORS[source];
  const signalGlyph = ROUTE_SIGNAL_GLYPHS.find((glyph) => variant === `route-${glyph}`) ?? null;
  const variantShape = variant.includes('core')
    ? 'core'
    : variant.includes('badge')
      ? 'star'
      : variant.includes('signal')
        ? 'signal'
        : variant.includes('crystal') ? 'crystal' : null;
  return {
    shape: variantShape ?? SOURCE_SHAPES[source],
    fill: colors.fill,
    glow: colors.glow,
    radius: source === 'boss' ? 7 : 6,
    identity: `${source}:${variant || 'default'}`,
    signalGlyph,
  };
}
