import { getAuth } from 'firebase/auth';

interface FetchOptions extends RequestInit {
    requiresAuth?: boolean;
}

interface ApiError extends Error {
    status?: number;
    statusText?: string;
    data?: any;
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function fetchClient<T>(
    endpoint: string,
    options: FetchOptions = {}
): Promise<T> {
    const { requiresAuth = true, ...fetchOptions } = options;

    try {
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...(options.headers as Record<string, string>),
        };

        if (requiresAuth) {
            const auth = getAuth();
            const user = auth.currentUser;

            if (!user) {
                throw new Error('User not authenticated');
            }

            const token = await user.getIdToken();
            console.log('Token:', token); // Debugging line to check the token
            headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(`${BASE_URL}${endpoint}`, {
            ...fetchOptions,
            headers,
        });

        const data = await response.json();

        if (!response.ok) {
            const error = new Error() as ApiError & { data?: any };
            error.status = response.status;
            error.statusText = response.statusText;
            error.data = data; // Include the full response data
            throw error;
        }

        return data;

    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }
        throw new Error('An unexpected error occurred');
    }
}