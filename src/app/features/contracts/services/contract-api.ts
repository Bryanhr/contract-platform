import { api } from '../../../core/api';
import { Page, fetchAllPages, normalizePage } from '../../../core/models/page';
import { getCustomers } from '../../customers/services/customer-api';
import { toContractResponse, toContracts } from '../mappers/contract.mapper';
import { ContractSummary } from '../models/contract';
import { ContractFilters, emptyContractFilters } from '../models/contract-filters';
import { ContractRequest } from '../models/contract-request';
import { ContractResponse } from '../models/contract-response';
import { Plan } from '../models/plan';
import { PlanDetail } from '../models/plan-detail';
import { getTemplates } from '../../templates/services/template-api';

export { getTemplates };

const plansCache = new Map<number, Promise<Page<Plan>>>();
const planDetailCache = new Map<number, Promise<PlanDetail>>();
const contractsCache = new Map<string, Promise<Page<ContractSummary>>>();

interface PlanResponse {
  id: number;
  name: string;
  responseTimeHours: number;
  monthlyCost: number;
  durationMonths: number;
}

interface PlanServicePayload {
  id?: number;
  supportServiceId?: number;
  name?: string;
  serviceName?: string;
  serviceType?: string | null;
  unit?: string | null;
  monthlyLimit?: number | null;
  extraCost?: number | null;
}

interface PlanDetailPayload extends Omit<PlanResponse, 'id' | 'name' | 'responseTimeHours' | 'monthlyCost' | 'durationMonths'>, PlanResponse {
  services?: PlanServicePayload[] | null;
}

function toPlan(response: PlanResponse): Plan {
  return {
    id: response.id,
    name: response.name,
    responseTimeHours: response.responseTimeHours,
    monthlyCost: response.monthlyCost,
    durationMonths: response.durationMonths,
  };
}

function toPlans(responses: PlanResponse[]): Plan[] {
  return responses.map(toPlan);
}

export function getPlans(page = 0) {
  const cached = plansCache.get(page);
  if (cached) return cached;

  const request = api
    .get<Page<PlanResponse>>(`/plans?page=${page}`)
    .then((response) => {
      const pageResponse = normalizePage<PlanResponse>(response);
      return { ...pageResponse, content: toPlans(pageResponse.content) };
    })
    .catch((error: unknown) => {
      plansCache.delete(page);
      throw error;
    });

  plansCache.set(page, request);
  return request;
}

export function getPlan(id: number) {
  const cached = planDetailCache.get(id);
  if (cached) return cached;

  const request = api
    .get<PlanDetailPayload>(`/plans/${id}`)
    .then((plan): PlanDetail => ({
      ...toPlan(plan),
      services: (plan.services ?? []).map((service) => ({
        id: service.supportServiceId ?? service.id ?? 0,
        name: service.name ?? service.serviceName ?? '',
        serviceType: service.serviceType ?? null,
        unit: service.unit ?? null,
        monthlyLimit: service.monthlyLimit ?? null,
        extraCost: service.extraCost ?? null,
      })),
    }))
    .finally(() => {
      planDetailCache.delete(id);
    });
  planDetailCache.set(id, request);
  return request;
}

export function forgetContracts() {
  contractsCache.clear();
}

export function getContracts(filters: ContractFilters = emptyContractFilters, page = 0) {
  const key = contractsKey(filters, page);
  const cached = contractsCache.get(key);
  if (cached) return cached;

  const request = api
    .get<Page<ContractResponse>>(contractsPath(filters, page))
    .then(async (response) => {
      const pageResponse = normalizePage<ContractResponse>(response);
      const clients = await fetchAllPages(getCustomers).catch(() => []);
      const representantes = new Map(
        clients.map((client) => [client.id, client.representante] as const),
      );
      return { ...pageResponse, content: toContracts(pageResponse.content, representantes) };
    })
    .catch((error: unknown) => {
      contractsCache.delete(key);
      throw error;
    });

  contractsCache.set(key, request);
  return request;
}

export function createContract(body: ContractRequest) {
  return api.post<ContractResponse>('/contracts', body).then(toContractResponse).finally(() => {
    contractsCache.clear();
  });
}

export function getContract(id: string) {
  return api.get<ContractResponse>(`/contracts/${id}`).then(toContractResponse);
}

export function updateContract(id: string, body: ContractRequest) {
  return api.put<ContractResponse>(`/contracts/${id}`, body).then(toContractResponse).finally(() => {
    contractsCache.clear();
  });
}

export function contractPdf(id: string) {
  return api.blob(`/contracts/${id}/pdf`);
}

export function signedDocument(id: string) {
  return api.blob(`/contracts/${id}/signed-document`);
}

export function uploadSigned(id: string, file: File) {
  const upload = file.type === 'application/pdf' ? file : new File([file], file.name, { type: 'application/pdf' });
  const body = new FormData();
  body.append('file', upload);
  return api.form(`/contracts/${id}/upload-signed`, body).finally(() => {
    contractsCache.clear();
  });
}

function contractsPath(filters: ContractFilters, page: number) {
  const query = new URLSearchParams();
  query.set('page', String(page));
  if (filters.status) query.set('status', filters.status);
  if (filters.validity) query.set('validity', filters.validity);
  if (filters.startDate) query.set('startDate', filters.startDate);
  if (filters.endDate) query.set('endDate', filters.endDate);
  return `/contracts?${query.toString()}`;
}

function contractsKey(filters: ContractFilters, page: number) {
  return `${page}|${filters.status}|${filters.validity}|${filters.startDate}|${filters.endDate}`;
}
