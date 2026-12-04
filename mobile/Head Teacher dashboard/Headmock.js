// Placeholder data. Replace with GET /api/head/dashboard (aggregates over the 17 tables).
export default {
  head: { name: 'Mr. Okello', lastLogin: 'Today, 07:15' },
  today: [
    { key: 'd', label: 'Visits today', value: 14, icon: 'stethoscope', tint: '#0F6E56' },
    { key: 'w', label: 'This week', value: 71, icon: 'calendar-week', tint: '#0F766E' },
    { key: 't', label: 'This term', value: 214, icon: 'calendar-range', tint: '#2563EB' },
    { key: 'b', label: 'In sick bay', value: 3, icon: 'bed-outline', tint: '#B45309' },
  ],
  cases: [
    { key: 'r', label: 'Referred', value: 6, icon: 'hospital-building', tint: '#2563EB' },
    { key: 'a', label: 'Admitted', value: 1, icon: 'hospital', tint: '#B91C1C' },
    { key: 'l', label: 'Low stock', value: 5, icon: 'package-down', tint: '#B45309' },
    { key: 'e', label: 'Expired', value: 2, icon: 'calendar-remove', tint: '#B91C1C' },
  ],
  alerts: ['Possible outbreak: 6 malaria cases in P.4 East this week'],
  term: { current: 214, previous: 180 },
  outbreak: [
    { label: 'P.4 East', value: 6 }, { label: 'S.2 A', value: 4 },
    { label: 'P.2 West', value: 3 }, { label: 'Baby Class', value: 2 },
  ],
  immunisation: [
    { label: 'Nursery', pct: 92, behind: 6 },
    { label: 'Primary', pct: 81, behind: 48 },
    { label: 'Secondary', pct: 74, behind: 52 },
  ],
  screening: [
    { label: 'Nursery', pct: 88, behind: 9 },
    { label: 'Primary', pct: 69, behind: 71 },
    { label: 'Secondary', pct: 55, behind: 90 },
  ],
  referrals: [
    { id: 1, name: 'Amina K. · P.4 East', facility: 'Mulago Hospital', days: 3 },
    { id: 2, name: 'Peter S. · S.1 B', facility: 'Nsambya Hospital', days: 6 },
  ],
  notifications: { sent: 40, acknowledged: 31 },
  contactsMissing: 4,
  staffActivity: [
    { id: 1, who: 'Nurse Grace', what: 'Recorded 9 visits', when: '10:40' },
    { id: 2, who: 'Matron Rose', what: 'Updated 2 contacts', when: '09:55' },
    { id: 3, who: 'Nurse Grace', what: 'Referred 1 learner', when: '09:12' },
  ],
};