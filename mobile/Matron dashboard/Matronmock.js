// Placeholder data. Replace with GET /api/matron/dashboard.
export default {
  matron: { name: 'Matron Rose', lastLogin: 'Today, 06:50' },
  stats: [
    { key: 'bay', label: 'In sick bay', value: 3, icon: 'bed-outline', tint: '#B45309' },
    { key: 'meds', label: 'Meds due', value: 4, icon: 'pill', tint: '#0F6E56' },
    { key: 'nocontact', label: 'No contact', value: 2, icon: 'phone-alert-outline', tint: '#B91C1C' },
    { key: 'overdue', label: 'Overdue vaccines', value: 9, icon: 'needle', tint: '#2563EB' },
  ],
  alerts: ['2 boarders have no emergency contact - they cannot be cleared to travel'],
  sickBay: [
    { id: 1, name: 'Amina K.', cls: 'P.4 East', complaint: 'Fever 38.6°C', since: '09:10', severe: true },
    { id: 2, name: 'Brian O.', cls: 'S.2 A', complaint: 'Stomach ache', since: '10:25' },
    { id: 3, name: 'Joy N.', cls: 'P.1 West', complaint: 'Headache', since: '11:05' },
  ],
  medRound: [
    { id: 1, name: 'Brian Okello', dorm: 'Dorm B', medicine: 'Salbutamol inhaler', care: 'Two puffs when wheezing; keep in bag', done: false },
    { id: 2, name: 'Grace Auma', dorm: 'Dorm A', medicine: 'Insulin', care: 'Before breakfast and supper, check sugar first', done: true },
    { id: 3, name: 'David Mugisha', dorm: 'Dorm B', medicine: 'Phenobarbital 30mg', care: 'With supper. Do not skip a dose', done: false },
  ],
  contactIssues: [
    { id: 1, name: 'Samuel Kizza', dorm: 'Dorm B' },
    { id: 2, name: 'Esther Nabirye', dorm: 'Dorm A' },
  ],
  followUps: [
    { id: 1, icon: 'needle', text: '9 boarders overdue for vaccines' },
    { id: 2, icon: 'eye-outline', text: '12 boarders missed eye screening' },
    { id: 3, icon: 'message-alert-outline', text: '2 parent messages not acknowledged' },
  ],
  lowStock: [
    { id: 1, name: 'Paracetamol 500mg', qty: 12, reorder: 50 },
    { id: 2, name: 'Bandage 5cm', qty: 4, reorder: 20 },
  ],
};