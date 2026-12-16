// Shared Supabase table types. Keep in sync with supabase/setup.sql.
// Import in server/client utilities to get typed queries.

export type UserRole = "customer" | "admin";

export type OrderStatus =
  | "received"
  | "designing"
  | "in_production"
  | "quality_check"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refund_requested"
  | "pending_payment"
  | "paid";

export type OrderRequestStatus =
  | "open"
  | "accepted"
  | "declined"
  | "in_progress"
  | "completed"
  | "awaiting_quote"
  | "quoted"
  | "confirmed"
  | "rejected";

export type RevisionStatus = "requested" | "in_progress" | "resolved" | "cancelled";

export type OrderChannel = "ready_made" | "own_garment";
export type GarmentSource = "from_shop" | "ship_in";
export type ProductStyle = "ethnic" | "western" | "";

export interface StatusHistoryEntry {
  status: string;
  at: string;
  note?: string;
}

export interface Database {
  public: {
    Tables: {
      customers: {
        Row: {
          id: string; // auth.users.id
          full_name: string;
          phone: string;
          role: UserRole;
          address: string;
          city: string;
          pincode: string;
          payment_method: string;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          phone: string;
          role?: UserRole;
          address?: string;
          city?: string;
          pincode?: string;
          payment_method?: string;
        };
        Update: {
          full_name?: string;
          phone?: string;
          role?: UserRole;
          address?: string;
          city?: string;
          pincode?: string;
          payment_method?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name: string;
          description: string;
          category: string;
          base_price_inr: number; // integer rupees
          image_urls: string[];
          sizes: string[];
          is_customizable: boolean;
          is_active: boolean;
          style: ProductStyle;
          stock: number;
          care_instructions: string;
          turnaround_days: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string;
          category: string;
          base_price_inr: number;
          image_urls?: string[];
          sizes?: string[];
          is_customizable?: boolean;
          is_active?: boolean;
          style?: ProductStyle;
          stock?: number;
          care_instructions?: string;
          turnaround_days?: number;
        };
        Update: {
          name?: string;
          description?: string;
          category?: string;
          base_price_inr?: number;
          image_urls?: string[];
          sizes?: string[];
          is_customizable?: boolean;
          is_active?: boolean;
          style?: ProductStyle;
          stock?: number;
          care_instructions?: string;
          turnaround_days?: number;
        };
        Relationships: [];
      };
      customizations: {
        Row: {
          id: string;
          product_id: string;
          type: string; // hand-painting | print | embroidery | thread_work | other
          description: string;
          price_inr: number; // integer rupees
          is_active: boolean;
          turnaround_days: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          type: string;
          description?: string;
          price_inr: number;
          is_active?: boolean;
          turnaround_days?: number;
        };
        Update: {
          type?: string;
          description?: string;
          price_inr?: number;
          is_active?: boolean;
          turnaround_days?: number;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          customer_id: string; // auth.users.id
          channel: OrderChannel;
          garment_source: GarmentSource;
          ship_in_tracking: string;
          status: OrderStatus;
          subtotal_inr: number;
          shipping_inr: number;
          total_inr: number;
          deposit_amount_inr: number;
          balance_amount_inr: number;
          status_photos: string[];
          status_history: StatusHistoryEntry[];
          shipping_address: string;
          notes: string;
          razorpay_payment_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          channel: OrderChannel;
          garment_source?: GarmentSource;
          ship_in_tracking?: string;
          status?: OrderStatus;
          subtotal_inr: number;
          shipping_inr?: number;
          total_inr: number;
          deposit_amount_inr?: number;
          balance_amount_inr?: number;
          status_photos?: string[];
          status_history?: StatusHistoryEntry[];
          shipping_address: string;
          notes?: string;
          razorpay_payment_id?: string;
        };
        Update: {
          status?: OrderStatus;
          garment_source?: GarmentSource;
          ship_in_tracking?: string;
          deposit_amount_inr?: number;
          balance_amount_inr?: number;
          status_photos?: string[];
          status_history?: StatusHistoryEntry[];
          razorpay_payment_id?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          size: string;
          quantity: number;
          unit_price_inr: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id: string;
          size?: string;
          quantity: number;
          unit_price_inr: number;
        };
        Update: {};
        Relationships: [];
      };
      order_customizations: {
        Row: {
          id: string;
          order_item_id: string;
          customization_id: string;
        };
        Insert: {
          id?: string;
          order_item_id: string;
          customization_id: string;
        };
        Update: {};
        Relationships: [];
      };
      order_requests: {
        // Customer ships their own garment for customization, or requests
        // a quote on a product. product_id may be set when quoting an item.
        Row: {
          id: string;
          customer_id: string;
          product_id: string | null;
          garment_description: string;
          image_urls: string[];
          technique: string;
          color: string;
          size: string;
          customization_type: string;
          quote_requested: boolean;
          quoted_price_inr: number | null;
          status: OrderRequestStatus;
          notes: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          product_id?: string | null;
          garment_description: string;
          image_urls?: string[];
          technique?: string;
          color?: string;
          size?: string;
          customization_type?: string;
          quote_requested?: boolean;
          quoted_price_inr?: number | null;
          notes?: string;
        };
        Update: {
          product_id?: string | null;
          technique?: string;
          color?: string;
          size?: string;
          quote_requested?: boolean;
          quoted_price_inr?: number | null;
          status?: OrderRequestStatus;
          notes?: string;
        };
        Relationships: [];
      };
      revisions: {
        Row: {
          id: string;
          order_id: string;
          request_type: "color" | "pattern" | "fit" | "other";
          description: string;
          status: RevisionStatus;
          created_at: string;
          resolved_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          request_type: "color" | "pattern" | "fit" | "other";
          description: string;
          status?: RevisionStatus;
        };
        Update: {
          status?: RevisionStatus;
          resolved_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          order_id: string;
          customer_id: string | null;
          rating: number; // 1..5
          comment: string;
          images: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          customer_id?: string | null;
          rating: number;
          comment?: string;
          images?: string[];
        };
        Update: {
          customer_id?: string | null;
          images?: string[];
        };
        Relationships: [];
      };
      showcase: {
        Row: {
          id: string;
          title: string;
          caption: string;
          image_urls: string[];
          is_featured: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          caption?: string;
          image_urls?: string[];
          is_featured?: boolean;
        };
        Update: {
          title?: string;
          caption?: string;
          image_urls?: string[];
          is_featured?: boolean;
        };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: {
      order_status: OrderStatus;
      order_request_status: OrderRequestStatus;
      revision_status: RevisionStatus;
      order_channel: OrderChannel;
      user_role: UserRole;
      garment_source: GarmentSource;
    };
  };
}
