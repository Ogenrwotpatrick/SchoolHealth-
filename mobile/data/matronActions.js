// Matron tiles. Profiles, care instructions and visit history open from Find Learner (read-only).
export const MATRON_ACTIONS = [
  { key: 'aid', label: 'Log First Aid', icon: 'bandage', route: 'FirstAid' },
  { key: 'treat', label: 'Give Treatment', icon: 'pill', route: 'GiveTreatment' },
  { key: 'notify', label: 'Notify Parent', icon: 'message-text-outline', route: 'NotifyParent' },
  { key: 'find', label: 'Find Learner', icon: 'account-search-outline', route: 'FindLearner' },
  { key: 'contacts', label: 'Contact Check', icon: 'phone-alert-outline', route: 'ContactCheck' },
  { key: 'followup', label: 'Vaccines & Screening', icon: 'needle', route: 'FollowUps' },
  { key: 'stock', label: 'Medicine Stock', icon: 'package-variant-closed', route: 'MedicineStock' },
  { key: 'hist', label: 'Boarder History', icon: 'history', route: 'BoarderHistory' },
];