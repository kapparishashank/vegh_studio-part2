// Shared Supabase table types. Keep in sync with supabase/setup.sql.
// Import in server/client utilities to get typed queries.

export type UserRole = "customer" | "admin";

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "in_production"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refund_requested";

export type OrderRequestStatus = "open" | "accepted" | "declined" | "in_progress" | "completed";

export type RevisionStatus = "requested" | "in_progress" | "resolved" | "cancelled";

export type OrderChannel = "ready_made" | "own_garment";

export interface Database {
  public: {
    Tables: {
      customers: {
        Row: {
          id: string; // auth.users.id
          full_name: string;
          phone: string;
          role: UserRole;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          phone: string;
          role?: UserRole;
        };
        Update: {
          full_name?: string;
          phone?: string;
          role?: UserRole;
        };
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
        };
      };
      customizations: {
        Row: {
          id: string;
          product_id: string;
          type: string; // hand-painting | print | embroidery | thread_work | other
          description: string;
          price_inr: number; // integer rupees
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          type: string;
          description?: string;
          price_inr: number;
          is_active?: boolean;
        };
        Update: {
          type?: string;
          description?: string;
          price_inr?: number;
          is_active?: boolean;
        };
      };
      orders: {
        Row: {
          id: string;
          customer_id: string; // auth.users.id
          channel: OrderChannel;
          status: OrderStatus;
          subtotal_inr: number;
          shipping_inr: number;
          total_inr: number;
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
          status?: OrderStatus;
          subtotal_inr: number;
          shipping_inr?: number;
          total_inr: number;
          shipping_address: string;
          notes?: string;
          razorpay_payment_id?: string;
        };
        Update: {
          status?: OrderStatus;
          razorpay_payment_id?: string;
        };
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
      };
      order_requests: {
        // Customer ships their own garment for customization.
        Row: {
          id: string;
          customer_id: string;
          garment_description: string;
          image_urls: string[];
          customization_type: string;
          status: OrderRequestStatus;
          notes: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          garment_description: string;
          image_urls?: string[];
          customization_type: string;
          notes?: string;
        };
        Update: {
          status?: OrderRequestStatus;
          notes?: string;
        };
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
      };
      reviews: {
        Row: {
          id: string;
          order_id: string;
          rating: number; // 1..5
          comment: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          rating: number;
          comment?: string;
        };
        Update: {};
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
    };
  };
}
