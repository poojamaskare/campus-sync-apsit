# WhatsApp Notification System - Campus Sync APSIT

## 📱 Overview

This WhatsApp notification system automatically sends daily timetable notifications to users based on their role and schedule preferences. It integrates with the Whapi Cloud service to deliver personalized notifications about daily classes, lectures, and sessions.

## 🚀 Features

### 📋 **Role-Based Notifications**
- **Students**: Receive their complete daily class schedule with faculty information
- **Faculty**: Get only their own teaching schedule (filtered by faculty name/ID)
- **HOD**: Get only their own teaching schedule plus overview capabilities

### 🎯 **Smart Filtering Logic**

#### **For Faculty & HOD:**
The system filters timetable slots using multiple criteria:
1. **Faculty Name Match**: `slot.faculty === user.name`
2. **Faculty ID Match**: `slot.facultyUserId === user._id`
3. **Fallback**: Name appears in slot title (for legacy data)

#### **For Students:**
Students receive all slots assigned to their groups without filtering.

### ⚙️ **User Preferences**
- Configurable WhatsApp number for notifications
- Customizable notification time (any time of day)
- Enable/disable notifications toggle
- Test notification functionality

### 📊 **Smart Scheduling**
- Automatic daily notifications at user-specified times
- Today's schedule filtering by day of week
- No notifications for days with no classes
- Rate limiting to prevent spam

## 🛠️ **Technical Implementation**

### **APIs Created**

1. **`/api/notifications/daily`** - Send immediate notification
   - `POST`: Send current user's daily timetable
   - `GET`: Preview notification content

2. **`/api/notifications/preview`** - Preview notification content
   - Returns formatted message and schedule details

3. **`/api/notifications/schedule`** - Bulk scheduled notifications
   - Processes all users at their preferred times

4. **`/api/cron/notifications`** - Cron job endpoint
   - Secure endpoint for automated scheduling
   - Requires `CRON_SECRET` authentication

### **Core Services**

#### **WhatsAppService** (`lib/whatsapp.ts`)
```typescript
class WhatsAppService {
  // Send individual messages via Whapi Cloud
  async sendMessage(message: WhatsAppMessage): Promise<boolean>
  
  // Format daily schedule for different user roles
  formatDailyTimetable(user: User, slots: TimetableSlot[], date: Date): string
  
  // Send notification to specific user
  async sendDailyNotification(user: User, timetables: Timetable[]): Promise<boolean>
}
```

### **Message Format**

#### **For Students:**
```
🗓️ *Daily Schedule - Monday*
📅 October 3, 2025

📚 *Your Classes Today:*

1. 📖 *Mathematics*
   ⏰ 9:00 AM - 10:00 AM
   📍 Room: 101
   👥 Batch: CS-A
   �‍🏫 Faculty: Dr. Smith
   �📝 Type: Lecture

2. 🔬 *Physics Lab*
   ⏰ 10:30 AM - 12:30 PM
   📍 Room: Lab-1
   👥 Batch: CS-A
   👨‍🏫 Faculty: Prof. Johnson
   📝 Type: Lab

📋 *Quick Summary:*
📊 Total classes: 2
🕐 First class: 9:00 AM
🕐 Last class: 12:30 PM

🎯 Have a productive day ahead!
```

#### **For Faculty/HOD:**
```
🗓️ *Daily Schedule - Monday*
📅 October 3, 2025

👨‍🏫 *Your Teaching Schedule:*

1. 📖 *Advanced Mathematics*
   ⏰ 9:00 AM - 10:00 AM
   📍 Venue: Room 101
   👥 Class: CS-A
   📝 Session: Lecture

2. 🔬 *Data Structures Lab*
   ⏰ 2:00 PM - 4:00 PM
   📍 Venue: Lab-2
   👥 Class: CS-B
   📝 Session: Lab

📋 *Quick Summary:*
📊 Total sessions: 2
🕐 First session: 9:00 AM
🕐 Last session: 4:00 PM

🎯 Have a great teaching day!
```

## 🔧 **Configuration**

### **Environment Variables**
```env
WHAPI_TOKEN=your_whapi_cloud_token
CRON_SECRET=secure_cron_token_2024
```

### **User Notification Preferences**
```typescript
interface NotificationPreferences {
  whatsappNumber?: string      // WhatsApp number for notifications
  notificationTime?: string    // Time in "HH:mm" format (e.g., "08:00")
  enabled?: boolean           // Enable/disable notifications
}
```

## 📱 **User Interface**

### **Profile Settings**
- Configure WhatsApp number for notifications
- Set preferred notification time
- Enable/disable notifications
- Test notification button

### **Notifications Dashboard** (`/notifications`)
- View current notification settings
- Preview today's notification message
- Send test notifications
- View today's schedule summary

## 🔄 **Automation Setup**

### **Cron Job Configuration**
Set up a cron job or webhook to call the scheduled notifications endpoint:

```bash
# Call every 30 minutes to check for users needing notifications
*/30 * * * * curl -X GET "https://your-domain.com/api/cron/notifications?secret=secure_cron_token_2024"
```

### **Alternative: Vercel Cron**
```javascript
// vercel.json
{
  "crons": [
    {
      "path": "/api/cron/notifications?secret=secure_cron_token_2024",
      "schedule": "*/30 * * * *"
    }
  ]
}
```

## 🔒 **Security Features**

- **API Authentication**: All notification endpoints require user authentication
- **Cron Secret**: Scheduled endpoint requires secret token
- **Rate Limiting**: 1.5 second delays between messages
- **Input Validation**: WhatsApp number format validation
- **Error Handling**: Graceful failure with detailed logging

## 🎯 **Usage Flow**

1. **User Setup**:
   - User configures WhatsApp number in profile
   - Sets preferred notification time
   - Enables notifications

2. **Daily Processing**:
   - Cron job runs every 30 minutes
   - Checks all users for notification time matches
   - Fetches user's timetables based on role
   - Filters today's schedule
   - Formats and sends WhatsApp message

3. **Manual Testing**:
   - Users can send test notifications
   - Preview notifications in dashboard
   - Real-time message formatting

## 📈 **Monitoring & Analytics**

### **Cron Job Response**
```json
{
  "message": "Cron job completed",
  "timestamp": "2025-10-02T08:00:00.000Z",
  "currentTime": "08:00",
  "totalUsers": 150,
  "successCount": 142,
  "failureCount": 8,
  "processedUsers": [...]
}
```

### **Logging**
- All notification attempts logged
- Success/failure tracking
- User-specific error handling
- Rate limiting compliance

## 🚨 **Troubleshooting**

### **Common Issues**

1. **"WhatsApp notifications not configured"**
   - User needs to set WhatsApp number in profile
   - Ensure notifications are enabled

2. **"Failed to send WhatsApp message"**
   - Check WHAPI_TOKEN validity
   - Verify WhatsApp number format
   - Check Whapi Cloud account balance

3. **"No classes scheduled for today"**
   - Normal behavior for days without classes
   - Check timetable assignments

### **Debug Mode**
Enable detailed logging by checking API responses and browser console for detailed error messages.

## 🌟 **Future Enhancements**

- [ ] Support for multiple notification times per user
- [ ] Weekly schedule notifications
- [ ] Room change alerts
- [ ] Class cancellation notifications
- [ ] Batch-specific announcements
- [ ] Integration with college notice board

---

**Made with ❤️ for APSIT Campus**