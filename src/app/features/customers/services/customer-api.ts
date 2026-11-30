import { api } from '../../../core/api';
import { Page, normalizePage } from '../../../core/models/page';
import { forgetContracts } from '../../contracts/services/contract-api';
import { toClient, toClients, toCustomerRequest } from '../mappers/customer.mapper';
import { Client } from '../models/client';
import { CustomerResponse } from '../models/customer-response';

const customersCache = new Map<string, Promise<Page<Client>>>();

export function getCustomers(page = 0, search = '') {
  const key = `${page}|${search}`;
  const cached = customersCache.get(key);
  if (cached) return cached;

  const query = new URLSearchParams({ page: String(page) });
  if (search) query.set('search', search);

  const request = api
    .get<Page<CustomerResponse>>(`/customers?${query.toString()}`)
    .then((response) => {
      const page = normalizePage<CustomerResponse>(response);
      return { ...page, content: toClients(page.content) };
    })
    .catch((error: unknown) => {
      customersCache.delete(key);
      throw error;
    });

  customersCache.set(key, request);
  return request;
}

export function getCustomer(id: string) {
  return api.get<CustomerResponse>(`/customers/${id}`).then(toClient);
}

export function createCustomer(client: Client) {
  return api.post<CustomerResponse>('/customers', toCustomerRequest(client)).finally(forget);
}

export function updateCustomer(id: string, client: Client) {
  return api.put<CustomerResponse>(`/customers/${id}`, toCustomerRequest(client)).finally(forget);
}

export function deleteCustomer(id: string) {
  return api.delete(`/customers/${id}`).finally(forget);
}

// Contracts show the customer's name and representative, so they go stale too.
function forget() {
  customersCache.clear();
  forgetContracts();
}
