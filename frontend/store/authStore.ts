import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../utils/api';

interface HelperProfile {
  skills: string[];
  hourly_rate: number | null;
  availability: string[];
  location: string | null;
  experience_level: string | null;
  bio: string | null;
  portfolio_images: string[];
  is_online?: boolean;
  category?: string | null;
  account_status?: string; // pending, approved, rejected
  age?: number | null;
  height?: string | null;
  gender?: string | null;
  show_age?: boolean;
  show_height?: boolean;
  show_gender?: boolean;
}

interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  profile_image: string | null;
  is_helper: boolean;
  is_admin?: boolean;
  helper_id?: string | null;
  helper_profile: HelperProfile | null;
  average_rating: number | null;
  total_reviews: number;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  login: (email: string, phone: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, phone?: string) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  updateUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,

  setUser: (user) => set({ user }),
  setToken: (token) => set({ token }),
  
  updateUser: (user) => set({ user }),

  login: async (email: string, phone: string, password: string) => {
    try {
      const payload: any = { password };
      if (email) {
        payload.email = email;
      } else if (phone) {
        payload.phone = phone;
      }
      
      const response = await api.post('/auth/login', payload);
      const { access_token, user } = response.data;
      await AsyncStorage.setItem('token', access_token);
      set({ token: access_token, user });
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Login failed');
    }
  },

  register: async (email: string, password: string, name: string, phone?: string) => {
    try {
      const response = await api.post('/auth/register', { email, password, name, phone });
      const { access_token, user } = response.data;
      await AsyncStorage.setItem('token', access_token);
      set({ token: access_token, user });
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Registration failed');
    }
  },

  logout: async () => {
    await AsyncStorage.removeItem('token');
    set({ user: null, token: null });
  },

  loadUser: async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (token) {
        set({ token });
        const response = await api.get('/auth/me');
        set({ user: response.data, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch (error) {
      await AsyncStorage.removeItem('token');
      set({ user: null, token: null, isLoading: false });
    }
  },
}));
