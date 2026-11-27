import type { Resources, Stats } from "./contracts";

export type ArmyFormationKind = "infantry" | "armor" | "artillery" | "recon" | "support";
export type ArmyBuildingId = "watch" | "trench" | "aid" | "depot" | "gunpit";
export type SectorControl = "friendly" | "contested" | "hostile" | "unknown";

export interface ArmyStrategicSector {
  id: string;
  label: string;
  terrain: "woodland" | "road" | "village" | "ridge" | "river" | "field";
  x: number;
  y: number;
  description: string;
  control: SectorControl;
  discovered: boolean;
  threat: number;
  buildings: ArmyBuildingId[];
}

export interface ArmyStrategicFormation {
  id: string;
  label: string;
  kind: ArmyFormationKind;
  sectorId: string;
  strength: number;
  readiness: number;
}

export interface ArmyStrategicState {
  version: 1;
  day: number;
  command: number;
  materials: number;
  supply: number;
  intelligence: number;
  selectedSectorId: string;
  sectors: ArmyStrategicSector[];
  formations: ArmyStrategicFormation[];
  reports: string[];
}

export interface StrategicResult {
  accepted: boolean;
  state: ArmyStrategicState;
  reason?: string;
}

const clone = (state: ArmyStrategicState) => structuredClone(state);
const report = (state: ArmyStrategicState, text: string) => {
  state.reports = [text, ...state.reports].slice(0, 8);
};
const byId = (state: ArmyStrategicState, id: string) => state.sectors.find((sector) => sector.id === id);
const distance = (a: ArmyStrategicSector, b: ArmyStrategicSector) => Math.hypot(a.x - b.x, a.y - b.y);

export const ARMY_BUILDINGS: Record<ArmyBuildingId, { label: string; cost: number; description: string; glyph: string }> = {
  watch: { label: "Guarita de observação", cost: 2, glyph: "⌖", description: "Revela setores próximos e melhora a informação da operação." },
  trench: { label: "Linha de trincheiras", cost: 3, glyph: "╫", description: "Converte material em cobertura permanente no setor." },
  aid: { label: "Posto de socorro", cost: 4, glyph: "✚", description: "Mantém kits médicos e apoio de triagem próximos à linha." },
  depot: { label: "Depósito avançado", cost: 4, glyph: "▣", description: "Prepara munição e rações para a próxima operação em Cedar." },
  gunpit: { label: "Posição de artilharia", cost: 5, glyph: "✦", description: "Prepara fogo defensivo e munição de campanha." },
};

export const createArmyStrategicCampaign = (): ArmyStrategicState => ({
  version: 1,
  day: 1,
  command: 3,
  materials: 14,
  supply: 18,
  intelligence: 26,
  selectedSectorId: "cedar",
  sectors: [
    { id: "cedar", label: "Cedar", terrain: "village", x: 3, y: 9, description: "Posto de comando e acesso à operação Cedar. A única operação tática publicada nesta frente.", control: "friendly", discovered: true, threat: 1, buildings: [] },
    { id: "mill-road", label: "Estrada do moinho", terrain: "road", x: 7, y: 8, description: "Ligação exposta entre os depósitos e a linha de frente. Patrulhas podem ser observadas daqui.", control: "contested", discovered: true, threat: 2, buildings: [] },
    { id: "cedar-wood", label: "Bosque Cedar", terrain: "woodland", x: 8, y: 4, description: "Cobertura densa; movimentos inimigos são difíceis de confirmar sem reconhecimento.", control: "unknown", discovered: false, threat: 3, buildings: [] },
    { id: "st-anne", label: "Fazenda Saint-Anne", terrain: "field", x: 12, y: 8, description: "Campos abertos onde vigias relatam trânsito irregular após o anoitecer.", control: "unknown", discovered: false, threat: 3, buildings: [] },
    { id: "bell-ridge", label: "Crista Bell", terrain: "ridge", x: 13, y: 3, description: "Altura dominante sobre as estradas. O controle de observação muda a segurança de toda a linha.", control: "unknown", discovered: false, threat: 4, buildings: [] },
    { id: "weller-crossing", label: "Travessia Weller", terrain: "river", x: 17, y: 7, description: "Passagem de curso d’água e ponto provável para infiltração ou retirada.", control: "unknown", discovered: false, threat: 4, buildings: [] },
    { id: "sable-valley", label: "Vale Sable", terrain: "field", x: 17, y: 11, description: "Setor distante. A presença inimiga é apenas um indício; não há missão publicada para esta área.", control: "unknown", discovered: false, threat: 5, buildings: [] },
  ],
  formations: [
    { id: "able", label: "Able", kind: "infantry", sectorId: "cedar", strength: 14, readiness: 72 },
    { id: "baker", label: "Baker", kind: "infantry", sectorId: "mill-road", strength: 14, readiness: 69 },
    { id: "bastion", label: "Bastion", kind: "armor", sectorId: "cedar", strength: 8, readiness: 66 },
    { id: "cedar-gun", label: "Cedar Gun", kind: "artillery", sectorId: "cedar", strength: 5, readiness: 63 },
    { id: "pioneer", label: "Pioneiro", kind: "recon", sectorId: "mill-road", strength: 4, readiness: 76 },
    { id: "support", label: "Apoio", kind: "support", sectorId: "cedar", strength: 5, readiness: 64 },
  ],
  reports: ["Dia 1 · Teatro Cedar aberto. O nevoeiro de guerra cobre setores sem reconhecimento."],
});

export const armyStrategicSector = (state: ArmyStrategicState, id = state.selectedSectorId) => byId(state, id);
export const adjacentSectors = (state: ArmyStrategicState, id: string) => {
  const source = byId(state, id);
  return source ? state.sectors.filter((sector) => sector.id !== id && distance(source, sector) <= 6.1) : [];
};

export function selectStrategicSector(state: ArmyStrategicState, sectorId: string): ArmyStrategicState {
  if (!byId(state, sectorId)) return state;
  return { ...state, selectedSectorId: sectorId };
}

export function moveStrategicFormation(state: ArmyStrategicState, formationId: string, sectorId: string): StrategicResult {
  const next = clone(state), formation = next.formations.find((entry) => entry.id === formationId), target = byId(next, sectorId);
  if (!formation || !target || !target.discovered) return { accepted: false, state, reason: "O setor ainda não está confirmado pela observação." };
  if (next.command < 1) return { accepted: false, state, reason: "Sem pontos de comando para deslocar uma formação." };
  const source = byId(next, formation.sectorId)!;
  if (distance(source, target) > 7) return { accepted: false, state, reason: "O setor está fora do alcance desta ordem de campanha." };
  next.command--;
  formation.sectorId = target.id;
  formation.readiness = Math.max(35, formation.readiness - (target.terrain === "woodland" ? 7 : 4));
  if (target.control === "unknown") target.control = "contested";
  report(next, `${formation.label} deslocou-se para ${target.label}. Prontidão ${formation.readiness}%.`);
  return { accepted: true, state: next };
}

export function reconStrategicSector(state: ArmyStrategicState, sectorId: string): StrategicResult {
  const next = clone(state), target = byId(next, sectorId);
  if (!target) return { accepted: false, state, reason: "Setor não localizado na carta." };
  if (next.command < 1) return { accepted: false, state, reason: "Sem pontos de comando para reconhecimento." };
  const friendlySectors = next.sectors.filter((sector) => sector.discovered && (sector.control === "friendly" || sector.control === "contested"));
  if (!target.discovered && !friendlySectors.some((sector) => distance(sector, target) <= 6.1)) return { accepted: false, state, reason: "Reconhecimento exige partir de um setor já conhecido." };
  next.command--;
  target.discovered = true;
  if (target.control === "unknown") target.control = "contested";
  next.intelligence = Math.min(100, next.intelligence + 9);
  const revealed = adjacentSectors(next, target.id).filter((sector) => !sector.discovered);
  if (revealed.length && next.intelligence >= 34) revealed.slice(0, 2).forEach((sector) => { sector.discovered = true; sector.control = "contested"; });
  report(next, `Reconhecimento confirmou ${target.label}: ameaça estimada ${target.threat}/5.${revealed.length ? " Novos indícios surgiram além do setor." : ""}`);
  return { accepted: true, state: next };
}

export function buildStrategicSite(state: ArmyStrategicState, buildingId: ArmyBuildingId, sectorId: string): StrategicResult {
  const next = clone(state), target = byId(next, sectorId), building = ARMY_BUILDINGS[buildingId];
  if (!target?.discovered || target.control === "hostile") return { accepted: false, state, reason: "A construção exige um setor conhecido que não esteja sob controle inimigo." };
  if (target.buildings.includes(buildingId)) return { accepted: false, state, reason: "Esta estrutura já está instalada no setor." };
  if (next.command < 1) return { accepted: false, state, reason: "Sem pontos de comando para iniciar a construção." };
  if (next.materials < building.cost) return { accepted: false, state, reason: "Materiais insuficientes no teatro." };
  next.command--;
  next.materials -= building.cost;
  target.buildings.push(buildingId);
  if (buildingId === "watch") adjacentSectors(next, target.id).forEach((sector) => { if (!sector.discovered) { sector.discovered = true; sector.control = "contested"; } });
  if (buildingId === "trench" || buildingId === "gunpit") target.threat = Math.max(0, target.threat - 1);
  report(next, `${building.label} concluído em ${target.label}. ${building.description}`);
  return { accepted: true, state: next };
}

export function advanceStrategicDay(state: ArmyStrategicState): ArmyStrategicState {
  const next = clone(state);
  next.day++;
  next.command = 3;
  next.supply = Math.max(0, next.supply - 1);
  const exposed = next.sectors.filter((sector) => sector.discovered && sector.control !== "friendly" && !sector.buildings.includes("watch"));
  const pressured = exposed[(next.day * 3 + next.intelligence) % Math.max(1, exposed.length)];
  if (pressured) {
    pressured.threat = Math.min(5, pressured.threat + 1);
    report(next, `Dia ${next.day} · Vigias relatam pressão crescente em ${pressured.label}. Ameaça ${pressured.threat}/5.`);
  } else report(next, `Dia ${next.day} · Sem novo contato confirmado. A névoa continua escondendo setores não observados.`);
  next.formations.forEach((formation) => formation.readiness = Math.min(100, formation.readiness + (formation.sectorId === "cedar" ? 4 : 2)));
  return next;
}

export function strategicPreparation(state: ArmyStrategicState): { resources: Partial<Resources>; stats: Partial<Stats>; pressureDelta: number; notes: string[] } {
  const buildings = state.sectors.flatMap((sector) => sector.buildings.map((building) => ({ building, sector })));
  const count = (id: ArmyBuildingId) => buildings.filter((entry) => entry.building === id).length;
  const notes: string[] = [];
  const watch = count("watch"), trench = count("trench"), aid = count("aid"), depot = count("depot"), gunpit = count("gunpit");
  if (watch) notes.push(`${watch} guarita(s) ampliam a observação inicial.`);
  if (trench) notes.push(`${trench} linha(s) de trincheiras reforçam a defesa.`);
  if (aid) notes.push(`${aid} posto(s) de socorro preparam kits médicos.`);
  if (depot) notes.push(`${depot} depósito(s) avançados preparam munição e rações.`);
  if (gunpit) notes.push(`${gunpit} posição(ões) de artilharia preparam fogo defensivo.`);
  return {
    resources: { ammo: depot * 6 + gunpit * 4, medKits: aid * 2, food: depot * 4, materials: Math.max(0, depot - 1) * 2 },
    stats: { intelligence: watch * 7, defense: trench * 8 + gunpit * 5 },
    pressureDelta: -(watch * 2 + trench * 3 + gunpit * 2),
    notes,
  };
}

export const isArmyStrategicState = (value: unknown): value is ArmyStrategicState => {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<ArmyStrategicState>;
  return state.version === 1 && Number.isInteger(state.day) && state.day! >= 1 && Number.isInteger(state.command) && state.command! >= 0 && state.command! <= 3 && Number.isFinite(state.materials) && Number.isFinite(state.supply) && Number.isFinite(state.intelligence) && typeof state.selectedSectorId === "string" && Array.isArray(state.sectors) && state.sectors.length >= 4 && state.sectors.every((sector) => typeof sector.id === "string" && Number.isFinite(sector.x) && Number.isFinite(sector.y) && typeof sector.discovered === "boolean" && Array.isArray(sector.buildings)) && Array.isArray(state.formations) && state.formations.every((formation) => typeof formation.id === "string" && typeof formation.sectorId === "string" && Number.isFinite(formation.strength)) && Array.isArray(state.reports) && state.reports.every((entry) => typeof entry === "string");
};
