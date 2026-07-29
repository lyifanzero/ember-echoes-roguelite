import { CombatSimulation } from '../core/CombatSimulation';
import { RunSession } from '../core/run/RunSession';
import type { RunScreen } from '../core/run/RunState';
import type { GameCommand } from '../core/contracts/commands';
import type { GameEvent } from '../core/contracts/events';
import type { AppSnapshot } from '../core/contracts/snapshots';
import type { InputState } from '../core/types';

export class GameCoordinator {
  private readonly session = new RunSession();
  private readonly events: GameEvent[] = [];
  private simulation: CombatSimulation | null = null;
  private movement: InputState = { x: 0, y: 0 };
  private settlementUpgradeApplied = false;

  public dispatch(command: GameCommand): void {
    if (command.type === 'screen.open') {
      if (command.screen === 'title') this.session.returnTitle();
      if (command.screen === 'home') this.session.openHome();
      if (command.screen === 'pet-select') this.session.openPetSelection();
      this.simulation = null;
      return;
    }
    if (command.type === 'mode.select') {
      this.session.selectMode(command.modeId);
      return;
    }
    if (command.type === 'pet.select') {
      this.session.selectPet(command.petId);
      return;
    }
    if (command.type === 'loadout.toggle') {
      this.session.toggleEquipment(command.equipmentId);
      return;
    }
    if (command.type === 'run.start') {
      if (this.session.startRun()) this.beginCombat();
      return;
    }
    if (command.type === 'run.restart-stage') {
      if (this.session.screen === 'combat') this.beginCombat();
      return;
    }
    if (command.type === 'run.skip-stage') {
      if (this.session.screen === 'combat' && this.simulation) {
        this.finishCombat(true);
      }
      return;
    }
    if (command.type === 'run.extract') {
      if (!this.session.canExtract()) return;
      this.session.commitCargoToProfile();
      this.session.returnHome();
      this.simulation = null;
      this.events.push({ type: 'cargo.changed' });
      this.events.push({ type: 'run.ended', result: 'extracted' });
      return;
    }
    if (command.type === 'combat.move') {
      this.movement = { x: command.x, y: command.y };
      return;
    }
    if (command.type === 'combat.tick') {
      this.tickCombat(command.deltaSeconds);
      return;
    }
    if (command.type === 'upgrade.choose') {
      if (!this.settlementUpgradeApplied && this.session.applyUpgrade(command.upgradeId)) {
        this.settlementUpgradeApplied = true;
      }
      return;
    }
    if (command.type === 'settlement.continue') {
      if (this.session.screen !== 'settlement') return;
      this.session.continueFromSettlement();
      if (this.session.victory) {
        const committed = this.session.commitCargoToProfile();
        if (committed > 0) this.events.push({ type: 'cargo.changed' });
        this.events.push({ type: 'run.ended', result: 'victory' });
      }
      const nextScreen: RunScreen = this.session.runState.snapshot().screen;
      if (nextScreen !== 'combat') this.simulation = null;
      return;
    }
    if (command.type === 'route.choose') {
      if (this.session.chooseRoute(command.routeId)) this.beginCombat();
      return;
    }
    if (command.type === 'home.place') {
      this.session.profileState.placeFurniture(command.furnitureId, command.slotId);
    }
  }

  public snapshot(): AppSnapshot {
    const run = this.session.runState.snapshot();
    return {
      version: 1,
      screen: run.screen,
      mode: run.mode,
      run,
      build: {
        selectedPet: this.session.selectedPet,
        selectedEquipment: [...this.session.selectedEquipment],
        upgrades: [...this.session.upgrades],
      },
      profile: this.session.profileState.snapshot(),
      combat: this.simulation?.snapshot() ?? null,
    };
  }

  public consumeEvents(): GameEvent[] {
    return this.events.splice(0, this.events.length);
  }

  public get upgradeAppliedThisSettlement(): boolean {
    return this.settlementUpgradeApplied;
  }

  private beginCombat(): void {
    const seed = 0xa100000 + this.session.stage * 7919 + this.session.records.length * 97;
    this.simulation = new CombatSimulation(this.session.getCombatOptions(seed));
    this.settlementUpgradeApplied = false;
    this.movement = { x: 0, y: 0 };
    this.events.push({ type: 'combat.started', stage: this.session.stage, seed });
  }

  private tickCombat(deltaSeconds: number): void {
    if (this.session.screen !== 'combat' || !this.simulation) return;
    this.simulation.update(deltaSeconds, this.movement);
    for (const event of this.simulation.consumeEvents()) {
      if (event.type === 'enemy-killed') {
        this.events.push({ type: 'enemy.killed', enemyId: event.enemyId, enemyKind: event.enemyKind, x: event.x, y: event.y });
      } else if (event.type === 'hit') {
        this.events.push({
          type: 'combat.hit',
          enemyId: event.enemyId,
          enemyKind: event.enemyKind,
          weaponId: event.weaponId,
          sourceId: event.sourceId,
          damage: event.damage,
          x: event.x,
          y: event.y,
        });
      } else if (event.type === 'player-hit') {
        this.events.push({ type: 'player.damaged', amount: event.damage });
      } else if (event.type === 'shot') {
        this.events.push({ type: 'weapon.fired', weaponId: event.weaponId, sourceId: event.sourceId, x: event.x, y: event.y });
      }
    }
    if (this.simulation.player.hp <= 0 || this.simulation.stats.elapsed >= this.simulation.combatDuration) {
      this.finishCombat(this.simulation.player.hp > 0);
    }
  }

  private finishCombat(survived: boolean): void {
    if (!this.simulation) return;
    this.session.finishCombat(this.simulation.stats, survived);
    this.events.push(survived ? { type: 'stage.cleared', stage: this.session.stage } : { type: 'run.ended', result: 'defeat' });
    if (this.session.screen !== 'combat') this.simulation = null;
  }
}
