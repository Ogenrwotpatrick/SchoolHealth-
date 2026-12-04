export function getTimeGreeting(name, role) {
  const displayName = String(name || role || 'User').trim() || 'User';
  const hour = new Date().getHours();

  let greeting = 'Good evening';
  if (hour >= 6 && hour <= 11) {
    greeting = 'Good morning';
  } else if (hour >= 12 && hour <= 16) {
    greeting = 'Good afternoon';
  }

  return `${greeting}, ${displayName}`;
}
