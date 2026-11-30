import { ContractSignature, ContractSummary, ContractValidity } from '../models/contract';
import { ContractResponse } from '../models/contract-response';

const FIRMA: Record<ContractResponse['status'], { estado: ContractSignature; estadoNombre: string; firmado: boolean }> = {
  SIGNED: { estado: 'firmado', estadoNombre: 'Firmado', firmado: true },
  GENERATED: { estado: 'generado', estadoNombre: 'Generado', firmado: false },
};

const VIGENCIA: Record<Exclude<ContractResponse['validity'], null>, { vigencia: ContractValidity; vigenciaNombre: string }> = {
  PENDING: { vigencia: 'pendiente', vigenciaNombre: 'Pendiente' },
  ACTIVE: { vigencia: 'vigente', vigenciaNombre: 'Vigente' },
  EXPIRING: { vigencia: 'por-vencer', vigenciaNombre: 'Por vencer' },
  EXPIRED: { vigencia: 'vencido', vigenciaNombre: 'Vencido' },
};

export function toContractResponse(response: ContractResponse): ContractResponse {
  return {
    id: response.id,
    customerId: response.customerId,
    customerName: response.customerName,
    customerRepresentative: response.customerRepresentative ?? null,
    planId: response.planId,
    planName: response.planName,
    issueDate: response.issueDate ?? null,
    startDate: response.startDate ?? null,
    endDate: response.endDate ?? null,
    amount: response.amount ?? null,
    status: response.status,
    signedDate: response.signedDate ?? null,
    validity: response.validity ?? null,
  };
}

export function toContractResponses(responses: ContractResponse[]): ContractResponse[] {
  return responses.map(toContractResponse);
}

export function toContract(contract: ContractResponse, representante = ''): ContractSummary {
  const normalized = toContractResponse(contract);
  return {
    id: String(normalized.id),
    cliente: normalized.customerName,
    representante: contratoRepresentante(normalized, representante),
    plan: normalized.planName,
    startDate: normalized.startDate ?? '',
    inicio: normalized.startDate ?? '',
    fin: normalized.endDate ?? '',
    ...FIRMA[normalized.status],
    ...(normalized.validity ? VIGENCIA[normalized.validity] : { vigencia: null, vigenciaNombre: null }),
  };
}

export function toContracts(
  contracts: ContractResponse[],
  representantes: ReadonlyMap<string, string> = new Map(),
): ContractSummary[] {
  return contracts.map((contract) =>
    toContract(contract, representantes.get(String(contract.customerId)) ?? ''),
  );
}

function contratoRepresentante(contract: ContractResponse, representante: string) {
  const fromContract = contract.customerRepresentative?.trim() ?? '';
  if (fromContract) return fromContract;
  return representante.trim();
}
