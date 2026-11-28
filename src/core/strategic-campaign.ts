import type { Resources, Stats } from "./contracts";

export type ArmyFormationKind = "infantry" | "armor" | "artillery" | "recon" | "support";
export type ArmyBuildingId = "watch" | "trench" | "aid" | "depot" | "gunpit";
export type SectorControl = "friendly" | "contested" | "hostile" | "unknown";
export type ArmyEnemyKind = "patrol" | "armor" | "artillery";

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

export interface ArmyStrategicEnemy {
  id: string;
  label: string;
  kind: ArmyEnemyKind;
  sectorId: string;
  targetSectorId: string;
  strength: number;
  observed: boolean;
}

export interface StrategicConvoy {
  status: "ready" | "enroute" | "delivered" | "lost";
  originId: string;
  destinationId: string;
  eta: number;
  cargo: { supply: number; materials: number };
}

export interface StrategicCombatReceipt {
  sectorId: string;
  enemyId: string;
  formationId: string;
  day: number;
  text: string;
}

export interface ArmyStrategicState {
  version: 2;
  day: number;
  command: number;
  materials: number;
  supply: number;
  intelligence: number;
  selectedSectorId: string;
  sectors: ArmyStrategicSector[];
  formations: ArmyStrategicFormation[];
  enemies: ArmyStrategicEnemy[];
  convoy: StrategicConvoy;
  lastCombat?: StrategicCombatReceipt;
  reports: string[];
}

/** Cedar was published first as a map-only theatre. Keep those local saves usable. */
export type LegacyArmyStrategicState = Omit<ArmyStrategicState, "version" | "enemies" | "convoy" | "lastCombat"> & { version: 1 };
export type StoredArmyStrategicState = ArmyStrategicState | LegacyArmyStrategicState;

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
const nearby = (state: ArmyStrategicState, sectorId: string) => state.enemies.filter((enemy) => enemy.sectorId === sectorId && enemy.strength > 0);

const connections: Record<string, string[]> = {
  cedar: ["mill-road"],
  "mill-road": ["cedar", "cedar-wood", "st-anne"],
  "cedar-wood": ["mill-road", "bell-ridge"],
  "st-anne": ["mill-road", "bell-ridge", "weller-crossing", "sable-valley"],
  "bell-ridge": ["cedar-wood", "st-anne", "weller-crossing"],
  "weller-crossing": ["bell-ridge", "st-anne", "sable-valley"],
  "sable-valley": ["st-anne", "weller-crossing"],
};

const initialEnemies = (): ArmyStrategicEnemy[] => [
  { id: "patrol-cedar", label: "Patrulha de avanço", kind: "patrol", sectorId: "mill-road", targetSectorId: "cedar", strength: 3, observed: true },
  { id: "guns-cedar", label: "Bateria de campanha", kind: "artillery", sectorId: "cedar-wood", targetSectorId: "mill-road", strength: 2, observed: false },
  { id: "armor-cedar", label: "Vanguarda blindada", kind: "armor", sectorId: "st-anne", targetSectorId: "mill-road", strength: 3, observed: false },
];

const initialConvoy = (): StrategicConvoy => ({
  status: "ready", originId: "cedar", destinationId: "mill-road", eta: 0, cargo: { supply: 5, materials: 2 },
});

export const ARMY_BUILDINGS: Record<ArmyBuildingId, { label: string; cost: number; description: string; glyph: string }> = {
  watch: { label: "Guarita de observação", cost: 2, glyph: "⌖", description: "Revela setores próximos e melhora a informação da operação." },
  trench: { label: "Linha de trincheiras", cost: 3, glyph: "╫", description: "Converte material em cobertura permanente no setor." },
  aid: { label: "Posto de socorro", cost: 4, glyph: "✚", description: "Mantém kits médicos e apoio de triagem próximos à linha." },
  depot: { label: "Depósito avançado", cost: 4, glyph: "▣", description: "Prepara munição e rações para a próxima operação em Cedar." },
  gunpit: { label: "Posição de artilharia", cost: 5, glyph: "✦", description: "Prepara fogo defensivo e munição de campanha." },
};

export const createArmyStrategicCampaign = (): ArmyStrategicState => ({
  version: 2,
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
  enemies: initialEnemies(),
  convoy: initialConvoy(),
  reports: ["Dia 1 · Patrulha inimiga confirmada na Estrada do moinho. Um comboio aguarda ordem em Cedar."],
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
  refreshObservation(next);
  settleSectorControl(next, source.id);
  settleSectorControl(next, target.id);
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
  refreshObservation(next);
  settleSectorControl(next, target.id);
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
  refreshObservation(next);
  report(next, `${building.label} concluído em ${target.label}. ${building.description}`);
  return { accepted: true, state: next };
}

const formationPower: Record<ArmyFormationKind, number> = { infantry: 2, armor: 4, artillery: 4, recon: 1, support: 1 };
const enemyPower: Record<ArmyEnemyKind, number> = { patrol: 2, armor: 4, artillery: 3 };

function refreshObservation(state: ArmyStrategicState) {
  state.enemies.forEach((enemy) => {
    const sector = byId(state, enemy.sectorId);
    const reconPresent = state.formations.some((formation) => formation.sectorId === enemy.sectorId && formation.kind === "recon" && formation.strength > 0);
    if (sector?.discovered && (sector.buildings.includes("watch") || reconPresent || state.intelligence >= 52)) enemy.observed = true;
  });
}

function settleSectorControl(state: ArmyStrategicState, sectorId: string) {
  const sector = byId(state, sectorId);
  if (!sector) return;
  const friends = state.formations.filter((formation) => formation.sectorId === sectorId && formation.strength > 0);
  const hostiles = nearby(state, sectorId);
  if (!hostiles.length && friends.length) { sector.control = "friendly"; sector.threat = Math.max(0, sector.threat - 1); }
  else if (hostiles.length && !friends.length && sector.discovered) sector.control = "hostile";
  else if (hostiles.length) sector.control = "contested";
}

function resolveStrategicCombat(state: ArmyStrategicState, enemy: ArmyStrategicEnemy, defenders: ArmyStrategicFormation[], direct?: ArmyStrategicFormation) {
  const sector = byId(state, enemy.sectorId)!;
  const defender = direct ?? defenders.slice().sort((a, b) => b.readiness - a.readiness)[0];
  const prepared = (sector.buildings.includes("trench") ? 2 : 0) + (sector.buildings.includes("gunpit") ? 2 : 0);
  const friendlyStrike = direct
    ? formationPower[direct.kind] + prepared
    : Math.max(1, Math.floor((defenders.reduce((sum, formation) => sum + formationPower[formation.kind], 0) + prepared) / 3));
  const enemyStrike = Math.max(1, enemyPower[enemy.kind] - (sector.buildings.includes("trench") ? 1 : 0));
  enemy.strength = Math.max(0, enemy.strength - friendlyStrike);
  defender.readiness = Math.max(20, defender.readiness - enemyStrike * 5);
  if (enemy.strength > 0 && enemyStrike >= 3 && defender.strength > 1) defender.strength--;
  const outcome = enemy.strength <= 0
    ? `${enemy.label} foi dispersa por ${defender.label} em ${sector.label}.`
    : `${defender.label} trocou fogo com ${enemy.label} em ${sector.label}; contato permanece ativo.`;
  state.lastCombat = { sectorId: sector.id, enemyId: enemy.id, formationId: defender.id, day: state.day, text: outcome };
  report(state, outcome);
  if (enemy.strength <= 0) state.enemies = state.enemies.filter((entry) => entry.id !== enemy.id);
  settleSectorControl(state, sector.id);
}

export function engageStrategicEnemy(state: ArmyStrategicState, formationId: string, enemyId: string): StrategicResult {
  const next = clone(state), formation = next.formations.find((entry) => entry.id === formationId), enemy = next.enemies.find((entry) => entry.id === enemyId);
  if (!formation || !enemy || !enemy.observed) return { accepted: false, state, reason: "Nenhum contato confirmado para esta ordem." };
  if (formation.sectorId !== enemy.sectorId) return { accepted: false, state, reason: "A formação precisa estar no mesmo setor do contato para engajar." };
  if (next.command < 1) return { accepted: false, state, reason: "Sem pontos de comando para iniciar o engajamento." };
  next.command--;
  resolveStrategicCombat(next, enemy, next.formations.filter((entry) => entry.sectorId === enemy.sectorId && entry.strength > 0), formation);
  return { accepted: true, state: next };
}

export function dispatchStrategicConvoy(state: ArmyStrategicState): StrategicResult {
  const next = clone(state);
  if (next.convoy.status === "enroute") return { accepted: false, state, reason: "O comboio já está na estrada." };
  if (next.command < 1 || next.supply < 2) return { accepted: false, state, reason: "O despacho exige 1 ponto de comando e 2 suprimentos de escolta." };
  next.command--;
  next.supply -= 2;
  next.convoy = { ...next.convoy, status: "enroute", eta: 2 };
  report(next, `Comboio despachado de Cedar para a Estrada do moinho. Chegada prevista em dois dias, se a rota permanecer segura.`);
  return { accepted: true, state: next };
}

function enemyStep(state: ArmyStrategicState, enemy: ArmyStrategicEnemy) {
  const current = byId(state, enemy.sectorId)!;
  const defenders = state.formations.filter((formation) => formation.sectorId === current.id && formation.strength > 0);
  if (defenders.length) { resolveStrategicCombat(state, enemy, defenders); return; }
  const options = connections[current.id] ?? [];
  const target = byId(state, enemy.targetSectorId);
  const nextId = target && options.includes(target.id)
    ? target.id
    : options.sort((a, b) => distance(byId(state, a)!, target ?? current) - distance(byId(state, b)!, target ?? current))[0];
  if (!nextId) return;
  enemy.sectorId = nextId;
  const nextSector = byId(state, nextId)!;
  if (nextSector.discovered && (nextSector.buildings.includes("watch") || state.intelligence >= 52)) enemy.observed = true;
  if (nextSector.discovered) settleSectorControl(state, nextId);
  if (enemy.observed) report(state, `${enemy.label} foi observada avançando para ${nextSector.label}.`);
}

function reinforceStrategicFront(state: ArmyStrategicState) {
  if (state.day % 3 !== 0 || state.enemies.length >= 2) return;
  const sector = byId(state, state.day % 2 ? "cedar-wood" : "st-anne");
  if (!sector) return;
  const kind: ArmyEnemyKind = state.day % 2 ? "artillery" : "armor";
  const enemy: ArmyStrategicEnemy = {
    id: `reserve-cedar-${state.day}`,
    label: kind === "armor" ? "Reserva blindada" : "Bateria de reforço",
    kind,
    sectorId: sector.id,
    targetSectorId: "mill-road",
    strength: kind === "armor" ? 3 : 2,
    observed: sector.discovered && (sector.buildings.includes("watch") || state.intelligence >= 52),
  };
  state.enemies.push(enemy);
  report(state, `${enemy.label} entrou no teatro além de ${sector.label}. ${enemy.observed ? "Contato confirmado." : "A neblina ainda encobre a aproximação."}`);
}

export function advanceStrategicDay(state: ArmyStrategicState): ArmyStrategicState {
  const next = clone(state);
  next.day++;
  next.command = 3;
  next.supply = Math.max(0, next.supply - 1);
  refreshObservation(next);
  [...next.enemies].forEach((enemy) => enemyStep(next, enemy));
  reinforceStrategicFront(next);
  if (next.convoy.status === "enroute") {
    next.convoy.eta--;
    if (next.convoy.eta <= 0) {
      const danger = nearby(next, next.convoy.destinationId);
      if (danger.length) {
        next.convoy.status = "lost";
        report(next, `Comboio perdido na rota: contato hostil impede a chegada à Estrada do moinho.`);
      } else {
        next.convoy.status = "delivered";
        next.supply += next.convoy.cargo.supply;
        next.materials += next.convoy.cargo.materials;
        report(next, `Comboio chegou à Estrada do moinho: +${next.convoy.cargo.supply} suprimentos e +${next.convoy.cargo.materials} materiais.`);
      }
    } else report(next, `Comboio em marcha. ${next.convoy.eta} dia(s) para a Estrada do moinho.`);
  }
  const exposed = next.sectors.filter((sector) => sector.discovered && sector.control !== "friendly" && !sector.buildings.includes("watch"));
  const pressured = exposed[(next.day * 3 + next.intelligence) % Math.max(1, exposed.length)];
  if (pressured) {
    pressured.threat = Math.min(5, pressured.threat + 1);
    if (pressured.threat >= 5 && !next.formations.some((formation) => formation.sectorId === pressured.id && formation.strength > 0)) pressured.control = "hostile";
    report(next, `Dia ${next.day} · Pressão inimiga cresce em ${pressured.label}. Ameaça ${pressured.threat}/5.`);
  }
  next.formations.forEach((formation) => formation.readiness = Math.min(100, formation.readiness + (formation.sectorId === "cedar" ? 4 : 2)));
  refreshObservation(next);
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

export function upgradeArmyStrategicCampaign(value: StoredArmyStrategicState): ArmyStrategicState {
  if (value.version === 2) return structuredClone(value);
  const legacy = structuredClone(value);
  return {
    ...legacy,
    version: 2,
    enemies: initialEnemies(),
    convoy: initialConvoy(),
    reports: ["A edição Guerra Viva adicionou contatos inimigos e um comboio à operação Cedar.", ...legacy.reports].slice(0, 8),
  };
}

export const isArmyStrategicState = (value: unknown): value is StoredArmyStrategicState => {
  if (!value || typeof value !== "object") return false;
  const state = value as Omit<Partial<ArmyStrategicState>, "version"> & { version?: number };
  const validCore = (state.version === 1 || state.version === 2) && Number.isInteger(state.day) && state.day! >= 1 && Number.isInteger(state.command) && state.command! >= 0 && state.command! <= 3 && Number.isFinite(state.materials) && Number.isFinite(state.supply) && Number.isFinite(state.intelligence) && typeof state.selectedSectorId === "string" && Array.isArray(state.sectors) && state.sectors.length >= 4 && state.sectors.every((sector) => typeof sector.id === "string" && Number.isFinite(sector.x) && Number.isFinite(sector.y) && typeof sector.discovered === "boolean" && Array.isArray(sector.buildings)) && Array.isArray(state.formations) && state.formations.every((formation) => typeof formation.id === "string" && typeof formation.sectorId === "string" && Number.isFinite(formation.strength)) && Array.isArray(state.reports) && state.reports.every((entry) => typeof entry === "string");
  if (!validCore) return false;
  if (state.version === 1) return true;
  return Array.isArray(state.enemies) && state.enemies.every((enemy) => typeof enemy.id === "string" && typeof enemy.sectorId === "string" && typeof enemy.targetSectorId === "string" && Number.isFinite(enemy.strength) && typeof enemy.observed === "boolean") && !!state.convoy && ["ready", "enroute", "delivered", "lost"].includes(state.convoy.status) && Number.isFinite(state.convoy.eta) && Number.isFinite(state.convoy.cargo?.supply) && Number.isFinite(state.convoy.cargo?.materials);
};
