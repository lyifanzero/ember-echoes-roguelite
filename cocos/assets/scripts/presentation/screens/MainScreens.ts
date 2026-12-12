import { Color } from 'cc';
import {
  EQUIPMENT,
  FURNITURE,
  HOME_TROPHIES,
  LOOT,
  PETS,
  ROUTES,
  TAILWAKE_HABITAT,
  findEquipment,
  findPet,
  findPetLoadoutGuidance,
  resolvePetLoadoutCoverage,
  supportsPetRuleEquipment,
  type EquipmentId,
  type PetId,
} from '../../content/content-registry';
import { PALETTE, type UiRenderContext } from '../UiKit';
import { buildHomeSceneFrame, HOME_VIEWPORT, HOME_WALL_ANCHOR_TOUCH_HEIGHT, HOME_WALL_ANCHOR_TOUCH_WIDTH, homeFloorTouchBounds, projectWallAnchor, resolveHomePlacementPointerTarget, unprojectFloorCell } from '../../core/home/HomeSceneProjection';
import { buildHomeFurnitureSelectionDetails, resolveHomeTrophyActionTargets } from '../../core/home/HomeFurnitureDetails';
import { canFocusedPetUseHomeInteraction, resolveHomeInteractionShortcuts } from '../../core/home/HomeInteractionShortcuts';
import { buildHomeTrophyCatalog, orderHomeTrophyRecords } from '../../core/home/HomeTrophyCatalog';
import { buildHomeRoomStyleCards, type HomeScreenState } from '../home/HomeScreenState';
import type { HomeRuntimeSnapshot } from '../../core/contracts/snapshots';
import { resolveHomeArrivalGuidance, type HomeArrivalGuidance } from '../../core/home/HomeArrivalGuidance';
import { resolveHomeFurnitureJourney, type HomeFurnitureJourney } from '../../core/home/HomeFurnitureJourney';
import { MIN_TOUCH_TARGET_HEIGHT, resolveVerticalTouchCenter } from '../../core/ui/TouchTarget';
import {
  HOME_EDIT_COMMIT_WIDTH,
  HOME_EDIT_COMMIT_X,
  HOME_SIDE_PANEL_CENTER_Y,
  HOME_SIDE_PANEL_HEIGHT,
  HOME_SELECTED_FOLLOWUP_TOUCH_Y,
  HOME_SELECTED_SLOT_TOUCH_Y,
  HOME_RESIDENT_CONTROL_Y,
  HOME_THREE_COLUMN_WIDTH,
  HOME_THREE_COLUMN_X,
  HOME_TWO_COLUMN_WIDTH,
  HOME_TWO_COLUMN_X,
  resolveHomeControlRowY,
  resolveHomeEditInventoryPosition,
} from '../../core/ui/HomeControlLayout';
import { resolveCenteredColumnX } from '../../core/ui/SelectionLayout';
import { resolveGameModeAvailability } from '../../core/run/ModeAvailability';
import { nextAudioVolume } from '../../core/AudioSettings';
import { resolveNextHomeResidentPetId } from '../../core/home/HomeResidentFocus';

export function renderTitle(context: UiRenderContext): void {
  const expedition = resolveGameModeAvailability('expedition');
  const endless = resolveGameModeAvailability('endless');
  context.addText('ORIGINAL PET SURVIVOR ROGUELITE', -420, 220, 12, 480, 24, PALETTE.emberBright, 'left');
  context.addText('余火回响', -420, 176, 50, 520, 60, PALETTE.ink, 'left');
  context.addText('温暖的尾迹号在等你返航。从已确认的三战远征开始。', -418, 126, 16, 720, 30, PALETTE.muted, 'left');
  context.drawPanel(-220, 15, 350, 126, context.snapshot.mode === 'expedition' ? PALETTE.ember : PALETTE.line, PALETTE.panel);
  context.addText(expedition.label, -366, 46, 24, 270, 32, PALETTE.ink, 'left');
  context.addText(expedition.description, -366, 12, 13, 300, 24, PALETTE.muted, 'left');
  context.addText(expedition.badge, -62, 51, 11, 80, 20, PALETTE.emberBright, 'center');
  context.addClickRegion(-220, 15, 350, 126, true, () => {
    context.dispatch({ type: 'mode.select', modeId: 'expedition' });
    context.syncScreen(true);
  });
  context.drawPanel(220, 15, 350, 126, PALETTE.line, PALETTE.panelCool);
  context.addText(endless.label, 74, 46, 24, 270, 32, PALETTE.muted, 'left');
  context.addText(endless.description, 74, 12, 12, 300, 24, PALETTE.muted, 'left');
  context.addText(endless.badge, 370, 51, 11, 88, 20, PALETTE.muted, 'center');
  context.addButton('进入远征整备', 0, -105, 250, 52, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('查看尾迹号居住舱', 0, -172, 250, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'home' });
    context.syncScreen(true);
  }, 'secondary');
  const settings = context.snapshot.settings;
  context.addButton(`总音频 · ${settings.audioEnabled ? '开启' : '静音'}`, 330, -105, 190, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'settings.audio-enabled', enabled: !settings.audioEnabled });
    context.syncScreen(true);
  }, settings.audioEnabled ? 'secondary' : 'ghost');
  context.addButton(`音乐音量 · ${Math.round(settings.musicVolume * 100)}%`, 330, -157, 190, MIN_TOUCH_TARGET_HEIGHT, settings.audioEnabled, () => {
    context.dispatch({ type: 'settings.music-volume', volume: nextAudioVolume(settings.musicVolume) });
    context.syncScreen(true);
  }, 'ghost');
  context.addButton(`音效音量 · ${Math.round(settings.sfxVolume * 100)}%`, 330, -209, 190, MIN_TOUCH_TARGET_HEIGHT, settings.audioEnabled, () => {
    context.dispatch({ type: 'settings.sfx-volume', volume: nextAudioVolume(settings.sfxVolume) });
    context.syncScreen(true);
  }, 'ghost');
  context.addText('Cocos A1 流程验证版 · 键鼠 / 全屏触控', -215, -235, 10, 350, 22, PALETTE.muted, 'center');
}

export function renderHome(context: UiRenderContext, uiState: HomeScreenState): void {
  const home = context.snapshot.home;
  const leavingEdit = home.mode === 'edit';
  const hasUnsavedChanges = leavingEdit && home.editHistory.dirty;
  const selectedDetails = buildHomeFurnitureSelectionDetails(home, FURNITURE, uiState.selectedInstanceId, HOME_TROPHIES);
  const defaultDisplaySlotIndex = selectedDetails?.slots.find((slot) => slot.trophyId === null)?.slotIndex
    ?? selectedDetails?.slots[0]?.slotIndex
    ?? 0;
  const selectedDisplaySlotIndex = uiState.resolveDisplaySlotSelection(selectedDetails?.displaySlots ?? 0, defaultDisplaySlotIndex);
  const selectedDisplaySlot = selectedDetails?.slots.find((slot) => slot.slotIndex === selectedDisplaySlotIndex);
  const hasDisplaySlotSelector = (selectedDetails?.displaySlots ?? 0) > 1 && Boolean(selectedDisplaySlot);
  const viewName = uiState.viewMode === 'side' ? '横向剖面实验视图' : '轻俯视实验视图';
  const activeRoomStyle = home.roomStyles.find((style) => style.id === home.activeRoomStyleId) ?? home.roomStyles[0];
  const arrivalGuidance = resolveHomeArrivalGuidance(home, FURNITURE, HOME_TROPHIES, uiState.explicitlySelectedTrophyId);
  const furnitureJourney = resolveHomeFurnitureJourney(home, FURNITURE, uiState.recentCraftedInstanceId);
  context.addSectionTitle('TAILWAKE HABITAT · H2', '尾迹号 · 居住舱', `${activeRoomStyle?.name ?? '尾迹原生舱装'} · ${viewName} · ${home.atmosphere.name}：${home.atmosphere.summary}`);
  context.drawPanel(350, HOME_SIDE_PANEL_CENTER_Y, 202, HOME_SIDE_PANEL_HEIGHT, PALETTE.lineCool, new Color(14, 22, 31, 248));
  const panelTitle = home.mode === 'edit'
    ? '房间编辑'
    : uiState.panelMode === 'workshop'
      ? '家具工坊'
      : uiState.panelMode === 'styles'
        ? '舱装册'
        : uiState.panelMode === 'collection'
          ? '远征收藏册'
      : selectedDetails ? `已选 · ${selectedDetails.name}` : '生活观察';
  context.addText(panelTitle, 270, 96, 16, 160, 24, home.mode === 'edit' || uiState.panelMode !== 'life' ? PALETTE.emberBright : PALETTE.cyanSoft, 'left');
  const residentPet = findPet(home.pet.petId);
  const nextResidentPetId = resolveNextHomeResidentPetId(home.pets.map((pet) => pet.petId), home.focusedPetId);
  if (home.mode === 'edit' || uiState.panelMode === 'life') {
    const favoriteFurniture = FURNITURE.find((item) => item.id === home.pet.favoriteFurnitureIds[0]);
    context.addText(`当前焦点 · ${residentPet.name} · ${formatHomePetState(home.pet.state)}${favoriteFurniture ? ` · 偏爱${favoriteFurniture.name}` : ''}`, 270, 68, 9, 170, 20, PALETTE.muted, 'left');
    context.addButton(uiState.viewMode === 'side' ? '轻俯视' : '横剖面', HOME_TWO_COLUMN_X[0], HOME_RESIDENT_CONTROL_Y, HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      uiState.toggleView();
      context.syncScreen(true);
    }, 'ghost');
    context.addButton('换焦点', HOME_TWO_COLUMN_X[1], HOME_RESIDENT_CONTROL_Y, HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, home.mode === 'browse' && nextResidentPetId !== null, () => {
      if (!nextResidentPetId) return;
      context.dispatch({ type: 'home.pet-select', petId: nextResidentPetId });
      context.syncScreen(true);
    }, 'ghost');
  }
  if (hasUnsavedChanges) {
    context.addText(`未保存布局 · 撤销 ${home.editHistory.depth} / 重做 ${home.editHistory.redoDepth} · 离开家园将放弃`, -105, 84, 9, 520, 18, PALETTE.danger, 'center');
  }
  if (home.mode === 'edit' && furnitureJourney) {
    context.addText(`新家具 · ${furnitureJourney.title} · ${furnitureJourney.detail}`, -105, 65, 8, 520, 18, PALETTE.emberBright, 'center');
    context.addClickRegion(-105, 65, 520, MIN_TOUCH_TARGET_HEIGHT, furnitureJourney.action !== null, () => {
      openHomeFurnitureJourney(context, uiState, furnitureJourney);
    });
  }
  if (home.mode === 'browse' && uiState.panelMode === 'life') {
    context.addText(selectedDetails?.primaryText ?? '点击宠物设为焦点并互动 · 再点击家具指派它前往', -105, 105, 10, 520, 18, PALETTE.cyanSoft, 'center');
    if (selectedDetails) {
      const slotDetail = selectedDisplaySlot
        ? `操作槽 ${selectedDisplaySlot.slotIndex + 1}/${selectedDetails.displaySlots} · ${selectedDisplaySlot.trophyName ?? '空槽'}${selectedDisplaySlot.sourceLabel ? ` · ${selectedDisplaySlot.sourceLabel} ${selectedDisplaySlot.sourceId} · ${selectedDisplaySlot.unlockedDate}` : ''}${hasDisplaySlotSelector ? ' · 点击切换' : ''}`
        : selectedDetails.secondaryText;
      context.addText(slotDetail, -105, HOME_SELECTED_SLOT_TOUCH_Y, 9, 520, 18, PALETTE.muted, 'center');
      if (hasDisplaySlotSelector) {
        context.addClickRegion(-105, HOME_SELECTED_SLOT_TOUCH_Y, 520, MIN_TOUCH_TARGET_HEIGHT, true, () => {
          uiState.selectNextDisplaySlot(selectedDetails.displaySlots);
          context.syncScreen(true);
        });
      }
    }
    if (furnitureJourney) {
      const journeyY = hasDisplaySlotSelector ? HOME_SELECTED_FOLLOWUP_TOUCH_Y : selectedDetails ? 68 : 87;
      context.addText(`新家具 · ${furnitureJourney.title} · ${furnitureJourney.detail}`, -105, journeyY, 8, 520, 18, PALETTE.emberBright, 'center');
      context.addClickRegion(-105, journeyY, 520, MIN_TOUCH_TARGET_HEIGHT, furnitureJourney.action !== null, () => {
        openHomeFurnitureJourney(context, uiState, furnitureJourney);
      });
    } else if (arrivalGuidance) {
      const guidanceY = hasDisplaySlotSelector ? HOME_SELECTED_FOLLOWUP_TOUCH_Y : selectedDetails ? 68 : 87;
      context.addText(`返航指引 · ${arrivalGuidance.title} · ${arrivalGuidance.detail}`, -105, guidanceY, 8, 520, 18, PALETTE.emberBright, 'center');
      context.addClickRegion(-105, guidanceY, 520, MIN_TOUCH_TARGET_HEIGHT, true, () => {
        openHomeArrivalGuidance(context, uiState, arrivalGuidance);
      });
    }
  }

  if (home.mode === 'browse' && uiState.panelMode === 'workshop') renderHomeWorkshopControls(context, uiState);
  else if (home.mode === 'browse' && uiState.panelMode === 'styles') renderHomeRoomStyleControls(context, uiState);
  else if (home.mode === 'browse' && uiState.panelMode === 'collection') renderHomeTrophyCollectionControls(context, uiState);
  else if (home.mode === 'browse') renderHomeBrowseControls(context, uiState);
  else renderHomeEditControls(context, uiState);

  context.addText('布局槽', -417, -183, 9, 54, 18, PALETTE.muted, 'left');
  home.layoutSlots.forEach((slot, index) => {
    const active = slot.layoutId === home.activeLayoutId;
    context.addButton(`${active ? '● ' : ''}${slot.name}`, -318 + index * 112, -177, 104, MIN_TOUCH_TARGET_HEIGHT, !active && home.mode === 'browse', () => {
      uiState.resetForLayoutSwitch();
      context.dispatch({ type: 'home.layout-switch', layoutId: slot.layoutId });
      context.syncScreen(true);
    }, active ? 'secondary' : 'ghost');
  });
  const unlockedRoomStyles = home.roomStyles.filter((style) => style.unlocked);
  context.addText(`舱装 ${unlockedRoomStyles.length}/${home.roomStyles.length}`, -140, -183, 9, 62, 18, PALETTE.muted, 'left');
  context.addButton(uiState.panelMode === 'styles' ? '● 舱装册' : activeRoomStyle?.name ?? '打开舱装册', 20, -177, 180, MIN_TOUCH_TARGET_HEIGHT, home.mode === 'browse' && uiState.panelMode !== 'styles', () => {
    uiState.openRoomStyles();
    context.syncScreen(true);
  }, uiState.panelMode === 'styles' ? 'secondary' : 'ghost');

  context.addButton(leavingEdit ? (hasUnsavedChanges ? '放弃修改并远征' : '退出编辑并远征') : '远征终端', -310, -229, 170, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton(leavingEdit ? (hasUnsavedChanges ? '放弃修改并返回' : '退出编辑并返回') : '主菜单', -125, -229, 140, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'title' });
    context.syncScreen(true);
  }, 'secondary');
}

function openHomeArrivalGuidance(context: UiRenderContext, uiState: HomeScreenState, guidance: HomeArrivalGuidance): void {
  const home = context.snapshot.home;
  if (guidance.action === 'collection' && guidance.trophyId) {
    const cards = buildHomeTrophyCatalog(home, HOME_TROPHIES, FURNITURE);
    uiState.clearTrophySelection();
    uiState.openCollectionAt(Math.max(0, cards.findIndex((card) => card.id === guidance.trophyId)));
  } else if ((guidance.action === 'display' || guidance.action === 'replace') && guidance.trophyId && guidance.furnitureInstanceId && guidance.slotIndex !== null && guidance.slotIndex !== undefined) {
    context.dispatch({
      type: guidance.action === 'display' ? 'home.trophy-display' : 'home.trophy-replace',
      trophyId: guidance.trophyId,
      furnitureInstanceId: guidance.furnitureInstanceId,
      slotIndex: guidance.slotIndex,
    });
    uiState.setDisplaySlotSelection(guidance.furnitureInstanceId, guidance.slotIndex);
    uiState.clearTrophySelection();
  } else if (guidance.action === 'workshop' && guidance.furnitureId) {
    const recipeIndex = home.workshop.recipes.findIndex((recipe) => recipe.furnitureId === guidance.furnitureId);
    uiState.openWorkshopAt(Math.max(0, recipeIndex));
  } else if (guidance.action === 'styles') {
    uiState.openRoomStyles();
  } else if (guidance.action === 'layout' && guidance.layoutId) {
    uiState.resetForLayoutSwitch();
    context.dispatch({ type: 'home.layout-switch', layoutId: guidance.layoutId });
  } else if (guidance.action === 'edit') {
    uiState.resetEditInventory();
    context.dispatch({ type: 'home.edit-begin' });
  }
  context.syncScreen(true);
}

function openHomeFurnitureJourney(context: UiRenderContext, uiState: HomeScreenState, journey: HomeFurnitureJourney): void {
  const home = context.snapshot.home;
  if (journey.action === 'edit') {
    uiState.openEditAt(home.furnitureInstances.map((instance) => instance.instanceId), journey.instanceId);
    context.dispatch({ type: 'home.edit-begin' });
  } else if (journey.action === 'commit') {
    context.dispatch({ type: 'home.edit-commit' });
  } else if (journey.action === 'layout' && journey.layoutId) {
    uiState.resetForLayoutSwitch();
    context.dispatch({ type: 'home.layout-switch', layoutId: journey.layoutId });
  } else if (journey.action === 'use' && journey.pointId) {
    context.dispatch({ type: 'home.pet-use', pointId: journey.pointId });
  }
  context.syncScreen(true);
}

function renderHomeRoomStyleControls(context: UiRenderContext, uiState: HomeScreenState): void {
  const home = context.snapshot.home;
  const cards = buildHomeRoomStyleCards(home.roomStyles, home.activeRoomStyleId);
  cards.forEach((card, index) => {
    const y = resolveVerticalTouchCenter(44, index);
    const outline = card.state === 'selected' ? PALETTE.green : card.state === 'available' ? PALETTE.emberBright : PALETTE.line;
    context.drawPanel(350, y, 174, MIN_TOUCH_TARGET_HEIGHT, outline, new Color(22, 27, 31, 248));
    context.addText(`${card.state === 'selected' ? '● ' : card.state === 'locked' ? '◇ ' : ''}${card.name}`, 271, y + 8, 10, 156, 15, card.state === 'locked' ? PALETTE.muted : PALETTE.ink, 'left');
    context.addText(card.detail, 271, y - 9, 8, 156, 14, card.state === 'selected' ? PALETTE.green : card.state === 'available' ? PALETTE.emberBright : PALETTE.muted, 'left');
    context.addClickRegion(350, y, 174, MIN_TOUCH_TARGET_HEIGHT, card.enabled, () => {
      context.dispatch({ type: 'home.room-style-select', styleId: card.id });
      context.syncScreen(true);
    });
  });
  context.addButton('返回生活', 350, resolveVerticalTouchCenter(44, cards.length), 168, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    uiState.closeRoomStyles();
    context.syncScreen(true);
  }, 'ghost');
}

function renderHomeTrophyCollectionControls(context: UiRenderContext, uiState: HomeScreenState): void {
  const home = context.snapshot.home;
  const cards = buildHomeTrophyCatalog(home, HOME_TROPHIES, FURNITURE);
  const page = uiState.resolveCollectionPage(cards, 3);
  const unlocked = cards.filter((card) => card.state !== 'locked').length;
  const displayed = cards.filter((card) => card.state === 'displayed').length;
  context.addText(`已获得 ${unlocked}/${cards.length} · 已陈列 ${displayed}`, 270, 68, 9, 166, 18, PALETTE.muted, 'left');
  page.items.forEach((card, index) => {
    const y = 30 - index * 55;
    const outline = card.state === 'displayed' ? PALETTE.green : card.state === 'available' ? PALETTE.emberBright : PALETTE.line;
    const enabled = card.state !== 'locked';
    context.drawPanel(350, y, 174, 50, outline, new Color(22, 27, 31, 248));
    context.addText(`${card.state === 'displayed' ? '● ' : card.state === 'locked' ? '◇ ' : ''}${card.name}`, 271, y + 15, 9, 156, 14, enabled ? PALETTE.ink : PALETTE.muted, 'left');
    context.addText(card.description, 271, y + 1, 7, 156, 12, enabled ? PALETTE.muted : PALETTE.line, 'left');
    context.addText(card.detail, 271, y - 15, 7, 156, 12, card.state === 'displayed' ? PALETTE.green : card.state === 'available' ? PALETTE.emberBright : PALETTE.muted, 'left');
    context.addClickRegion(350, y, 174, 50, enabled, () => {
      if (card.state === 'available') {
        uiState.setTrophySelection(card.id);
        uiState.closeCollection();
      } else if (card.state === 'displayed' && card.furnitureInstanceId !== null && card.slotIndex !== null) {
        context.dispatch({ type: 'home.trophy-remove', furnitureInstanceId: card.furnitureInstanceId, slotIndex: card.slotIndex });
        uiState.setTrophySelection(card.id);
      }
      context.syncScreen(true);
    });
  });
  context.addButton(page.pageCount > 1 ? `下一页 ${page.page + 1}/${page.pageCount}` : '全部收藏', 303, -164, 76, MIN_TOUCH_TARGET_HEIGHT, page.pageCount > 1, () => {
    uiState.nextCollectionPage(page.pageCount);
    context.syncScreen(true);
  }, 'ghost');
  context.addButton('返回生活', 399, -164, 88, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    uiState.closeCollection();
    context.syncScreen(true);
  }, 'ghost');
}

function renderHomeBrowseControls(context: UiRenderContext, uiState: HomeScreenState): void {
  const home = context.snapshot.home;
  context.addButton('编辑房间', HOME_TWO_COLUMN_X[0], resolveHomeControlRowY(0), HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, home.furnitureInstances.length > 0, () => {
    uiState.resetEditInventory();
    context.dispatch({ type: 'home.edit-begin' });
    context.syncScreen(true);
  }, 'secondary');
  const petAcceptsDirection = home.pet.state !== 'walk' && home.pet.state !== 'react';
  context.addButton('摸摸当前宠物', HOME_TWO_COLUMN_X[1], resolveHomeControlRowY(0), HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, home.pet.reactionCooldown <= 0 && petAcceptsDirection, () => {
    context.dispatch({ type: 'home.pet-react' });
  }, 'ghost');
  const availableInteractions = resolveHomeInteractionShortcuts(home.interactions, uiState.selectedInstanceId, 2);
  for (let index = 0; index < 2; index++) {
    const interaction = availableInteractions[index];
    const occupied = interaction?.status === 'occupied' || interaction?.status === 'reserved';
    const usingPet = interaction?.petId ? findPet(interaction.petId) : null;
    const definition = interaction ? FURNITURE.find((item) => item.id === interaction.furnitureId) : undefined;
    const text = interaction
      ? occupied
        ? `${usingPet?.name ?? '宠物'}${interaction.status === 'reserved' ? '正前往' : '正在使用'} ${definition?.name ?? '家具'}`
        : interaction.interaction === 'sleep'
          ? `去 ${definition?.name ?? '家具'} 休息`
          : interaction.interaction === 'play'
            ? `去玩 ${definition?.name ?? '家具'}`
            : interaction.interaction === 'listen'
              ? `去听 ${definition?.name ?? '家具'}`
            : `去观察 ${definition?.name ?? '家具'}`
      : index === 0 ? '摆放互动家具后可使用' : '尚无第二件互动家具';
    context.addButton(text, 350, resolveHomeControlRowY(index + 1), 168, MIN_TOUCH_TARGET_HEIGHT, Boolean(interaction && canFocusedPetUseHomeInteraction(home, interaction)), () => {
      if (!interaction) return;
      context.dispatch({ type: 'home.pet-use', pointId: interaction.pointId });
    }, 'ghost');
  }
  const undisplayed = orderHomeTrophyRecords(home.trophyRecords, HOME_TROPHIES)
    .filter((record) => !home.trophyDisplays.some((display) => display.trophyId === record.id));
  const selectedTrophyId = uiState.resolveTrophySelection(undisplayed.map((record) => record.id));
  const selectedTrophy = undisplayed.find((record) => record.id === selectedTrophyId);
  const selectedDetails = buildHomeFurnitureSelectionDetails(home, FURNITURE, uiState.selectedInstanceId, HOME_TROPHIES);
  const defaultDisplaySlotIndex = selectedDetails?.slots.find((slot) => slot.trophyId === null)?.slotIndex
    ?? selectedDetails?.slots[0]?.slotIndex
    ?? 0;
  const selectedDisplaySlotIndex = uiState.resolveDisplaySlotSelection(selectedDetails?.displaySlots ?? 0, defaultDisplaySlotIndex);
  const trophyTargets = resolveHomeTrophyActionTargets(home, FURNITURE, uiState.selectedInstanceId, selectedDisplaySlotIndex);
  const displayTarget = trophyTargets.displayTarget;
  const replacementTarget = trophyTargets.replacementTarget;
  const removableSlot = trophyTargets.removableSlotIndex === null
    ? null
    : selectedDetails?.slots.find((slot) => slot.slotIndex === trophyTargets.removableSlotIndex) ?? null;
  context.addButton('收藏册', HOME_THREE_COLUMN_X[0], resolveHomeControlRowY(3), HOME_THREE_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    uiState.openCollection();
    context.syncScreen(true);
  }, 'ghost');
  const displayButtonText = !selectedTrophy
    ? home.trophyRecords.length > 0 ? '已陈列' : '无收藏'
    : displayTarget
      ? `展示槽${displayTarget.slotIndex + 1}`
      : replacementTarget ? `替换槽${replacementTarget.slotIndex + 1}` : '没有展位';
  context.addButton(displayButtonText, HOME_THREE_COLUMN_X[1], resolveHomeControlRowY(3), HOME_THREE_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, Boolean(selectedTrophy && (displayTarget || replacementTarget)), () => {
    if (!selectedTrophy) return;
    if (displayTarget) {
      context.dispatch({ type: 'home.trophy-display', trophyId: selectedTrophy.id, furnitureInstanceId: displayTarget.furnitureInstanceId, slotIndex: displayTarget.slotIndex });
      uiState.setDisplaySlotSelection(displayTarget.furnitureInstanceId, displayTarget.slotIndex);
      uiState.clearTrophySelection();
    } else if (replacementTarget) {
      context.dispatch({ type: 'home.trophy-replace', trophyId: selectedTrophy.id, furnitureInstanceId: replacementTarget.furnitureInstanceId, slotIndex: replacementTarget.slotIndex });
      uiState.setDisplaySlotSelection(replacementTarget.furnitureInstanceId, replacementTarget.slotIndex);
      uiState.setTrophySelection(replacementTarget.replacedTrophyId);
    }
    context.syncScreen(true);
  }, 'ghost');
  const removeButtonText = removableSlot
    ? `取下槽${removableSlot.slotIndex + 1}`
    : selectedDetails?.displaySlots ? `槽${(selectedDisplaySlotIndex ?? 0) + 1}为空` : selectedDetails ? '无展示' : '先选家具';
  context.addButton(removeButtonText, HOME_THREE_COLUMN_X[2], resolveHomeControlRowY(3), HOME_THREE_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, Boolean(removableSlot && selectedDetails), () => {
    if (!removableSlot || !selectedDetails) return;
    context.dispatch({ type: 'home.trophy-remove', furnitureInstanceId: selectedDetails.instanceId, slotIndex: removableSlot.slotIndex });
    if (removableSlot.trophyId) uiState.setTrophySelection(removableSlot.trophyId);
    context.syncScreen(true);
  }, 'ghost');
  context.addButton('家具工坊', 350, resolveHomeControlRowY(4), 168, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    uiState.openWorkshop();
    context.syncScreen(true);
  }, 'secondary');
}

function formatHomePetState(state: HomeRuntimeSnapshot['pet']['state']): string {
  if (state === 'walk') return '前往目的地';
  if (state === 'sleep') return '睡觉';
  if (state === 'observe') return '观察';
  if (state === 'play') return '玩耍';
  if (state === 'listen') return '倾听';
  if (state === 'react') return '回应中';
  return '待在房间里';
}

function renderHomeWorkshopControls(context: UiRenderContext, uiState: HomeScreenState): void {
  const recipes = context.snapshot.home.workshop.recipes;
  const furnitureJourney = resolveHomeFurnitureJourney(context.snapshot.home, FURNITURE, uiState.recentCraftedInstanceId);
  if (furnitureJourney) {
    context.addText(`新家具 · ${furnitureJourney.title} · ${furnitureJourney.detail}`, 350, 68, 8, 174, 18, PALETTE.emberBright, 'center');
    context.addClickRegion(350, 68, 174, MIN_TOUCH_TARGET_HEIGHT, furnitureJourney.action !== null, () => {
      openHomeFurnitureJourney(context, uiState, furnitureJourney);
    });
  }
  const pageSize = 3;
  const pageCount = Math.max(1, Math.ceil(recipes.length / pageSize));
  const page = Math.min(uiState.workshopPage, pageCount - 1);
  recipes.slice(page * pageSize, page * pageSize + pageSize).forEach((recipe, index) => {
    const y = 0 - index * 52;
    const definition = FURNITURE.find((item) => item.id === recipe.furnitureId);
    const costText = recipe.costs.map((cost) => {
      const name = LOOT.find((item) => item.id === cost.cargoId)?.name ?? cost.cargoId;
      return `${name} ${cost.available}/${cost.quantity}`;
    }).join(' · ');
    const goal = recipe.nextMaterialGoal;
    const tracked = context.snapshot.home.workshop.trackedFurnitureId === recipe.furnitureId;
    const routeNames = goal?.routeIds.slice(0, 2).map((routeId) => ROUTES.find((route) => route.id === routeId)?.name ?? routeId).join('/') ?? '';
    const materialName = goal ? LOOT.find((item) => item.id === goal.cargoId)?.name ?? goal.cargoId : '';
    const guidanceText = goal
      ? `${tracked ? '●追踪中' : '点击追踪'} · 缺${materialName}×${goal.remaining} · ${routeNames || '精英箱'}`
      : '材料齐全 · 点击制作';
    context.drawPanel(350, y, 174, 48, recipe.craftable || tracked ? PALETTE.green : PALETTE.line, new Color(22, 27, 31, 248));
    context.addText(`${tracked ? '◉ ' : ''}${definition?.name ?? recipe.furnitureId}  ×${recipe.ownedCount}`, 271, y + 13, 10, 156, 16, recipe.craftable || tracked ? PALETTE.ink : PALETTE.muted, 'left');
    context.addText(costText, 271, y - 1, 7, 156, 13, recipe.craftable ? PALETTE.green : PALETTE.muted, 'left');
    context.addText(guidanceText, 271, y - 15, 7, 156, 13, recipe.craftable || tracked ? PALETTE.green : PALETTE.emberBright, 'left');
    context.addClickRegion(350, y, 174, 48, true, () => {
      if (recipe.craftable) context.dispatch({ type: 'home.furniture-craft', furnitureId: recipe.furnitureId });
      else context.dispatch({ type: 'home.recipe-track', furnitureId: tracked ? null : recipe.furnitureId });
      context.syncScreen(true);
    });
  });
  context.addText(`第 ${page + 1}/${pageCount} 页 · 材料不足不会消耗`, 350, -154, 9, 174, 18, PALETTE.muted, 'center');
  context.addButton('下一页', 303, -208, 76, MIN_TOUCH_TARGET_HEIGHT, pageCount > 1, () => {
    uiState.nextWorkshopPage(pageCount);
    context.syncScreen(true);
  }, 'ghost');
  context.addButton('返回生活', 399, -208, 88, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    uiState.closeWorkshop();
    context.syncScreen(true);
  }, 'ghost');
}

function renderHomeEditControls(context: UiRenderContext, uiState: HomeScreenState): void {
  const home = context.snapshot.home;
  const inventoryPage = uiState.resolveEditInventoryPage(home.furnitureInstances.map((instance) => instance.instanceId));
  const visibleInstances = inventoryPage.instanceIds
    .map((instanceId) => home.furnitureInstances.find((instance) => instance.instanceId === instanceId))
    .filter((instance): instance is HomeRuntimeSnapshot['furnitureInstances'][number] => Boolean(instance));
  visibleInstances.forEach((instance, index) => {
    const definition = FURNITURE.find((item) => item.id === instance.furnitureId);
    const placement = home.draftPlacements.find((item) => item.instanceId === instance.instanceId);
    const selected = uiState.selectedInstanceId === instance.instanceId;
    const position = resolveHomeEditInventoryPosition(index);
    context.addButton(`${selected ? '● ' : ''}${definition?.name ?? instance.furnitureId}${placement ? ' ✓' : ''}`, position.x, position.y, HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      uiState.select(instance.instanceId);
      context.syncScreen(true);
    }, selected ? 'secondary' : 'ghost');
    if (definition) {
      context.addDragRegion({
        x: position.x,
        y: position.y,
        width: HOME_TWO_COLUMN_WIDTH,
        height: MIN_TOUCH_TARGET_HEIGHT,
        enabled: true,
        onTap: () => {
          uiState.select(instance.instanceId);
          context.syncScreen(true);
        },
        onMove: (position) => previewFurniture(context, uiState, instance.instanceId, Boolean(placement), definition.layer, position),
        onDrop: (position) => dropFurniture(context, uiState, instance.instanceId, Boolean(placement), definition.layer, position),
        onCancel: () => context.dispatch({ type: 'home.furniture-preview-clear' }),
      });
    }
  });
  context.addText(`库存 ${home.furnitureInstances.length} 件 · 第 ${inventoryPage.page + 1}/${inventoryPage.pageCount} 页`, HOME_TWO_COLUMN_X[0], resolveHomeControlRowY(2), 8, HOME_TWO_COLUMN_WIDTH, 18, PALETTE.muted, 'center');
  context.addButton('下一页', HOME_TWO_COLUMN_X[1], resolveHomeControlRowY(2), HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, inventoryPage.pageCount > 1, () => {
    uiState.nextEditInventoryPage(inventoryPage.pageCount);
    context.syncScreen(true);
  }, 'ghost');
  const selected = home.furnitureInstances.find((item) => item.instanceId === uiState.selectedInstanceId);
  const selectedDefinition = selected ? FURNITURE.find((item) => item.id === selected.furnitureId) : undefined;
  const selectedPlacement = selected ? home.draftPlacements.find((item) => item.instanceId === selected.instanceId) : undefined;
  if (selected && selectedDefinition?.layer === 'floor') addFloorPlacementRegions(context, uiState, selected.instanceId, Boolean(selectedPlacement));
  if (selected && selectedDefinition?.layer === 'wall') addWallPlacementRegions(context, uiState, selected.instanceId, Boolean(selectedPlacement));
  const projected = buildHomeSceneFrame(home, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, uiState.viewMode);
  for (const furniture of projected.placements) {
    context.addDragRegion({
      x: furniture.x,
      y: furniture.y,
      width: Math.max(44, furniture.width),
      height: Math.max(44, furniture.height),
      enabled: true,
      onTap: () => {
        uiState.select(furniture.placement.instanceId);
        context.syncScreen(true);
      },
      onMove: (position) => previewFurniture(context, uiState, furniture.placement.instanceId, true, furniture.placement.layer, position),
      onDrop: (position) => dropFurniture(context, uiState, furniture.placement.instanceId, true, furniture.placement.layer, position),
      onCancel: () => context.dispatch({ type: 'home.furniture-preview-clear' }),
    });
  }
  if (selectedPlacement) {
    context.addButton('旋转', HOME_TWO_COLUMN_X[0], resolveHomeControlRowY(3), HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, selectedDefinition?.layer === 'floor', () => {
      context.dispatch({ type: 'home.furniture-rotate', instanceId: selectedPlacement.instanceId });
      context.syncScreen(true);
    }, 'ghost');
    context.addButton('收回', HOME_TWO_COLUMN_X[1], resolveHomeControlRowY(3), HOME_TWO_COLUMN_WIDTH, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      context.dispatch({ type: 'home.furniture-withdraw', instanceId: selectedPlacement.instanceId });
      context.syncScreen(true);
    }, 'ghost');
  } else {
    context.addText(selectedDefinition ? '点击房间网格完成摆放' : '先选择一件家具', 350, resolveHomeControlRowY(3), 10, 180, 22, PALETTE.muted, 'center');
  }
  context.addButton(home.editHistory.dirty ? '保存' : '完成', HOME_EDIT_COMMIT_X[0], resolveHomeControlRowY(4), HOME_EDIT_COMMIT_WIDTH, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'home.edit-commit' });
    uiState.resetSelection();
    context.syncScreen(true);
  }, 'primary');
  context.addButton(`撤${home.editHistory.depth}`, HOME_EDIT_COMMIT_X[1], resolveHomeControlRowY(4), HOME_EDIT_COMMIT_WIDTH, MIN_TOUCH_TARGET_HEIGHT, home.editHistory.canUndo, () => {
    context.dispatch({ type: 'home.edit-undo' });
    context.syncScreen(true);
  }, 'ghost');
  context.addButton(`重${home.editHistory.redoDepth}`, HOME_EDIT_COMMIT_X[2], resolveHomeControlRowY(4), HOME_EDIT_COMMIT_WIDTH, MIN_TOUCH_TARGET_HEIGHT, home.editHistory.canRedo, () => {
    context.dispatch({ type: 'home.edit-redo' });
    context.syncScreen(true);
  }, 'ghost');
  context.addButton('取消', HOME_EDIT_COMMIT_X[3], resolveHomeControlRowY(4), HOME_EDIT_COMMIT_WIDTH, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'home.edit-cancel' });
    uiState.resetSelection();
    context.syncScreen(true);
  }, 'ghost');
}

function dropFurniture(
  context: UiRenderContext,
  uiState: HomeScreenState,
  instanceId: string,
  moving: boolean,
  layer: 'floor' | 'wall',
  position: { x: number; y: number },
): void {
  context.dispatch({ type: 'home.furniture-preview-clear' });
  uiState.setSelection(instanceId);
  const target = resolveHomePlacementPointerTarget(TAILWAKE_HABITAT, HOME_VIEWPORT, uiState.viewMode, layer, position.x, position.y);
  context.dispatch(moving
    ? { type: 'home.furniture-move', instanceId, x: target.x, y: target.y, anchorId: target.anchorId }
    : { type: 'home.furniture-place', instanceId, x: target.x, y: target.y, layer, anchorId: target.anchorId });
  context.syncScreen(true);
}

function previewFurniture(
  context: UiRenderContext,
  uiState: HomeScreenState,
  instanceId: string,
  moving: boolean,
  layer: 'floor' | 'wall',
  position: { x: number; y: number },
): void {
  const target = resolveHomePlacementPointerTarget(TAILWAKE_HABITAT, HOME_VIEWPORT, uiState.viewMode, layer, position.x, position.y);
  context.dispatch({
    type: 'home.furniture-preview',
    instanceId,
    x: target.x,
    y: target.y,
    layer,
    anchorId: target.anchorId,
    moving,
  });
}

function addFloorPlacementRegions(context: UiRenderContext, uiState: HomeScreenState, instanceId: string, moving: boolean): void {
  const bounds = homeFloorTouchBounds(HOME_VIEWPORT, uiState.viewMode);
  context.addClickRegion(bounds.x, bounds.y, bounds.width, bounds.height, true, (position) => {
    const cell = unprojectFloorCell(TAILWAKE_HABITAT, HOME_VIEWPORT, uiState.viewMode, position.x, position.y);
    if (!cell) return;
    context.dispatch(moving
      ? { type: 'home.furniture-move', instanceId, x: cell.x, y: cell.y, anchorId: null }
      : { type: 'home.furniture-place', instanceId, x: cell.x, y: cell.y, layer: 'floor', anchorId: null });
    context.syncScreen(true);
  });
}

function addWallPlacementRegions(context: UiRenderContext, uiState: HomeScreenState, instanceId: string, moving: boolean): void {
  for (const anchor of TAILWAKE_HABITAT.wallAnchors) {
    const point = projectWallAnchor(TAILWAKE_HABITAT, HOME_VIEWPORT, uiState.viewMode, anchor.id);
    if (!point) continue;
    context.addClickRegion(point.x, point.y, HOME_WALL_ANCHOR_TOUCH_WIDTH, HOME_WALL_ANCHOR_TOUCH_HEIGHT, true, () => {
      context.dispatch(moving
        ? { type: 'home.furniture-move', instanceId, x: anchor.x, y: anchor.y, anchorId: anchor.id }
        : { type: 'home.furniture-place', instanceId, x: anchor.x, y: anchor.y, layer: 'wall', anchorId: anchor.id });
      context.syncScreen(true);
    });
  }
}

export function renderPetSelect(context: UiRenderContext): void {
  context.addSectionTitle('STEP 01 · OPERATOR', '选择宠物开拓员', '每个宠物都有固定优势、限制与规则入口；外观装扮不提供永久属性。');
  const selectablePets = PETS.slice(0, 3);
  selectablePets.forEach((pet, index) => {
    const x = resolveCenteredColumnX(index, selectablePets.length, 202, 18);
    const y = 36;
    const color = index % 3 === 0 ? PALETTE.ember : index % 3 === 1 ? PALETTE.cyan : PALETTE.green;
    const guidance = findPetLoadoutGuidance(pet.id);
    const recommendation = guidance?.recommendedEquipmentIds.map((equipmentId) => findEquipment(equipmentId).name).join(' + ') ?? pet.builds[0];
    context.drawPanel(x, y, 202, 236, color, PALETTE.panelCool);
    context.drawPetPortrait(x - 68, y + 66, pet.id, 21);
    context.addText(pet.role, x + 24, y + 72, 9, 120, 16, color, 'center');
    context.addText(pet.name, x + 18, y + 47, 14, 152, 20, PALETTE.ink, 'center');
    context.addText(pet.advantage, x + 18, y + 22, 9, 170, 16, PALETTE.green, 'center');
    context.addText(`触发 · ${guidance?.trigger ?? pet.rule}`, x, y - 2, 8, 184, 18, PALETTE.cyanSoft, 'center');
    context.addText(`收益 · ${guidance?.payoff ?? pet.advantages[0]}`, x, y - 23, 8, 184, 18, PALETTE.emberBright, 'center');
    context.addText(`代价 · ${guidance?.tradeoff ?? pet.limitation}`, x, y - 44, 8, 184, 18, PALETTE.danger, 'center');
    context.addText(`推荐 · ${recommendation}`, x, y - 61, 8, 184, 18, PALETTE.muted, 'center');
    const unlocked = context.snapshot.profile.unlockedPets?.includes(pet.id) ?? index < 3;
    context.addButton(unlocked ? '选择并配置' : '研究档案解锁', x, y - 94, 150, MIN_TOUCH_TARGET_HEIGHT, unlocked, () => choosePet(context, pet.id), index === 0 ? 'primary' : 'secondary');
  });
  const returnLabel = context.snapshot.preparationReturnScreen === 'home'
    ? '返回居住舱'
    : context.snapshot.preparationReturnScreen === 'result'
      ? '返回远征结果'
      : '返回主菜单';
  context.addButton(returnLabel, -363, -226, 150, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'screen.back-preparation' });
    context.syncScreen(true);
  }, 'ghost');
}

export function renderLoadout(context: UiRenderContext): void {
  const build = context.snapshot.build;
  const pet = findPet(build.selectedPet);
  const petGuidance = findPetLoadoutGuidance(pet.id);
  const recommendedNames = petGuidance?.recommendedEquipmentIds.map((equipmentId) => findEquipment(equipmentId).name).join(' + ') ?? '按构筑目标选择';
  const coverage = resolvePetLoadoutCoverage(pet.id, build.selectedEquipment);
  context.addSectionTitle('STEP 02 · EXTERNAL LOADOUT', `${pet.name} · 选择初始装备`, `首局选择 2 件 · 推荐起步：${recommendedNames} · 标记“联动”的装备可触发宠物规则`);
  EQUIPMENT.slice(0, 6).forEach((item, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = resolveCenteredColumnX(column, 3, 270, 30);
    const y = 84 - row * 82;
    const selected = build.selectedEquipment.includes(item.id);
    const unlocked = context.snapshot.profile.unlockedEquipment?.includes(item.id) ?? index < 6;
    const categoryColor = item.category === '攻击武器' ? PALETTE.ember : item.category === '防御模块' ? PALETTE.green : PALETTE.cyan;
    context.drawPanel(x, y, 270, 68, selected ? categoryColor : PALETTE.lineCool, selected ? new Color(50, 33, 24, 248) : PALETTE.panelCool);
    const supportsRule = supportsPetRuleEquipment(pet.id, item.id);
    context.addText(`${item.category}${supportsRule ? ' · 联动' : ''}`, x - 112, y + 22, 9, 150, 16, supportsRule ? PALETTE.emberBright : categoryColor, 'left');
    context.addText(item.name, x - 112, y + 1, 14, 210, 20, PALETTE.ink, 'left');
    context.addText(item.attackLanguage, x - 112, y - 20, 9, 220, 16, PALETTE.cyanSoft, 'left');
    context.addText(!unlocked ? '未解锁' : selected ? '已装配' : '点击装配', x + 94, y + 22, 9, 72, 18, selected ? categoryColor : PALETTE.muted, 'center');
    context.addClickRegion(x, y, 270, 68, unlocked, () => toggleEquipment(context, item.id));
  });
  const selectedDefinitions = build.selectedEquipment.map((equipmentId) => findEquipment(equipmentId));
  for (let index = 0; index < 2; index++) {
    const selected = selectedDefinitions[index];
    context.addText(
      selected ? `${index + 1} · ${selected.name}：${selected.description}｜${selected.tradeoff}` : `${index + 1} · 尚未选择装备`,
      0,
      -58 - index * 23,
      8,
      860,
      18,
      selected ? PALETTE.ink : PALETTE.muted,
      'center',
    );
  }
  const coverageText = coverage.coverage === 'empty'
    ? `宠物规则 · 尚未选择 · ${petGuidance?.trigger ?? pet.rule}`
    : coverage.coverage === 'inactive'
      ? `宠物规则未接通 · 当前 ${coverage.supportedCount}/${coverage.selectedCount} 件联动装备`
      : coverage.coverage === 'partial'
        ? `宠物规则已接通 · 当前 ${coverage.supportedCount}/${coverage.selectedCount} 件联动装备`
        : coverage.selectedCount === 2
          ? `宠物规则双重联动 · 当前 ${coverage.supportedCount}/${coverage.selectedCount} 件均可触发`
          : `宠物规则已接通 · 当前 ${coverage.supportedCount}/${coverage.selectedCount} 件可触发`;
  context.addText(coverageText, 0, -112, 10, 850, 20, coverage.coverage === 'inactive' ? PALETTE.danger : coverage.coverage === 'full' ? PALETTE.green : PALETTE.cyanSoft, 'center');
  const slotText = Array.from({ length: 6 }, (_, index) => {
    const id = build.selectedEquipment[index];
    return id ? `${index + 1} ${findEquipment(id).name}` : `${index + 1} 空槽`;
  }).join('   ');
  context.addText(`外置装备槽  ${slotText}`, 0, -164, 10, 850, 24, PALETTE.muted, 'center');
  context.addButton(`确认出发  ${build.selectedEquipment.length}/2`, 0, -226, 230, MIN_TOUCH_TARGET_HEIGHT, build.selectedEquipment.length === 2, () => {
    context.dispatch({ type: 'run.start' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('返回角色选择', -390, -226, 140, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'ghost');
}

function choosePet(context: UiRenderContext, petId: PetId): void {
  context.dispatch({ type: 'pet.select', petId });
  context.syncScreen(true);
}

function toggleEquipment(context: UiRenderContext, equipmentId: EquipmentId): void {
  context.dispatch({ type: 'loadout.toggle', equipmentId });
  context.syncScreen(true);
}
