import { Node, resources, Sprite, SpriteAtlas, SpriteFrame, UITransform } from 'cc';
import type { HomePetAnimationSetDefinition } from '../../core/contracts/content-schema';
import { listHomePetSpriteFrameKeys, type HomePetAnimationPose } from '../../core/home/HomePetAnimation';

export type HomePetSpriteStatus = 'placeholder' | 'loading' | 'ready' | 'failed';

interface SpriteSetCache {
  status: Exclude<HomePetSpriteStatus, 'placeholder'>;
  frames: ReadonlyMap<string, SpriteFrame>;
}

export class HomePetSpriteAdapter {
  private node: Node | null = null;
  private sprite: Sprite | null = null;
  private transform: UITransform | null = null;
  private readonly caches = new Map<string, SpriteSetCache>();

  public attach(parent: Node): void {
    if (this.node?.isValid) return;
    this.node = new Node('Home Pet Sprite');
    this.node.layer = parent.layer;
    this.transform = this.node.addComponent(UITransform);
    this.sprite = this.node.addComponent(Sprite);
    this.sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    this.sprite.trim = false;
    this.node.active = false;
    parent.addChild(this.node);
  }

  public hide(): void {
    if (this.node?.isValid) this.node.active = false;
  }

  public status(set: HomePetAnimationSetDefinition): HomePetSpriteStatus {
    if (set.source !== 'sprite-atlas') return 'placeholder';
    return this.caches.get(set.atlasKey)?.status ?? 'loading';
  }

  public render(
    set: HomePetAnimationSetDefinition,
    pose: HomePetAnimationPose,
    x: number,
    y: number,
    projectionScale: number,
  ): boolean {
    if (set.source !== 'sprite-atlas' || !this.node?.isValid || !this.sprite || !this.transform) {
      this.hide();
      return false;
    }
    this.ensureLoaded(set);
    const cache = this.caches.get(set.atlasKey);
    const frame = cache?.status === 'ready' ? cache.frames.get(pose.spriteFrameKey) : undefined;
    if (!frame) {
      this.hide();
      return false;
    }
    this.sprite.spriteFrame = frame;
    this.transform.setContentSize(set.frameWidth, set.frameHeight);
    this.transform.setAnchorPoint(set.anchorX, set.anchorY);
    this.node.setPosition(x, y);
    const scale = projectionScale * set.renderScale;
    this.node.setScale(pose.flipX ? -scale : scale, scale, 1);
    this.node.active = true;
    return true;
  }

  private ensureLoaded(set: HomePetAnimationSetDefinition): void {
    if (this.caches.has(set.atlasKey)) return;
    const keys = [...listHomePetSpriteFrameKeys(set)];
    this.caches.set(set.atlasKey, { status: 'loading', frames: new Map() });
    resources.load(set.atlasKey, SpriteAtlas, (error, atlas) => {
      if (error || !atlas) {
        this.caches.set(set.atlasKey, { status: 'failed', frames: new Map() });
        return;
      }
      const loaded = new Map<string, SpriteFrame>();
      for (const key of keys) {
        const frame = atlas.getSpriteFrame(relativeFrameName(set.atlasKey, key));
        if (!frame) {
          this.caches.set(set.atlasKey, { status: 'failed', frames: new Map() });
          return;
        }
        loaded.set(key, frame);
      }
      this.caches.set(set.atlasKey, { status: 'ready', frames: loaded });
    });
  }
}

function relativeFrameName(atlasKey: string, frameKey: string): string {
  const prefix = `${atlasKey}/`;
  return frameKey.startsWith(prefix) ? frameKey.slice(prefix.length) : frameKey;
}
