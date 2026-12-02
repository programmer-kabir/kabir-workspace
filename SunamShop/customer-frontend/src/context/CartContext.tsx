import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CartItem } from '@/types';

const CART_STORAGE_KEY = 'sunam_shop_cart_v1';
const LOCATION_STORAGE_KEY = 'sunam_shop_location_v1';

interface LocationState {
  zoneId: number;
  areaName: string;
}

interface CartContextValue {
  items: CartItem[];
  isHydrated: boolean;
  isDrawerOpen: boolean;
  itemCount: number;
  subtotal: number;
  hasVariableWeightItems: boolean;
  location: LocationState;
  addItem: (item: Omit<CartItem, 'key'>, openDrawerOnAdd?: boolean) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  setLocation: (zoneId: number, areaName: string) => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [location, setLocationState] = useState<LocationState>({
    zoneId: 1,
    areaName: 'হাসন নগর (সদর)',
  });

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
      const savedLoc = localStorage.getItem(LOCATION_STORAGE_KEY);
      if (savedLoc) {
        const parsedLoc = JSON.parse(savedLoc);
        if (parsedLoc && typeof parsedLoc.zoneId === 'number') {
          setLocationState(parsedLoc);
        }
      }
    } catch {
      // Ignore corrupted local storage
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, isHydrated]);

  const setLocation = useCallback((zoneId: number, areaName: string) => {
    const next = { zoneId, areaName };
    setLocationState(next);
    try {
      localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const addItem = useCallback((newItem: Omit<CartItem, 'key'>, openDrawerOnAdd = true) => {
    const key = newItem.variant_id ? `${newItem.product_id}:${newItem.variant_id}` : `${newItem.product_id}`;
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key
            ? { ...i, quantity: Number((i.quantity + newItem.quantity).toFixed(2)) }
            : i
        );
      }
      return [...prev, { ...newItem, key }];
    });
    if (openDrawerOnAdd) {
      setIsDrawerOpen(true);
    }
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: Number(quantity.toFixed(2)) } : i))
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const itemCount = items.length;
  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const hasVariableWeightItems = items.some((item) => item.is_variable_weight);

  return (
    <CartContext.Provider
      value={{
        items,
        isHydrated,
        isDrawerOpen,
        itemCount,
        subtotal,
        hasVariableWeightItems,
        location,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        openDrawer,
        closeDrawer,
        setLocation,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
