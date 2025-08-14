import { io, Socket } from 'socket.io-client';

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const createSocket = (namespace: string): Socket => {
    return io(`${BASE_URL}/${namespace}`, {
        autoConnect: false,
    });
};
