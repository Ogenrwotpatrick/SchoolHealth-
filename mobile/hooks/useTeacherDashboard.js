import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { teacherApi } from '../services/api';

export default function useTeacherDashboard() {
  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const token = await AsyncStorage.getItem('auth_token');
      const response = await teacherApi.dashboard(token || '');
      setData(response && typeof response === 'object' ? response : null);
    } catch (_error) {
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const refresh = useCallback(() => loadDashboard(true), [loadDashboard]);

  return { data, loading, refreshing, refresh };
}
