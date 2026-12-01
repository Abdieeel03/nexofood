import type {
  InventoryListParams,
  StockEntriesListParams,
} from "../services/inventory.service";

export const inventoryKeys = {
  all: ["inventory"] as const,
  tenant: (tenantId: string) => [...inventoryKeys.all, tenantId] as const,

  status: (tenantId: string) =>
    [...inventoryKeys.tenant(tenantId), "status"] as const,
  statusList: (tenantId: string, params?: InventoryListParams) =>
    [
      ...inventoryKeys.status(tenantId),
      "list",
      {
        categoryId: params?.categoryId ?? "",
        search: params?.search?.trim() ?? "",
        availableOnly: Boolean(params?.availableOnly),
        page: params?.page ?? 0,
        size: params?.size ?? 20,
        sort: params?.sort ?? "",
      },
    ] as const,

  entries: (tenantId: string) =>
    [...inventoryKeys.tenant(tenantId), "entries"] as const,
  entriesList: (tenantId: string, params?: StockEntriesListParams) =>
    [
      ...inventoryKeys.entries(tenantId),
      "list",
      {
        productId: params?.productId ?? "",
        fromDate: params?.fromDate ?? "",
        toDate: params?.toDate ?? "",
        page: params?.page ?? 0,
        size: params?.size ?? 20,
        sort: params?.sort ?? "",
      },
    ] as const,

  reservations: (tenantId: string) =>
    [...inventoryKeys.tenant(tenantId), "reservations"] as const,
};
