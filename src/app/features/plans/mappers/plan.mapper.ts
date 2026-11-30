import { Plan } from '../models/plan';
import { PlanDraft } from '../models/plan-draft';
import { PlanRequest } from '../models/plan-request';
import { PlanServiceLink } from '../models/plan-service-link';

export interface PlanResponse {
  id: number;
  name: string;
  responseTimeHours: number;
  monthlyCost: number;
  durationMonths: number;
}

export interface PlanServiceLinkResponse {
  supportServiceId: number;
  name: string;
  serviceType: string | null;
  unit: string | null;
  monthlyLimit: number;
  extraCost: number;
}

export function toPlanRequest(draft: PlanDraft): PlanRequest {
  return {
    name: draft.name.trim(),
    responseTimeHours: Number(draft.responseTimeHours),
    monthlyCost: Number(draft.monthlyCost),
    durationMonths: Number(draft.durationMonths),
  };
}

export function toPlan(response: PlanResponse): Plan {
  return {
    id: response.id,
    name: response.name,
    responseTimeHours: response.responseTimeHours,
    monthlyCost: response.monthlyCost,
    durationMonths: response.durationMonths,
  };
}

export function toPlans(responses: PlanResponse[]): Plan[] {
  return responses.map(toPlan);
}

export function toPlanServiceLink(response: PlanServiceLinkResponse): PlanServiceLink {
  return {
    supportServiceId: response.supportServiceId,
    name: response.name,
    serviceType: response.serviceType ?? null,
    unit: response.unit ?? null,
    monthlyLimit: response.monthlyLimit,
    extraCost: response.extraCost,
  };
}

export function toPlanServiceLinks(responses: PlanServiceLinkResponse[]): PlanServiceLink[] {
  return responses.map(toPlanServiceLink);
}
