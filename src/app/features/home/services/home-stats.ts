import { Page } from '../../../core/models/page';
import { getContracts } from '../../contracts/services/contract-api';
import { getCustomers } from '../../customers/services/customer-api';
import { getPlans } from '../../plans/services/plan-api';
import { getSupportServices } from '../../services/services/service-api';
import { getTemplates } from '../../templates/services/template-api';
import { HomeStat } from '../models/module';

const KEY = 'servit.homeStats';

/** Cards always present from the first paint of Inicio. */
export const homeStatCards: HomeStat[] = [
  { id: 'clients', icon: 'lucideBuilding2', label: 'Clientes', value: null },
  { id: 'services', icon: 'lucideWrench', label: 'Servicios', value: null },
  { id: 'plans', icon: 'lucideLayers', label: 'Planes', value: null },
  { id: 'templates', icon: 'lucideScrollText', label: 'Plantillas', value: null },
  { id: 'contracts', icon: 'lucideFileText', label: 'Contratos', value: null },
];

let cachedStats: HomeStat[] | undefined;
let statsRequest: Promise<HomeStat[]> | undefined;

/** Sync read — Inicio paints with real counts when already known. */
export function readHomeStats(): HomeStat[] | undefined {
  if (cachedStats) return cachedStats;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as HomeStat[];
    if (!Array.isArray(parsed) || parsed.length === 0) return;
    cachedStats = parsed.map((stat) => ({
      ...stat,
      value: typeof stat.value === 'number' ? stat.value : null,
    }));
    return cachedStats;
  } catch {
    return;
  }
}

export function loadHomeStats() {
  statsRequest ??= Promise.all([
    countOf(getCustomers()),
    countOf(getSupportServices()),
    countOf(getPlans()),
    countOf(getTemplates()),
    countOf(getContracts()),
  ])
    .then(([customers, services, plans, templates, contracts]) => {
      const previous = readHomeStats();
      const stats: HomeStat[] = [
        { id: 'clients', icon: 'lucideBuilding2', label: 'Clientes', value: customers },
        { id: 'services', icon: 'lucideWrench', label: 'Servicios', value: services },
        { id: 'plans', icon: 'lucideLayers', label: 'Planes', value: plans },
        { id: 'templates', icon: 'lucideScrollText', label: 'Plantillas', value: templates },
        { id: 'contracts', icon: 'lucideFileText', label: 'Contratos', value: contracts },
      ].map((stat) => ({
        ...stat,
        value: stat.value ?? previous?.find((item) => item.id === stat.id)?.value ?? null,
      }));
      cachedStats = stats;
      if (stats.every((stat) => typeof stat.value === 'number')) {
        sessionStorage.setItem(KEY, JSON.stringify(stats));
      }
      return stats;
    })
    .catch((error: unknown) => {
      statsRequest = undefined;
      throw error;
    });
  return statsRequest;
}

async function countOf(request: Promise<Page<unknown>>): Promise<number | null> {
  try {
    const page = await request;
    return typeof page.totalElements === 'number' ? page.totalElements : page.content.length;
  } catch {
    return null;
  }
}
