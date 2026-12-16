import axios from 'axios';

export const guestBooking = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5098/api',
});

export function bookingError(error, fallback) {
  if (error.response?.status === 429) return 'Too many requests. Please wait a few minutes and try again.';
  const message = error.response?.data?.message;
  const validation = Object.values(error.response?.data?.errors || {}).flat()[0];
  return typeof message === 'string' ? message : validation || fallback;
}
