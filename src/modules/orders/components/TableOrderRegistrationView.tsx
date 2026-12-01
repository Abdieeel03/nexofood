"use client";

import React, { useId, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN } from "@/lib/format";
import { filterIntegerInput, validatePeruRuc } from "@/lib/input-filters";
import { useStorefrontMenuQuery } from "@/modules/store/queries/use-storefront-catalog-queries";
import type { StorefrontProductResponse } from "@/schemas/catalog.schema";
import type {
  BillingType,
  OrderResponse,
  TableOrderCreateRequest,
  TableOrderPaymentMethod,
} from "@/schemas/order.schema";
import { useCreateTableOrderMutation } from "../mutations/use-order-mutations";

export interface TableOrderRegistrationViewProps {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}

interface CartLine {
  product: StorefrontProductResponse;
  quantity: number;
  notes: string;
}

const QUICK_TABLES = [
  "Mesa 1",
  "Mesa 2",
  "Mesa 3",
  "Mesa 4",
  "Mesa 5",
  "Mesa 6",
  "Mesa 7",
  "Mesa 8",
];

const PAYMENT_METHODS: Array<{
  value: TableOrderPaymentMethod;
  label: string;
  icon: string;
}> = [
  { value: "EFECTIVO", label: "Efectivo", icon: "payments" },
  { value: "YAPE_PLIN", label: "Yape / Plin", icon: "qr_code_2" },
  { value: "TARJETA", label: "Tarjeta POS", icon: "credit_card" },
  { value: "SALON", label: "Cobro en salón", icon: "point_of_sale" },
];

export function TableOrderRegistrationView({
  tenantId,
  tenantSlug,
  tenantName,
}: TableOrderRegistrationViewProps) {
  const menuQuery = useStorefrontMenuQuery(tenantSlug);
  const createMutation = useCreateTableOrderMutation(tenantId);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [tableNumber, setTableNumber] = useState("");
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [paymentMethod, setPaymentMethod] =
    useState<TableOrderPaymentMethod>("EFECTIVO");
  const [orderNotes, setOrderNotes] = useState("");
  const [billingOption, setBillingOption] = useState<"NONE" | BillingType>(
    "NONE"
  );
  const [dni, setDni] = useState("");
  const [customerBillingName, setCustomerBillingName] = useState("");
  const [ruc, setRuc] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [fiscalAddress, setFiscalAddress] = useState("");

  const [formError, setFormError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderResponse | null>(null);

  const searchId = useId();
  const tableInputId = useId();
  const notesInputId = useId();
  const dniInputId = useId();
  const rucInputId = useId();

  const menu = menuQuery.data;

  const categories = useMemo(() => {
    if (!menu) return [];
    const list = menu.categories.map((c) => ({
      id: c.id,
      name: c.name,
      products: c.products,
    }));
    if (menu.uncategorizedProducts.length > 0) {
      list.push({
        id: "UNCATEGORIZED",
        name: "Otros",
        products: menu.uncategorizedProducts,
      });
    }
    return list;
  }, [menu]);

  const allProducts = useMemo(() => {
    const items: StorefrontProductResponse[] = [];
    for (const cat of categories) {
      for (const product of cat.products) {
        if (product.isAvailable) {
          items.push(product);
        }
      }
    }
    return items;
  }, [categories]);

  const visibleProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allProducts.filter((product) => {
      if (selectedCategoryId === "UNCATEGORIZED") {
        if (product.categoryId !== null) return false;
      } else if (
        selectedCategoryId !== "ALL" &&
        product.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        (product.description ?? "").toLowerCase().includes(q) ||
        (product.categoryName ?? "").toLowerCase().includes(q)
      );
    });
  }, [allProducts, selectedCategoryId, searchTerm]);

  const cartLines = useMemo(() => Object.values(cart), [cart]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let taxTotal = 0;
    let total = 0;
    let totalUnits = 0;

    for (const line of cartLines) {
      subtotal += line.product.baseUnitPrice * line.quantity;
      taxTotal += line.product.taxAmount * line.quantity;
      total += line.product.finalPrice * line.quantity;
      totalUnits += line.quantity;
    }
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      taxTotal: Math.round(taxTotal * 100) / 100,
      total: Math.round(total * 100) / 100,
      totalUnits,
    };
  }, [cartLines]);

  const addProductToCart = (product: StorefrontProductResponse) => {
    setFormError(null);
    setCart((prev) => {
      const existing = prev[product.id];
      const nextQty = (existing?.quantity ?? 0) + 1;
      if (product.stock > 0 && nextQty > product.stock) {
        return prev;
      }
      if (product.stock <= 0) {
        return prev;
      }
      return {
        ...prev,
        [product.id]: {
          product,
          quantity: nextQty,
          notes: existing?.notes ?? "",
        },
      };
    });
  };

  const updateLineQuantity = (productId: string, delta: number) => {
    setFormError(null);
    setCart((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      if (nextQty > existing.product.stock) {
        return prev;
      }
      return {
        ...prev,
        [productId]: {
          ...existing,
          quantity: nextQty,
        },
      };
    });
  };

  const updateLineNotes = (productId: string, notes: string) => {
    setCart((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      return {
        ...prev,
        [productId]: {
          ...existing,
          notes,
        },
      };
    });
  };

  const removeLine = (productId: string) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setCreatedOrder(null);

    const trimmedTable = tableNumber.trim();
    if (!trimmedTable) {
      setFormError("Ingresa o selecciona el número de mesa para registrar el pedido.");
      return;
    }

    if (cartLines.length === 0) {
      setFormError("Agrega al menos un producto de la carta a la comanda.");
      return;
    }

    if (billingOption === "BOLETA" && !/^\d{8}$/.test(dni.trim())) {
      setFormError("Para emitir Boleta debes ingresar un DNI válido de 8 dígitos.");
      return;
    }

    if (billingOption === "FACTURA") {
      const cleanRuc = ruc.trim();
      if (!/^(10|20)\d{9}$/.test(cleanRuc) || !validatePeruRuc(cleanRuc).isValid) {
        setFormError(
          "Para emitir Factura debes ingresar un RUC válido de 11 dígitos que empiece en 10 o 20."
        );
        return;
      }
    }

    const payload: TableOrderCreateRequest = {
      tableNumber: trimmedTable,
      paymentMethod,
      notes: orderNotes.trim() ? orderNotes.trim() : undefined,
      billingType: billingOption === "NONE" ? undefined : billingOption,
      dni: billingOption === "BOLETA" ? dni.trim() : undefined,
      customerBillingName:
        billingOption === "BOLETA" && customerBillingName.trim()
          ? customerBillingName.trim()
          : undefined,
      ruc: billingOption === "FACTURA" ? ruc.trim() : undefined,
      businessName:
        billingOption === "FACTURA" && businessName.trim()
          ? businessName.trim()
          : undefined,
      fiscalAddress:
        billingOption === "FACTURA" && fiscalAddress.trim()
          ? fiscalAddress.trim()
          : undefined,
      items: cartLines.map((line) => ({
        productId: line.product.id,
        quantity: line.quantity,
        notes: line.notes.trim() ? line.notes.trim() : undefined,
      })),
    };

    createMutation.mutate(payload, {
      onSuccess: (order) => {
        setCreatedOrder(order);
        setCart({});
        setTableNumber("");
        setOrderNotes("");
        setBillingOption("NONE");
        setDni("");
        setCustomerBillingName("");
        setRuc("");
        setBusinessName("");
        setFiscalAddress("");
      },
      onError: (err) => {
        setFormError(getApiErrorMessage(err));
      },
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-on-surface">
            Registrar Pedido para Mesa
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Toma de comanda en salón para <strong>{tenantName}</strong>. El pedido
            ingresará como <strong>Pendiente</strong> directo a cocina.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-card text-xs font-bold text-on-surface hover:bg-surface-container-low hover:text-primary transition-colors"
          >
            <Icon name="receipt_long" size={16} />
            <span>Ver pedidos en salón y para llevar</span>
          </Link>
        </div>
      </header>

      {createdOrder && (
        <Alert
          variant="success"
          title={`Pedido ${createdOrder.orderNumber} registrado`}
          onDismiss={() => setCreatedOrder(null)}
          action={
            <Link
              href="/orders"
              className="inline-flex items-center gap-1 text-xs font-bold underline"
            >
              Ir a Pedidos
            </Link>
          }
        >
          Comanda enviada para{" "}
          <strong>{createdOrder.tableNumber || "Salón"}</strong> por{" "}
          <strong>{formatCurrencyPEN(createdOrder.total)}</strong>. Estado
          actual: <strong>Pendiente</strong>.
        </Alert>
      )}

      {menuQuery.isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
          <div className="lg:col-span-7 h-96 rounded-2xl bg-surface-container" />
          <div className="lg:col-span-5 h-96 rounded-2xl bg-surface-container" />
        </div>
      ) : menuQuery.isError ? (
        <Alert
          variant="danger"
          title="No se pudo cargar la carta del restaurante"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => menuQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        >
          {getApiErrorMessage(menuQuery.error)}
        </Alert>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Izquierda: Catálogo / Carta */}
          <section
            aria-label="Carta de productos"
            className="lg:col-span-7 space-y-4 rounded-2xl border border-outline-variant/70 bg-surface-card p-4 sm:p-5 shadow-level-1"
          >
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Icon
                  name="search"
                  size={18}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline"
                />
                <input
                  id={searchId}
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar plato, bebida o categoría..."
                  className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-low pl-10 pr-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon="refresh"
                onClick={() => menuQuery.refetch()}
                isLoading={menuQuery.isFetching}
              >
                Actualizar carta
              </Button>
            </div>

            {categories.length > 0 && (
              <div
                role="tablist"
                aria-label="Filtrar por categoría"
                className="flex flex-wrap gap-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedCategoryId === "ALL"}
                  onClick={() => setSelectedCategoryId("ALL")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    selectedCategoryId === "ALL"
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface-container-low text-on-surface border-outline-variant hover:border-primary"
                  }`}
                >
                  Todos ({allProducts.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedCategoryId === cat.id}
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      selectedCategoryId === cat.id
                        ? "bg-primary text-on-primary border-primary"
                        : "bg-surface-container-low text-on-surface border-outline-variant hover:border-primary"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}

            {visibleProducts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-outline-variant/80 p-10 text-center space-y-2">
                <Icon
                  name="restaurant_menu"
                  size={32}
                  className="text-outline mx-auto"
                />
                <p className="text-sm font-bold text-on-surface">
                  No se encontraron productos disponibles
                </p>
                <p className="text-xs text-on-surface-variant">
                  Prueba limpiando el buscador o seleccionando otra categoría.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleProducts.map((product) => {
                  const inCartQty = cart[product.id]?.quantity ?? 0;
                  const outOfStock = product.stock <= 0;
                  const maxReached =
                    product.stock > 0 && inCartQty >= product.stock;

                  return (
                    <article
                      key={product.id}
                      className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                        inCartQty > 0
                          ? "border-primary/70 bg-mint-subtle/20"
                          : "border-outline-variant/60 bg-surface-container-low/40"
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {product.imageUrl ? (
                          <Image
                            src={product.imageUrl}
                            alt={product.name}
                            width={56}
                            height={56}
                            unoptimized
                            className="h-14 w-14 rounded-xl object-cover border border-outline-variant/50 shrink-0"
                          />
                        ) : (
                          <div className="h-14 w-14 rounded-xl bg-surface-container flex items-center justify-center text-outline shrink-0">
                            <Icon name="lunch_dining" size={22} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h2 className="text-sm font-extrabold text-on-surface leading-snug line-clamp-2">
                            {product.name}
                          </h2>
                          {product.categoryName && (
                            <p className="text-[11px] font-semibold text-on-surface-variant truncate">
                              {product.categoryName}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-primary tabular-nums">
                              {formatCurrencyPEN(product.finalPrice)}
                            </span>
                            {product.activePromotionName && (
                              <Badge variant="warning" size="sm">
                                {product.activePromotionName}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/40">
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            outOfStock
                              ? "text-error"
                              : product.stock <= 5
                                ? "text-[#92400e]"
                                : "text-on-surface-variant"
                          }`}
                        >
                          {outOfStock
                            ? "Sin stock"
                            : `Stock: ${product.stock}`}
                        </span>

                        {inCartQty > 0 ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Quitar uno de ${product.name}`}
                              onClick={() => updateLineQuantity(product.id, -1)}
                              className="h-8 w-8 rounded-lg border border-outline-variant bg-surface-card text-on-surface hover:bg-surface-container flex items-center justify-center cursor-pointer"
                            >
                              <Icon name="remove" size={16} />
                            </button>
                            <span className="min-w-6 text-center text-xs font-extrabold tabular-nums">
                              {inCartQty}
                            </span>
                            <button
                              type="button"
                              disabled={maxReached}
                              aria-label={`Agregar uno más de ${product.name}`}
                              onClick={() => addProductToCart(product)}
                              className="h-8 w-8 rounded-lg bg-primary text-on-primary hover:bg-on-primary-fixed-variant disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            >
                              <Icon name="add" size={16} />
                            </button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={outOfStock}
                            icon="add"
                            iconPosition="left"
                            onClick={() => addProductToCart(product)}
                          >
                            Agregar
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Derecha: Comanda de Mesa */}
          <section
            aria-label="Resumen de comanda para mesa"
            className="lg:col-span-5 rounded-2xl border border-outline-variant/70 bg-surface-card p-4 sm:p-5 shadow-level-1 space-y-4 lg:sticky lg:top-6"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-outline-variant/50">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon name="table_restaurant" size={20} />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-on-surface">
                    Comanda de Mesa
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Consumo en salón · {totals.totalUnits} unidad(es)
                  </p>
                </div>
              </div>
              {cartLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart({})}
                  className="text-xs font-bold text-error hover:underline cursor-pointer"
                >
                  Vaciar
                </button>
              )}
            </div>

            {formError && (
              <Alert
                variant="danger"
                title="Revisa los datos del pedido"
                onDismiss={() => setFormError(null)}
              >
                {formError}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Número de mesa */}
              <div className="space-y-2">
                <label
                  htmlFor={tableInputId}
                  className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block"
                >
                  Número o nombre de mesa <span aria-hidden="true">*</span>
                </label>
                <input
                  id={tableInputId}
                  type="text"
                  maxLength={30}
                  required
                  value={tableNumber}
                  onChange={(e) => {
                    setFormError(null);
                    setTableNumber(e.target.value);
                  }}
                  placeholder="Ej. Mesa 4, Terraza 2, Barra 1"
                  className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3.5 text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_TABLES.map((label) => {
                    const active = tableNumber === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setTableNumber(label);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface-container-low text-on-surface-variant border-outline-variant hover:border-primary hover:text-primary"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ítems seleccionados */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Productos en comanda
                </p>

                {cartLines.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-outline-variant/80 p-5 text-center text-xs text-on-surface-variant">
                    Selecciona platos o bebidas de la carta para armar el pedido
                    de la mesa.
                  </div>
                ) : (
                  <ul className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {cartLines.map((line) => (
                      <li
                        key={line.product.id}
                        className="rounded-xl border border-outline-variant/60 bg-surface-container-low/50 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-on-surface truncate">
                              {line.product.name}
                            </p>
                            <p className="text-[11px] text-on-surface-variant tabular-nums">
                              {formatCurrencyPEN(line.product.finalPrice)} c/u
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label={`Disminuir ${line.product.name}`}
                              onClick={() =>
                                updateLineQuantity(line.product.id, -1)
                              }
                              className="h-7 w-7 rounded-lg border border-outline-variant bg-surface-card flex items-center justify-center cursor-pointer"
                            >
                              <Icon name="remove" size={14} />
                            </button>
                            <span className="min-w-5 text-center text-xs font-extrabold tabular-nums">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={line.quantity >= line.product.stock}
                              aria-label={`Aumentar ${line.product.name}`}
                              onClick={() =>
                                updateLineQuantity(line.product.id, 1)
                              }
                              className="h-7 w-7 rounded-lg border border-outline-variant bg-surface-card disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            >
                              <Icon name="add" size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${line.product.name}`}
                              onClick={() => removeLine(line.product.id)}
                              className="h-7 w-7 rounded-lg text-error hover:bg-error-container/50 flex items-center justify-center cursor-pointer"
                            >
                              <Icon name="delete" size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            maxLength={500}
                            value={line.notes}
                            onChange={(e) =>
                              updateLineNotes(line.product.id, e.target.value)
                            }
                            placeholder="Nota de cocina (ej. sin cebolla)"
                            className="h-8 flex-1 rounded-lg border border-outline-variant/70 bg-surface-card px-2.5 text-xs text-on-surface"
                          />
                          <span className="text-xs font-extrabold text-on-surface tabular-nums shrink-0">
                            {formatCurrencyPEN(
                              line.product.finalPrice * line.quantity
                            )}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Notas generales */}
              <div className="space-y-1.5">
                <label
                  htmlFor={notesInputId}
                  className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block"
                >
                  Observaciones para cocina (opcional)
                </label>
                <textarea
                  id={notesInputId}
                  rows={2}
                  maxLength={1000}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ej. Servir entradas junto con bebidas..."
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              {/* Método de pago en salón */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Modalidad de pago en local
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = paymentMethod === pm.value;
                    return (
                      <button
                        key={pm.value}
                        type="button"
                        onClick={() => setPaymentMethod(pm.value)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-primary bg-mint-subtle/50 text-primary"
                            : "border-outline-variant bg-surface-container-low/50 text-on-surface hover:border-primary/60"
                        }`}
                      >
                        <Icon name={pm.icon} size={16} />
                        <span className="truncate">{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Comprobante opcional si el restaurante emite boleta/factura */}
              {menu?.billingEnabled && (
                <div className="space-y-2.5 rounded-xl border border-outline-variant/60 bg-surface-container-low/40 p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Comprobante
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBillingOption("NONE")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        billingOption === "NONE"
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-surface-card border-outline-variant text-on-surface"
                      }`}
                    >
                      Nota de pedido
                    </button>
                    {menu.allowsReceipt && (
                      <button
                        type="button"
                        onClick={() => setBillingOption("BOLETA")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          billingOption === "BOLETA"
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface-card border-outline-variant text-on-surface"
                        }`}
                      >
                        Boleta (DNI)
                      </button>
                    )}
                    {menu.allowsInvoice && (
                      <button
                        type="button"
                        onClick={() => setBillingOption("FACTURA")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          billingOption === "FACTURA"
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface-card border-outline-variant text-on-surface"
                        }`}
                      >
                        Factura (RUC)
                      </button>
                    )}
                  </div>

                  {billingOption === "BOLETA" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        id={dniInputId}
                        type="text"
                        inputMode="numeric"
                        maxLength={8}
                        value={dni}
                        onChange={(e) =>
                          setDni(filterIntegerInput(e.target.value, { maxLength: 8 }))
                        }
                        placeholder="DNI (8 dígitos)"
                        className="h-9 rounded-lg border border-outline-variant bg-surface-card px-2.5 text-xs text-on-surface"
                      />
                      <input
                        type="text"
                        maxLength={255}
                        value={customerBillingName}
                        onChange={(e) => setCustomerBillingName(e.target.value)}
                        placeholder="Nombre cliente (opcional)"
                        className="h-9 rounded-lg border border-outline-variant bg-surface-card px-2.5 text-xs text-on-surface"
                      />
                    </div>
                  )}

                  {billingOption === "FACTURA" && (
                    <div className="space-y-2">
                      <input
                        id={rucInputId}
                        type="text"
                        inputMode="numeric"
                        maxLength={11}
                        value={ruc}
                        onChange={(e) =>
                          setRuc(filterIntegerInput(e.target.value, { maxLength: 11 }))
                        }
                        placeholder="RUC (11 dígitos)"
                        className="h-9 w-full rounded-lg border border-outline-variant bg-surface-card px-2.5 text-xs text-on-surface"
                      />
                      <input
                        type="text"
                        maxLength={255}
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="Razón social (opcional)"
                        className="h-9 w-full rounded-lg border border-outline-variant bg-surface-card px-2.5 text-xs text-on-surface"
                      />
                      <input
                        type="text"
                        maxLength={255}
                        value={fiscalAddress}
                        onChange={(e) => setFiscalAddress(e.target.value)}
                        placeholder="Dirección fiscal (opcional)"
                        className="h-9 w-full rounded-lg border border-outline-variant bg-surface-card px-2.5 text-xs text-on-surface"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Totales */}
              <div className="rounded-xl border border-outline-variant/70 bg-surface-container-low/60 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-on-surface-variant">
                  <span>Subtotal</span>
                  <span className="font-semibold text-on-surface tabular-nums">
                    {formatCurrencyPEN(totals.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span>Impuestos</span>
                  <span className="font-semibold text-on-surface tabular-nums">
                    {formatCurrencyPEN(totals.taxTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span>Envío</span>
                  <span className="font-semibold text-on-surface tabular-nums">
                    {formatCurrencyPEN(0)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-outline-variant/60 text-sm font-extrabold text-on-surface">
                  <span>Total</span>
                  <span className="text-primary tabular-nums">
                    {formatCurrencyPEN(totals.total)}
                  </span>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                icon="table_restaurant"
                iconPosition="left"
                isLoading={createMutation.isPending}
                disabled={cartLines.length === 0 || !tableNumber.trim()}
              >
                Registrar pedido en mesa
              </Button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
