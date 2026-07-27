import { _decorator, Component } from 'cc';
import { CocosGameAdapter } from './CocosGameAdapter';

const { ccclass } = _decorator;

@ccclass('GameBootstrap')
export class GameBootstrap extends Component {
  private adapter: CocosGameAdapter | null = null;

  protected onLoad(): void {
    this.adapter = new CocosGameAdapter(this.node);
    this.adapter.onLoad();
  }

  protected start(): void {
    this.adapter?.start();
  }

  protected update(deltaTime: number): void {
    this.adapter?.update(deltaTime);
  }

  protected onDestroy(): void {
    this.adapter?.onDestroy();
    this.adapter = null;
  }
}
