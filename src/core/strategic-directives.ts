export type StrategicFront = "army" | "air" | "navy";

export interface DirectiveEffect {
  materials?: number;
  supply?: number;
  intelligence?: number;
  readiness?: number;
  threat?: number;
  trust: number;
  momentum: number;
}

export interface StrategicDirectiveChoice {
  id: string;
  label: string;
  description: string;
  effect: DirectiveEffect;
}

export interface StrategicDirective {
  id: string;
  title: string;
  sender: string;
  briefing: string;
  choices: StrategicDirectiveChoice[];
}

export interface StrategicCampaignState {
  version: 1;
  branch: StrategicFront;
  week: number;
  daysHeld: number;
  commandTrust: number;
  momentum: number;
  lastDirectiveDay: number;
  pendingDirectiveId?: string;
  resolvedDirectiveIds: string[];
  lastDecision?: string;
}

export interface DirectiveTheater {
  day: number;
  materials: number;
  supply: number;
  intelligence: number;
  selectedSectorId: string;
  sectors: Array<{ id: string; label: string; threat: number }>;
  formations: Array<{ readiness: number }>;
  reports: string[];
}

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(value)));
const report = <T extends DirectiveTheater>(state: T, text: string): T => ({ ...state, reports: [text, ...state.reports].slice(0, 8) });

const DIRECTIVES: Record<StrategicFront, StrategicDirective[]> = {
  army: [
    {
      id: "army-road-refugees",
      title: "Estrada bloqueada",
      sender: "QG de campanha",
      briefing: "Uma coluna de não combatentes e suprimentos disputa a única estrada segura do setor fictício. O QG pede prioridade antes do próximo ciclo.",
      choices: [
        { id: "cover", label: "Cobrir a passagem", description: "Reduz a ameaça imediata, mas consome material de proteção.", effect: { materials: -2, intelligence: 4, threat: -2, trust: 7, momentum: -2 } },
        { id: "push", label: "Abrir a rota militar", description: "Garante fluxo de suprimentos para a linha, com desgaste de coesão.", effect: { supply: 4, readiness: -3, trust: -5, momentum: 5 } },
      ],
    },
    {
      id: "army-gunfire",
      title: "Pedido de fogo",
      sender: "Observador avançado",
      briefing: "Um observador afirma ter localizado uma peça hostil além da neblina. A informação é incompleta e não abre uma nova missão.",
      choices: [
        { id: "verify", label: "Confirmar antes de agir", description: "Investe em informação e preserva a formação.", effect: { intelligence: 8, supply: -1, trust: 4, momentum: 1 } },
        { id: "pressure", label: "Manter pressão na linha", description: "Prioriza ritmo e material para impedir a aproximação.", effect: { materials: -2, threat: -1, readiness: -2, trust: -2, momentum: 5 } },
      ],
    },
    {
      id: "army-relief",
      title: "Turno de repouso",
      sender: "Sargento de ligação",
      briefing: "As formações pedem um turno de recuperação antes que a fadiga se transforme em perda de capacidade.",
      choices: [
        { id: "rotate", label: "Rodar a guarda", description: "Recupera prontidão, aceitando uma pequena queda de ímpeto.", effect: { readiness: 6, supply: -1, trust: 6, momentum: -2 } },
        { id: "hold", label: "Manter postos", description: "Sustenta a linha e a ameaça, à custa da prontidão.", effect: { threat: -1, readiness: -4, trust: -3, momentum: 4 } },
      ],
    },
  ],
  air: [
    {
      id: "air-weather-window",
      title: "Janela de tempo",
      sender: "Controle de operações",
      briefing: "Uma abertura curta nas nuvens foi reportada sobre o corredor fictício. A torre pede decisão antes que a visibilidade se feche.",
      choices: [
        { id: "scout", label: "Enviar observação", description: "Ganha leitura do corredor com consumo logístico moderado.", effect: { intelligence: 9, supply: -2, trust: 5, momentum: 1 } },
        { id: "preserve", label: "Preservar a ala", description: "Prioriza recuperação e reduz o ritmo operacional.", effect: { readiness: 6, trust: 4, momentum: -2 } },
      ],
    },
    {
      id: "air-ground-crew",
      title: "Peças compartilhadas",
      sender: "Chefe de manutenção",
      briefing: "A manutenção pode canibalizar peças de reserva para aumentar a disponibilidade no ciclo seguinte. Não altera modelos ou inventário histórico.",
      choices: [
        { id: "release", label: "Liberar peças", description: "Aumenta a prontidão agora, reduzindo material disponível.", effect: { materials: -3, readiness: 7, trust: 5, momentum: 2 } },
        { id: "reserve", label: "Manter reserva", description: "Protege o estoque e foca em confirmar contatos.", effect: { intelligence: 5, materials: 1, trust: 1, momentum: 0 } },
      ],
    },
    {
      id: "air-radio-silence",
      title: "Rádio sob escuta",
      sender: "Oficial de comunicações",
      briefing: "O tráfego de rádio pode estar denunciando rotas. O comando precisa escolher entre silêncio e coordenação contínua.",
      choices: [
        { id: "silence", label: "Impor silêncio", description: "Reduz pressão local, mas limita a informação imediata.", effect: { threat: -2, intelligence: -3, trust: 4, momentum: -1 } },
        { id: "coordinate", label: "Manter coordenação", description: "Sustenta leitura aérea e assume maior exposição.", effect: { intelligence: 6, threat: 1, trust: -1, momentum: 4 } },
      ],
    },
  ],
  navy: [
    {
      id: "navy-distress-signal",
      title: "Sinal no horizonte",
      sender: "Oficial de vigia",
      briefing: "Um sinal de socorro não confirmado foi captado perto do corredor fictício. Uma busca pode expor a força de escolta.",
      choices: [
        { id: "search", label: "Desviar para busca", description: "Aumenta informação e confiança, consumindo suprimentos.", effect: { intelligence: 8, supply: -2, trust: 7, momentum: -2 } },
        { id: "course", label: "Manter o rumo", description: "Protege a rota de retorno e mantém ritmo de campanha.", effect: { threat: -1, trust: -4, momentum: 5 } },
      ],
    },
    {
      id: "navy-depth-charge",
      title: "Eco intermitente",
      sender: "Posto de escuta",
      briefing: "O sonar relata um eco irregular. Uma resposta agressiva pode afastar o contato ou desperdiçar material.",
      choices: [
        { id: "track", label: "Rastrear o eco", description: "Prioriza confirmação antes de qualquer contato.", effect: { intelligence: 9, readiness: -1, trust: 5, momentum: 1 } },
        { id: "screen", label: "Fechar a tela", description: "Reduz ameaça no setor, ao custo de material e fadiga.", effect: { materials: -2, threat: -2, readiness: -3, trust: 1, momentum: 3 } },
      ],
    },
    {
      id: "navy-damage-control",
      title: "Equipe de avarias",
      sender: "Chefe de máquinas",
      briefing: "A equipe pede um ciclo para inspeção preventiva. A decisão afeta a capacidade, não cria uma nova missão marítima.",
      choices: [
        { id: "inspect", label: "Autorizar inspeção", description: "Recupera prontidão e reduz o ritmo de avanço.", effect: { readiness: 6, supply: -1, trust: 6, momentum: -2 } },
        { id: "sustain", label: "Sustentar velocidade", description: "Mantém o ímpeto com maior exposição local.", effect: { threat: 1, readiness: -4, trust: -3, momentum: 5 } },
      ],
    },
  ],
};

export const createStrategicCampaignState = (branch: StrategicFront): StrategicCampaignState => ({
  version: 1, branch, week: 1, daysHeld: 1, commandTrust: 50, momentum: 50, lastDirectiveDay: 0, resolvedDirectiveIds: [],
});

export const directiveFor = (branch: StrategicFront, day: number) => DIRECTIVES[branch][Math.max(0, Math.floor(day / 2) - 1) % DIRECTIVES[branch].length];
export const pendingDirective = (state: StrategicCampaignState) => state.pendingDirectiveId ? DIRECTIVES[state.branch].find((directive) => directive.id === state.pendingDirectiveId) : undefined;

export function advanceStrategicCampaign(state: StrategicCampaignState, theaterDay: number): StrategicCampaignState {
  const next = structuredClone(state);
  next.daysHeld = Math.max(next.daysHeld, theaterDay);
  next.week = Math.floor((next.daysHeld - 1) / 7) + 1;
  if (!next.pendingDirectiveId && theaterDay >= 2 && theaterDay % 2 === 0 && next.lastDirectiveDay < theaterDay) {
    const directive = directiveFor(next.branch, theaterDay);
    next.pendingDirectiveId = directive.id;
    next.lastDirectiveDay = theaterDay;
  }
  return next;
}

export function resolveStrategicDirective<T extends DirectiveTheater>(state: StrategicCampaignState, theater: T, choiceId: string): { accepted: boolean; campaign: StrategicCampaignState; theater: T; reason?: string } {
  const directive = pendingDirective(state);
  const choice = directive?.choices.find((entry) => entry.id === choiceId);
  if (!directive || !choice) return { accepted: false, campaign: state, theater, reason: "Não há diretiva pendente para esta decisão." };
  const nextCampaign = structuredClone(state);
  let nextTheater = structuredClone(theater);
  nextCampaign.commandTrust = clamp(nextCampaign.commandTrust + choice.effect.trust);
  nextCampaign.momentum = clamp(nextCampaign.momentum + choice.effect.momentum);
  nextCampaign.pendingDirectiveId = undefined;
  nextCampaign.resolvedDirectiveIds = [...nextCampaign.resolvedDirectiveIds, `${directive.id}:${choice.id}:${theater.day}`].slice(-24);
  nextCampaign.lastDecision = choice.label;
  nextTheater.materials = Math.max(0, nextTheater.materials + (choice.effect.materials ?? 0));
  nextTheater.supply = Math.max(0, nextTheater.supply + (choice.effect.supply ?? 0));
  nextTheater.intelligence = clamp(nextTheater.intelligence + (choice.effect.intelligence ?? 0));
  if (choice.effect.readiness) nextTheater.formations.forEach((formation) => { formation.readiness = clamp(formation.readiness + choice.effect.readiness!, 20); });
  if (choice.effect.threat) {
    const sector = nextTheater.sectors.find((entry) => entry.id === nextTheater.selectedSectorId);
    if (sector) sector.threat = clamp(sector.threat + choice.effect.threat, 0, 5);
  }
  nextTheater = report(nextTheater, `${directive.sender}: ${choice.label}. ${choice.description}`);
  return { accepted: true, campaign: nextCampaign, theater: nextTheater };
}

export const isStrategicCampaignState = (value: unknown): value is StrategicCampaignState => {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<StrategicCampaignState>;
  return state.version === 1 && (state.branch === "army" || state.branch === "air" || state.branch === "navy") && Number.isInteger(state.week) && state.week! >= 1 && Number.isInteger(state.daysHeld) && state.daysHeld! >= 1 && Number.isFinite(state.commandTrust) && Number.isFinite(state.momentum) && Number.isInteger(state.lastDirectiveDay) && state.lastDirectiveDay! >= 0 && (state.pendingDirectiveId === undefined || typeof state.pendingDirectiveId === "string") && Array.isArray(state.resolvedDirectiveIds) && state.resolvedDirectiveIds.every((id) => typeof id === "string") && (state.lastDecision === undefined || typeof state.lastDecision === "string");
};
