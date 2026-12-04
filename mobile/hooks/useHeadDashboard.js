import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { headApi } from '../services/api';

export default function useHeadDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;

    const loadDashboard = async () => {
      try {
        const token = await AsyncStorage.getItem('auth_token');
        const response = await headApi.dashboard(token || '');
        if (alive) setData(response);
      } catch (_error) {
        if (alive) setData(null);
      }
    };

    loadDashboard();
    return () => { alive = false; };
  }, []);

  return data;
}
