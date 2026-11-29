"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN, formatDate } from "@/lib/format";
import { canManageExpenses, getDefaultRoleHomePath } from "@/lib/permissions";
import { KpiCard } from "@/modules/app/components/KpiCard";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import {
  EXPENSE_CATEGORY_META,
  EXPENSE_TYPE_META,
  type TenantExpenseResponse,
} from "@/schemas/analytics.schema";
import {
  expenseCategoryEnum,
  expenseTypeEnum,
  type ExpenseCategory,
  type ExpenseType,
} from "@/schemas/common.schema";
import { useDeleteExpenseMutation } from "../mutations/use-expense-mutations";
import {
  useExpensesQuery,
  useFinancialSummaryQuery,
} from "../queries/use-analytics-queries";
import { getCurrentMonthRange } from "../utils/date-ranges";
import { ExpenseFormDialog } from "./ExpenseFormDialog";
import { OwnerDashboardTabs } from "./OwnerDashboardTabs";
import {
  OwnerRestrictedFallback,
  RedirectingNotice,
  TenantSelectorFallback,
} from "./OwnerGuardState";

export function ExpensesManagerView() {
  const router = useRouter();
  const { user, activeTenant, activeRole, systemRole, switchTenant } =
    useSessionTenant();

  const shouldRedirectToOnboarding =
    systemRole === "USER" &&
    !activeTenant &&
    user.staffMemberships.length === 0;

  const isOwner = Boolean(
    activeTenant &&
      (activeRole === "OWNER" ||
        activeTenant.ownerId === user.id ||
        systemRole === "SUPERADMIN")
  );
  const canManage = canManageExpenses(
    activeRole,
    systemRole,
    activeTenant?.ownerId,
    user.id
  );
  const hasOwnerAccess = isOwner && canManage;
  const roleHomePath = getDefaultRoleHomePath(activeRole, systemRole);
  const shouldRedirectToRoleHome = Boolean(
    activeTenant && !hasOwnerAccess && roleHomePath !== "/dashboard"
  );

  useEffect(() => {
    if (shouldRedirectToOnboarding) {
      router.replace("/onboarding");
      return;
    }
    if (shouldRedirectToRoleHome) {
      router.replace(roleHomePath);
    }
  }, [
    shouldRedirectToOnboarding,
    shouldRedirectToRoleHome,
    roleHomePath,
    router,
  ]);

  const currentMonth = useMemo(() => getCurrentMonthRange(), []);

  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<ExpenseType | "">("");
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | "">(
    ""
  );
  const [page, setPage] = useState<number>(0);
  const pageSize = 20;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] =
    useState<TenantExpenseResponse | null>(null);
  const [deletingExpense, setDeletingExpense] =
    useState<TenantExpenseResponse | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const tenantId = activeTenant?.id ?? "";

  const expensesQuery = useExpensesQuery(
    tenantId,
    {
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      type: typeFilter || undefined,
      category: categoryFilter || undefined,
      page,
      size: pageSize,
    },
    hasOwnerAccess
  );

  // Resumen financiero para la franja de KPIs de egresos
  const summaryQuery = useFinancialSummaryQuery(
    tenantId,
    {
      fromDate: fromDate || currentMonth.fromDate,
      toDate: toDate || currentMonth.toDate,
      paidOnly: true,
    },
    hasOwnerAccess
  );

  const deleteMutation = useDeleteExpenseMutation(tenantId);

  const hasActiveFilters = Boolean(
    fromDate || toDate || typeFilter || categoryFilter
  );

  const resetFilters = () => {
    setFromDate("");
    setToDate("");
    setTypeFilter("");
    setCategoryFilter("");
    setPage(0);
  };

  const openCreateDialog = () => {
    setEditingExpense(null);
    setDialogOpen(true);
  };

  const openEditDialog = (expense: TenantExpenseResponse) => {
    setEditingExpense(expense);
    setDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpense) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deletingExpense.id);
      setDeletingExpense(null);
    } catch (err) {
      setDeleteError(
        getApiErrorMessage(err, "No se pudo eliminar el gasto seleccionado.")
      );
    }
  };

  const summary = summaryQuery.data;
  const totalSummaryExpenses = summary
    ? summary.operatingExpenses +
      summary.nonOperatingExpenses +
      summary.incomeTaxExpenses
    : 0;

  const columns: DataTableColumn<TenantExpenseResponse>[] = [
    {
      key: "expenseDate",
      header: "Fecha",
      render: (row) => (
        <span className="tabular-nums text-xs font-semibold text-on-surface">
          {formatDate(row.expenseDate)}
        </span>
      ),
    },
    {
      key: "description",
      header: "Descripción",
      isRowHeader: true,
      render: (row) => (
        <div className="min-w-0 max-w-md">
          <p className="font-semibold text-on-surface truncate">
            {row.description}
          </p>
          {row.notes && (
            <p className="text-xs text-on-surface-variant truncate mt-0.5">
              {row.notes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "type",
      header: "Tipo",
      render: (row) => (
        <Badge
          variant={
            row.type === "OPERATING"
              ? "secondary"
              : row.type === "INCOME_TAX"
              ? "danger"
              : "neutral"
          }
          size="sm"
        >
          {EXPENSE_TYPE_META[row.type]}
        </Badge>
      ),
    },
    {
      key: "category",
      header: "Categoría",
      render: (row) => (
        <span className="text-on-surface-variant font-medium">
          {EXPENSE_CATEGORY_META[row.category]}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Monto",
      align: "right",
      render: (row) => (
        <span className="font-bold text-on-surface tabular-nums">
          {formatCurrencyPEN(row.amount)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Acciones",
      align: "right",
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openEditDialog(row)}
            aria-label={`Editar gasto ${row.description}`}
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <Icon name="edit" size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeletingExpense(row);
            }}
            aria-label={`Eliminar gasto ${row.description}`}
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-outline-variant text-on-surface-variant hover:text-error hover:border-error hover:bg-error-container/30 transition-colors cursor-pointer"
          >
            <Icon name="delete" size={16} />
          </button>
        </div>
      ),
    },
  ];

  if (shouldRedirectToOnboarding) {
    return (
      <RedirectingNotice message="Redirigiendo a la configuración inicial de tu restaurante..." />
    );
  }
  if (shouldRedirectToRoleHome) {
    return (
      <RedirectingNotice message="Redirigiendo a tu espacio operativo..." />
    );
  }
  if (activeTenant && !hasOwnerAccess) {
    return (
      <OwnerRestrictedFallback
        tenantName={activeTenant.name}
        redirectHref={roleHomePath}
      />
    );
  }
  if (!activeTenant) {
    return (
      <TenantSelectorFallback
        user={user}
        onSelectTenant={switchTenant}
        isSuperAdmin={systemRole === "SUPERADMIN"}
      />
    );
  }

  const expensesPage = expensesQuery.data;
  const expenses = expensesPage?.content ?? [];

  return (
    <div className="space-y-6">
      <OwnerDashboardTabs />

      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
            Gastos y Egresos
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Controla alquiler, planilla, servicios, comisiones e impuestos de{" "}
            {activeTenant.name}.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          icon="add"
          iconPosition="left"
          onClick={openCreateDialog}
        >
          Registrar gasto
        </Button>
      </header>

      {/* KPIs de egresos del periodo */}
      <section
        aria-label="Resumen de egresos"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <KpiCard
          label="Gastos operativos"
          value={
            summaryQuery.isLoading
              ? "…"
              : formatCurrencyPEN(summary?.operatingExpenses)
          }
          emptyHint="Alquiler, planilla, servicios y operación"
          icon="store"
          accentColor="secondary"
        />
        <KpiCard
          label="No operativos"
          value={
            summaryQuery.isLoading
              ? "…"
              : formatCurrencyPEN(summary?.nonOperatingExpenses)
          }
          emptyHint="Cargos financieros y extraordinarios"
          icon="receipt"
          accentColor="neutral"
        />
        <KpiCard
          label="Impuesto a la renta"
          value={
            summaryQuery.isLoading
              ? "…"
              : formatCurrencyPEN(summary?.incomeTaxExpenses)
          }
          emptyHint="Pagos tributarios de renta"
          icon="account_balance"
          accentColor="tertiary"
        />
        <KpiCard
          label="Total egresos del periodo"
          value={
            summaryQuery.isLoading
              ? "…"
              : formatCurrencyPEN(totalSummaryExpenses)
          }
          emptyHint={
            fromDate || toDate
              ? "Según rango de fechas filtrado"
              : "Mes calendario actual"
          }
          icon="account_balance_wallet"
          accentColor="primary"
        />
      </section>

      {/* Filtros */}
      <section
        aria-label="Filtros de gastos"
        className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label
              htmlFor="expenses-from-date"
              className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1"
            >
              Desde
            </label>
            <input
              id="expenses-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(0);
              }}
              className="w-full min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label
              htmlFor="expenses-to-date"
              className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1"
            >
              Hasta
            </label>
            <input
              id="expenses-to-date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(0);
              }}
              className="w-full min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label
              htmlFor="expenses-type-filter"
              className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1"
            >
              Tipo
            </label>
            <select
              id="expenses-type-filter"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as ExpenseType | "");
                setPage(0);
              }}
              className="w-full min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="">Todos los tipos</option>
              {expenseTypeEnum.options.map((t) => (
                <option key={t} value={t}>
                  {EXPENSE_TYPE_META[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="expenses-category-filter"
              className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1"
            >
              Categoría
            </label>
            <select
              id="expenses-category-filter"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as ExpenseCategory | "");
                setPage(0);
              }}
              className="w-full min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="">Todas las categorías</option>
              {expenseCategoryEnum.options.map((cat) => (
                <option key={cat} value={cat}>
                  {EXPENSE_CATEGORY_META[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end">
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon="filter_alt_off"
                iconPosition="left"
                onClick={resetFilters}
                className="w-full lg:w-auto"
              >
                Limpiar filtros
              </Button>
            ) : (
              <span className="text-xs text-on-surface-variant">
                Mostrando todos los registros
              </span>
            )}
          </div>
        </div>
      </section>

      {expensesQuery.isError ? (
        <Alert variant="danger" title="Error al cargar gastos">
          {getApiErrorMessage(
            expensesQuery.error,
            "No pudimos obtener la lista de gastos del restaurante."
          )}
        </Alert>
      ) : (
        <div className="space-y-4">
          <DataTable
            caption="Listado paginado de gastos del restaurante"
            columns={columns}
            data={expenses}
            keyExtractor={(row) => row.id}
            isLoading={expensesQuery.isLoading}
            emptyTitle="No hay gastos registrados con estos filtros"
            emptyDescription="Registra tu primer gasto operativo, de planilla o impuesto para alimentar tus estados de resultados."
            emptyIcon="account_balance_wallet"
          />

          {expensesPage && (
            <Pagination
              page={expensesPage.page}
              totalPages={expensesPage.totalPages}
              totalElements={expensesPage.totalElements}
              pageSize={expensesPage.size}
              first={expensesPage.first}
              last={expensesPage.last}
              isLoading={expensesQuery.isFetching}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      <ExpenseFormDialog
        tenantId={tenantId}
        open={dialogOpen}
        expense={editingExpense}
        onClose={() => {
          setDialogOpen(false);
          setEditingExpense(null);
        }}
      />

      <Dialog
        open={Boolean(deletingExpense)}
        onClose={() => {
          if (!deleteMutation.isPending) {
            setDeletingExpense(null);
            setDeleteError(null);
          }
        }}
        title="Eliminar gasto registrado"
        description="Esta acción descontará el monto de tus próximos reportes financieros."
        size="sm"
        closedby={deleteMutation.isPending ? "none" : "closerequest"}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingExpense(null)}
              disabled={deleteMutation.isPending}
              autoFocus
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => void handleConfirmDelete()}
            >
              Eliminar gasto
            </Button>
          </>
        }
      >
        {deletingExpense && (
          <div className="space-y-3">
            <p className="text-sm text-on-surface-variant leading-relaxed">
              ¿Estás seguro de eliminar el gasto{" "}
              <strong className="text-on-surface">
                {deletingExpense.description}
              </strong>{" "}
              por{" "}
              <strong className="text-on-surface tabular-nums">
                {formatCurrencyPEN(deletingExpense.amount)}
              </strong>{" "}
              ({formatDate(deletingExpense.expenseDate)})?
            </p>
            {deleteError && (
              <Alert variant="danger" title="No se pudo eliminar">
                {deleteError}
              </Alert>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
