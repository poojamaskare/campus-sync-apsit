// Quick test to check user WhatsApp status
// Add this to your browser console on the app:

fetch('/api/auth/me')
  .then(res => res.json())
  .then(user => {
    console.log('User data:', user);
    console.log('Main WhatsApp:', user.whatsappNumber);
    console.log('Notification WhatsApp:', user.notificationPreferences?.whatsappNumber);
    console.log('Notifications enabled:', user.notificationPreferences?.enabled);
  });