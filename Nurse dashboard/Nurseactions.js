// These actions map to the live database tables in the nurse API.
export const NURSE_ACTIONS = [
  { key: 'visit', label: 'New Visit', icon: 'stethoscope', route: 'NewVisit' },
  { key: 'notify', label: 'Notify Parent', icon: 'message-text-outline', route: 'NotifyParent' },
  { key: 'referral', label: 'Referrals', icon: 'hospital-building', route: 'Referrals' },
  { key: 'immunisation', label: 'Immunisations', icon: 'needle', route: 'Immunisations' },
  { key: 'medical_exam', label: 'Medical Exams', icon: 'clipboard-pulse-outline', route: 'MedicalExams' },
  { key: 'medicine_stock', label: 'Medicine Stock', icon: 'package-variant-closed', route: 'MedicineStock' },
  { key: 'emergency_contact', label: 'Emergency Contacts', icon: 'phone-alert-outline', route: 'EmergencyContacts' },
];