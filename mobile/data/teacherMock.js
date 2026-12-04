export default {
  teacher: {
    name: 'Mr. Kintu',
    className: 'P.5 A',
    lastLogin: 'Today, 07:10',
  },
  learners: [
    { id: 1, name: 'Amina K.', flag: false },
    { id: 2, name: 'Peter S.', flag: true },
    { id: 3, name: 'Ruth M.', flag: false },
    { id: 4, name: 'Samuel O.', flag: false },
  ],
  returns: [
    { id: 1, name: 'Amina K.', reason: 'Follow-up after clinic visit', status: 'Cleared' },
    { id: 2, name: 'Peter S.', reason: 'Medication review', status: 'Pending' },
  ],
  notices: [
    { id: 1, title: 'School immunisation', detail: 'Vaccination drive on Friday 10:00 AM.' },
    { id: 2, title: 'Parent reminder', detail: 'Please update emergency contacts before Friday.' },
  ],
};
