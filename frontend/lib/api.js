// frontend/lib/api.js
import axios from 'axios';

const API = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
});

API.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const isAdminPage = window.location.pathname.startsWith('/admin');
    const token = isAdminPage
      ? localStorage.getItem('pickle_token')
      : localStorage.getItem('customer_token') || localStorage.getItem('pickle_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export default API;