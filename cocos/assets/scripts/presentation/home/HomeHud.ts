import { Color, Graphics, Node, UITransform, type Label } from 'cc';
import { FURNITURE, TAILWAKE_HABITAT, findHomePetAnimation } from '../../content/content-registry';
import type { HomeRuntimeSnapshot } from '../../core/contracts/snapshots';
import { buildHomeSceneFrame, HOME_VIEWPORT, type HomeViewMode } from '../../core/home/HomeSceneProjection';
import { UiKit } from '../UiKit';
import { layoutHomeBubbles } from './HomeBubble';
import { resolveHomePetAnimation } from '../../core/home/HomePetAnimation';
import { projectHomePetVisual } from './HomePetVisual';
import { formatHomeEditFeedback, formatHomeEditReason } from './HomeEditFeedback';
import { resolveHomeDialogues } from '../../core/home/HomeDialogue';
import type { HomeActionFeedbackNotice } from '../../core/home/HomeActionFeedback';

export class HomeHud {
  private readonly bubbleLabels: Label[] = [];
  private previewLabel: Label | null = null;
  private feedbackPanel: Graphics | null = null;
  private feedbackLabel: Label | null = null;

  public create(uiRoot: Node): void {
    this.bubbleLabels.length = 0;
    for (let index = 0; index < 3; index++) {
      const label = UiKit.addText(uiRoot, '', 0, 0, 11, 154, 34, new Color(38, 31, 27, 255), 'center');
      label.node.active = false;
      this.bubbleLabels.push(label);
    }
    this.previewLabel = UiKit.addText(uiRoot, '', -105, 105, 10, 520, 18, new Color(235, 238, 232, 255), 'center');
    this.previewLabel.node.active = false;
    const feedbackNode = new Node('Home action feedback');
    feedbackNode.layer = uiRoot.layer;
    feedbackNode.addComponent(UITransform).setContentSize(440, 42);
    uiRoot.addChild(feedbackNode);
    this.feedbackPanel = feedbackNode.addComponent(Graphics);
    this.feedbackPanel.fillColor = new Color(14, 22, 31, 238);
    this.feedbackPanel.strokeColor = new Color(91, 206, 220, 220);
    this.feedbackPanel.lineWidth = 2;
    this.feedbackPanel.roundRect(-325, -137, 440, 42, 8);
    this.feedbackPanel.fill();
    this.feedbackPanel.stroke();
    feedbackNode.active = false;
    this.feedbackLabel = UiKit.addText(uiRoot, '', -105, -116, 10, 420, 34, new Color(235, 238, 232, 255), 'center');
    this.feedbackLabel.node.active = false;
  }

  public clear(): void {
    this.bubbleLabels.length = 0;
    this.previewLabel = null;
    this.feedbackPanel = null;
    this.feedbackLabel = null;
  }

  public update(home: HomeRuntimeSnapshot, _deltaSeconds: number, viewMode: HomeViewMode, feedback: HomeActionFeedbackNotice | null = null): void {
    if (this.bubbleLabels.length === 0) return;
    if (this.feedbackPanel && this.feedbackLabel) {
      this.feedbackPanel.node.active = feedback !== null;
      this.feedbackLabel.node.active = feedback !== null;
      if (feedback) {
        this.feedbackLabel.string = `${feedback.title} · ${feedback.detail}`;
        this.feedbackLabel.color = feedback.tone === 'style'
          ? new Color(192, 132, 252, 255)
          : feedback.tone === 'craft' ? new Color(253, 186, 116, 255) : new Color(165, 243, 252, 255);
      }
    }
    if (this.previewLabel) {
      const preview = home.mode === 'edit' ? home.placementPreview : null;
      const feedback = home.mode === 'edit' ? home.editFeedback : null;
      this.previewLabel.node.active = Boolean(preview || feedback);
      if (preview) {
        const definition = FURNITURE.find((item) => item.id === preview.placement.furnitureId);
        this.previewLabel.string = preview.valid
          ? `✓ 可放置 · ${definition?.name ?? preview.placement.furnitureId}`
          : `× 不可放置 · ${formatHomeEditReason(preview.reason)}`;
        this.previewLabel.color = preview.valid ? new Color(99, 219, 159, 255) : new Color(242, 112, 103, 255);
      } else if (feedback) {
        this.previewLabel.string = formatHomeEditFeedback(feedback);
        this.previewLabel.color = feedback.accepted ? new Color(99, 219, 159, 255) : new Color(242, 112, 103, 255);
      }
    }
    for (const label of this.bubbleLabels) label.node.active = false;
    const scene = buildHomeSceneFrame(home, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, viewMode);
    const dialogues = resolveHomeDialogues(home.pets).slice(0, this.bubbleLabels.length);
    const bubbleFrames = layoutHomeBubbles(dialogues.flatMap((dialogue) => {
      const projected = scene.pets.find((candidate) => candidate.petId === dialogue.petId);
      if (!projected) return [];
      const pet = home.pets.find((candidate) => candidate.petId === dialogue.petId);
      if (!pet) return [];
      const pose = resolveHomePetAnimation(findHomePetAnimation(dialogue.petId), pet.state, pet.facing, pet.stateProgress, pet.stateElapsed);
      const visualPet = projectHomePetVisual(projected.x, projected.y, pose);
      return [{ petId: dialogue.petId, x: visualPet.x, y: visualPet.y }];
    }), HOME_VIEWPORT);
    dialogues.forEach((dialogue, index) => {
      const bubble = bubbleFrames.find((candidate) => candidate.petId === dialogue.petId);
      if (!bubble) return;
      const label = this.bubbleLabels[index];
      label.string = dialogue.text;
      label.node.setPosition(bubble.x, bubble.y);
      label.node.active = true;
    });
  }
}
