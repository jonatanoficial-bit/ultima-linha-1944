import { describe, expect, it } from "vitest";
import { createArmyStrategicCampaign, advanceStrategicDay, type ArmyStrategicState } from "./strategic-campaign";
import { createBranchStrategicCampaign } from "./branch-strategic-campaign";
import {
  advanceStrategicCampaign,
  createStrategicCampaignState,
  pendingDirective,
  resolveStrategicDirective,
} from "./strategic-directives";

describe("strategic command directives", () => {
  it("issues a persistent branch directive every two strategic days", () => {
    const campaign = advanceStrategicCampaign(createStrategicCampaignState("air"), 2);
    expect(pendingDirective(campaign)?.sender).toBe("Controle de operações");
    expect(campaign.week).toBe(1);
  });

  it("applies a decision to the theatre without creating a tactical mission", () => {
    const theatre = createBranchStrategicCampaign("navy");
    const campaign = advanceStrategicCampaign(createStrategicCampaignState("navy"), 2);
    const directive = pendingDirective(campaign)!;
    const result = resolveStrategicDirective(campaign, theatre, directive.choices[0].id);
    expect(result.accepted).toBe(true);
    expect(result.campaign.pendingDirectiveId).toBeUndefined();
    expect(result.campaign.resolvedDirectiveIds).toHaveLength(1);
    expect(result.theater.reports[0]).toMatch(/Oficial de vigia/);
  });

  it("builds a long campaign calendar in seven-day weeks", () => {
    const campaign = advanceStrategicCampaign(createStrategicCampaignState("army"), 15);
    expect(campaign.week).toBe(3);
    expect(campaign.daysHeld).toBe(15);
  });

  it("keeps pressure returning after a theatre clears its initial contacts", () => {
    let army: ArmyStrategicState = { ...createArmyStrategicCampaign(), enemies: [] };
    army = advanceStrategicDay(army);
    army = { ...army, enemies: [] };
    army = advanceStrategicDay(army);
    expect(army.day).toBe(3);
    expect(army.enemies).toHaveLength(1);
    expect(army.reports.some((entry) => /entrou no teatro/.test(entry))).toBe(true);
  });
});
