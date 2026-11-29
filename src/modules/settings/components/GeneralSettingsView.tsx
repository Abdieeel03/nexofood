"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { MapPicker } from "@/components/ui/MapPicker";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import {
  filterDecimalInput,
  filterIntegerInput,
  handleNumericKeyDown,
  withInputFilter,
} from "@/lib/input-filters";
import {
  formatLocalTime,
  formatScheduleRange,
  toApiLocalTime,
} from "@/lib/format";
import {
  canManageSettings,
  canViewPaymentsAudit,
  getDefaultRoleHomePath,
} from "@/lib/permissions";
import { EmptyState } from "@/modules/app/components/EmptyState";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { StoreStyleSelector } from "@/modules/tutorials";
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

  const canEdit = canManageSettings(activeRole, systemRole);
  const canViewPayments = canViewPaymentsAudit(activeRole, systemRole);

  const form = useForm<TenantUpdateRequest>({
    resolver: zodResolver(tenantUpdateRequestSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      phone: "",
      address: "",
      logoUrl: "",
      bannerUrl: "",
      deliveryRadiusKm: 5,
      defaultDeliveryFee: 0,
      latitude: null,
      longitude: null,
      openingTime: "",
      closingTime: "",
      storefrontStyle: "MODERN",
      isOpen: true,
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
      latitude: activeTenant.latitude ?? null,
      longitude: activeTenant.longitude ?? null,
      openingTime: formatLocalTime(activeTenant.openingTime),
      closingTime: formatLocalTime(activeTenant.closingTime),
      storefrontStyle: activeTenant.storefrontStyle ?? "MODERN",
      isOpen: activeTenant.isOpen ?? true,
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

      const payload = cleanPayload({
        name: values.name.trim(),
        phone: values.phone?.trim() || undefined,
        address: values.address?.trim() || undefined,
        logoUrl: values.logoUrl?.trim() || undefined,
        bannerUrl: values.bannerUrl?.trim() || undefined,
        deliveryRadiusKm: values.deliveryRadiusKm,
        defaultDeliveryFee: values.defaultDeliveryFee,
        latitude: hasBothCoords ? values.latitude : undefined,
        longitude: hasBothCoords ? values.longitude : undefined,
        openingTime: toApiLocalTime(values.openingTime),
        closingTime: toApiLocalTime(values.closingTime),
        storefrontStyle:
          values.storefrontStyle ?? activeTenant.storefrontStyle ?? "MODERN",
        isOpen: values.isOpen,
      });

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
    },
    onError: (err) => {
      setFeedback({
        type: "danger",
        message: getApiErrorMessage(
          err,
          "No pudimos actualizar la configuración del restaurante."
        ),
      });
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
          ? "Restaurante activado. Ya puede recibir pedidos en el storefront."
          : "Restaurante pausado. El storefront ya no aceptará nuevos pedidos.",
      });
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
    },
  });

  const watchedLat = useWatch({ control: form.control, name: "latitude" });
  const watchedLng = useWatch({ control: form.control, name: "longitude" });
  const watchedRadius = useWatch({
    control: form.control,
    name: "deliveryRadiusKm",
  });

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
          <Link
            href={`/store/${activeTenant.slug}`}
            className="inline-flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-card px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <Icon name="storefront" size={16} />
            <span>Ver storefront</span>
          </Link>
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
        <Alert variant={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      {/* Estado Operativo y Horario */}
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-card p-6 shadow-level-1 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-on-surface">
              Estado operativo del storefront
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
                : "El storefront está activo pero actualmente cerrado por horario o cierre manual."
              : "Las compras en tu storefront están temporalmente pausadas."}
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

      {/* Estilo visual del storefront */}
      <section
        id="storefront-style"
        className="rounded-2xl border border-outline-variant/60 bg-surface-card p-6 shadow-level-1 space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-on-surface">
            Estilo visual del storefront
          </h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Elige la plantilla pública de tu carta digital. Los cambios se guardan al instante para{" "}
            <strong>/store/{activeTenant.slug}</strong>.
          </p>
        </div>

        <StoreStyleSelector
          tenantId={activeTenant.id}
          currentStyle={activeTenant.storefrontStyle}
          slug={activeTenant.slug}
          disabled={!canEdit}
          onStyleSaved={(updated) => {
            form.setValue("storefrontStyle", updated.storefrontStyle, {
              shouldDirty: false,
            });
          }}
        />
      </section>

      {/* Formulario General */}
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-card p-6 shadow-level-1">
        <form
          onSubmit={form.handleSubmit((data) => {
            if (!canEdit) return;
            setFeedback(null);
            updateMutation.mutate(data);
          })}
          noValidate
          className="space-y-5"
        >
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
                Slug público (inmutable)
              </label>
              <input
                id={`${baseId}-slug`}
                type="text"
                readOnly
                value={`/store/${activeTenant.slug}`}
                className="w-full min-h-[44px] rounded-xl border border-outline-variant/70 bg-surface-container text-on-surface-variant px-3.5 py-2.5 cursor-not-allowed"
              />
            </div>

            <div>
              <label
                htmlFor={`${baseId}-phone`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Teléfono de contacto{" "}
                <span className="font-normal text-on-surface-variant">
                  (máx. 9 dígitos)
                </span>
              </label>
              <input
                id={`${baseId}-phone`}
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={9}
                placeholder="987654321"
                disabled={!canEdit}
                onKeyDown={(e) => handleNumericKeyDown(e)}
                {...withInputFilter(form.register("phone"), (v) =>
                  filterIntegerInput(v, { maxLength: 9 })
                )}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor={`${baseId}-address`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Dirección física del local
              </label>
              <input
                id={`${baseId}-address`}
                type="text"
                autoComplete="street-address"
                maxLength={255}
                disabled={!canEdit}
                {...form.register("address")}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor={`${baseId}-radius`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Radio de cobertura (km)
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
              {form.formState.errors.deliveryRadiusKm && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.deliveryRadiusKm.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor={`${baseId}-fee`}
                className="block text-sm font-semibold text-on-surface mb-1.5"
              >
                Tarifa estándar de delivery (S/)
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
              {form.formState.errors.defaultDeliveryFee && (
                <p className="mt-1 text-xs font-semibold text-error">
                  {form.formState.errors.defaultDeliveryFee.message}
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

            <div
              id="settings-schedule-section"
              className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <div>
                <label
                  htmlFor={`${baseId}-openingTime`}
                  className="block text-sm font-semibold text-on-surface mb-1.5"
                >
                  Hora de apertura (LocalTime)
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
                  Hora de cierre (LocalTime)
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
                  StoreScheduleScheduler abre y cierra automáticamente según este
                  rango y envía avisos 15 min antes.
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
                      Restaurante abierto para recibir pedidos (isOpen)
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      Desmárcalo para cerrar temporalmente la recepción de pedidos
                      en el storefront. Nota: si tienes horario configurado y la
                      hora actual está fuera de rango, el servidor forzará{" "}
                      <code>isOpen = false</code>.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div id="settings-coverage-section" className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-on-surface">
                Ubicación del restaurante y radio de cobertura
              </p>
              {canEdit && (watchedLat !== null || watchedLng !== null) && (
                <button
                  type="button"
                  onClick={() => updateCoords(null, null)}
                  className="text-xs font-semibold text-on-surface-variant hover:text-error cursor-pointer"
                >
                  Omitir coordenadas en este guardado
                </button>
              )}
            </div>

            <MapPicker
              latitude={watchedLat}
              longitude={watchedLng}
              radiusKm={watchedRadius ?? activeTenant.deliveryRadiusKm}
              disabled={!canEdit}
              onChange={({ latitude, longitude }) =>
                updateCoords(latitude, longitude)
              }
            />
            {form.formState.errors.latitude && (
              <p className="text-xs font-semibold text-error">
                {form.formState.errors.latitude.message}
              </p>
            )}
          </div>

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
        description="Confirma si deseas desactivar temporalmente los pedidos en el storefront."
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
          <strong>/store/{activeTenant.slug}</strong> y no podrán realizar
          nuevos pagos.
        </p>
      </Dialog>
    </div>
  );
}
