// Head Teacher tiles. Everything here is READ-ONLY (no create/edit screens).
export const HEAD_ACTIONS = [
  { key: 'lookup', label: 'Learner Lookup', icon: 'account-search-outline', route: 'HeadLearnerLookup' },
  { key: 'reports', label: 'Reports', icon: 'chart-bar', route: 'HeadReports' },
  { key: 'coverage', label: 'Coverage', icon: 'shield-check-outline', route: 'HeadCoverage' },
  { key: 'stock', label: 'Medicine Stock', icon: 'package-variant-closed', route: 'HeadMedicineStock' },
  { key: 'refs', label: 'Referrals', icon: 'hospital-building', route: 'HeadReferrals' },
  { key: 'notes', label: 'Notifications', icon: 'message-text-outline', route: 'HeadNotificationTracking' },
  { key: 'contacts', label: 'Contact Check', icon: 'phone-alert-outline', route: 'HeadContactCompliance' },
  { key: 'staff', label: 'Staff Activity', icon: 'clipboard-text-clock-outline', route: 'HeadStaffActivity' },
];