// frontend/lib/socket.js
import { io } from 'socket.io-client';

let socketInstance = null;

export const getSocket = () => {
  if (typeof window === 'undefined') return null;

  if (!socketInstance) {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
    const socketUrl = apiUrl.replace(/\/api\/?$/, '');
    socketInstance = io(socketUrl, {
      transports: ['websocket', 'polling'],
    });
  }

  return socketInstance;
};