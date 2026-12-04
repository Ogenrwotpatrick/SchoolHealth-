import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { nurseApi } from '../services/api';

const emptyDashboard = {
  nurse: { name: 'School Nurse', lastLogin: 'Today' },
  alerts: [],
  stats: [],
  sickBay: [],
  followUps: [],
  week: [],
  lineChart: [
    { label: 'Jan', value: 42 },
    { label: 'Feb', value: 58 },
    { label: 'Mar', value: 54 },
    { label: 'Apr', value: 68 },
    { label: 'May', value: 74 },
    { label: 'Jun', value: 82 },
  ],
  groupedChart: [
    { label: 'Mon', primary: 18, secondary: 12 },
    { label: 'Tue', primary: 24, secondary: 17 },
    { label: 'Wed', primary: 16, secondary: 14 },
    { label: 'Thu', primary: 22, secondary: 15 },
    { label: 'Fri', primary: 28, secondary: 19 },
  ],
};

export default function useNurseDashboard() {
  const [data, setData] = useState(emptyDashboard);

  useEffect(() => {
    let alive = true;

    const loadDashboard = async () => {
      try {
        const token = await AsyncStorage.getItem('auth_token');
        const response = await nurseApi.dashboard(token || '');
        const safeResponse = response && typeof response === 'object' && !Array.isArray(response) && !('error' in response)
          ? response
          : {};

        if (alive) {
          setData({
            ...emptyDashboard,
            ...safeResponse,
            alerts: Array.isArray(safeResponse.alerts) ? safeResponse.alerts : emptyDashboard.alerts,
            stats: Array.isArray(safeResponse.stats) ? safeResponse.stats : emptyDashboard.stats,
            sickBay: Array.isArray(safeResponse.sickBay) ? safeResponse.sickBay : emptyDashboard.sickBay,
            followUps: Array.isArray(safeResponse.followUps) ? safeResponse.followUps : emptyDashboard.followUps,
            lineChart: Array.isArray(safeResponse.lineChart) ? safeResponse.lineChart : emptyDashboard.lineChart,
            groupedChart: Array.isArray(safeResponse.groupedChart) ? safeResponse.groupedChart : emptyDashboard.groupedChart,
          });
        }
      } catch (_error) {
        if (alive) setData(emptyDashboard);
      }
    };

    loadDashboard();
    return () => { alive = false; };
  }, []);

  return data;
}
