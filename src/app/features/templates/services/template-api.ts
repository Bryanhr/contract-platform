import { api } from '../../../core/api';
import { ApiError } from '../../../core/models/api-error';
import { Page, normalizePage } from '../../../core/models/page';
import { toTemplate, toTemplateRequest, toTemplates } from '../mappers/template.mapper';
import { Template, TemplateRequest } from '../models/template';
import { TemplateResponse } from '../models/template-response';

const templatesCache = new Map<string, Promise<Page<Template>>>();

export function getTemplates(page = 0, search = '') {
  const key = `${page}|${search}`;
  const cached = templatesCache.get(key);
  if (cached) return cached;

  const query = new URLSearchParams({ page: String(page) });
  if (search) {
    query.set('search', search);
    query.set('name', search);
  }

  const request = api
    .get<Page<TemplateResponse>>(`/templates?${query.toString()}`)
    .then((response) => {
      const page = normalizePage<TemplateResponse>(response);
      return { ...page, content: toTemplates(page.content) };
    })
    .catch((error: unknown) => {
      templatesCache.delete(key);
      throw error;
    });

  templatesCache.set(key, request);
  return request;
}

/** One template per plan — load with GET /templates?planId= */
export async function getTemplateByPlan(planId: number): Promise<Template> {
  const response = await api.get<Page<TemplateResponse> | TemplateResponse[]>(`/templates?planId=${planId}`);
  const list = Array.isArray(response) ? toTemplates(response) : toTemplates(normalizePage<TemplateResponse>(response).content);
  const found = list[0];
  if (found) return found;
  const missing: ApiError = { status: 404, body: null };
  throw missing;
}

export function createTemplate(request: TemplateRequest) {
  return api
    .post<TemplateResponse>('/templates', toTemplateRequest(request))
    .then(toTemplate)
    .finally(forgetTemplates);
}

export function updateTemplate(id: number, request: TemplateRequest) {
  return api
    .put<TemplateResponse>(`/templates/${id}`, toTemplateRequest(request))
    .then(toTemplate)
    .finally(forgetTemplates);
}

export function deleteTemplate(id: number) {
  return api.delete(`/templates/${id}`).finally(forgetTemplates);
}

export function forgetTemplates() {
  templatesCache.clear();
}
