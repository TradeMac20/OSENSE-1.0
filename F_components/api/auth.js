// frontend/api/auth.js
import axios from 'axios';

//public api hosting on Render
const API_BASE_URL = 'https://osense.onrender.com';

const authApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, //Set a timeout for requests
});

export const register = async (userData) => { // userData should contain {uid, username, email, role}
  try {
    const response = await authApi.post('/api/auth/signup', userData); 
    return response.data;
  } catch (error) {
    console.error('Error during registration:', error.response?.data || error.message);
    throw error;
  }
};

// This function now expects the Firebase ID Token.
// It will send it to your backend's /api/auth/login endpoint for verification.
export const login = async (idToken) => { // Expects an ID token, not {email, password}
  try {
    const response = await authApi.post('/api/auth/login', { idToken }); // Send token in the request body
    return response.data;
  } catch (error) {
    console.error('Error during login:', error.response?.data || error.message);
    throw error;
  }
};