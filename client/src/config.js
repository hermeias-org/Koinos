// API Configuration
// In production, this should be set via environment variable
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Update axios base URL if needed
import axios from 'axios';
if (import.meta.env.VITE_API_URL) {
  axios.defaults.baseURL = import.meta.env.VITE_API_URL;
}

