import { describe, expect, it } from "vitest";
import { OPERATIONS } from "./operations";
import { formationGlyph, visualForUnit } from "./unit-visuals";

describe("tactical unit language", () => {
  it("gives army formations a distinct visual role", () => {
    const army = OPERATIONS.army;
    const armor = army.units.find((unit) => unit.id === "armor")!;
    const artillery = army.units.find((unit) => unit.id === "guns")!;
    const scout = army.units.find((unit) => unit.id === "scout")!;

    expect(visualForUnit("army", armor).glyph).toBe("armor");
    expect(visualForUnit("army", artillery).glyph).toBe("artillery");
    expect(visualForUnit("army", scout).glyph).toBe("recon");
    expect(formationGlyph("army", armor)).toBe("▰");
    expect(formationGlyph("army", artillery)).toBe("✦");
  });
});
