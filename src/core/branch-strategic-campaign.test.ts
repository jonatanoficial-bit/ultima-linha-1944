import { describe, expect, it } from "vitest";
import {
  advanceBranchDay,
  branchStrategicPreparation,
  buildBranchSite,
  createBranchStrategicCampaign,
  dispatchBranchSupplyRun,
  engageBranchEnemy,
  isBranchStrategicState,
  reconBranchSector,
} from "./branch-strategic-campaign";

describe("air and navy strategic theatres", () => {
  it("opens distinct bounded maps with visible enemy pressure", () => {
    const air = createBranchStrategicCampaign("air");
    const navy = createBranchStrategicCampaign("navy");
    expect(air.sectors).toHaveLength(6);
    expect(navy.sectors).toHaveLength(6);
    expect(air.formations.map((entry) => entry.kind)).toEqual(expect.arrayContaining(["fighter", "bomber", "transport"]));
    expect(navy.formations.map((entry) => entry.kind)).toEqual(expect.arrayContaining(["escort", "submarine", "cruiser"]));
    expect(air.enemies.filter((entry) => entry.observed)).toHaveLength(1);
    expect(navy.enemies.filter((entry) => entry.observed)).toHaveLength(1);
  });

  it("records tactical contact in each branch without inventing a new mission", () => {
    const air = engageBranchEnemy(createBranchStrategicCampaign("air"), "lark-section", "interceptors");
    const navy = engageBranchEnemy(createBranchStrategicCampaign("navy"), "lance-scout", "surface-contact");
    expect(air.accepted).toBe(true);
    expect(navy.accepted).toBe(true);
    expect(air.state.lastCombat?.text).toMatch(/interceptadores/);
    expect(navy.state.lastCombat?.text).toMatch(/superfície/);
  });

  it("turns branch infrastructure into bounded preparation for the published operation", () => {
    let air = createBranchStrategicCampaign("air");
    air = buildBranchSite(air, "radar", "wren-field").state;
    air = { ...air, command: 3 };
    air = buildBranchSite(air, "fuel", "wren-field").state;
    const preparation = branchStrategicPreparation(air);
    expect(preparation.stats.intelligence).toBeGreaterThan(0);
    expect(preparation.systems.fuel).toBeGreaterThan(0);
    expect(preparation.notes).toHaveLength(2);
  });

  it("delivers supply only after a safe two-day route", () => {
    let state = createBranchStrategicCampaign("navy");
    state = { ...state, enemies: [] };
    state = dispatchBranchSupplyRun(state).state;
    state = advanceBranchDay(state);
    expect(state.convoy.status).toBe("enroute");
    state = advanceBranchDay(state);
    expect(state.convoy.status).toBe("delivered");
    expect(state.supply).toBeGreaterThan(17);
  });

  it("keeps branch saves valid and allows reconnaissance to expand the map", () => {
    const state = createBranchStrategicCampaign("air");
    const observed = reconBranchSector(state, "cloud-bank");
    expect(observed.accepted).toBe(true);
    expect(observed.state.sectors.find((sector) => sector.id === "cloud-bank")?.discovered).toBe(true);
    expect(isBranchStrategicState(observed.state)).toBe(true);
  });
});
