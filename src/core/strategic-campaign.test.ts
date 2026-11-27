import { describe, expect, it } from "vitest";
import {
  advanceStrategicDay,
  buildStrategicSite,
  createArmyStrategicCampaign,
  dispatchStrategicConvoy,
  engageStrategicEnemy,
  isArmyStrategicState,
  moveStrategicFormation,
  reconStrategicSector,
  strategicPreparation,
  upgradeArmyStrategicCampaign,
} from "./strategic-campaign";

describe("army strategic campaign", () => {
  it("starts with a bounded theatre, fog of war and persistent formations", () => {
    const state = createArmyStrategicCampaign();
    expect(state.sectors).toHaveLength(7);
    expect(state.sectors.filter((sector) => sector.discovered)).toHaveLength(2);
    expect(state.formations.map((formation) => formation.kind)).toEqual(
      expect.arrayContaining(["infantry", "armor", "artillery", "recon"]),
    );
    expect(state.enemies).toHaveLength(3);
    expect(state.enemies.filter((enemy) => enemy.observed)).toHaveLength(1);
    expect(state.convoy.status).toBe("ready");
  });

  it("reveals and enters a sector before allowing campaign movement", () => {
    const initial = createArmyStrategicCampaign();
    expect(moveStrategicFormation(initial, "able", "cedar-wood").accepted).toBe(false);
    const observed = reconStrategicSector(initial, "cedar-wood");
    expect(observed.accepted).toBe(true);
    const moved = moveStrategicFormation(observed.state, "pioneer", "cedar-wood");
    expect(moved.accepted).toBe(true);
    expect(moved.state.formations.find((formation) => formation.id === "pioneer")?.sectorId).toBe("cedar-wood");
  });

  it("turns built logistics into explicit mission preparation", () => {
    let state = createArmyStrategicCampaign();
    state = buildStrategicSite(state, "watch", "cedar").state;
    state = buildStrategicSite(state, "trench", "cedar").state;
    state = { ...state, command: 3 };
    state = buildStrategicSite(state, "aid", "cedar").state;
    state = { ...state, command: 3 };
    state = buildStrategicSite(state, "depot", "cedar").state;
    const effect = strategicPreparation(state);
    expect(effect.stats.intelligence).toBeGreaterThan(0);
    expect(effect.stats.defense).toBeGreaterThan(0);
    expect(effect.resources.medKits).toBeGreaterThan(0);
    expect(effect.resources.ammo).toBeGreaterThan(0);
    expect(effect.notes).toHaveLength(4);
  });

  it("advances the war pressure while restoring command points", () => {
    const state = createArmyStrategicCampaign();
    state.command = 0;
    const next = advanceStrategicDay(state);
    expect(next.day).toBe(2);
    expect(next.command).toBe(3);
    expect(next.reports[0]).toMatch(/Dia 2/);
  });

  it("spends command to engage a confirmed hostile contact", () => {
    const state = createArmyStrategicCampaign();
    const result = engageStrategicEnemy(state, "baker", "patrol-cedar");
    expect(result.accepted).toBe(true);
    expect(result.state.command).toBe(2);
    expect(result.state.enemies.find((enemy) => enemy.id === "patrol-cedar")?.strength).toBeLessThan(3);
    expect(result.state.lastCombat?.text).toMatch(/Patrulha de avanço/);
  });

  it("delivers a convoy only after a safe two-day route", () => {
    let state = createArmyStrategicCampaign();
    state = { ...state, enemies: [] };
    state = dispatchStrategicConvoy(state).state;
    state = advanceStrategicDay(state);
    expect(state.convoy.status).toBe("enroute");
    state = advanceStrategicDay(state);
    expect(state.convoy.status).toBe("delivered");
    expect(state.materials).toBeGreaterThan(14);
  });

  it("upgrades pre-war-map local saves instead of discarding them", () => {
    const current = createArmyStrategicCampaign();
    const { enemies, convoy, lastCombat, ...legacyBase } = current;
    const legacy = { ...legacyBase, version: 1 as const };
    expect(isArmyStrategicState(legacy)).toBe(true);
    const upgraded = upgradeArmyStrategicCampaign(legacy);
    expect(upgraded.version).toBe(2);
    expect(upgraded.enemies).toHaveLength(3);
    expect(upgraded.reports[0]).toMatch(/Guerra Viva/);
  });
});
