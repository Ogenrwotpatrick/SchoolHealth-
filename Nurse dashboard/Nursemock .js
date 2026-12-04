// Placeholder data. Replace with GET /api/nurse/dashboard (see useNurseDashboard).
export default {
  nurse: { name: 'Nurse Grace', lastLogin: 'Today, 07:42' },
  stats: [
    { key: 'today', label: 'Visits today', value: 14, icon: 'stethoscope', tint: '#0F6E56' },
    { key: 'bay', label: 'In sick bay', value: 3, icon: 'bed-outline', tint: '#B45309' },
    { key: 'refs', label: 'Open referrals', value: 2, icon: 'hospital-building', tint: '#2563EB' },
    { key: 'low', label: 'Low stock', value: 5, icon: 'package-down', tint: '#B91C1C' },
  ],
  alerts: [
    '1 learner in sick bay has a SEVERE allergy',
    '2 medicines expired - flag for disposal',
  ],
  sickBay: [
    { id: 1, name: 'Amina K.', cls: 'P.4 East', complaint: 'Fever 38.6°C', since: '09:10', severe: true },
    { id: 2, name: 'Brian O.', cls: 'S.2 A', complaint: 'Stomach ache', since: '10:25' },
    { id: 3, name: 'Joy N.', cls: 'Baby Class', complaint: 'Headache', since: '11:05' },
  ],
  followUps: [
    { id: 1, icon: 'message-alert-outline', text: '3 parent messages not acknowledged' },
    { id: 2, icon: 'needle', text: '18 learners overdue for vaccines' },
    { id: 3, icon: 'hospital-building', text: '2 referrals awaiting feedback' },
    { id: 4, icon: 'phone-alert-outline', text: '4 learners with no emergency contact' },
  ],
  week: [
    { label: 'Mon', value: 14 }, { label: 'Tue', value: 9 }, { label: 'Wed', value: 17 },
    { label: 'Thu', value: 11 }, { label: 'Fri', value: 20 },
  ],
};