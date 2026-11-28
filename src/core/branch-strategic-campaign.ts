import type { Resources, Stats } from "./contracts";

export type StrategicBranch = "air" | "navy";
export type BranchSectorControl = "friendly" | "contested" | "hostile" | "unknown";
export type BranchTerrain = "airfield" | "cloud" | "coast" | "ocean" | "island" | "reef" | "port";
export type BranchFormationKind = "fighter" | "bomber" | "transport" | "ground" | "escort" | "submarine" | "cruiser" | "repair";
export type BranchEnemyKind = "interceptor" | "flak" | "raider" | "surface" | "hostile-sub" | "shore";
export type BranchBuildingId = "radar" | "fuel" | "hangar" | "sonar" | "depth" | "dock";

export interface BranchStrategicSector {
  id: string;
  label: string;
  terrain: BranchTerrain;
  x: number;
  y: number;
  description: string;
  control: BranchSectorControl;
  discovered: boolean;
  threat: number;
  buildings: BranchBuildingId[];
}

export interface BranchStrategicFormation {
  id: string;
  label: string;
  kind: BranchFormationKind;
  sectorId: string;
  strength: number;
  readiness: number;
}

export interface BranchStrategicEnemy {
  id: string;
  label: string;
  kind: BranchEnemyKind;
  sectorId: string;
  targetSectorId: string;
  strength: number;
  observed: boolean;
}

export interface BranchSupplyRun {
  status: "ready" | "enroute" | "delivered" | "lost";
  originId: string;
  destinationId: string;
  eta: number;
  cargo: { supply: number; materials: number };
}

export interface BranchCombatReceipt {
  sectorId: string;
  enemyId: string;
  formationId: string;
  day: number;
  text: string;
}

export interface BranchStrategicState {
  version: 1;
  branch: StrategicBranch;
  day: number;
  command: number;
  materials: number;
  supply: number;
  intelligence: number;
  selectedSectorId: string;
  sectors: BranchStrategicSector[];
  formations: BranchStrategicFormation[];
  enemies: BranchStrategicEnemy[];
  convoy: BranchSupplyRun;
  lastCombat?: BranchCombatReceipt;
  reports: string[];
}

export interface BranchStrategicResult {
  accepted: boolean;
  state: BranchStrategicState;
  reason?: string;
}

export interface BranchBuilding {
  id: BranchBuildingId;
  label: string;
  cost: number;
  glyph: string;
  description: string;
  observation?: boolean;
  defense?: number;
  preparation?: { resources?: Partial<Resources>; stats?: Partial<Stats>; systems?: Record<string, number> };
}

const AIR_BUILDINGS: BranchBuilding[] = [
  { id: "radar", label: "Posto de radar", cost: 3, glyph: "◉", description: "Amplia a leitura de contatos sobre o corredor aéreo.", observation: true, preparation: { stats: { intelligence: 7 } } },
  { id: "fuel", label: "Reserva de combustível", cost: 4, glyph: "▣", description: "Separa combustível para a próxima janela publicada.", preparation: { systems: { fuel: 4 } } },
  { id: "hangar", label: "Baia de manutenção", cost: 5, glyph: "⚙", description: "Organiza peças e defesa no campo de aviação.", defense: 2, preparation: { stats: { readiness: 4 }, systems: { parts: 2 } } },
];
const NAVY_BUILDINGS: BranchBuilding[] = [
  { id: "sonar", label: "Escuta hidroacústica", cost: 3, glyph: "◌", description: "Confirma contatos na água antes de aproximar a escolta.", observation: true, preparation: { stats: { intelligence: 7 } } },
  { id: "depth", label: "Paiol de cargas", cost: 4, glyph: "✦", description: "Prepara munição defensiva e profundidade de escolta.", defense: 2, preparation: { resources: { ammo: 7 } } },
  { id: "dock", label: "Berço de reparos", cost: 5, glyph: "⚓", description: "Separa peças e equipes para a próxima vigia publicada.", preparation: { systems: { hull: 5, parts: 2 } } },
];

export const branchBuildings = (branch: StrategicBranch) => branch === "air" ? AIR_BUILDINGS : NAVY_BUILDINGS;
const buildingFor = (branch: StrategicBranch, id: BranchBuildingId) => branchBuildings(branch).find((building) => building.id === id)!;
const clone = (state: BranchStrategicState) => structuredClone(state);
const report = (state: BranchStrategicState, text: string) => { state.reports = [text, ...state.reports].slice(0, 8); };
const byId = (state: BranchStrategicState, id: string) => state.sectors.find((sector) => sector.id === id);
const distance = (a: BranchStrategicSector, b: BranchStrategicSector) => Math.hypot(a.x - b.x, a.y - b.y);
const hostilesAt = (state: BranchStrategicState, sectorId: string) => state.enemies.filter((enemy) => enemy.sectorId === sectorId && enemy.strength > 0);

const CONNECTIONS: Record<string, string[]> = {
  "wren-field": ["gray-corridor"], "gray-corridor": ["wren-field", "cloud-bank", "northmere-coast"], "cloud-bank": ["gray-corridor", "haze-sector"], "northmere-coast": ["gray-corridor", "haze-sector", "blackwater-light"], "blackwater-light": ["northmere-coast", "haze-sector"], "haze-sector": ["cloud-bank", "northmere-coast", "blackwater-light"],
  "marlin-anchor": ["wind-channel"], "wind-channel": ["marlin-anchor", "glass-bay", "ember-reef"], "glass-bay": ["wind-channel", "hollow-strait"], "ember-reef": ["wind-channel", "hollow-strait", "return-port"], "hollow-strait": ["glass-bay", "ember-reef", "return-port"], "return-port": ["ember-reef", "hollow-strait"],
};

export const createBranchStrategicCampaign = (branch: StrategicBranch): BranchStrategicState => branch === "air" ? {
  version: 1, branch, day: 1, command: 3, materials: 13, supply: 16, intelligence: 31, selectedSectorId: "wren-field",
  sectors: [
    { id: "wren-field", label: "Campo Wren", terrain: "airfield", x: 3, y: 9, description: "Base fictícia e ponto de preparação da única operação aérea publicada.", control: "friendly", discovered: true, threat: 1, buildings: [] },
    { id: "gray-corridor", label: "Corredor Cinza", terrain: "cloud", x: 7, y: 8, description: "Rota de saída sob tempo instável. Há relatos de tráfego adversário.", control: "contested", discovered: true, threat: 2, buildings: [] },
    { id: "cloud-bank", label: "Banco de nuvens", terrain: "cloud", x: 8, y: 4, description: "Camada densa onde vigilância visual perde contato rapidamente.", control: "unknown", discovered: false, threat: 3, buildings: [] },
    { id: "northmere-coast", label: "Costa Northmere", terrain: "coast", x: 12, y: 8, description: "Setor fictício de costa e fogo defensivo possível.", control: "unknown", discovered: false, threat: 3, buildings: [] },
    { id: "blackwater-light", label: "Farol Blackwater", terrain: "coast", x: 16, y: 5, description: "Referência de navegação; confirmação depende de observação.", control: "unknown", discovered: false, threat: 4, buildings: [] },
    { id: "haze-sector", label: "Setor Haze", terrain: "cloud", x: 17, y: 10, description: "Borda distante do mapa de preparação. Não contém capítulo publicado.", control: "unknown", discovered: false, threat: 5, buildings: [] },
  ],
  formations: [
    { id: "sable-flight", label: "Voo Sable", kind: "fighter", sectorId: "wren-field", strength: 4, readiness: 73 },
    { id: "atlas-group", label: "Grupo Atlas", kind: "bomber", sectorId: "wren-field", strength: 3, readiness: 66 },
    { id: "lark-section", label: "Seção Lark", kind: "transport", sectorId: "gray-corridor", strength: 2, readiness: 70 },
    { id: "ground-crew", label: "Equipe de solo", kind: "ground", sectorId: "wren-field", strength: 5, readiness: 76 },
  ],
  enemies: [
    { id: "interceptors", label: "Par de interceptadores", kind: "interceptor", sectorId: "gray-corridor", targetSectorId: "wren-field", strength: 3, observed: true },
    { id: "coast-flak", label: "Bateria de costa", kind: "flak", sectorId: "northmere-coast", targetSectorId: "gray-corridor", strength: 2, observed: false },
    { id: "radio-raider", label: "Rastreador de rádio", kind: "raider", sectorId: "cloud-bank", targetSectorId: "gray-corridor", strength: 2, observed: false },
  ],
  convoy: { status: "ready", originId: "wren-field", destinationId: "gray-corridor", eta: 0, cargo: { supply: 5, materials: 2 } },
  reports: ["Dia 1 · Interceptadores confirmados no Corredor Cinza. A janela logística aguarda autorização em Wren."],
} : {
  version: 1, branch, day: 1, command: 3, materials: 14, supply: 17, intelligence: 29, selectedSectorId: "marlin-anchor",
  sectors: [
    { id: "marlin-anchor", label: "Ancoragem Marlin", terrain: "port", x: 3, y: 9, description: "Abrigo fictício e ponto de retorno da única vigia naval publicada.", control: "friendly", discovered: true, threat: 1, buildings: [] },
    { id: "wind-channel", label: "Canal de Vento", terrain: "ocean", x: 7, y: 8, description: "Corredor exposto entre a ancoragem e as águas abertas.", control: "contested", discovered: true, threat: 2, buildings: [] },
    { id: "glass-bay", label: "Baía Glass", terrain: "ocean", x: 8, y: 4, description: "Água aberta com visibilidade irregular; o eco não é confiável sem escuta.", control: "unknown", discovered: false, threat: 3, buildings: [] },
    { id: "ember-reef", label: "Recife Ember", terrain: "reef", x: 12, y: 8, description: "Passagem fictícia estreita e perigosa para uma escolta isolada.", control: "unknown", discovered: false, threat: 3, buildings: [] },
    { id: "hollow-strait", label: "Estreito Hollow", terrain: "ocean", x: 16, y: 5, description: "Canal de água profunda onde contatos podem desaparecer sob a superfície.", control: "unknown", discovered: false, threat: 4, buildings: [] },
    { id: "return-port", label: "Porto de retorno", terrain: "port", x: 17, y: 10, description: "Destino de reorganização; não é uma missão ou porto histórico publicado.", control: "unknown", discovered: false, threat: 5, buildings: [] },
  ],
  formations: [
    { id: "watch-escort", label: "Escolta Vigia", kind: "escort", sectorId: "marlin-anchor", strength: 5, readiness: 69 },
    { id: "lance-scout", label: "Sonda Lança", kind: "submarine", sectorId: "wind-channel", strength: 3, readiness: 72 },
    { id: "bastion-screen", label: "Tela Bastion", kind: "cruiser", sectorId: "marlin-anchor", strength: 4, readiness: 63 },
    { id: "repair-party", label: "Partida de reparos", kind: "repair", sectorId: "marlin-anchor", strength: 5, readiness: 74 },
  ],
  enemies: [
    { id: "surface-contact", label: "Contato de superfície", kind: "surface", sectorId: "wind-channel", targetSectorId: "marlin-anchor", strength: 3, observed: true },
    { id: "sub-silhouette", label: "Sombra submersa", kind: "hostile-sub", sectorId: "glass-bay", targetSectorId: "wind-channel", strength: 2, observed: false },
    { id: "shore-battery", label: "Bateria de margem", kind: "shore", sectorId: "ember-reef", targetSectorId: "wind-channel", strength: 2, observed: false },
  ],
  convoy: { status: "ready", originId: "marlin-anchor", destinationId: "wind-channel", eta: 0, cargo: { supply: 5, materials: 2 } },
  reports: ["Dia 1 · Contato de superfície confirmado no Canal de Vento. A barcaça de suprimentos aguarda escolta em Marlin."],
};

export const branchStrategicSector = (state: BranchStrategicState, id = state.selectedSectorId) => byId(state, id);
export const adjacentBranchSectors = (state: BranchStrategicState, id: string) => {
  const source = byId(state, id);
  return source ? state.sectors.filter((sector) => sector.id !== id && distance(source, sector) <= 6.1) : [];
};
export const selectBranchSector = (state: BranchStrategicState, sectorId: string): BranchStrategicState => byId(state, sectorId) ? { ...state, selectedSectorId: sectorId } : state;

const formationPower: Record<BranchFormationKind, number> = { fighter: 4, bomber: 3, transport: 1, ground: 1, escort: 3, submarine: 4, cruiser: 4, repair: 1 };
const enemyPower: Record<BranchEnemyKind, number> = { interceptor: 3, flak: 3, raider: 2, surface: 3, "hostile-sub": 4, shore: 3 };
const isObserver = (kind: BranchFormationKind) => kind === "transport" || kind === "submarine";
const preparedDefense = (state: BranchStrategicState, sector: BranchStrategicSector) => sector.buildings.reduce((sum, id) => sum + (buildingFor(state.branch, id).defense ?? 0), 0);
const hasObservation = (state: BranchStrategicState, sector: BranchStrategicSector) => sector.buildings.some((id) => buildingFor(state.branch, id).observation);

function refreshObservation(state: BranchStrategicState) {
  state.enemies.forEach((enemy) => {
    const sector = byId(state, enemy.sectorId);
    const observer = state.formations.some((formation) => formation.sectorId === enemy.sectorId && isObserver(formation.kind) && formation.strength > 0);
    if (sector?.discovered && (hasObservation(state, sector) || observer || state.intelligence >= 52)) enemy.observed = true;
  });
}
function settleControl(state: BranchStrategicState, sectorId: string) {
  const sector = byId(state, sectorId);
  if (!sector) return;
  const friendly = state.formations.filter((formation) => formation.sectorId === sectorId && formation.strength > 0);
  const hostiles = hostilesAt(state, sectorId);
  if (!hostiles.length && friendly.length) { sector.control = "friendly"; sector.threat = Math.max(0, sector.threat - 1); }
  else if (hostiles.length && !friendly.length && sector.discovered) sector.control = "hostile";
  else if (hostiles.length) sector.control = "contested";
}
function resolveCombat(state: BranchStrategicState, enemy: BranchStrategicEnemy, defenders: BranchStrategicFormation[], direct?: BranchStrategicFormation) {
  const sector = byId(state, enemy.sectorId)!;
  const defender = direct ?? defenders.slice().sort((a, b) => b.readiness - a.readiness)[0];
  const defense = preparedDefense(state, sector);
  const friendlyStrike = direct ? formationPower[direct.kind] + defense : Math.max(1, Math.floor((defenders.reduce((sum, formation) => sum + formationPower[formation.kind], 0) + defense) / 3));
  const hostileStrike = Math.max(1, enemyPower[enemy.kind] - Math.floor(defense / 2));
  enemy.strength = Math.max(0, enemy.strength - friendlyStrike);
  defender.readiness = Math.max(20, defender.readiness - hostileStrike * 5);
  if (enemy.strength > 0 && hostileStrike >= 3 && defender.strength > 1) defender.strength--;
  const outcome = enemy.strength <= 0 ? `${enemy.label} foi afastado por ${defender.label} em ${sector.label}.` : `${defender.label} sustentou contato com ${enemy.label} em ${sector.label}; a ameaça permanece.`;
  state.lastCombat = { sectorId: sector.id, enemyId: enemy.id, formationId: defender.id, day: state.day, text: outcome };
  report(state, outcome);
  if (!enemy.strength) state.enemies = state.enemies.filter((entry) => entry.id !== enemy.id);
  settleControl(state, sector.id);
}

export function moveBranchFormation(state: BranchStrategicState, formationId: string, sectorId: string): BranchStrategicResult {
  const next = clone(state), formation = next.formations.find((entry) => entry.id === formationId), target = byId(next, sectorId);
  if (!formation || !target?.discovered) return { accepted: false, state, reason: "O setor ainda não foi confirmado pela observação." };
  if (!next.command) return { accepted: false, state, reason: "Sem pontos de comando para deslocar a formação." };
  const source = byId(next, formation.sectorId)!;
  if (distance(source, target) > 7) return { accepted: false, state, reason: "O setor está fora do alcance desta ordem estratégica." };
  next.command--; formation.sectorId = target.id; formation.readiness = Math.max(35, formation.readiness - 5);
  if (target.control === "unknown") target.control = "contested";
  refreshObservation(next); settleControl(next, source.id); settleControl(next, target.id);
  report(next, `${formation.label} deslocou-se para ${target.label}. Prontidão ${formation.readiness}%.`);
  return { accepted: true, state: next };
}
export function reconBranchSector(state: BranchStrategicState, sectorId: string): BranchStrategicResult {
  const next = clone(state), target = byId(next, sectorId);
  if (!target) return { accepted: false, state, reason: "Setor não localizado na carta." };
  if (!next.command) return { accepted: false, state, reason: "Sem pontos de comando para reconhecimento." };
  const known = next.sectors.filter((sector) => sector.discovered && sector.control !== "hostile");
  if (!target.discovered && !known.some((sector) => distance(sector, target) <= 6.1)) return { accepted: false, state, reason: "Reconhecimento precisa partir de uma área conhecida." };
  next.command--; target.discovered = true; if (target.control === "unknown") target.control = "contested"; next.intelligence = Math.min(100, next.intelligence + 9);
  if (next.intelligence >= 34) adjacentBranchSectors(next, target.id).filter((sector) => !sector.discovered).slice(0, 2).forEach((sector) => { sector.discovered = true; sector.control = "contested"; });
  refreshObservation(next); settleControl(next, target.id);
  report(next, `Reconhecimento confirmou ${target.label}: ameaça estimada ${target.threat}/5.`);
  return { accepted: true, state: next };
}
export function buildBranchSite(state: BranchStrategicState, buildingId: BranchBuildingId, sectorId: string): BranchStrategicResult {
  const next = clone(state), target = byId(next, sectorId), building = buildingFor(next.branch, buildingId);
  if (!target?.discovered || target.control === "hostile") return { accepted: false, state, reason: "A preparação exige uma área conhecida fora de controle inimigo." };
  if (!branchBuildings(next.branch).some((entry) => entry.id === buildingId)) return { accepted: false, state, reason: "Esta estrutura não pertence a esta frente." };
  if (target.buildings.includes(buildingId)) return { accepted: false, state, reason: "Esta estrutura já está preparada no setor." };
  if (!next.command || next.materials < building.cost) return { accepted: false, state, reason: "Comando ou materiais insuficientes para iniciar a preparação." };
  next.command--; next.materials -= building.cost; target.buildings.push(buildingId);
  if (building.observation) adjacentBranchSectors(next, target.id).forEach((sector) => { if (!sector.discovered) { sector.discovered = true; sector.control = "contested"; } });
  if (building.defense) target.threat = Math.max(0, target.threat - 1);
  refreshObservation(next); report(next, `${building.label} preparado em ${target.label}. ${building.description}`);
  return { accepted: true, state: next };
}
export function engageBranchEnemy(state: BranchStrategicState, formationId: string, enemyId: string): BranchStrategicResult {
  const next = clone(state), formation = next.formations.find((entry) => entry.id === formationId), enemy = next.enemies.find((entry) => entry.id === enemyId);
  if (!formation || !enemy?.observed) return { accepted: false, state, reason: "Nenhum contato confirmado para esta ordem." };
  if (formation.sectorId !== enemy.sectorId) return { accepted: false, state, reason: "A formação precisa estar no setor do contato para engajar." };
  if (!next.command) return { accepted: false, state, reason: "Sem pontos de comando para iniciar o engajamento." };
  next.command--; resolveCombat(next, enemy, next.formations.filter((entry) => entry.sectorId === enemy.sectorId && entry.strength > 0), formation);
  return { accepted: true, state: next };
}
export function dispatchBranchSupplyRun(state: BranchStrategicState): BranchStrategicResult {
  const next = clone(state);
  if (next.convoy.status === "enroute") return { accepted: false, state, reason: "O reabastecimento já está em trânsito." };
  if (!next.command || next.supply < 2) return { accepted: false, state, reason: "A ordem exige 1 ponto de comando e 2 suprimentos de escolta." };
  next.command--; next.supply -= 2; next.convoy = { ...next.convoy, status: "enroute", eta: 2 };
  report(next, `Reabastecimento partiu para ${byId(next, next.convoy.destinationId)?.label}. A chegada depende de uma rota segura.`);
  return { accepted: true, state: next };
}
function enemyStep(state: BranchStrategicState, enemy: BranchStrategicEnemy) {
  const sector = byId(state, enemy.sectorId)!;
  const defenders = state.formations.filter((formation) => formation.sectorId === sector.id && formation.strength > 0);
  if (defenders.length) { resolveCombat(state, enemy, defenders); return; }
  const target = byId(state, enemy.targetSectorId), options = CONNECTIONS[sector.id] ?? [];
  const nextId = target && options.includes(target.id) ? target.id : options.slice().sort((a, b) => distance(byId(state, a)!, target ?? sector) - distance(byId(state, b)!, target ?? sector))[0];
  if (!nextId) return;
  enemy.sectorId = nextId;
  const nextSector = byId(state, nextId)!;
  if (nextSector.discovered && (hasObservation(state, nextSector) || state.intelligence >= 52)) enemy.observed = true;
  if (nextSector.discovered) settleControl(state, nextId);
  if (enemy.observed) report(state, `${enemy.label} foi observado avançando para ${nextSector.label}.`);
}
function reinforceBranchFront(state: BranchStrategicState) {
  if (state.day % 3 !== 0 || state.enemies.length >= 2) return;
  const air = state.branch === "air";
  const sector = byId(state, air ? (state.day % 2 ? "cloud-bank" : "northmere-coast") : (state.day % 2 ? "glass-bay" : "ember-reef"));
  if (!sector) return;
  const kind: BranchEnemyKind = air ? (state.day % 2 ? "raider" : "flak") : (state.day % 2 ? "hostile-sub" : "shore");
  const enemy: BranchStrategicEnemy = {
    id: `reserve-${state.branch}-${state.day}`,
    label: air ? (kind === "flak" ? "Bateria de reforço" : "Contato de perseguição") : (kind === "shore" ? "Bateria de margem" : "Sombra submersa"),
    kind,
    sectorId: sector.id,
    targetSectorId: air ? "gray-corridor" : "wind-channel",
    strength: kind === "hostile-sub" ? 3 : 2,
    observed: sector.discovered && (hasObservation(state, sector) || state.intelligence >= 52),
  };
  state.enemies.push(enemy);
  report(state, `${enemy.label} entrou no teatro além de ${sector.label}. ${enemy.observed ? "Contato confirmado." : "A neblina ainda encobre a aproximação."}`);
}
export function advanceBranchDay(state: BranchStrategicState): BranchStrategicState {
  const next = clone(state); next.day++; next.command = 3; next.supply = Math.max(0, next.supply - 1); refreshObservation(next);
  [...next.enemies].forEach((enemy) => enemyStep(next, enemy));
  reinforceBranchFront(next);
  if (next.convoy.status === "enroute") {
    next.convoy.eta--;
    if (next.convoy.eta <= 0) {
      if (hostilesAt(next, next.convoy.destinationId).length) { next.convoy.status = "lost"; report(next, "Reabastecimento perdido: contato hostil fechou a rota de chegada."); }
      else { next.convoy.status = "delivered"; next.supply += next.convoy.cargo.supply; next.materials += next.convoy.cargo.materials; report(next, `Reabastecimento entregue: +${next.convoy.cargo.supply} suprimentos e +${next.convoy.cargo.materials} materiais.`); }
    } else report(next, `Reabastecimento em marcha. ${next.convoy.eta} dia(s) até o destino.`);
  }
  const exposed = next.sectors.filter((sector) => sector.discovered && sector.control !== "friendly" && !hasObservation(next, sector));
  const pressured = exposed[(next.day * 3 + next.intelligence) % Math.max(1, exposed.length)];
  if (pressured) { pressured.threat = Math.min(5, pressured.threat + 1); if (pressured.threat >= 5 && !next.formations.some((formation) => formation.sectorId === pressured.id && formation.strength > 0)) pressured.control = "hostile"; report(next, `Dia ${next.day} · Pressão inimiga cresce em ${pressured.label}. Ameaça ${pressured.threat}/5.`); }
  next.formations.forEach((formation) => formation.readiness = Math.min(100, formation.readiness + (formation.sectorId === next.convoy.originId ? 4 : 2)));
  refreshObservation(next); return next;
}

export function branchStrategicPreparation(state: BranchStrategicState): { resources: Partial<Resources>; stats: Partial<Stats>; systems: Record<string, number>; pressureDelta: number; notes: string[] } {
  const resources: Partial<Resources> = {}, stats: Partial<Stats> = {}, systems: Record<string, number> = {}, notes: string[] = [];
  state.sectors.flatMap((sector) => sector.buildings.map((id) => ({ sector, building: buildingFor(state.branch, id) }))).forEach(({ sector, building }) => {
    const prepared = building.preparation; if (!prepared) return;
    Object.entries(prepared.resources ?? {}).forEach(([key, value]) => { const typed = key as keyof Resources; resources[typed] = (resources[typed] ?? 0) + value!; });
    Object.entries(prepared.stats ?? {}).forEach(([key, value]) => { const typed = key as keyof Stats; stats[typed] = (stats[typed] ?? 0) + value!; });
    Object.entries(prepared.systems ?? {}).forEach(([key, value]) => { systems[key] = (systems[key] ?? 0) + value; });
    notes.push(`${building.label} em ${sector.label} prepara a próxima operação.`);
  });
  return { resources, stats, systems, pressureDelta: -state.sectors.reduce((total, sector) => total + preparedDefense(state, sector), 0), notes };
}

export const isBranchStrategicState = (value: unknown): value is BranchStrategicState => {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<BranchStrategicState>;
  return state.version === 1 && (state.branch === "air" || state.branch === "navy") && Number.isInteger(state.day) && state.day! >= 1 && Number.isInteger(state.command) && state.command! >= 0 && state.command! <= 3 && Number.isFinite(state.materials) && Number.isFinite(state.supply) && Number.isFinite(state.intelligence) && typeof state.selectedSectorId === "string" && Array.isArray(state.sectors) && state.sectors.length >= 4 && state.sectors.every((sector) => typeof sector.id === "string" && typeof sector.terrain === "string" && Number.isFinite(sector.x) && Number.isFinite(sector.y) && typeof sector.discovered === "boolean" && Array.isArray(sector.buildings)) && Array.isArray(state.formations) && state.formations.every((formation) => typeof formation.id === "string" && typeof formation.sectorId === "string" && Number.isFinite(formation.strength)) && Array.isArray(state.enemies) && state.enemies.every((enemy) => typeof enemy.id === "string" && typeof enemy.sectorId === "string" && typeof enemy.targetSectorId === "string" && Number.isFinite(enemy.strength) && typeof enemy.observed === "boolean") && !!state.convoy && ["ready", "enroute", "delivered", "lost"].includes(state.convoy.status) && Number.isFinite(state.convoy.eta) && Number.isFinite(state.convoy.cargo?.supply) && Number.isFinite(state.convoy.cargo?.materials) && Array.isArray(state.reports) && state.reports.every((entry) => typeof entry === "string");
};
