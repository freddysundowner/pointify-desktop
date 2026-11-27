import { useState, useEffect } from "react";
import type { CartItem, Product, Transaction } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAttendantAuth } from "@/contexts/AttendantAuthContext";
import { useCartContext } from "@/contexts/CartContext";
import { usePOSShop } from "./usePOSShop";

type SaleType = "Retail" | "Wholesale" | "Dealer";

export const useCart = (products: Product[], taxRate: number, saleType: SaleType) => {
  const { toast } = useToast();
  const { attendant } = useAttendantAuth();
  const [lastTransaction, setLastTransaction] = useState<Transaction | null>(null);
  const { shopData } = usePOSShop();
  const allowNegativeSelling = shopData?.allownegativeselling === true;

  const {
    cartItems,
    setCartItems,
    clearCart: clearSharedCart,
    orderId,
    setOrderId,
    resumedHeldSale,
  } = useCartContext();
  const [showReceipt, setShowReceipt] = useState(false);
  const hasAttendantPermission = (permission: string) => {
    if (!attendant) return true;
    return attendant.permissions.some(perm => perm.value?.includes(permission));
  };

  const getPriceForSaleType = (product: Product, saleType: SaleType) => {
    const sellingPrice = product.sellingPrice || product.price || 0;
    const wholesalePrice = product.wholesalePrice || 0;
    const dealerPrice = product.dealerPrice || 0;

    switch (saleType) {
      case "Wholesale":
        return wholesalePrice > 0 ? wholesalePrice : sellingPrice;
      case "Dealer":
        return dealerPrice > 0 ? dealerPrice : sellingPrice;
      default:
        return sellingPrice;
    }
  };

  const updateCartPricesForSaleType = (newSaleType: SaleType) => {
    setCartItems(prev =>
      prev.map(item => {
        if ((item as any).manageByPrice) return item;
        const product = products.find((p: any) => (p._id || p.id) === item.id);
        if (!product) return item;
        const newPrice = getPriceForSaleType(product, newSaleType);
        return {
          ...item,
          price: newPrice,
          total: item.quantity * newPrice
        };
      })
    );
  };

  const addToCart = (product: Product, passedOrderId?: string) => {
    const quantity = product.quantity || 0;
    const manageByPrice = (product as any).manageByPrice === true;
    const enteredAmount = Number((product as any).__saleAmount);
    const baseSellingPrice = Number(product.sellingPrice || product.price || 0);
    const derivedQuantity =
      manageByPrice && enteredAmount > 0 && baseSellingPrice > 0
        ? enteredAmount / baseSellingPrice
        : 0;
    setOrderId(passedOrderId || null);
    if (product.productType !== "service" && !product.virtual && quantity <= 0 && !allowNegativeSelling) {
      toast({
        title: "Out of Stock",
        description: `${product.name} is out of stock.`,
        variant: "destructive",
      });
      return;
    }
    if (manageByPrice && (!(enteredAmount > 0) || !(baseSellingPrice > 0))) {
      toast({
        title: "Invalid Amount",
        description: "Enter a valid sale amount for this product.",
        variant: "destructive",
      });
      return;
    }
    if (
      manageByPrice &&
      product.productType === "product" &&
      !allowNegativeSelling &&
      derivedQuantity > quantity
    ) {
      toast({
        title: "Insufficient Stock",
        description: `Only ${quantity} ${product.name} available.`,
        variant: "destructive",
      });
      return;
    }

    const isService = product.productType === "service" || product.virtual === true;

    setCartItems(prev => {
      const existingItem = prev.find(item => item.id === product._id || item.id === product.id);
      if (existingItem) {
        if (manageByPrice) {
          const combinedAmount = Number(existingItem.price || 0) + enteredAmount;
          const combinedStockQuantity = combinedAmount / baseSellingPrice;
          if (
            product.productType === "product" &&
            !allowNegativeSelling &&
            combinedStockQuantity > quantity
          ) {
            toast({
              title: "Insufficient Stock",
              description: `Only ${quantity} ${product.name} available.`,
              variant: "destructive",
            });
            return prev;
          }
          return prev.map(item =>
            item.id === product._id || item.id === product.id
              ? {
                  ...item,
                  price: combinedAmount,
                  quantity: 1,
                  total: combinedAmount - (item.discount || 0),
                  manageByPrice: true,
                  baseSellingPrice,
                  stockQuantity: combinedStockQuantity,
                } as any
              : item
          );
        }
        if (!allowNegativeSelling && !isService && existingItem.quantity + 1 > quantity) {
          toast({
            title: "Insufficient Stock",
            description: `Only ${quantity} ${product.name} available.`,
            variant: "destructive",
          });
          return prev;
        }

        return prev.map(item =>
          item.id === product._id || item.id === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                total: (item.price - (item.discount || 0)) * (item.quantity + 1)
              }
            : item
        );
      }

      const price = manageByPrice ? enteredAmount : getPriceForSaleType(product, saleType);
      return [
        ...prev,
        {
          id: product._id || product.id,
          name: product.name,
          price,
          quantity: 1,
          discount: 0,
          total: price,
          originalPrice: price,
          buyingPrice: Number((product as any).buyingPrice || 0),
          maxDiscount: product.maxDiscount || 0,
          serialnumber: product?.serialnumber,
          orderId: passedOrderId || orderId,
          ...(manageByPrice
            ? {
                manageByPrice: true,
                baseSellingPrice,
                stockQuantity: derivedQuantity,
              }
            : {}),
          ...((product as any).accompaniments ? { accompaniments: (product as any).accompaniments } : {}),
        }
      ];
    });
  };

  const applyDiscount = (id: string | number, discountAmount: number) => {
    if (!hasAttendantPermission('discount')) {
      toast({
        title: "Access Denied",
        description: "You don't have permission to apply discounts",
        variant: "destructive",
      });
      return;
    }

    setCartItems(prev =>
      prev.map(item => {
        if (item.id !== id) return item;
        const validDiscount = Math.min(discountAmount, item.maxDiscount || 0);
        return {
          ...item,
          discount: validDiscount,
          total: (item.price - validDiscount) * item.quantity
        };
      })
    );
  };

  const updateQuantity = (id: string | number, quantity: number, productData?: Product) => {
    if (!Number.isFinite(quantity)) return;
    if (quantity <= 0) {
      setCartItems(prev => prev.filter(item => item.id !== id));
      return;
    }

    const isService = productData?.productType === "service" || productData?.virtual === true;

    const currentQuantity = cartItems.find(item => item.id === id)?.quantity || 0;
    if (!allowNegativeSelling && productData && !isService &&
        quantity > currentQuantity && quantity > (productData.quantity || 0)) {
      toast({
        title: "Stock Limit",
        description: `Only ${productData.quantity} in stock.`,
        variant: "destructive"
      });
      return;
    }

    setCartItems(prev =>
      prev.map(item =>
        item.id === id
          ? { ...item, quantity, total: (item.price - (item.discount || 0)) * quantity }
          : item
      )
    );
  };

  const updatePrice = (id: string | number, newPrice: number) => {
    if (!hasAttendantPermission('edit_price')) {
      toast({
        title: "Access Denied",
        description: "You can't edit prices",
        variant: "destructive"
      });
      return;
    }

    if (newPrice <= 0) {
      toast({
        title: "Invalid Price",
        description: "Price must be greater than 0",
        variant: "destructive"
      });
      return;
    }

    setCartItems(prev =>
      prev.map(item =>
        item.id === id
          ? (item as any).manageByPrice
            ? {
                ...item,
                price: newPrice,
                quantity: 1,
                total: newPrice - (item.discount || 0),
                stockQuantity:
                  Number((item as any).baseSellingPrice) > 0
                    ? newPrice / Number((item as any).baseSellingPrice)
                    : 0,
              } as any
            : { ...item, price: newPrice, total: item.quantity * newPrice }
          : item
      )
    );
  };

  const clearCart = () => clearSharedCart();

  const getTotals = () => {
    const subtotal = cartItems.reduce((acc, item) => acc + item.total, 0);
    const discount = cartItems.reduce((acc, item) => acc + (item.discount || 0) * item.quantity, 0);
    const tax = subtotal * (taxRate / 100);
    const total = subtotal + tax;
    return { subtotal, discount, tax, total };
  };

  const completeCheckout = (transaction: Transaction) => {
    setLastTransaction(transaction);
      clearCart();
      setShowReceipt(true)
  };

  return {
    cartItems,
    addToCart,
    applyDiscount,
    updateQuantity,
    updatePrice,
    clearCart,
    getTotals,
    updateCartPricesForSaleType,
    completeCheckout,
    lastTransaction,
    setLastTransaction,orderId,
    showReceipt, setShowReceipt, setOrderId, resumedHeldSale
  };
};
