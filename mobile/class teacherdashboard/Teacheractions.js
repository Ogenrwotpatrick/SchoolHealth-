// Safe awareness actions. Full health details are only reachable through Emergency Info and are audited.
export const TEACHER_ACTIONS = [
  { key: 'register', label: 'My Class Register', icon: 'clipboard-account-outline', route: 'ClassRegister' },
  { key: 'care', label: 'Care Instructions', icon: 'heart-pulse', route: 'CareInstructions' },
  { key: 'sick', label: 'Send to Sick Bay', icon: 'ambulance', route: 'SickBayRequest' },
  { key: 'sos', label: 'Emergency Info', icon: 'alert-octagon-outline', route: 'EmergencyPicker' },
  { key: 'notices', label: 'Class Notices', icon: 'bell-outline', route: 'ClassNotices' },
  { key: 'returns', label: 'Learner Status', icon: 'clipboard-check-outline', route: 'LearnerStatus' },
];