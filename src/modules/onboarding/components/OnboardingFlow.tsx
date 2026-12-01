"use client";

import React, {
  useCallback,
  useId,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { MapPicker } from "@/components/ui/MapPicker";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { TenantFiscalSection } from "@/modules/billing/components/TenantFiscalSection";
import { useAddressGeocode } from "@/hooks/use-address-geocode";
import {
  apiClient,
  getApiErrorMessage,
  isApiError,
} from "@/lib/api-client";
import {
  filterDecimalInput,
  filterSlugInput,
  handleNumericKeyDown,
  withInputFilter,
} from "@/lib/input-filters";
import {
  formatCurrencyPEN,
  formatDate,
  slugify,
  toApiLocalTime,
} from "@/lib/format";
import {
  SUBSCRIPTION_STATUS_META,
  TENANT_STAFF_ROLE_META,
} from "@/lib/order-state-machine";
import { getDefaultRoleHomePath } from "@/lib/permissions";
import { scrollToFeedbackTop } from "@/lib/scroll-to-top";
import { buildStoreDisplayUrl } from "@/lib/store-url";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { PendingInvitationsBanner } from "@/modules/notifications";
import {
  SubscriptionCardFormModal,
  useSubscriptionPaymentConfig,
} from "@/modules/subscription";
import { cleanPayload } from "@/schemas/common.schema";
import {
  subscriptionCheckoutResponseSchema,
  subscriptionPlanResponseSchema,
  subscriptionResponseSchema,
  type SubscriptionCheckoutResponse,
  type SubscriptionPlanResponse,
  type SubscriptionResponse,
} from "@/schemas/subscription.schema";
import {
  tenantCreateRequestSchema,
  tenantResponseSchema,
  type TenantCreateRequest,
  type TenantResponse,
} from "@/schemas/tenant.schema";

const inputClass =
  "w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low/50 px-3.5 py-2.5 text-on-surface placeholder:text-on-surface-variant/70 transition-colors focus:border-primary focus:bg-surface-card focus:outline-none aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-container/20";

const optionalNumberTransform = (value: unknown) => {
  if (value === "" || value === null || value === undefined) return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

const subscribeEmpty = () => () => {};

function useHasCreateParam(): boolean {
  return useSyncExternalStore(
    subscribeEmpty,
    () => new URLSearchParams(window.location.search).get("create") === "1",
    () => false
  );
}

export function OnboardingFlow() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const baseId = useId();
  const hasCreateParam = useHasCreateParam();
  const {
    user,
    activeTenant,
    refreshUser,
    refreshTenant,
    setActiveTenant,
    switchTenant,
  } = useSessionTenant();

  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [cardModalState, setCardModalState] = useState<{
    plan: SubscriptionPlanResponse;
    mode: "checkout" | "trial";
  } | null>(null);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [step1Info, setStep1Info] = useState<string | null>(null);
  const [step2Success, setStep2Success] = useState<string | null>(null);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [showCreateStore, setShowCreateStore] = useState<boolean | null>(null);
  const [switchingTenantId, setSwitchingTenantId] = useState<string | null>(
    null
  );
  const [switchError, setSwitchError] = useState<string | null>(null);

  const alreadyOwnsTenant =
    activeTenant?.ownerId === user.id ||
    user.staffMemberships.some((m) => m.staffRole === "OWNER");

  const paymentConfig = useSubscriptionPaymentConfig(!alreadyOwnsTenant);

  const subscriptionQuery = useQuery({
    queryKey: ["subscriptions", "me"],
    queryFn: async () => {
      try {
        return await apiClient.get<SubscriptionResponse>("/subscriptions/me", {
          schema: subscriptionResponseSchema,
        });
      } catch (err) {
        if (isApiError(err) && err.status === 404) {
          return null;
        }
        throw err;
      }
    },
    enabled: !alreadyOwnsTenant,
    retry: false,
  });

  const plansQuery = useQuery({
    queryKey: ["plans", "public"],
    queryFn: () =>
      apiClient.get<SubscriptionPlanResponse[]>("/plans", {
        schema: z.array(subscriptionPlanResponseSchema),
      }),
    enabled: !alreadyOwnsTenant,
  });

  const plans = plansQuery.data ?? [];
  const effectiveSelectedPlanId =
    selectedPlanId || plans[0]?.id || subscriptionQuery.data?.plan.id || "";
  const selectedPlan =
    plans.find((plan) => plan.id === effectiveSelectedPlanId) ?? null;

  const handleTrialSuccess = useCallback(
    (sub: SubscriptionResponse) => {
      setCardModalState(null);
      setStep1Error(null);
      setStep1Info(null);
      setStep2Success(
        `¡Prueba gratuita de ${sub.plan.trialDays} días del plan ${sub.plan.name} activada! No se realizó ningún cobro hoy (próximo cobro el ${formatDate(sub.endDate)} si no cancelas antes). Ahora registra los datos de tu restaurante.`
      );
      queryClient.setQueryData(["subscriptions", "me"], sub);
      scrollToFeedbackTop();
    },
    [queryClient]
  );

  const handleCheckoutCompleted = useCallback(
    async (
      checkout: SubscriptionCheckoutResponse,
      plan?: SubscriptionPlanResponse | null
    ) => {
      const isActivated =
        checkout.status === "ACTIVE" ||
        checkout.mpPreapprovalStatus?.toLowerCase() === "authorized";

      if (isActivated || !checkout.initPoint) {
        let refreshedSub: SubscriptionResponse | null = null;
        try {
          await queryClient.invalidateQueries({
            queryKey: ["subscriptions", "me"],
            refetchType: "none",
          });
          refreshedSub = await queryClient.fetchQuery({
            queryKey: ["subscriptions", "me"],
            staleTime: 0,
            queryFn: () =>
              apiClient.get<SubscriptionResponse>("/subscriptions/me", {
                schema: subscriptionResponseSchema,
              }),
          });
        } catch {
          refreshedSub = null;
        }

        if (
          isActivated &&
          plan &&
          (!refreshedSub ||
            (refreshedSub.status !== "ACTIVE" &&
              refreshedSub.status !== "TRIAL"))
        ) {
          const nowIso = new Date().toISOString();
          const endIso = new Date(
            Date.now() + plan.billingCycleDays * 24 * 60 * 60 * 1000
          ).toISOString();
          refreshedSub = {
            id: checkout.subscriptionId,
            plan,
            userId: user.id,
            status: "ACTIVE",
            startDate: refreshedSub?.startDate ?? nowIso,
            endDate: refreshedSub?.endDate ?? endIso,
            mpPreapprovalId:
              checkout.mpPreapprovalId ?? refreshedSub?.mpPreapprovalId ?? null,
            mpPreapprovalStatus:
              checkout.mpPreapprovalStatus ??
              refreshedSub?.mpPreapprovalStatus ??
              "authorized",
            cancelAtPeriodEnd: false,
            createdAt: refreshedSub?.createdAt ?? nowIso,
            updatedAt: nowIso,
          };
          queryClient.setQueryData(["subscriptions", "me"], refreshedSub);
        }

        setCardModalState(null);
        setStep1Error(null);

        const resolvedPlanName =
          refreshedSub?.plan.name || plan?.name || "tu plan";

        if (
          isActivated ||
          refreshedSub?.status === "ACTIVE" ||
          refreshedSub?.status === "TRIAL"
        ) {
          setStep1Info(null);
          setStep2Success(
            `¡Suscripción al plan ${resolvedPlanName} activada con éxito! Ya puedes registrar los datos de tu restaurante.`
          );
        } else {
          setStep1Info(
            `Tu solicitud para el plan ${resolvedPlanName} fue registrada y está pendiente de confirmación en Mercado Pago. Pulsa "Sincronizar estado" en unos segundos.`
          );
        }
        scrollToFeedbackTop();
        return;
      }

      window.location.href = checkout.initPoint;
    },
    [queryClient, user.id]
  );

  const startCheckoutMutation = useMutation({
    mutationFn: (payload: { planId: string; payerEmail?: string }) =>
      apiClient.post<SubscriptionCheckoutResponse>(
        "/subscriptions/checkout",
        cleanPayload({
          planId: payload.planId,
          payerEmail: payload.payerEmail,
        }),
        { schema: subscriptionCheckoutResponseSchema }
      ),
    onSuccess: async (checkout, variables) => {
      const targetPlan =
        plans.find((plan) => plan.id === variables.planId) ?? selectedPlan;
      await handleCheckoutCompleted(checkout, targetPlan);
    },
  });

  const { mutateAsync: runRedirectCheckout } = startCheckoutMutation;

  const handleFallbackRedirect = useCallback(
    async (plan: SubscriptionPlanResponse, payerEmail?: string) => {
      await runRedirectCheckout({
        planId: plan.id,
        payerEmail,
      });
    },
    [runRedirectCheckout]
  );

  const syncSubscriptionMutation = useMutation({
    mutationFn: () =>
      apiClient.post<SubscriptionResponse>("/subscriptions/me/sync", undefined, {
        schema: subscriptionResponseSchema,
      }),
    onSuccess: (sub) => {
      setStep1Error(null);
      queryClient.setQueryData(["subscriptions", "me"], sub);
      if (sub.status !== "TRIAL" && sub.status !== "ACTIVE") {
        setStep1Info(
          `Estado actual de la suscripción: ${SUBSCRIPTION_STATUS_META[sub.status].label}. Completa la autorización en Mercado Pago para continuar.`
        );
      }
      scrollToFeedbackTop();
    },
    onError: (err) => {
      setStep1Error(
        getApiErrorMessage(err, "No se pudo sincronizar el estado con Mercado Pago.")
      );
      scrollToFeedbackTop();
    },
  });

  const tenantForm = useForm<
    z.input<typeof tenantCreateRequestSchema>,
    unknown,
    TenantCreateRequest
  >({
    resolver: zodResolver(tenantCreateRequestSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      slug: "",
      phone: "",
      address: "",
      logoUrl: "",
      bannerUrl: "",
      deliveryRadiusKm: 5,
      defaultDeliveryFee: 0,
      freeDeliveryMinSubtotal: null,
      maxDeliveryFee: null,
      latitude: null,
      longitude: null,
      openingTime: "09:00",
      closingTime: "23:00",
      deliveryEnabled: true,
      takeawayEnabled: true,
      dineInEnabled: true,
      ruc: "",
      businessName: "",
      fiscalAddress: "",
      allowInvoice: true,
    },
  });

  const watchedLat = useWatch({
    control: tenantForm.control,
    name: "latitude",
  });
  const watchedLng = useWatch({
    control: tenantForm.control,
    name: "longitude",
  });
  const watchedRadius = useWatch({
    control: tenantForm.control,
    name: "deliveryRadiusKm",
  });
  const watchedSlug = useWatch({
    control: tenantForm.control,
    name: "slug",
  });
  const watchedDeliveryEnabled = useWatch({
    control: tenantForm.control,
    name: "deliveryEnabled",
  });
  const watchedTakeawayEnabled = useWatch({
    control: tenantForm.control,
    name: "takeawayEnabled",
  });
  const watchedDineInEnabled = useWatch({
    control: tenantForm.control,
    name: "dineInEnabled",
  });
  const watchedRuc = useWatch({ control: tenantForm.control, name: "ruc" }) ?? "";
  const watchedBusinessName =
    useWatch({ control: tenantForm.control, name: "businessName" }) ?? "";
  const watchedFiscalAddress =
    useWatch({ control: tenantForm.control, name: "fiscalAddress" }) ?? "";
  const watchedAllowInvoice =
    useWatch({ control: tenantForm.control, name: "allowInvoice" }) ?? true;
  const hasAnyModalityEnabled =
    Boolean(watchedDeliveryEnabled) ||
    Boolean(watchedTakeawayEnabled) ||
    Boolean(watchedDineInEnabled);

  const updateCoords = (latitude: number | null, longitude: number | null) => {
    tenantForm.setValue("latitude", latitude, {
      shouldValidate: false,
      shouldDirty: true,
    });
    tenantForm.setValue("longitude", longitude, {
      shouldValidate: false,
      shouldDirty: true,
    });
    void tenantForm.trigger(["latitude", "longitude"]);
  };

  const hasStaffMemberships = user.staffMemberships.length > 0;
  const isCreateStoreOpen = showCreateStore ?? hasCreateParam;
  const isOnboardingFlowVisible = !hasStaffMemberships || isCreateStoreOpen;
  const subscription = subscriptionQuery.data ?? null;
  const hasActiveSubscription =
    subscription?.status === "TRIAL" || subscription?.status === "ACTIVE";
  const currentStep = hasActiveSubscription ? 2 : 1;

  const watchedAddress = useWatch({
    control: tenantForm.control,
    name: "address",
  });
  const addressGeocode = useAddressGeocode({
    address: watchedAddress,
    hasInitialCoords: false,
    resetKey: "onboarding",
    enabled: isOnboardingFlowVisible && currentStep === 2,
    onResolved: ({ latitude, longitude }) => updateCoords(latitude, longitude),
    onAddressTextResolved: (displayName) => {
      tenantForm.setValue("address", displayName, {
        shouldValidate: true,
        shouldDirty: true,
      });
    },
  });

  const createTenantMutation = useMutation({
    mutationFn: (values: TenantCreateRequest) => {
      const hasBothCoords =
        typeof values.latitude === "number" &&
        Number.isFinite(values.latitude) &&
        typeof values.longitude === "number" &&
        Number.isFinite(values.longitude);

      const payload = cleanPayload({
        subscriptionId: subscriptionQuery.data?.id,
        name: values.name.trim(),
        slug: values.slug.trim(),
        logoUrl: values.logoUrl?.trim() || undefined,
        bannerUrl: values.bannerUrl?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
        address: values.address?.trim() || undefined,
        latitude: hasBothCoords ? values.latitude : undefined,
        longitude: hasBothCoords ? values.longitude : undefined,
        deliveryRadiusKm: values.deliveryRadiusKm,
        defaultDeliveryFee: values.defaultDeliveryFee,
        freeDeliveryMinSubtotal: values.freeDeliveryMinSubtotal ?? undefined,
        maxDeliveryFee: values.maxDeliveryFee ?? undefined,
        openingTime: toApiLocalTime(values.openingTime),
        closingTime: toApiLocalTime(values.closingTime),
        deliveryEnabled: values.deliveryEnabled ?? true,
        takeawayEnabled: values.takeawayEnabled ?? true,
        dineInEnabled: values.dineInEnabled ?? true,
        ruc: values.ruc?.trim() || undefined,
        businessName: values.ruc?.trim() ? values.businessName?.trim() || undefined : undefined,
        fiscalAddress: values.ruc?.trim() ? values.fiscalAddress?.trim() || undefined : undefined,
        allowInvoice: values.allowInvoice ?? true,
      });

      return apiClient.post<TenantResponse>("/tenants", payload, {
        schema: tenantResponseSchema,
      });
    },
    onSuccess: async (createdTenant) => {
      setActiveTenant(createdTenant);
      await refreshUser();
      await refreshTenant();
      scrollToFeedbackTop();
      router.push("/dashboard");
      router.refresh();
    },
    onError: (err) => {
      setStep2Error(
        getApiErrorMessage(err, "No se pudo crear el restaurante.")
      );
      scrollToFeedbackTop();
    },
  });

  if (alreadyOwnsTenant) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-outline-variant/70 bg-surface-card p-8 shadow-level-1 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-mint-subtle text-primary flex items-center justify-center">
            <Icon name="storefront" size={26} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-on-surface">
              Ya cuentas con un restaurante registrado
            </h1>
            <p className="text-sm text-on-surface-variant">
              En NexoFood cada cuenta puede ser propietaria de un único
              restaurante.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-secondary-container px-5 py-2.5 text-sm font-semibold text-on-secondary hover:bg-secondary-accent transition-colors"
          >
            <span>Ir al panel principal</span>
            <Icon name="arrow_forward" size={18} />
          </Link>
          {user.staffMemberships.length > 0 && (
            <Link
              href="/workspaces"
              className="inline-flex items-center gap-2 rounded-xl border border-outline-variant px-5 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <Icon name="store" size={18} />
              <span>Ir a mis restaurantes</span>
            </Link>
          )}
          <Link
            href="/dashboard/subscription"
            className="inline-flex items-center gap-2 rounded-xl border border-outline-variant px-5 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <span>Gestionar suscripción</span>
          </Link>
        </div>
      </div>
    );
  }

  const handleWorkInMembership = async (
    membership: (typeof user.staffMemberships)[number]
  ) => {
    setSwitchError(null);
    setSwitchingTenantId(membership.tenantId);
    try {
      await switchTenant(membership.tenantId);
      const targetPath = getDefaultRoleHomePath(
        membership.staffRole,
        user.systemRole
      );
      router.push(targetPath);
      router.refresh();
    } catch (err) {
      setSwitchError(
        getApiErrorMessage(
          err,
          "No pudimos cambiar al restaurante seleccionado."
        )
      );
      setSwitchingTenantId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
            {hasStaffMemberships && !hasCreateParam
              ? "Tu espacio de trabajo en NexoFood"
              : "Configura tu restaurante en NexoFood"}
          </h1>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            {hasStaffMemberships && !hasCreateParam
              ? "Ingresa al restaurante donde ya colaboras o inicia tu propio negocio en la plataforma."
              : "Activa tu plan y registra los datos comerciales, horario y cobertura de tu restaurante para comenzar a vender en línea."}
          </p>
        </div>

        {hasStaffMemberships && (
          <Link
            href="/workspaces"
            className="inline-flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-card px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors shrink-0"
          >
            <Icon name="store" size={18} className="text-primary" />
            <span>
              {hasCreateParam ? "Volver a mis restaurantes" : "Mis restaurantes"}
            </span>
          </Link>
        )}
      </header>

      <PendingInvitationsBanner
        onInvitationResponded={async (updated, decision) => {
          if (decision === "ACCEPT") {
            await refreshUser();
            await switchTenant(updated.tenantId);
            router.push("/dashboard");
            router.refresh();
          }
        }}
      />

      {hasStaffMemberships && !hasCreateParam && (
        <div className="space-y-6">
          {/* Section A: Restaurantes donde tienes un rol asignado */}
          <section className="rounded-2xl border border-outline-variant/70 bg-surface-card p-6 shadow-level-1 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-mint-subtle text-primary flex items-center justify-center shrink-0">
                <Icon name="work" size={22} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-on-surface">
                  Restaurantes donde tienes un rol asignado
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Accede directamente al panel operativo del local donde
                  colaboras.
                </p>
              </div>
            </div>

            {switchError && (
              <Alert
                variant="danger"
                autoScroll
                onDismiss={() => setSwitchError(null)}
              >
                {switchError}
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {user.staffMemberships.map((membership) => {
                const roleMeta = TENANT_STAFF_ROLE_META[membership.staffRole];
                const isSwitching = switchingTenantId === membership.tenantId;
                return (
                  <div
                    key={membership.tenantId}
                    className="rounded-xl border border-outline-variant/80 bg-surface-container-low/50 p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-on-surface truncate">
                          {membership.tenantName}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate">
                          {buildStoreDisplayUrl(membership.tenantSlug)}
                        </p>
                      </div>
                      <Badge variant={roleMeta.variant} size="sm">
                        {roleMeta.label}
                      </Badge>
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      fullWidth
                      icon="arrow_forward"
                      iconPosition="right"
                      isLoading={isSwitching}
                      disabled={switchingTenantId !== null && !isSwitching}
                      onClick={() => void handleWorkInMembership(membership)}
                    >
                      Trabajar en este restaurante
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section B: Crear mi propio restaurante */}
          <section className="rounded-2xl border border-outline-variant/70 bg-surface-card p-6 shadow-level-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary flex items-center justify-center shrink-0">
                  <Icon name="storefront" size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-on-surface">
                    Crear mi propio restaurante
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    ¿Deseas emprender con tu propia marca? Activa un plan y
                    lanza tu tienda online independiente.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant={isCreateStoreOpen ? "outline" : "secondary"}
                size="md"
                icon={isCreateStoreOpen ? "expand_less" : "add_business"}
                iconPosition="left"
                aria-expanded={isCreateStoreOpen}
                onClick={() => setShowCreateStore(!isCreateStoreOpen)}
              >
                {isCreateStoreOpen
                  ? "Ocultar formulario"
                  : "Quiero abrir mi propia tienda"}
              </Button>
            </div>
          </section>
        </div>
      )}

      {isOnboardingFlowVisible && (
        <div className="space-y-6">
          {/* Progress Stepper */}
      <nav aria-label="Progreso de activación">
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <li
            aria-current={currentStep === 1 ? "step" : undefined}
            className={`rounded-2xl border p-4 flex items-center gap-3 ${
              currentStep === 1
                ? "border-primary bg-surface-card shadow-level-1"
                : "border-primary-fixed-dim bg-mint-subtle/70"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                currentStep > 1
                  ? "bg-primary text-on-primary"
                  : "bg-primary text-on-primary"
              }`}
            >
              {currentStep > 1 ? <Icon name="check" size={18} /> : "1"}
            </div>
            <div>
              <p className="text-sm font-bold text-on-surface">
                Plan de suscripción
              </p>
              <p className="text-xs text-on-surface-variant">
                {currentStep > 1
                  ? `Activa (${subscription?.plan.name})`
                  : "Prueba gratuita o pago con Mercado Pago"}
              </p>
            </div>
          </li>

          <li
            aria-current={currentStep === 2 ? "step" : undefined}
            className={`rounded-2xl border p-4 flex items-center gap-3 ${
              currentStep === 2
                ? "border-primary bg-surface-card shadow-level-1"
                : "border-outline-variant/70 bg-surface-card/70 opacity-80"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                currentStep === 2
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              2
            </div>
            <div>
              <p className="text-sm font-bold text-on-surface">
                Datos del restaurante
              </p>
              <p className="text-xs text-on-surface-variant">
                Nombre, enlace público, cobertura y tarifas
              </p>
            </div>
          </li>
        </ol>
      </nav>

      {/* Paso 1: Suscripción */}
      {currentStep === 1 && (
        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-6 shadow-level-1 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-on-surface">
                Elige tu plan
              </h2>
              <p className="text-sm text-on-surface-variant mt-0.5">
                {paymentConfig.cardPaymentsEnabled
                  ? "Inicia una prueba gratuita sin tarjeta o suscríbete al instante con cualquier tarjeta de crédito o débito."
                  : "Inicia una prueba gratuita sin tarjeta o autoriza el cobro recurrente con Mercado Pago."}
              </p>
            </div>
            {subscription && (
              <Badge variant={SUBSCRIPTION_STATUS_META[subscription.status].variant}>
                Estado: {SUBSCRIPTION_STATUS_META[subscription.status].label}
              </Badge>
            )}
          </div>

          {step1Error && (
            <Alert
              variant="danger"
              autoScroll
              onDismiss={() => setStep1Error(null)}
            >
              {step1Error}
            </Alert>
          )}
          {step1Info && (
            <Alert
              variant="info"
              autoScroll
              onDismiss={() => setStep1Info(null)}
            >
              {step1Info}
            </Alert>
          )}

          {subscription?.status === "PENDING" && subscription.mpPreapprovalId && (
            <Alert
              variant="info"
              title="Suscripción pendiente de autorización en Mercado Pago"
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon="sync"
                  iconPosition="left"
                  isLoading={syncSubscriptionMutation.isPending}
                  onClick={() => syncSubscriptionMutation.mutate()}
                >
                  Sincronizar estado
                </Button>
              }
            >
              Ya generaste una solicitud para el plan{" "}
              <strong>{subscription.plan.name}</strong>. Si ya autorizaste el
              pago en Mercado Pago, pulsa sincronizar para verificarlo.
            </Alert>
          )}

          {subscriptionQuery.isLoading || plansQuery.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="h-44 rounded-2xl bg-surface-container animate-pulse" />
              <div className="h-44 rounded-2xl bg-surface-container animate-pulse" />
            </div>
          ) : plansQuery.isError ? (
            <Alert variant="danger">
              {getApiErrorMessage(
                plansQuery.error,
                "No pudimos cargar los planes disponibles."
              )}
            </Alert>
          ) : plans.length === 0 ? (
            <Alert variant="warning">
              No hay planes activos disponibles en este momento. Contacta al
              administrador de la plataforma.
            </Alert>
          ) : (
            <div className="space-y-6">
              <fieldset className="space-y-3">
                <legend className="text-sm font-bold text-on-surface">
                  Planes disponibles
                </legend>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {plans.map((plan) => {
                    const checked = effectiveSelectedPlanId === plan.id;
                    return (
                      <label
                        key={plan.id}
                        htmlFor={`${baseId}-plan-${plan.id}`}
                        className={`relative rounded-2xl border p-5 cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                          checked
                            ? "border-primary bg-mint-subtle/35 shadow-level-1"
                            : "border-outline-variant bg-surface-card hover:border-outline"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-base font-extrabold text-on-surface">
                                {plan.name}
                              </span>
                              {plan.trialDays > 0 && (
                                <Badge variant="info" size="sm">
                                  {plan.trialDays} días gratis
                                </Badge>
                              )}
                            </div>
                            <span className="text-2xl font-extrabold text-primary tabular-nums mt-1 block">
                              {formatCurrencyPEN(plan.price)}
                              <span className="text-xs font-semibold text-on-surface-variant">
                                {" "}
                                / {plan.billingCycleDays} días
                              </span>
                            </span>
                          </div>
                          <input
                            id={`${baseId}-plan-${plan.id}`}
                            type="radio"
                            name="onboardingPlan"
                            value={plan.id}
                            checked={checked}
                            onChange={() => setSelectedPlanId(plan.id)}
                            className="h-5 w-5 accent-primary mt-1 cursor-pointer"
                          />
                        </div>

                        <ul className="text-xs text-on-surface-variant space-y-1.5 pt-2 border-t border-outline-variant/50">
                          <li className="flex items-center gap-2">
                            <Icon
                              name="inventory_2"
                              size={16}
                              className="text-primary"
                            />
                            <span>
                              {plan.maxProducts === null
                                ? "Catálogo con productos ilimitados"
                                : `Hasta ${plan.maxProducts} productos activos`}
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Icon
                              name="storefront"
                              size={16}
                              className="text-primary"
                            />
                            <span>
                              Tienda en línea propia, pantalla de cocina y
                              seguimiento GPS
                            </span>
                          </li>
                        </ul>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-outline-variant/50">
                {selectedPlan &&
                  selectedPlan.trialDays > 0 &&
                  (!subscriptionQuery.data ||
                    subscriptionQuery.data.status === "PENDING") && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      icon="rocket_launch"
                      iconPosition="left"
                      disabled={paymentConfig.isLoading}
                      onClick={() => {
                        setStep1Error(null);
                        setStep1Info(null);
                        if (!paymentConfig.cardPaymentsEnabled) {
                          setStep1Error(
                            "El registro de tarjeta con Mercado Pago no está habilitado en este entorno para activar el período de prueba."
                          );
                          scrollToFeedbackTop();
                          return;
                        }
                        setCardModalState({ plan: selectedPlan, mode: "trial" });
                      }}
                    >
                      Iniciar prueba gratis ({selectedPlan.trialDays} días)
                    </Button>
                  )}

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  icon="credit_card"
                  disabled={!selectedPlan || paymentConfig.isLoading}
                  isLoading={
                    !paymentConfig.cardPaymentsEnabled &&
                    startCheckoutMutation.isPending
                  }
                  onClick={() => {
                    if (!selectedPlan) return;
                    setStep1Error(null);
                    setStep1Info(null);
                    if (paymentConfig.cardPaymentsEnabled) {
                      setCardModalState({
                        plan: selectedPlan,
                        mode: "checkout",
                      });
                      return;
                    }
                    startCheckoutMutation.mutate(
                      { planId: selectedPlan.id },
                      {
                        onError: (err) => {
                          setStep1Error(
                            getApiErrorMessage(
                              err,
                              "No se pudo generar el enlace de pago en Mercado Pago."
                            )
                          );
                          scrollToFeedbackTop();
                        },
                      }
                    );
                  }}
                >
                  {paymentConfig.cardPaymentsEnabled
                    ? "Pagar con tarjeta y suscribirse"
                    : "Suscribirse con Mercado Pago"}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Paso 2: Crear Restaurante */}
      {currentStep === 2 && subscription && (
        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-6 shadow-level-1 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-outline-variant/50">
            <div>
              <h2 className="text-lg font-bold text-on-surface">
                Registra tu restaurante
              </h2>
              <p className="text-sm text-on-surface-variant mt-0.5">
                Plan activo: <strong>{subscription.plan.name}</strong> · Vigente
                hasta {formatDate(subscription.endDate)}
              </p>
            </div>
            <Badge variant={SUBSCRIPTION_STATUS_META[subscription.status].variant}>
              {SUBSCRIPTION_STATUS_META[subscription.status].label}
            </Badge>
          </div>

          {step2Success && (
            <Alert
              variant="success"
              autoScroll
              title="Suscripción activada"
              onDismiss={() => setStep2Success(null)}
            >
              {step2Success}
            </Alert>
          )}

          {step2Error && (
            <Alert
              variant="danger"
              autoScroll
              onDismiss={() => setStep2Error(null)}
            >
              {step2Error}
            </Alert>
          )}

          <form
            onSubmit={tenantForm.handleSubmit(
              (data) => {
                setStep2Error(null);
                if (
                  !data.deliveryEnabled &&
                  !data.takeawayEnabled &&
                  !data.dineInEnabled
                ) {
                  setStep2Error(
                    "Debes habilitar al menos una modalidad de atención (Delivery, Para llevar o Consumo en salón)."
                  );
                  scrollToFeedbackTop();
                  return;
                }
                createTenantMutation.mutate(data);
              },
              () => {
                setStep2Error(
                  "Revisa los campos marcados en rojo antes de crear tu restaurante."
                );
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
                Elige cómo podrán pedir tus clientes desde tu tienda online.
                Debes mantener al menos una modalidad activa.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label
                  className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                    watchedDeliveryEnabled
                      ? "border-primary bg-mint-subtle/40"
                      : "border-outline-variant bg-surface-container-low/50 hover:border-outline"
                  }`}
                >
                  <input
                    type="checkbox"
                    {...tenantForm.register("deliveryEnabled")}
                    className="mt-0.5 h-5 w-5 accent-primary cursor-pointer shrink-0"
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
                  className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                    watchedTakeawayEnabled
                      ? "border-primary bg-mint-subtle/40"
                      : "border-outline-variant bg-surface-container-low/50 hover:border-outline"
                  }`}
                >
                  <input
                    type="checkbox"
                    {...tenantForm.register("takeawayEnabled")}
                    className="mt-0.5 h-5 w-5 accent-primary cursor-pointer shrink-0"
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
                  className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                    watchedDineInEnabled
                      ? "border-primary bg-mint-subtle/40"
                      : "border-outline-variant bg-surface-container-low/50 hover:border-outline"
                  }`}
                >
                  <input
                    type="checkbox"
                    {...tenantForm.register("dineInEnabled")}
                    className="mt-0.5 h-5 w-5 accent-primary cursor-pointer shrink-0"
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
                    Selecciona al menos una modalidad de atención para continuar.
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
                  placeholder="Pizzería Nápoles"
                  aria-invalid={Boolean(tenantForm.formState.errors.name)}
                  aria-describedby={
                    tenantForm.formState.errors.name
                      ? `${baseId}-name-err`
                      : undefined
                  }
                  {...tenantForm.register("name", {
                    onChange: (e) => {
                      if (!slugEditedManually) {
                        tenantForm.setValue("slug", slugify(e.target.value), {
                          shouldValidate:
                            Boolean(tenantForm.formState.errors.slug) ||
                            tenantForm.formState.isSubmitted,
                        });
                      }
                    },
                  })}
                  className={inputClass}
                />
                {tenantForm.formState.errors.name && (
                  <p
                    id={`${baseId}-name-err`}
                    className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-error"
                  >
                    <Icon name="error" size={14} />
                    <span>{tenantForm.formState.errors.name.message}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${baseId}-slug`}
                  className="block text-sm font-semibold text-on-surface mb-1.5"
                >
                  Dirección web de tu tienda <span aria-hidden="true">*</span>
                </label>
                <input
                  id={`${baseId}-slug`}
                  type="text"
                  required
                  maxLength={100}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="pizzeria-napoles"
                  aria-invalid={Boolean(tenantForm.formState.errors.slug)}
                  aria-describedby={
                    tenantForm.formState.errors.slug
                      ? `${baseId}-slug-help ${baseId}-slug-err`
                      : `${baseId}-slug-help`
                  }
                  {...withInputFilter(
                    tenantForm.register("slug", {
                      onChange: () => {
                        setSlugEditedManually(true);
                      },
                    }),
                    filterSlugInput
                  )}
                  className={inputClass}
                />
                <p
                  id={`${baseId}-slug-help`}
                  className="mt-1 text-xs text-on-surface-variant"
                >
                  Enlace público:{" "}
                  <span className="font-semibold text-primary">
                    {buildStoreDisplayUrl(watchedSlug || "tu-restaurante")}
                  </span>
                </p>
                {tenantForm.formState.errors.slug && (
                  <p
                    id={`${baseId}-slug-err`}
                    className="mt-1 flex items-center gap-1 text-xs font-semibold text-error"
                  >
                    <Icon name="error" size={14} />
                    <span>{tenantForm.formState.errors.slug.message}</span>
                  </p>
                )}
              </div>

              <div className="md:col-span-2 md:max-w-[calc(50%-0.5rem)]">
                <Controller
                  control={tenantForm.control}
                  name="phone"
                  render={({ field, fieldState }) => (
                    <PhoneInput
                      id={`${baseId}-phone`}
                      label="Teléfono del restaurante"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                    />
                  )}
                />
              </div>

              <div className={watchedDeliveryEnabled ? "" : "opacity-60 transition-opacity"}>
                <label
                  htmlFor={`${baseId}-radius`}
                  className="block text-sm font-semibold text-on-surface mb-1.5"
                >
                  Radio máximo de entrega (km){" "}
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
                  aria-invalid={Boolean(
                    tenantForm.formState.errors.deliveryRadiusKm
                  )}
                  onKeyDown={(e) =>
                    handleNumericKeyDown(e, { allowDecimal: true })
                  }
                  {...withInputFilter(
                    tenantForm.register("deliveryRadiusKm", {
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
                {tenantForm.formState.errors.deliveryRadiusKm && (
                  <p className="mt-1 text-xs font-semibold text-error">
                    {tenantForm.formState.errors.deliveryRadiusKm.message}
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
                  aria-invalid={Boolean(
                    tenantForm.formState.errors.defaultDeliveryFee
                  )}
                  onKeyDown={(e) =>
                    handleNumericKeyDown(e, { allowDecimal: true })
                  }
                  {...withInputFilter(
                    tenantForm.register("defaultDeliveryFee", {
                      setValueAs: optionalNumberTransform,
                    }),
                    filterDecimalInput
                  )}
                  className={`${inputClass} tabular-nums`}
                />
                <p className="mt-1 text-xs text-on-surface-variant">
                  Tarifa base de envío (S/) — el recargo por kilómetro se
                  calcula automáticamente según la distancia.
                </p>
                {tenantForm.formState.errors.defaultDeliveryFee && (
                  <p className="mt-1 text-xs font-semibold text-error">
                    {tenantForm.formState.errors.defaultDeliveryFee.message}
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
                  aria-invalid={Boolean(
                    tenantForm.formState.errors.freeDeliveryMinSubtotal
                  )}
                  onKeyDown={(e) =>
                    handleNumericKeyDown(e, { allowDecimal: true })
                  }
                  {...withInputFilter(
                    tenantForm.register("freeDeliveryMinSubtotal", {
                      setValueAs: optionalNumberTransform,
                    }),
                    filterDecimalInput
                  )}
                  className={`${inputClass} tabular-nums`}
                />
                <p className="mt-1 text-xs text-on-surface-variant">
                  Si el cliente alcanza este monto, su envío a domicilio será
                  gratis.
                </p>
                {tenantForm.formState.errors.freeDeliveryMinSubtotal && (
                  <p className="mt-1 text-xs font-semibold text-error">
                    {tenantForm.formState.errors.freeDeliveryMinSubtotal.message}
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
                  aria-invalid={Boolean(
                    tenantForm.formState.errors.maxDeliveryFee
                  )}
                  onKeyDown={(e) =>
                    handleNumericKeyDown(e, { allowDecimal: true })
                  }
                  {...withInputFilter(
                    tenantForm.register("maxDeliveryFee", {
                      setValueAs: optionalNumberTransform,
                    }),
                    filterDecimalInput
                  )}
                  className={`${inputClass} tabular-nums`}
                />
                <p className="mt-1 text-xs text-on-surface-variant">
                  Tope máximo a cobrar sin importar la distancia dentro del radio.
                </p>
                {tenantForm.formState.errors.maxDeliveryFee && (
                  <p className="mt-1 text-xs font-semibold text-error">
                    {tenantForm.formState.errors.maxDeliveryFee.message}
                  </p>
                )}
              </div>

              <div>
                <Controller
                  control={tenantForm.control}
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
                      target="TENANT_LOGO"
                      previewVariant="square"
                    />
                  )}
                />
              </div>

              <div>
                <Controller
                  control={tenantForm.control}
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
                      target="TENANT_BANNER"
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
                  aria-invalid={Boolean(
                    tenantForm.formState.errors.openingTime
                  )}
                  {...tenantForm.register("openingTime")}
                  className={`${inputClass} tabular-nums`}
                />
                {tenantForm.formState.errors.openingTime && (
                  <p className="mt-1 text-xs font-semibold text-error">
                    {tenantForm.formState.errors.openingTime.message}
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
                  aria-invalid={Boolean(
                    tenantForm.formState.errors.closingTime
                  )}
                  {...tenantForm.register("closingTime")}
                  className={`${inputClass} tabular-nums`}
                />
                <p className="mt-1 text-xs text-on-surface-variant">
                  Soporta horario nocturno (ej. 18:00 a 02:00) o 24h si apertura
                  y cierre son iguales.
                </p>
                {tenantForm.formState.errors.closingTime && (
                  <p className="mt-1 text-xs font-semibold text-error">
                    {tenantForm.formState.errors.closingTime.message}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <MapPicker
                latitude={watchedLat}
                longitude={watchedLng}
                radiusKm={watchedRadius ?? 5}
                addressInputId={`${baseId}-address`}
                addressValue={watchedAddress ?? ""}
                onAddressChange={(val) =>
                  tenantForm.setValue("address", val, {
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
                addressError={tenantForm.formState.errors.address?.message}
                label="Dirección y ubicación del restaurante (para cobertura y envíos)"
                headerAction={
                  watchedLat !== null || watchedLng !== null ? (
                    <button
                      type="button"
                      onClick={() => updateCoords(null, null)}
                      className="text-xs font-semibold text-on-surface-variant hover:text-error cursor-pointer"
                    >
                      Limpiar ubicación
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
              {tenantForm.formState.errors.latitude && (
                <p className="text-xs font-semibold text-error">
                  {tenantForm.formState.errors.latitude.message}
                </p>
              )}
            </div>

            <TenantFiscalSection
              idPrefix={baseId}
              ruc={watchedRuc}
              businessName={watchedBusinessName}
              fiscalAddress={watchedFiscalAddress}
              allowInvoice={watchedAllowInvoice}
              onRucChange={(val) =>
                tenantForm.setValue("ruc", val, { shouldDirty: true })
              }
              onBusinessNameChange={(val) =>
                tenantForm.setValue("businessName", val, { shouldDirty: true })
              }
              onFiscalAddressChange={(val) =>
                tenantForm.setValue("fiscalAddress", val, { shouldDirty: true })
              }
              onAllowInvoiceChange={(val) =>
                tenantForm.setValue("allowInvoice", val, { shouldDirty: true })
              }
            />

            <div className="flex justify-end pt-3 border-t border-outline-variant/50">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={createTenantMutation.isPending}
                icon="storefront"
              >
                Crear restaurante y entrar al panel
              </Button>
            </div>
          </form>
        </div>
      )}
        </div>
      )}

      <SubscriptionCardFormModal
        open={Boolean(cardModalState)}
        plan={cardModalState?.plan ?? null}
        mode={cardModalState?.mode ?? "checkout"}
        publicKey={paymentConfig.publicKey}
        defaultEmail={user.email}
        onClose={() => setCardModalState(null)}
        onCheckoutSuccess={handleCheckoutCompleted}
        onTrialSuccess={handleTrialSuccess}
        onFallbackRedirect={handleFallbackRedirect}
        isRedirectPending={startCheckoutMutation.isPending}
      />
    </div>
  );
}
