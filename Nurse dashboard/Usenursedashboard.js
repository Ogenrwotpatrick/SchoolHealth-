import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { nurseApi } from '../mobile/services/api';

export default function useNurseDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;

    const loadDashboard = async () => {
      try {
        const token = await AsyncStorage.getItem('auth_token');
        const response = await nurseApi.dashboard(token || '');
        if (alive) setData(response);
      } catch (error) {
        if (alive) setData(null);
      }
    };

    loadDashboard();
    return () => { alive = false; };
  }, []);

  return data;
}