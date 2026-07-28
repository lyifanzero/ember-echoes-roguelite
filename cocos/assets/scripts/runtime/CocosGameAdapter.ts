import { Node } from 'cc';
import { UiRouter } from '../presentation/UiRouter';

export class CocosGameAdapter {
  private readonly router: UiRouter;

  public constructor(node: Node) {
    this.router = new UiRouter(node);
  }

  public onLoad(): void {
    this.router.onLoad();
  }

  public start(): void {
    this.router.start();
  }

  public update(deltaTime: number): void {
    this.router.update(deltaTime);
  }

  public onDestroy(): void {
    this.router.onDestroy();
  }
}
