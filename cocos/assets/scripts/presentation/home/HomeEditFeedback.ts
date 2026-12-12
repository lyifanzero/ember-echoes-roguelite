import type { HomeRuntimeSnapshot } from '../../core/contracts/snapshots';

export function formatHomeEditReason(reason: string | null): string {
  if (reason === 'overlap') return '与已有家具重叠';
  if (reason === 'out-of-bounds') return '超出房间边界';
  if (reason === 'wrong-layer') return '家具不属于这个摆放层';
  if (reason === 'invalid-anchor') return '请选择有效墙面锚点';
  if (reason === 'unsupported-rotation') return '墙面家具不能旋转';
  if (reason === 'inventory-conflict') return '家具实例已被其他房间占用';
  if (reason === 'not-editing') return '当前不在编辑模式';
  if (reason === 'nothing-to-undo') return '没有可撤销的布局操作';
  if (reason === 'nothing-to-redo') return '没有可重做的布局操作';
  return '布局状态已变化，请重新选择';
}

export function formatHomeEditFeedback(feedback: NonNullable<HomeRuntimeSnapshot['editFeedback']>): string {
  if (!feedback.accepted) return `无法执行：${formatHomeEditReason(feedback.reason)}`;
  if (feedback.action === 'undo') return '已撤销上一步';
  if (feedback.action === 'redo') return '已重做下一步';
  return '布局操作已接受';
}
