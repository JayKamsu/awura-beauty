"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/features/auth/context/auth-provider";
import { clearPendingCart } from "@/lib/infrastructure/supabase/auth";

/** Article du panier tel que persisté côté client. */
export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  unitPrice: number;
  imageUrl: string;
  quantity: number;
  /** Variante couleur choisie, si le produit en propose. */
  colorKey?: string | null;
};

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  /** Ajoute au panier ; `maxQuantity` plafonne le total de la ligne (stock connu). */
  addItem: (
    item: Omit<CartItem, "quantity">,
    quantity?: number,
    maxQuantity?: number,
  ) => void;
  removeItem: (lineKey: string) => void;
  setQuantity: (lineKey: string, quantity: number) => void;
  clearCart: () => void;
  hydrated: boolean;
};

const CART_KEY = "awura-cart";
const CartContext = createContext<CartContextValue | null>(null);

/** Événement émis quand un produit entre dans le panier pour la première fois. */
export const CART_ADDED_EVENT = "awura-cart-added";

/** Produit qui vient d'être ajouté au panier. */
export type CartAddedDetail = { slug: string };

/** Identifiant unique d'une ligne panier (produit + couleur). */
export function cartLineKey(
  item: Pick<CartItem, "productId" | "colorKey">,
): string {
  return item.colorKey ? `${item.productId}:${item.colorKey}` : item.productId;
}

/** Garde seulement les lignes de panier bien formées (données venues du compte ou du stockage). */
function sanitizeCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is CartItem =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as CartItem).productId === "string" &&
        typeof (entry as CartItem).slug === "string" &&
        Number((entry as CartItem).quantity) > 0,
    )
    .map((entry) => ({
      productId: entry.productId,
      slug: entry.slug,
      name: String(entry.name ?? ""),
      unitPrice: Number(entry.unitPrice) || 0,
      imageUrl: String(entry.imageUrl ?? ""),
      quantity: Math.min(20, Math.floor(Number(entry.quantity))),
      colorKey: entry.colorKey ?? null,
    }));
}

/** Fournit le panier à l'arbre React et le synchronise avec le localStorage du navigateur. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_KEY);
      if (raw) {
        setItems(sanitizeCartItems(JSON.parse(raw)));
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(CART_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  // Panier mis de côté à l'inscription : on le fusionne à la première connexion,
  // même si le lien de confirmation a été ouvert dans un autre navigateur.
  const { user } = useAuth();
  const restoredFor = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated || !user || restoredFor.current === user.id) return;
    const pending = sanitizeCartItems(user.user_metadata?.pending_cart);
    if (!pending.length) return;
    restoredFor.current = user.id;
    setItems((current) => {
      const merged = [...current];
      for (const line of pending) {
        const key = cartLineKey(line);
        const index = merged.findIndex((entry) => cartLineKey(entry) === key);
        if (index === -1) merged.push(line);
        else merged[index] = { ...merged[index], quantity: Math.max(merged[index].quantity, line.quantity) };
      }
      return merged;
    });
    void clearPendingCart();
  }, [hydrated, user]);

  const addItem = useCallback(
    (item: Omit<CartItem, "quantity">, quantity = 1, maxQuantity?: number) => {
      const cap = (value: number) =>
        maxQuantity !== undefined ? Math.min(value, Math.max(0, maxQuantity)) : value;
      setItems((current) => {
        const key = cartLineKey(item);
        const existing = current.find((entry) => cartLineKey(entry) === key);
        if (existing) {
          return current.map((entry) =>
            cartLineKey(entry) === key
              ? { ...entry, quantity: Math.max(1, cap(entry.quantity + quantity)) }
              : entry,
          );
        }
        if (cap(quantity) <= 0) return current;
        queueMicrotask(() => {
          window.dispatchEvent(
            new CustomEvent<CartAddedDetail>(CART_ADDED_EVENT, {
              detail: { slug: item.slug },
            }),
          );
        });
        return [...current, { ...item, quantity: cap(quantity) }];
      });
    },
    [],
  );

  const removeItem = useCallback((lineKey: string) => {
    setItems((current) =>
      current.filter((entry) => cartLineKey(entry) !== lineKey),
    );
  }, []);

  const setQuantity = useCallback((lineKey: string, quantity: number) => {
    setItems((current) =>
      current
        .map((entry) =>
          cartLineKey(entry) === lineKey
            ? { ...entry, quantity: Math.max(0, quantity) }
            : entry,
        )
        .filter((entry) => entry.quantity > 0),
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0,
    );
    return {
      items,
      itemCount,
      subtotal,
      addItem,
      removeItem,
      setQuantity,
      clearCart,
      hydrated,
    };
  }, [items, addItem, removeItem, setQuantity, clearCart, hydrated]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/** Accès au panier courant ; doit être utilisé sous un CartProvider. */
export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }
  return context;
}
