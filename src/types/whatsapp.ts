import { GeminiModel } from "./gemini";

export interface WhatsAppModel {
    id: number;
    uid: string;
    gemini: GeminiModel | null;
    name: string;
    session: string;
    isDevelopment: boolean;
    debugPhone: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface WhatsAppDataModel {
    content: WhatsAppModel[];
}

export interface WhatsAppResponseModel {
    statusCode: number;
    message: string;
    error: string;
    data: WhatsAppDataModel;
}

export interface WhatsAppDetailModel {
    content: WhatsAppModel;
}

export interface WhatsAppDetailResponseModel {
    statusCode: number;
    message: string;
    error: string;
    data: WhatsAppDetailModel;
}

export interface OnSession {
    sessionId: string;
    qr: string | null;
    status: string | null;
}