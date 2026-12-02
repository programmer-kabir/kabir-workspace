export interface Category {
  id: number;
  parent_id: number | null;
  name_bn: string;
  name_en: string;
  slug: string;
  icon?: string;
  image?: string;
  display_order: number;
}

export interface DeliveryZoneArea {
  id: number;
  delivery_zone_id: number;
  area_name_bn: string;
  area_name_en: string;
  postal_code: string;
}

export interface DeliveryZone {
  id: number;
  zone_name_bn: string;
  zone_name_en: string;
  slug: string;
  delivery_charge: number | string;
  min_order_amount: number | string;
  estimated_delivery_time: string;
  areas: DeliveryZoneArea[];
}

export interface ProductImage {
  id: number;
  image_url: string;
  alt_text_bn?: string | null;
  alt_text_en?: string | null;
  is_primary: number;
}

export interface ProductVariant {
  id: number;
  variant_name_bn: string;
  variant_name_en: string;
  sku: string | null;
  unit_value: string;
  unit: string;
  price: string;
  discount_price: string | null;
}

export interface Product {
  id: number;
  category_id: number;
  category_name_bn: string;
  category_name_en: string;
  name_bn: string;
  name_en: string;
  slug: string;
  sku: string;
  unit: string;
  selling_price: string;
  discount_price: string | null;
  stock_quantity: string;
  sourcing_type: 'OWN_STOCK' | 'LOCAL_MARKET' | 'BOTH';
  is_variable_weight: number;
  weight_tolerance_percentage: string;
  availability_status: string;
  is_featured: number;
  description_bn?: string | null;
  description_en?: string | null;
  primary_image?: string | null;
}

export interface ProductDetail extends Product {
  images: ProductImage[];
  variants: ProductVariant[];
}

export interface CartItem {
  key: string; // e.g. `${productId}` or `${productId}:${variantId}`
  product_id: number;
  variant_id?: number | null;
  variant_name_bn?: string | null;
  slug: string;
  name_bn: string;
  name_en: string;
  unit: string;
  unit_price: number;
  regular_price?: number;
  quantity: number;
  sourcing_type: 'OWN_STOCK' | 'LOCAL_MARKET' | 'BOTH';
  is_variable_weight: boolean;
  weight_tolerance_percentage: number;
  image_url?: string | null;
}

export interface User {
  user_id?: number;
  id?: number;
  phone: string;
  full_name: string;
  email?: string | null;
  role_id: number;
  role_name: string;
  role_display?: string;
}

export interface UserAddress {
  id: number;
  user_id: number;
  delivery_zone_id: number;
  delivery_zone_area_id?: number | null;
  zone_name_bn?: string;
  area_name_bn?: string | null;
  address_label: string;
  address_details: string;
  landmark?: string | null;
  is_default: number;
}

export interface OrderItem {
  id: number;
  product_id: number;
  product_name_bn: string;
  product_name_en: string;
  unit: string;
  unit_price_snapshot: string;
  ordered_quantity: string;
  actual_quantity: string | null;
  line_total: string;
  final_line_total: string | null;
  sourcing_type: 'OWN_STOCK' | 'LOCAL_MARKET' | 'BOTH';
  is_variable_weight: number;
  weight_tolerance_percent: string;
}

export interface OrderStatusHistoryItem {
  id: number;
  status: string;
  remarks: string | null;
  created_at: string;
}

export interface OrderDeliveryTracking {
  status: 'PENDING' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED';
  rider_name?: string | null;
  rider_phone?: string | null;
  picked_up_at?: string | null;
  delivered_at?: string | null;
  failure_reason?: string | null;
}

export interface Order {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  delivery_zone_id: number;
  zone_name_bn?: string;
  zone_name_en?: string;
  estimated_delivery_time?: string;
  delivery_address: string;
  subtotal: string;
  delivery_fee: string;
  discount_amount: string;
  total_amount: string;
  final_adjusted_amount: string | null;
  has_variable_weight_items: number;
  variable_weight_confirmed: number;
  weight_approval_status?: 'NONE' | 'PENDING_CUSTOMER' | 'APPROVED' | 'REJECTED';
  order_status: string;
  payment_method: string;
  payment_status: string;
  customer_notes: string | null;
  created_at: string;
  items?: OrderItem[];
  status_history?: OrderStatusHistoryItem[];
  delivery?: OrderDeliveryTracking | null;
}

export interface ApiResponse<T> {
  success: boolean;
  status_code: number;
  message: string;
  data: T;
  errors: any;
  meta: {
    timestamp: string;
    version: string;
    pagination?: {
      current_page: number;
      limit: number;
      total_items: number;
      total_pages: number;
    };
  };
}
