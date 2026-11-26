import type { BranchId } from "../core/contracts";
import type { Formation } from "../core/operations-types";
import { approvedAsset, assetUrl } from "./assets";

/** Presentation stills stay in the UI; only these orthographic derivatives enter the map. */
export type TacticalSprite = "command" | "infantry" | "support" | "destroyer" | "aircraft";
export type FormationGlyph = "command" | "infantry" | "armor" | "artillery" | "recon" | "support" | "destroyer" | "ship";

const spriteFile: Record<TacticalSprite, string> = {
  command: "sprites/command-post-topdown.png",
  infantry: "sprites/infantry-squad-topdown.png",
  support: "sprites/support-team-topdown.png",
  destroyer: "sprites/destroyer-topdown.png",
  aircraft: "sprites/aircraft-generic-topdown.png",
};

export interface UnitVisual {
  assetId: string;
  sprite?: TacticalSprite;
  glyph: FormationGlyph;
  classification: string;
}

export function visualForUnit(branch: BranchId, unit: Formation): UnitVisual {
  const role = unit.role.toLowerCase();
  if (branch === "navy")
    return { assetId: "N007", sprite: "destroyer", glyph: "destroyer", classification: "Contratorpedeiro de escolta · presença tática" };
  if (/sherman|blindado|tanque/.test(role))
    return { assetId: "V001", glyph: "armor", classification: "Blindado M4 · presença tática" };
  if (/artilharia|obuseiro|canhão/.test(role))
    return { assetId: "V008", glyph: "artillery", classification: "Artilharia de campanha · presença tática" };
  if (/jipe|reconhecimento/.test(role))
    return { assetId: "V006", glyph: "recon", classification: "Reconhecimento motorizado · presença tática" };
  if (/comando/i.test(unit.role))
    return { assetId: "U005", sprite: "command", glyph: "command", classification: "Posto de comando · presença de campo" };
  if (/apoio|manuten|servi/i.test(unit.role))
    return { assetId: branch === "air" ? "U004" : "U007", sprite: "support", glyph: "support", classification: "Equipe de apoio · presença de campo" };
  return {
    assetId: branch === "air" ? "U004" : "U001",
    sprite: "infantry",
    glyph: "infantry",
    classification: branch === "air" ? "Equipe de solo · presença de campo" : "Infantaria · presença de campo",
  };
}

export const formationGlyph = (branch: BranchId, unit: Formation) => {
  const glyph = visualForUnit(branch, unit).glyph;
  return ({ command: "⚑", infantry: "♟", armor: "▰", artillery: "✦", recon: "◈", support: "✚", destroyer: "⚓", ship: "⚓" } satisfies Record<FormationGlyph, string>)[glyph];
};

export const topDownSpriteUrl = (sprite: TacticalSprite) => assetUrl({ file: spriteFile[sprite] });
export const unitCardAssetUrl = (branch: BranchId, unit: Formation) => assetUrl(approvedAsset(visualForUnit(branch, unit).assetId));
