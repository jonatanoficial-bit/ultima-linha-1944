import { describe, expect, it } from "vitest";
import { createCommandProfile, deploySupport } from "./progression";
import { decodeCommandProfile, encodeCommandProfile } from "./profile-persistence";
import { supportById } from "../content/supports";
import { createArmyStrategicCampaign } from "./strategic-campaign";
import { createBranchStrategicCampaign } from "./branch-strategic-campaign";
import { advanceStrategicCampaign, createStrategicCampaignState } from "./strategic-directives";

describe("command profile persistence", () => {
  it("round-trips a requisition selected for its campaign", () => {
    const support = supportById("army_sherman");
    if (!support) throw new Error("Expected Sherman support");
    const profile = deploySupport({
      ...createCommandProfile(),
      unlockedSupportIds: [support.id],
    }, support);
    expect(decodeCommandProfile(encodeCommandProfile(profile))).toEqual(profile);
  });

  it("rejects foreign or malformed stored profiles safely", () => {
    expect(decodeCommandProfile('{"schemaVersion":"1.0.0","reputation":-2}')).toEqual(createCommandProfile());
    expect(decodeCommandProfile("{not json")).toEqual(createCommandProfile());
  });

  it("migrates a v1.1 career into isolated branch memory", () => {
    const legacy = {
      schemaVersion: "1.1.0",
      reputation: 67,
      xp: 122,
      unlockedSupportIds: [],
      deployedSupportByBranch: {},
      settledSeeds: ["legacy-seed"],
      campaigns: {
        army: {
          completedMissionIds: ["bastogne_east_cedar_1944"],
          history: [{
            missionId: "bastogne_east_cedar_1944",
            outcomeId: "hold",
            outcomeTitle: "Linha preservada",
            capable: 66,
            wounded: 19,
            missing: 0,
            dead: 0,
            decisions: 12,
            objectivesCompleted: 3,
            objectivesTotal: 3,
          }],
          totalDecisions: 12,
          losses: 0,
        },
      },
    };
    const migrated = decodeCommandProfile(JSON.stringify(legacy));
    expect(migrated.schemaVersion).toBe("1.4.0");
    expect(migrated.campaigns.army?.memory).toMatchObject({
      xp: 122,
      reputationCommand: 67,
    });
    expect(migrated.campaigns.air?.memory).toBeUndefined();
  });

  it("round-trips the local strategic theatre without affecting other fronts", () => {
    const theatre = createArmyStrategicCampaign();
    theatre.sectors[0].buildings.push("watch");
    const profile = { ...createCommandProfile(), strategicTheaters: { army: theatre } };
    const restored = decodeCommandProfile(encodeCommandProfile(profile));
    expect(restored.strategicTheaters.army?.sectors[0].buildings).toContain("watch");
    expect(restored.strategicTheaters.army?.formations).toHaveLength(6);
  });

  it("round-trips independent air and navy theatre states", () => {
    const profile = {
      ...createCommandProfile(),
      strategicTheaters: { air: createBranchStrategicCampaign("air"), navy: createBranchStrategicCampaign("navy") },
    };
    const restored = decodeCommandProfile(encodeCommandProfile(profile));
    expect(restored.strategicTheaters.air?.branch).toBe("air");
    expect(restored.strategicTheaters.navy?.branch).toBe("navy");
    expect(restored.strategicTheaters.navy?.formations).toHaveLength(4);
  });

  it("round-trips the pending command directive for a strategic front", () => {
    const airCampaign = advanceStrategicCampaign(createStrategicCampaignState("air"), 2);
    const profile = { ...createCommandProfile(), strategicCampaigns: { air: airCampaign } };
    const restored = decodeCommandProfile(encodeCommandProfile(profile));
    expect(restored.strategicCampaigns.air?.pendingDirectiveId).toBe(airCampaign.pendingDirectiveId);
    expect(restored.strategicCampaigns.air?.daysHeld).toBe(2);
  });
});
