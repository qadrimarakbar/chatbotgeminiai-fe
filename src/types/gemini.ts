export interface GeminiModel {
    id: number;
    uid: string;
    name: string;
    instruction: string;
    loadHistorical: number;
    model: string;
    apiKey: string;
    createdAt: string;
    updatedAt: string;
}

export interface GeminiDataModel {
    content: GeminiModel[];
}

export interface GeminiResponseModel {
    statusCode: number;
    message: string;
    error: string;
    data: GeminiDataModel;
}

export interface GeminiDetailModel {
    content: GeminiModel;
}

export interface GeminiDetailResponseModel {
    statusCode: number;
    message: string;
    error: string;
    data: GeminiDetailModel;
}