import { api } from '../../../core/api';
import { Page, normalizePage } from '../../../core/models/page';
import {
  PlanServiceLinkResponse,
  PlanResponse,
  toPlan,
  toPlanServiceLink,
  toPlanServiceLinks,
  toPlans,
} from '../mappers/plan.mapper';
import { PlanServiceAddRequest, PlanServiceLink, PlanServiceRequest } from '../models/plan-service-link';
import { Plan } from '../models/plan';
import { PlanRequest } from '../models/plan-request';

const plansCache = new Map<string, Promise<Page<Plan>>>();

export function getPlans(page = 0, search = '') {
  const key = `${page}|${search}`;
  const cached = plansCache.get(key);
  if (cached) return cached;

  const query = new URLSearchParams({ page: String(page) });
  if (search) {
    query.set('search', search);
    query.set('name', search);
  }

  const request = api
    .get<Page<PlanResponse>>(`/plans?${query.toString()}`)
    .then((response) => {
      const page = normalizePage<PlanResponse>(response);
      return { ...page, content: toPlans(page.content) };
    })
    .catch((error: unknown) => {
      plansCache.delete(key);
      throw error;
    });

  plansCache.set(key, request);
  return request;
}

export function getPlan(id: number) {
  return api.get<PlanResponse>(`/plans/${id}`).then(toPlan);
}

export function createPlan(plan: PlanRequest) {
  return api.post<PlanResponse>('/plans', plan).then(toPlan).finally(forget);
}

export function updatePlan(id: number, plan: PlanRequest) {
  return api.put<PlanResponse>(`/plans/${id}`, plan).then(toPlan).finally(forget);
}

export async function deletePlan(id: number) {
  const services = await getPlanServices(id).catch((error: unknown) => {
    // Plan already gone or has no services endpoint payload — still try plan delete.
    if (isNotFound(error)) return [] as PlanServiceLink[];
    throw error;
  });
  for (const service of services) {
    await removePlanService(id, service.supportServiceId);
  }
  return api.delete(`/plans/${id}`).finally(forget);
}

function isNotFound(error: unknown) {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'status' in error &&
      (error as { status: unknown }).status === 404,
  );
}

export async function getPlanServices(planId: number) {
  const response = await api.get<PlanServiceLinkResponse[] | Page<PlanServiceLinkResponse>>(
    `/plans/${planId}/services`,
  );
  if (Array.isArray(response)) return toPlanServiceLinks(response);
  const page = normalizePage<PlanServiceLinkResponse>(response);
  if (page.totalPages > 1) {
    const items = [...page.content];
    for (let p = 1; p < page.totalPages; p += 1) {
      const next = normalizePage<PlanServiceLinkResponse>(
        await api.get<Page<PlanServiceLinkResponse>>(`/plans/${planId}/services?page=${p}`),
      );
      items.push(...next.content);
    }
    return toPlanServiceLinks(items);
  }
  return toPlanServiceLinks(page.content);
}

export function addPlanService(planId: number, request: PlanServiceAddRequest) {
  return api.post<PlanServiceLinkResponse>(`/plans/${planId}/services`, request).then(toPlanServiceLink);
}

export function updatePlanService(planId: number, serviceId: number, request: PlanServiceRequest) {
  return api
    .put<PlanServiceLinkResponse>(`/plans/${planId}/services/${serviceId}`, request)
    .then(toPlanServiceLink);
}

export function removePlanService(planId: number, serviceId: number) {
  return api.delete(`/plans/${planId}/services/${serviceId}`);
}

function forget() {
  plansCache.clear();
}
