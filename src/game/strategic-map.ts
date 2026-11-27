type CampaignMapState = {
  day: number;
  sectors: Array<{ id: string; label: string; terrain: string; x: number; y: number; control: "friendly" | "contested" | "hostile" | "unknown"; discovered: boolean; threat: number; buildings: string[] }>;
  formations: Array<{ id: string; kind: string; sectorId: string; readiness: number }>;
  enemies: Array<{ id: string; kind: string; sectorId: string; targetSectorId: string; strength: number; observed: boolean }>;
  convoy: { status: "ready" | "enroute" | "delivered" | "lost"; originId: string; destinationId: string; eta: number };
  lastCombat?: { sectorId: string; day: number };
};

const terrainColor: Record<string, string> = { woodland: "#445f48", road: "#a69670", village: "#8b7b5d", ridge: "#6d7455", river: "#3f7481", field: "#7b845f", airfield: "#71684d", cloud: "#677583", coast: "#728071", ocean: "#355f78", island: "#697657", reef: "#52706e", port: "#506b68" };
const formationGlyph: Record<string, string> = { infantry: "♟", armor: "▰", artillery: "✦", recon: "◇", support: "✚", fighter: "▲", bomber: "✈", transport: "◇", ground: "⚙", escort: "⚓", submarine: "◒", cruiser: "▰", repair: "✚" };
const enemyGlyph: Record<string, string> = { patrol: "◆", armor: "▰", artillery: "✦", interceptor: "▲", flak: "✦", raider: "◆", surface: "⚓", "hostile-sub": "◒", shore: "✦" };
const buildingGlyph: Record<string, string> = { watch: "⌖", trench: "╫", aid: "✚", depot: "▣", gunpit: "✦", radar: "◉", fuel: "▣", hangar: "⚙", sonar: "◌", depth: "✦", dock: "⚓" };

/** A wide campaign theatre. It only renders confirmed data; fog hides all unobserved sectors. */
export class StrategicMap {
  readonly canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d")!;
  private observer: ResizeObserver;
  private state?: CampaignMapState;
  private selected = "";
  private width = 900;
  private height = 520;
  constructor(private onSelect: (sectorId: string) => void) {
    this.canvas.className = "strategic-canvas";
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Mapa estratégico de Cedar. Setores desconhecidos estão cobertos por névoa de guerra; contatos hostis confirmados e comboios aparecem na carta.");
    this.canvas.addEventListener("pointerup", (event) => this.pick(event));
    this.observer = new ResizeObserver(() => this.resize());
  }
  mount(container: HTMLElement, state: CampaignMapState, selected: string) {
    this.state = state;
    this.selected = selected;
    this.observer.disconnect();
    container.replaceChildren(this.canvas);
    this.observer.observe(container);
    this.resize();
  }
  private geometry() {
    const t = Math.max(16, Math.min((this.width - 44) / 21, (this.height - 46) / 14));
    return { t, x: (this.width - 21 * t) / 2, y: (this.height - 14 * t) / 2 };
  }
  private resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    this.width = parent.clientWidth;
    this.height = parent.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.width * ratio;
    this.canvas.height = this.height * ratio;
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.draw();
  }
  private pick(event: PointerEvent) {
    const state = this.state;
    if (!state) return;
    const box = this.canvas.getBoundingClientRect(), g = this.geometry();
    const x = (event.clientX - box.left - g.x) / g.t, y = (event.clientY - box.top - g.y) / g.t;
    const sector = state.sectors.filter((entry) => entry.discovered).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (sector && Math.hypot(sector.x - x, sector.y - y) <= 1.15) this.onSelect(sector.id);
  }
  private draw() {
    const state = this.state, c = this.ctx;
    if (!state) return;
    const g = this.geometry(), t = g.t;
    c.clearRect(0, 0, this.width, this.height);
    c.fillStyle = "#18231c"; c.fillRect(0, 0, this.width, this.height);
    c.save(); c.translate(g.x, g.y);
    for (let y = 0; y < 14; y++) for (let x = 0; x < 21; x++) {
      const noise = ((x * 92821) ^ (y * 68917)) >>> 0;
      c.fillStyle = noise % 5 ? "#596448" : "#69714f";
      c.fillRect(x * t, y * t, t + 1, t + 1);
      if (noise % 3 === 0) { c.fillStyle = "#a9a77824" ; c.fillRect((x + .15) * t, (y + .22) * t, t * .7, t * .08); }
    }
    c.strokeStyle = "#a3936b88"; c.lineWidth = Math.max(2, t * .2); c.beginPath(); c.moveTo(2.2 * t, 9.2 * t); c.quadraticCurveTo(7 * t, 7.6 * t, 12 * t, 8.1 * t); c.quadraticCurveTo(16 * t, 7 * t, 19 * t, 7.5 * t); c.stroke();
    c.strokeStyle = "#3e8795"; c.lineWidth = Math.max(3, t * .4); c.beginPath(); c.moveTo(15.5 * t, 0); c.bezierCurveTo(15 * t, 4 * t, 18 * t, 7 * t, 16 * t, 14 * t); c.stroke();
    for (const sector of state.sectors) {
      const x = sector.x * t, y = sector.y * t;
      if (!sector.discovered) { c.fillStyle = "#08120de8"; c.beginPath(); c.arc(x, y, t * 1.45, 0, Math.PI * 2); c.fill(); continue; }
      c.fillStyle = terrainColor[sector.terrain] ?? "#5f6c59"; c.beginPath(); c.arc(x, y, t * .72, 0, Math.PI * 2); c.fill();
      c.strokeStyle = sector.id === this.selected ? "#f2cf7a" : sector.control === "friendly" ? "#bdd799" : sector.control === "hostile" ? "#e38c73" : "#d7c688";
      c.lineWidth = sector.id === this.selected ? 3 : 1.6; c.beginPath(); c.arc(x, y, t * .72, 0, Math.PI * 2); c.stroke();
      c.fillStyle = "#121c15e8"; c.fillRect(x - t * .92, y + t * .86, t * 1.84, 16);
      c.fillStyle = "#eee3c0"; c.font = `bold ${Math.max(8, t * .31)}px monospace`; c.textAlign = "center"; c.fillText(sector.label.toUpperCase(), x, y + t * 1.33);
      if (sector.threat) { c.fillStyle = "#e7a67e"; c.fillText("●".repeat(Math.min(5, sector.threat)), x, y - t * .94); }
      if (sector.buildings.length) { c.fillStyle = "#f0d083"; c.font = `${Math.max(10, t * .4)}px monospace`; c.fillText(sector.buildings.map((building) => buildingGlyph[building] ?? "▪").join(" "), x, y + t * .18); }
    }
    for (const unit of state.formations) {
      const sector = state.sectors.find((entry) => entry.id === unit.sectorId);
      if (!sector?.discovered) continue;
      const index = state.formations.filter((entry) => entry.sectorId === unit.sectorId).findIndex((entry) => entry.id === unit.id);
      const x = (sector.x + .72 + (index % 2) * .38) * t, y = (sector.y - .52 + Math.floor(index / 2) * .42) * t;
      c.fillStyle = unit.readiness < 45 ? "#d6a475" : "#d9e3b4"; c.font = `bold ${Math.max(12, t * .55)}px Georgia`; c.textAlign = "center"; c.fillText(formationGlyph[unit.kind] ?? "◆", x, y);
    }
    for (const enemy of state.enemies.filter((entry) => entry.observed)) {
      const sector = state.sectors.find((entry) => entry.id === enemy.sectorId);
      const target = state.sectors.find((entry) => entry.id === enemy.targetSectorId);
      if (!sector?.discovered) continue;
      if (target?.discovered) {
        c.save(); c.strokeStyle = "#e07f6f99"; c.lineWidth = Math.max(1, t * .08); c.setLineDash([t * .18, t * .14]); c.beginPath(); c.moveTo(sector.x * t, sector.y * t); c.lineTo(target.x * t, target.y * t); c.stroke(); c.restore();
      }
      const index = state.enemies.filter((entry) => entry.observed && entry.sectorId === enemy.sectorId).findIndex((entry) => entry.id === enemy.id);
      const x = (sector.x - .66 - (index % 2) * .3) * t, y = (sector.y - .48 + Math.floor(index / 2) * .36) * t;
      c.fillStyle = "#3a1715"; c.beginPath(); c.arc(x, y, t * .32, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#ed947b"; c.lineWidth = Math.max(1, t * .07); c.beginPath(); c.arc(x, y, t * .32, 0, Math.PI * 2); c.stroke();
      c.fillStyle = "#ffd2b8"; c.font = `bold ${Math.max(10, t * .4)}px Georgia`; c.textAlign = "center"; c.fillText(enemyGlyph[enemy.kind] ?? "◆", x, y + t * .14);
      c.fillStyle = "#f3b295"; c.font = `bold ${Math.max(7, t * .24)}px monospace`; c.fillText(String(enemy.strength), x, y + t * .65);
    }
    const convoyOrigin = state.sectors.find((entry) => entry.id === state.convoy.originId);
    const convoyDestination = state.sectors.find((entry) => entry.id === state.convoy.destinationId);
    if (convoyOrigin?.discovered && convoyDestination?.discovered && state.convoy.status !== "lost") {
      const progress = state.convoy.status === "enroute" ? Math.max(.16, Math.min(.84, (2 - state.convoy.eta) / 2)) : state.convoy.status === "delivered" ? .84 : .16;
      const x = (convoyOrigin.x + (convoyDestination.x - convoyOrigin.x) * progress) * t;
      const y = (convoyOrigin.y + (convoyDestination.y - convoyOrigin.y) * progress + .58) * t;
      c.fillStyle = "#2b2818"; c.fillRect(x - t * .25, y - t * .18, t * .5, t * .36);
      c.strokeStyle = "#ebce78"; c.lineWidth = Math.max(1, t * .07); c.strokeRect(x - t * .25, y - t * .18, t * .5, t * .36);
      c.fillStyle = "#f6dc8b"; c.font = `bold ${Math.max(8, t * .28)}px monospace`; c.textAlign = "center"; c.fillText("C", x, y + t * .1);
    }
    if (state.lastCombat?.day === state.day) {
      const sector = state.sectors.find((entry) => entry.id === state.lastCombat?.sectorId);
      if (sector?.discovered) {
        c.strokeStyle = "#ffd27b"; c.lineWidth = Math.max(1, t * .08); c.beginPath(); c.arc(sector.x * t, sector.y * t, t * 1.04, 0, Math.PI * 2); c.stroke();
      }
    }
    c.restore();
    c.fillStyle = "#eee3c0"; c.font = "10px monospace"; c.textAlign = "left"; c.fillText("TEATRO CEDAR · VERMELHO = HOSTIL · C = COMBOIO · CLIQUE EM SETOR REVELADO", 16, this.height - 14);
  }
}
