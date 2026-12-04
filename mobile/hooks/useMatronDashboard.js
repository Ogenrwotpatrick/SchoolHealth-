import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { matronApi } from '../services/api';

const emptyDashboard = {
  matron: { name: 'Matron', lastLogin: 'Today' },
  alerts: [],
  stats: [],
  sickBay: [],
  medRound: [],
  contactIssues: [],
  followUps: [],
  lowStock: [],
  chart: { week: [] },
};

function normalizeMatronDashboard(payload) {
  const source = payload || {};
  const summary = source.summary || {};

  const base = {
    ...emptyDashboard,
    ...(source.matron ? { matron: source.matron } : {}),
    ...(source.alerts ? { alerts: source.alerts } : {}),
    ...(source.stats ? { stats: source.stats } : {}),
    ...(source.sickBay ? { sickBay: source.sickBay } : {}),
    ...(source.medRound ? { medRound: source.medRound } : {}),
    ...(source.contactIssues ? { contactIssues: source.contactIssues } : {}),
    ...(source.followUps ? { followUps: source.followUps } : {}),
    ...(source.lowStock ? { lowStock: source.lowStock } : {}),
    ...(source.chart ? { chart: source.chart } : {}),
  };

  if (!source.matron && source.summary) {
    base.matron = { name: 'Matron', lastLogin: 'Today' };
  }

  if (!source.alerts && summary) {
    base.alerts = [
      `${summary.todayVisits || 0} visits recorded today`,
      `${summary.pendingImmunisations || 0} immunisation follow-ups pending`,
      `${summary.unreadNotifications || 0} parent notifications unread`,
    ];
  }

  if (!source.stats && summary) {
    base.stats = [
      { label: 'Active learners', value: summary.activeStudents || 0, tone: 'primary' },
      { label: 'Visits today', value: summary.todayVisits || 0, tone: 'info' },
      { label: 'Follow-ups', value: summary.pendingImmunisations || 0, tone: 'warning' },
      { label: 'Low stock', value: summary.lowStock || 0, tone: 'danger' },
    ];
  }

  if (!source.sickBay && Array.isArray(source.recentVisits)) {
    base.sickBay = source.recentVisits.map((row) => ({
      id: row.id,
      studentId: row.student_id,
      name: row.student_name || 'Student',
      cls: row.class_name || 'Boarder',
      complaint: row.complaint || 'Clinic review',
      since: row.visit_date ? new Date(row.visit_date).toLocaleDateString() : 'Today',
    }));
  }

  if (!source.chart) {
    base.chart = { week: [] };
  }

  return base;
}

export default function useMatronDashboard() {
  const [data, setData] = useState(emptyDashboard);

  useEffect(() => {
    let alive = true;

    const loadDashboard = async () => {
      try {
        const token = await AsyncStorage.getItem('auth_token');
        const response = await matronApi.dashboard(token || '');
        if (alive) setData(normalizeMatronDashboard(response));
      } catch (_error) {
        if (alive) setData(emptyDashboard);
      }
    };

    loadDashboard();
    return () => { alive = false; };
  }, []);

  return data;
}