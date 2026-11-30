import { api } from '../../../core/api';
import { Page, normalizePage } from '../../../core/models/page';
import {
  ServiceTypeResponse,
  SupportServiceResponse,
  toServiceType,
  toServiceTypes,
  toSupportService,
  toSupportServices,
} from '../mappers/service-catalog.mapper';
import {
  ServiceType,
  ServiceTypeRequest,
  SupportService,
  SupportServiceRequest,
} from '../models/service-catalog';

const typesCache = new Map<number, Promise<Page<ServiceType>>>();
const servicesCache = new Map<number, Promise<Page<SupportService>>>();

export function getServiceTypes(page = 0) {
  const cached = typesCache.get(page);
  if (cached) return cached;

  const request = api
    .get<Page<ServiceTypeResponse>>(`/service-types?page=${page}`)
    .then((response) => {
      const page = normalizePage<ServiceTypeResponse>(response);
      return { ...page, content: toServiceTypes(page.content) };
    })
    .catch((error: unknown) => {
      typesCache.delete(page);
      throw error;
    });

  typesCache.set(page, request);
  return request;
}

export function getSupportServices(page = 0) {
  const cached = servicesCache.get(page);
  if (cached) return cached;

  const request = api
    .get<Page<SupportServiceResponse>>(`/support-services?page=${page}`)
    .then((response) => {
      const page = normalizePage<SupportServiceResponse>(response);
      return { ...page, content: toSupportServices(page.content) };
    })
    .catch((error: unknown) => {
      servicesCache.delete(page);
      throw error;
    });

  servicesCache.set(page, request);
  return request;
}

export function createServiceType(request: ServiceTypeRequest) {
  return api.post<ServiceTypeResponse>('/service-types', request).then(toServiceType).finally(forgetServiceCatalog);
}

export function updateServiceType(id: number, request: ServiceTypeRequest) {
  return api
    .put<ServiceTypeResponse>(`/service-types/${id}`, request)
    .then(toServiceType)
    .finally(forgetServiceCatalog);
}

export function deleteServiceType(id: number) {
  return api.delete(`/service-types/${id}`).finally(forgetServiceCatalog);
}

export function createSupportService(request: SupportServiceRequest) {
  return api
    .post<SupportServiceResponse>('/support-services', request)
    .then(toSupportService)
    .finally(forgetServiceCatalog);
}

export function updateSupportService(id: number, request: SupportServiceRequest) {
  return api
    .put<SupportServiceResponse>(`/support-services/${id}`, request)
    .then(toSupportService)
    .finally(forgetServiceCatalog);
}

export function deleteSupportService(id: number) {
  return api.delete(`/support-services/${id}`).finally(forgetServiceCatalog);
}

export function forgetServiceCatalog() {
  typesCache.clear();
  servicesCache.clear();
}
