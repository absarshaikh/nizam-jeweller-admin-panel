export type WhatsappRequestStatus = 'new' | 'read' | 'closed';

export type WhatsappRequestType = 'product_inquiry' | 'custom_design';

export interface WhatsappRequest {
  id: string;
  type: WhatsappRequestType;
  name: string;
  phone: string;
  email: string;
  productId: string;
  productName: string;
  sku: string;
  category: string;
  color: string;
  purity: string;
  diamondType?: string;
  ringSize: string;
  description: string;
  imageUrl: string;
  imageFileName: string;
  productUrl?: string;
  status: WhatsappRequestStatus;
  createdAt: string;
  message: string;
  whatsappShareUrl: string;
}