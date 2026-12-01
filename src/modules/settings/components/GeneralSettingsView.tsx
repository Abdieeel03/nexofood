"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import type { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { MapPicker } from "@/components/ui/MapPicker";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { ShareStoreDialog } from "@/components/ui/ShareStoreDialog";
import { TenantFiscalSection } from "@/modules/billing/components/TenantFiscalSection";
import { useAddressGeocode } from "@/hooks/use-address-geocode";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import {
  filterDecimalInput,
  handleNumericKeyDown,
  withInputFilter,
} from "@/lib/input-filters";
import {
  formatLocalTime,
  formatScheduleRange,
  toApiLocalTime,
} from "@/lib/format";
import { getDefaultRoleHomePath, canManageSettings, canViewPaymentsAudit } from "@/lib/permissions";
import { scrollToFeedbackTop } from "@/lib/scroll-to-top";
import { buildStoreDisplayUrl, buildStoreHref } from "@/lib/store-url";
import { EmptyState } from "@/modules/app/components/EmptyState";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { cleanPayload } from "@/schemas/common.schema";
import {
  tenantResponseSchema,
  tenantUpdateRequestSchema,
  type TenantResponse,
  type TenantUpdateRequest,
} from "@/schemas/tenant.schema";
import { SettingsTabs } from "./SettingsTabs";

const inputClass =
  "w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low/50 px-3.5 py-2.5 text-on-surface placeholder:text-on-surface-variant/70 transition-colors focus:border-primary focus:bg-surface-card focus:outline-none disabled:bg-surface-container disabled:text-on-surface-variant disabled:cursor-not-allowed aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-container/20";

const optionalNumberTransform = (value: unknown) => {
  if (value === "" || value === null || value === undefined) return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

export function GeneralSettingsView() {
  const baseId = useId();
  const {
    activeTenant,
    activeRole,
    systemRole,
    setActiveTenant,
    refreshTenant,
    refreshUser,
  } = useSessionTenant();

  const [feedback, setFeedback] = useState<{
    type: "success" | "danger";
    message: string;
  } | null>(null);
  const [confirmPauseOpen, setConfirmPauseOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);

  const canEdit = canManageSettings(activeRole, systemRole);
  const canViewPayments = canViewPaymentsAudit(activeRole, systemRole);

  const form = useForm<
    z.input<typeof tenantUpdateRequestSchema>,
    unknown,
    TenantUpdateRequest
  >({
    resolver: zodResolver(tenantUpdateRequestSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      name: activeTenant?.name ?? "",
      phone: activeTenant?.phone ?? "",
      address: activeTenant?.address ?? "",
      logoUrl: activeTenant?.logoUrl ?? "",
      bannerUrl: activeTenant?.bannerUrl ?? "",
      deliveryRadiusKm: activeTenant?.deliveryRadiusKm ?? 5,
      defaultDeliveryFee: activeTenant?.defaultDeliveryFee ?? 0,
      freeDeliveryMinSubtotal: activeTenant?.freeDeliveryMinSubtotal ?? null,
      maxDeliveryFee: activeTenant?.maxDeliveryFee ?? null,
      latitude: activeTenant?.latitude ?? null,
      longitude: activeTenant?.longitude ?? null,
      openingTime: formatLocalTime(activeTenant?.openingTime),
      closingTime: formatLocalTime(activeTenant?.closingTime),
      isOpen: activeTenant?.isOpen ?? true,
      deliveryEnabled: activeTenant?.deliveryEnabled ?? true,
      takeawayEnabled: activeTenant?.takeawayEnabled ?? true,
      dineInEnabled: activeTenant?.dineInEnabled ?? true,
      ruc: activeTenant?.ruc ?? "",
      businessName: activeTenant?.businessName ?? "",
      fiscalAddress: activeTenant?.fiscalAddress ?? "",
      allowInvoice: activeTenant?.allowInvoice ?? true,
    },
  });

  useEffect(() => {
    if (!activeTenant) return;
    form.reset({
      name: activeTenant.name,
      phone: activeTenant.phone ?? "",
      address: activeTenant.address ?? "",
      logoUrl: activeTenant.logoUrl ?? "",
      bannerUrl: activeTenant.bannerUrl ?? "",
      deliveryRadiusKm: activeTenant.deliveryRadiusKm,
      defaultDeliveryFee: activeTenant.defaultDeliveryFee,
      freeDeliveryMinSubtotal: activeTenant.freeDeliveryMinSubtotal ?? null,
      maxDeliveryFee: activeTenant.maxDeliveryFee ?? null,
      latitude: activeTenant.latitude ?? null,
      longitude: activeTenant.longitude ?? null,
      openingTime: formatLocalTime(activeTenant.openingTime),
      closingTime: formatLocalTime(activeTenant.closingTime),
      isOpen: activeTenant.isOpen ?? true,
      deliveryEnabled: activeTenant.deliveryEnabled ?? true,
      takeawayEnabled: activeTenant.takeawayEnabled ?? true,
      dineInEnabled: activeTenant.dineInEnabled ?? true,
      ruc: activeTenant.ruc ?? "",
      businessName: activeTenant.businessName ?? "",
      fiscalAddress: activeTenant.fiscalAddress ?? "",
      allowInvoice: activeTenant.allowInvoice ?? true,
    });
  }, [activeTenant, form]);

  const updateMutation = useMutation({
    mutationFn: (values: TenantUpdateRequest) => {
      if (!activeTenant) {
        throw new Error("No hay restaurante activo seleccionado.");
      }

      const hasBothCoords =
        typeof values.latitude === "number" &&
        Number.isFinite(values.latitude) &&
        typeof values.longitude === "number" &&
        Number.isFinite(values.longitude);

      const trimmedRuc = values.ruc?.trim() ?? "";
      const payload = {
        ...cleanPayload({
          name: values.name.trim(),
          phone: values.phone?.trim() || undefined,
          address: values.address?.trim() || undefined,
          logoUrl: values.logoUrl?.trim() || undefined,
          bannerUrl: values.bannerUrl?.trim() || undefined,
          deliveryRadiusKm: values.deliveryRadiusKm,
          defaultDeliveryFee: values.defaultDeliveryFee,
          freeDeliveryMinSubtotal: values.freeDeliveryMinSubtotal ?? undefined,
          clearFreeDeliveryMinSubtotal: values.freeDeliveryMinSubtotal == null,
          maxDeliveryFee: values.maxDeliveryFee ?? undefined,
          clearMaxDeliveryFee: values.maxDeliveryFee == null,
          latitude: hasBothCoords ? values.latitude : undefined,
          longitude: hasBothCoords ? values.longitude : undefined,
          openingTime: toApiLocalTime(values.openingTime),
          closingTime: toApiLocalTime(values.closingTime),
          isOpen: values.isOpen,
          deliveryEnabled: values.deliveryEnabled ?? true,
          takeawayEnabled: values.takeawayEnabled ?? true,
          dineInEnabled: values.dineInEnabled ?? true,
          businessName: trimmedRuc ? values.businessName?.trim() || undefined : undefined,
          fiscalAddress: trimmedRuc ? values.fiscalAddress?.trim() || undefined : undefined,
          allowInvoice: values.allowInvoice ?? true,
        }),
        ruc: trimmedRuc,
      };

      return apiClient.put<TenantResponse>(
        `/tenants/${encodeURIComponent(activeTenant.id)}`,
        payload,
        { schema: tenantResponseSchema }
      );
    },
    onSuccess: async (updated) => {
      setActiveTenant(updated);
      await refreshUser();
      await refreshTenant();
      setFeedback({
        type: "success",
        message: "La configuración del restaurante se guardó correctamente.",
      });
      scrollToFeedbackTop();
    },
    onError: (err) => {
      setFeedback({
        type: "danger",
        message: getApiErrorMessage(
          err,
          "No pudimos actualizar la configuración del restaurante."
        ),
      });
      scrollToFeedbackTop();
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (nextIsActive: boolean) => {
      if (!activeTenant) return;
      await apiClient.patchRaw<null>(
        `/tenants/${encodeURIComponent(activeTenant.id)}/status`,
        cleanPayload({ isActive: nextIsActive })
      );
      return nextIsActive;
    },
    onSuccess: async (nextIsActive) => {
      setConfirmPauseOpen(false);
      if (activeTenant && typeof nextIsActive === "boolean") {
        setActiveTenant({ ...activeTenant, isActive: nextIsActive });
      }
      await refreshTenant();
      setFeedback({
        type: "success",
        message: nextIsActive
          ? "Restaurante activado. Ya puede recibir pedidos en la tienda en línea."
          : "Restaurante pausado. La tienda en línea ya no aceptará nuevos pedidos.",
      });
      scrollToFeedbackTop();
    },
    onError: (err) => {
      setConfirmPauseOpen(false);
      setFeedback({
        type: "danger",
        message: getApiErrorMessage(
          err,
          "No pudimos actualizar el estado operativo del restaurante."
        ),
      });
      scrollToFeedbackTop();
    },
  });

  const watchedLat = useWatch({ control: form.control, name: "latitude" });
  const watchedLng = useWatch({ control: form.control, name: "longitude" });
  const watchedRadius = useWatch({
    control: form.control,
    name: "deliveryRadiusKm",
  });
  const watchedDeliveryEnabled = useWatch({
    control: form.control,
    name: "deliveryEnabled",
  });
  const watchedTakeawayEnabled = useWatch({
    control: form.control,
    name: "takeawayEnabled",
  });
  const watchedDineInEnabled = useWatch({
    control: form.control,
    name: "dineInEnabled",
  });
  const watchedRuc = useWatch({ control: form.control, name: "ruc" }) ?? "";
  const watchedBusinessName =
    useWatch({ control: form.control, name: "businessName" }) ?? "";
  const watchedFiscalAddress =
    useWatch({ control: form.control, name: "fiscalAddress" }) ?? "";
  const watchedAllowInvoice =
    useWatch({ control: form.control, name: "allowInvoice" }) ?? true;
  const hasAnyModalityEnabled =
    Boolean(watchedDeliveryEnabled) ||
    Boolean(watchedTakeawayEnabled) ||
    Boolean(watchedDineInEnabled);

  const updateCoords = (latitude: number | null, longitude: number | null) => {
    form.setValue("latitude", latitude, {
      shouldValidate: false,
      shouldDirty: true,
    });
    form.setValue("longitude", longitude, {
      shouldValidate: false,
      shouldDirty: true,
    });
    void form.trigger(["latitude", "longitude"]);
  };

  const watchedAddress = useWatch({ control: form.control, name: "address" });
  const addressGeocode = useAddressGeocode({
    address: watchedAddress,
    hasInitialCoords:
      typeof activeTenant?.latitude === "number" &&
      typeof activeTenant?.longitude === "number",
    initialAddress: activeTenant?.address ?? "",
    resetKey: activeTenant?.id ?? null,
    enabled: canEdit && Boolean(activeTenant),
    onResolved: ({ latitude, longitude }) => updateCoords(latitude, longitude),
    onAddressTextResolved: (displayName) => {
      form.setValue("address", displayName, {
        shouldValidate: true,
        shouldDirty: true,
      });
    },
  });

  if (!activeTenant) {
    return (
      <EmptyState
        icon="store"
        title="No hay un restaurante activo"
        description="Registra primero tu restaurante para administrar su configuración comercial y pagos."
        actionText={
          systemRole === "SUPERADMIN"
            ? "Ir a usuarios globales"
            : "Crear restaurante"
        }
        actionHref={
          systemRole === "SUPERADMIN" ? "/admin/users" : "/onboarding"
        }
      />
    );
  }

  if (!canEdit && !canViewPayments) {
    const fallbackHref = getDefaultRoleHomePath(activeRole, systemRole);
    return (
      <div className="max-w-2xl space-y-4">
        <Alert variant="warning" title="Sin permisos de configuración">
          Tu rol actual no tiene acceso a la configuración del restaurante.
        </Alert>
        <Link
          href={fallbackHref}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary"
        >
          Volver a mi inicio
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">
              Configuración del restaurante
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Ajusta los datos comerciales, cobertura de delivery, tarifas y
              estado operativo de <strong>{activeTenant.name}</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShareDialogOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-card px-4 py-2 text-xs font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/40 transition-colors cursor-pointer"
            >
              <Icon name="share" size={16} className="text-primary" />
              <span>Compartir local</span>
            </button>
            <a
              href={buildStoreHref(activeTenant.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-card px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <Icon name="storefront" size={16} />
              <span>Ver tienda en línea</span>
            </a>
          </div>
        </div>

        <SettingsTabs />
      </header>

      {!canEdit && (
        <Alert variant="info">
          Estás visualizando esta configuración en modo solo lectura. Solo el
          propietario (OWNER) o SUPERADMIN puede modificarla.
        </Alert>
      )}

      {feedback && (
        <Alert
          variant={feedback.type}
          autoScroll
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      {/* Estado Operativo y Horario */}
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-card p-6 shadow-level-1 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-on-surface">
              Estado operativo de la tienda en línea
            </h2>
            <Badge
              variant={
                activeTenant.isActive && activeTenant.isOpen
                  ? "success"
                  : "danger"
              }
              dot
            >
              {activeTenant.isActive && activeTenant.isOpen
                ? "Abierto"
                : "Cerrado"}
            </Badge>
            {formatScheduleRange(
              activeTenant.openingTime,
              activeTenant.closingTime
            ) && (
              <Badge variant="info" size="sm">
                Horario:{" "}
                {formatScheduleRange(
                  activeTenant.openingTime,
                  activeTenant.closingTime
                )}
              </Badge>
            )}
          </div>
          <p className="text-sm text-on-surface-variant">
            {activeTenant.isActive
              ? activeTenant.isOpen
                ? "Tu restaurante está visible, abierto y habilitado para recibir pedidos."
                : "La tienda en línea está activa pero actualmente cerrada por horario o cierre manual."
              : "Las compras en tu tienda en línea están temporalmente pausadas."}
          </p>
        </div>

        {canEdit && (
          <Button
            type="button"
            variant={activeTenant.isActive ? "outline" : "secondary"}
            icon={activeTenant.isActive ? "pause_circle" : "play_circle"}
            iconPosition="left"
            isLoading={statusMutation.isPending}
            onClick={() => {
              if (activeTenant.isActive) {
                setConfirmPauseOpen(true);
              } else {
                statusMutation.mutate(true);
              }
            }}
          >
            {activeTenant.isActive
              ? "Pausar restaurante"
              : "Activar restaurante"}
          </Button>
        )}
      </section>

      {/* Formulario General */}
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-card p-6 shadow-level-1">
        <form
          onSubmit={form.handleSubmit(
            (data) => {
              if (!canEdit) return;
              setFeedback(null);
              if (
                !data.deliveryEnabled &&
                !data.takeawayEnabled &&
                !data.dineInEnabled
              ) {
                setFeedback({
                  type: "danger",
                  message:
                    "Debes habilitar al menos una modalidad de atención (Delivery, Para llevar o Consumo en salón).",
                });
                scrollToFeedbackTop();
                return;
              }
              updateMutation.mutate(data);
            },
            () => {
              setFeedback({
                type: "danger",
                message:
                  "Revisa los campos marcados en rojo antes de guardar la configuración.",
              });
              scrollToFeedbackTop();
            }
          )}
          noValidate
          className="space-y-5"
        >
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-bold text-on-surface">
              Modalidades de atención disponibles{" "}
              <span aria-hidden="true">*</span>
            </legend>
            <p className="text-xs text-on-surface-variant">
              Elige cómo pueden realizar pedidos tus clientes en la tienda en
              línea. Debe haber al menos una modalidad activa.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label
                className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  canEdit ? "cursor-pointer" : "cursor-not-allowed opacity-80"
                } ${
                  watchedDeliveryEnabled
                    ? "border-primary bg-mint-subtle/40"
                    : "border-outline-variant bg-surface-container-low/50"
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  {...form.register("deliveryEnabled")}
                  className="mt-0.5 h-5 w-5 accent-primary cursor-pointer shrink-0 disabled:cursor-not-allowed"
                />
                <div className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-on-surface">
                    <Icon name="two_wheeler" size={16} className="text-primary" />
                    <span>Delivery a domicilio</span>
                  </span>
                  <span className="text-xs text-on-surface-variant block mt-0.5">
                    Envíos dentro de tu radio de cobertura.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  canEdit ? "cursor-pointer" : "cursor-not-allowed opacity-80"
                } ${
                  watchedTakeawayEnabled
                    ? "border-primary bg-mint-subtle/40"
                    : "border-outline-variant bg-surface-container-low/50"
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  {...form.register("takeawayEnabled")}
                  className="mt-0.5 h-5 w-5 accent-primary cursor-pointer shrink-0 disabled:cursor-not-allowed"
                />
                <div className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-on-surface">
                    <Icon name="shopping_bag" size={16} className="text-primary" />
                    <span>Para llevar / Recojo en tienda</span>
                  </span>
                  <span className="text-xs text-on-surface-variant block mt-0.5">
                    El cliente recoge su pedido en tu local.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  canEdit ? "cursor-pointer" : "cursor-not-allowed opacity-80"
                } ${
                  watchedDineInEnabled
                    ? "border-primary bg-mint-subtle/40"
                    : "border-outline-variant bg-surface-container-low/50"
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  {...form.register("dineInEnabled")}
                  className="mt-0.5 h-5 w-5 accent-primary cursor-pointer shrink-0 disabled:cursor-not-allowed"
                />
                <div className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-on-surface">
                    <Icon name="restaurant" size={16} className="text-primary" />
                    <span>Consumo en salón</span>
                  </span>
                  <span className="text-xs text-on-surface-variant block mt-0.5">
                    Pedidos para disfrutar en tus mesas.
                  </span>
                </div>
              </label>
            </div>
            {!hasAnyModalityEnabled && (
              <p className="flex items-center gap-1 text-xs font-semibold text-error">
                <Icon name="error" size={14} />
                <span>
                  Selecciona al menos una modalidad de atención para guardar.
                </span>
              </p>
            )}
          </fieldset>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={`${baseId}-name`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Nombre comercial <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${baseId}-name`}
                type="text"
                required
                maxLength={150}
                disabled={!canEdit}
                aria-invalid={Boolean(form.formState.errors.name)}
                aria-describedby={
                  form.formState.errors.name ? `${baseId}-name-err` : undefined
                }
                {...form.register("name")}
                className={inputClass}
              />
              {form.formState.errors.name && (
                <p
                  id={`${baseId}-name-err`}
                  className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-error"
                >
                  <Icon name="error" size={14} />
                  <span>{form.formState.errors.name.message}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor={`${baseId}-slug`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Dirección web pública (inmutable)
              </label>
              <input
                id={`${baseId}-slug`}
                type="text"
                readOnly
                value={buildStoreDisplayUrl(activeTenant.slug)}
                className="w-full min-h-[44px] rounded-xl border border-outline-variant/70 bg-surface-container text-on-surface-variant px-3.5 py-2.5 cursor-not-allowed"
              />
            </div>

            <div className="md:col-span-2 md:max-w-[calc(50%-0.5rem)]">
              <Controller
                control={form.control}
                name="phone"
                render={({ field, fieldState }) => (
                  <PhoneInput
                    id={`${baseId}-phone`}
                    label="Teléfono de contacto"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                    disabled={!canEdit}
                  />
                )}
              />
            </div>

            <div className={watchedDeliveryEnabled ? "" : "opacity-60 transition-opacity"}>
              <label
                htmlFor={`${baseId}-radius`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Radio de cobertura (km){" "}
                {!watchedDeliveryEnabled && (
                  <span className="font-normal text-on-surface-variant">
                    (opcional)
                  </span>
                )}
              </label>
              <input
                id={`${baseId}-radius`}
                type="text"
                inputMode="decimal"
                placeholder="5.0"
                disabled={!canEdit}
                aria-invalid={Boolean(form.formState.errors.deliveryRadiusKm)}
                onKeyDown={(e) =>
                  handleNumericKeyDown(e, { allowDecimal: true })
                }
                {...withInputFilter(
                  form.register("deliveryRadiusKm", {
                    setValueAs: optionalNumberTransform,
                  }),
                  filterDecimalInput
                )}
                className={`${inputClass} tabular-nums`}
              />
              {!watchedDeliveryEnabled && (
                <p className="mt-1 text-xs text-on-surface-variant">
                  Delivery a domicilio está desactivado; este valor es opcional.
                </p>
              )}
              {form.formState.errors.deliveryRadiusKm && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.deliveryRadiusKm.message}
                </p>
              )}
            </div>

            <div className={watchedDeliveryEnabled ? "" : "opacity-60 transition-opacity"}>
              <label
                htmlFor={`${baseId}-fee`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Tarifa base de envío (S/){" "}
                {!watchedDeliveryEnabled && (
                  <span className="font-normal text-on-surface-variant">
                    (opcional)
                  </span>
                )}
              </label>
              <input
                id={`${baseId}-fee`}
                type="text"
                inputMode="decimal"
                placeholder="5.00"
                disabled={!canEdit}
                aria-invalid={Boolean(form.formState.errors.defaultDeliveryFee)}
                onKeyDown={(e) =>
                  handleNumericKeyDown(e, { allowDecimal: true })
                }
                {...withInputFilter(
                  form.register("defaultDeliveryFee", {
                    setValueAs: optionalNumberTransform,
                  }),
                  filterDecimalInput
                )}
                className={`${inputClass} tabular-nums`}
              />
              <p className="mt-1 text-xs text-on-surface-variant">
                Tarifa base de envío (S/) — el recargo por kilómetro se calcula
                automáticamente según la distancia.
              </p>
              {form.formState.errors.defaultDeliveryFee && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.defaultDeliveryFee.message}
                </p>
              )}
            </div>

            <div className={watchedDeliveryEnabled ? "" : "opacity-60 transition-opacity"}>
              <label
                htmlFor={`${baseId}-free-delivery-min`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Monto mínimo para delivery gratis (S/){" "}
                <span className="font-normal text-on-surface-variant">
                  (opcional)
                </span>
              </label>
              <input
                id={`${baseId}-free-delivery-min`}
                type="text"
                inputMode="decimal"
                placeholder="Ej. 60.00"
                disabled={!canEdit}
                aria-invalid={Boolean(
                  form.formState.errors.freeDeliveryMinSubtotal
                )}
                onKeyDown={(e) =>
                  handleNumericKeyDown(e, { allowDecimal: true })
                }
                {...withInputFilter(
                  form.register("freeDeliveryMinSubtotal", {
                    setValueAs: optionalNumberTransform,
                  }),
                  filterDecimalInput
                )}
                className={`${inputClass} tabular-nums`}
              />
              <p className="mt-1 text-xs text-on-surface-variant">
                Si la compra alcanza este monto, el envío será gratis (S/ 0.00).
                Déjalo vacío para no ofrecer envío gratis automático.
              </p>
              {form.formState.errors.freeDeliveryMinSubtotal && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.freeDeliveryMinSubtotal.message}
                </p>
              )}
            </div>

            <div className={watchedDeliveryEnabled ? "" : "opacity-60 transition-opacity"}>
              <label
                htmlFor={`${baseId}-max-delivery-fee`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Tarifa máxima de envío (S/){" "}
                <span className="font-normal text-on-surface-variant">
                  (opcional)
                </span>
              </label>
              <input
                id={`${baseId}-max-delivery-fee`}
                type="text"
                inputMode="decimal"
                placeholder="Ej. 12.00"
                disabled={!canEdit}
                aria-invalid={Boolean(form.formState.errors.maxDeliveryFee)}
                onKeyDown={(e) =>
                  handleNumericKeyDown(e, { allowDecimal: true })
                }
                {...withInputFilter(
                  form.register("maxDeliveryFee", {
                    setValueAs: optionalNumberTransform,
                  }),
                  filterDecimalInput
                )}
                className={`${inputClass} tabular-nums`}
              />
              <p className="mt-1 text-xs text-on-surface-variant">
                Tope máximo a cobrar sin importar la distancia. Déjalo vacío si
                no deseas aplicar un límite.
              </p>
              {form.formState.errors.maxDeliveryFee && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.maxDeliveryFee.message}
                </p>
              )}
            </div>

            <div>
              <Controller
                control={form.control}
                name="logoUrl"
                render={({ field, fieldState }) => (
                  <ImageUploadField
                    id={`${baseId}-logo`}
                    label="Logotipo del local"
                    helperText="PNG, JPG, WebP o SVG (máx. 5 MB)."
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                    disabled={!canEdit}
                    target="TENANT_LOGO"
                    tenantId={activeTenant.id}
                    previewVariant="square"
                  />
                )}
              />
            </div>

            <div>
              <Controller
                control={form.control}
                name="bannerUrl"
                render={({ field, fieldState }) => (
                  <ImageUploadField
                    id={`${baseId}-banner`}
                    label="Banner del local"
                    helperText="PNG, JPG, WebP o SVG (máx. 5 MB)."
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                    disabled={!canEdit}
                    target="TENANT_BANNER"
                    tenantId={activeTenant.id}
                    previewVariant="banner"
                  />
                )}
              />
            </div>

            <div>
              <label
                htmlFor={`${baseId}-openingTime`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Hora de apertura
              </label>
              <input
                id={`${baseId}-openingTime`}
                type="time"
                step={60}
                disabled={!canEdit}
                aria-invalid={Boolean(form.formState.errors.openingTime)}
                {...form.register("openingTime")}
                className={`${inputClass} tabular-nums`}
              />
              {form.formState.errors.openingTime && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.openingTime.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor={`${baseId}-closingTime`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Hora de cierre
              </label>
              <input
                id={`${baseId}-closingTime`}
                type="time"
                step={60}
                disabled={!canEdit}
                aria-invalid={Boolean(form.formState.errors.closingTime)}
                {...form.register("closingTime")}
                className={`${inputClass} tabular-nums`}
              />
              <p className="mt-1 text-xs text-on-surface-variant">
                El restaurante abrirá y cerrará automáticamente según este
                horario, enviando un aviso 15 minutos antes del cierre.
              </p>
              {form.formState.errors.closingTime && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.closingTime.message}
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="flex items-start gap-3 rounded-xl border border-outline-variant bg-surface-container-low/50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  {...form.register("isOpen")}
                  className="mt-0.5 h-5 w-5 accent-primary cursor-pointer"
                />
                <div className="min-w-0">
                  <span className="text-sm font-bold text-on-surface block">
                    Restaurante abierto para recibir pedidos
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    Desmárcalo para cerrar temporalmente la recepción de pedidos
                    en tu tienda. Si tienes un horario configurado y la hora
                    actual está fuera de ese rango, el restaurante permanecerá
                    cerrado automáticamente.
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <MapPicker
              latitude={watchedLat}
              longitude={watchedLng}
              radiusKm={watchedRadius ?? activeTenant.deliveryRadiusKm}
              disabled={!canEdit}
              addressInputId={`${baseId}-address`}
              addressValue={watchedAddress ?? ""}
              onAddressChange={(val) =>
                form.setValue("address", val, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
              onAddressSearch={() => void addressGeocode.syncFromAddressNow()}
              addressSuggestions={addressGeocode.suggestions}
              onSelectSuggestion={addressGeocode.selectSuggestion}
              onClearSuggestions={addressGeocode.clearSuggestions}
              addressPlaceholder="Dirección física del local (ej. Av. Larco 456, Miraflores)"
              isSearchingAddress={addressGeocode.isGeocoding}
              isReverseGeocoding={addressGeocode.isReverseGeocoding}
              geocodeError={addressGeocode.geocodeError}
              addressError={form.formState.errors.address?.message}
              label="Dirección, ubicación del restaurante y radio de cobertura"
              headerAction={
                canEdit && (watchedLat !== null || watchedLng !== null) ? (
                  <button
                    type="button"
                    onClick={() => updateCoords(null, null)}
                    className="text-xs font-semibold text-on-surface-variant hover:text-error cursor-pointer"
                  >
                    Omitir ubicación en este guardado
                  </button>
                ) : null
              }
              onChange={({ latitude, longitude }, meta) => {
                updateCoords(latitude, longitude);
                addressGeocode.markManuallyAdjusted();
                void addressGeocode.resolveAddressFromCoords(
                  latitude,
                  longitude,
                  {
                    force:
                      meta?.source === "click" ||
                      meta?.source === "geolocation",
                  }
                );
              }}
            />
            {form.formState.errors.latitude && (
              <p className="text-xs font-semibold text-error">
                {form.formState.errors.latitude.message}
              </p>
            )}
          </div>

          {canEdit && (
            <TenantFiscalSection
              idPrefix={baseId}
              ruc={watchedRuc}
              businessName={watchedBusinessName}
              fiscalAddress={watchedFiscalAddress}
              allowInvoice={watchedAllowInvoice}
              onRucChange={(val) =>
                form.setValue("ruc", val, { shouldDirty: true })
              }
              onBusinessNameChange={(val) =>
                form.setValue("businessName", val, { shouldDirty: true })
              }
              onFiscalAddressChange={(val) =>
                form.setValue("fiscalAddress", val, { shouldDirty: true })
              }
              onAllowInvoiceChange={(val) =>
                form.setValue("allowInvoice", val, { shouldDirty: true })
              }
            />
          )}

          {canEdit && (
            <div className="flex justify-end pt-3 border-t border-outline-variant/50">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={updateMutation.isPending}
                icon="save"
              >
                Guardar configuración
              </Button>
            </div>
          )}
        </form>
      </section>

      <Dialog
        open={confirmPauseOpen}
        onClose={() => {
          if (!statusMutation.isPending) setConfirmPauseOpen(false);
        }}
        title="Pausar restaurante"
        description="Confirma si deseas desactivar temporalmente los pedidos en la tienda en línea."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => setConfirmPauseOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={statusMutation.isPending}
              onClick={() => statusMutation.mutate(false)}
            >
              Pausar ahora
            </Button>
          </>
        }
      >
        <p className="text-sm text-on-surface leading-relaxed">
          Mientras el restaurante esté pausado, los comensales verán el aviso de
          cierre temporal en{" "}
          <strong>{buildStoreDisplayUrl(activeTenant.slug)}</strong> y no podrán
          realizar nuevos pagos.
        </p>
      </Dialog>

      <ShareStoreDialog
        open={shareDialogOpen}
        onClose={() => setShareDialogOpen(false)}
        storeName={activeTenant.name}
        storeSlug={activeTenant.slug}
      />
    </div>
  );
}
