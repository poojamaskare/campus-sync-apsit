# WhatsApp Meeting Notifications Setup

## Overview
The Campus Sync system now includes automated WhatsApp notifications for meeting invitations and reminders.

## Features

### 1. Meeting Invitation Notifications
- **When**: Automatically sent when a meeting is created
- **To**: All invited attendees (excluding the meeting creator)
- **Content**: Meeting details including title, date, time, location, and action required
- **Action**: Faculty receive invitation and are directed to check their dashboard

### 2. Meeting Reminder Notifications
- **When**: 15 minutes before meeting start time
- **To**: Only attendees who have ACCEPTED the meeting
- **Content**: Meeting reminder with title, start time, and location
- **Frequency**: One-time reminder per meeting

## Implementation Details

### WhatsApp Service Functions
Located in `/lib/whatsapp.ts`:

```typescript
// Send meeting invitations
await whatsappService.sendMeetingInvitation(meeting, attendees, invitedByName)

// Send meeting reminders  
await whatsappService.sendMeetingReminder(meeting, acceptedAttendees)
```

### API Endpoints

#### Meeting Creation with Invitations
- **Endpoint**: `POST /api/meetings`
- **Functionality**: Creates meeting and sends WhatsApp invitations
- **Recipients**: All invited attendees (auto-excludes creator)

#### Meeting Reminders Cron Job
- **Endpoint**: `POST /api/cron/meeting-reminders`
- **Functionality**: Sends 15-minute reminders to accepted attendees
- **Security**: Requires `CRON_SECRET` authorization header

### Database Changes
Meetings collection now includes:
```typescript
{
  // existing fields...
  reminderSent: boolean,     // Track if reminder was sent
  reminderSentAt: Date       // When reminder was sent
}
```

## Setup Instructions

### 1. Environment Variables
Ensure these are configured in your `.env` file:
```
WHAPI_TOKEN=your_whatsapp_api_token
CRON_SECRET=secure_cron_token_2024
```

### 2. User WhatsApp Numbers
Faculty must have `whatsappNumber` field in their user profile:
```typescript
{
  name: "Prof. Name",
  email: "prof@apsit.edu.in",
  whatsappNumber: "919876543210"  // Required for notifications
}
```

### 3. Cron Job Setup
Set up a cron job to call the reminder endpoint every minute:

#### Using cPanel/Hosting Provider:
```bash
# Run every minute
* * * * * curl -X POST https://your-domain.com/api/cron/meeting-reminders \
  -H "Authorization: Bearer secure_cron_token_2024"
```

#### Using GitHub Actions (if deployed on Vercel):
Create `.github/workflows/meeting-reminders.yml`:
```yaml
name: Meeting Reminders
on:
  schedule:
    - cron: '* * * * *'  # Every minute
jobs:
  send-reminders:
    runs-on: ubuntu-latest
    steps:
      - name: Send Meeting Reminders
        run: |
          curl -X POST https://your-app.vercel.app/api/cron/meeting-reminders \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}"
```

#### Using Vercel Cron (Recommended for Vercel deployments):
Add to `vercel.json`:
```json
{
  "crons": [
    {
      "path": "/api/cron/meeting-reminders",
      "schedule": "* * * * *"
    }
  ]
}
```

## Message Templates

### Invitation Message
```
📋 *Meeting Invitation*

📝 *Title:* Team Meeting
📄 *Description:* Monthly team sync
📅 *Date:* Monday, October 7, 2024
⏰ *Time:* 2:00 PM
⏱️ *Duration:* 60 minutes
📍 *Location:* Conference Room A
👤 *Organized by:* Prof. Kiran

🔗 *Action Required:*
Please check your dashboard to ACCEPT or DECLINE this meeting invitation.

📱 Login to Campus Sync to respond to this invitation.
```

### Reminder Message
```
⏰ *Meeting Reminder*

📝 *Title:* Team Meeting
⏰ *Starting in 15 minutes at:* 2:00 PM
📍 *Location:* Conference Room A
⏱️ *Duration:* 60 minutes

🚀 Get ready! Your meeting starts soon.
```

## Flow Diagram

```
Meeting Created
       ↓
   Send WhatsApp Invitations to Attendees
       ↓
Faculty Check Dashboard
       ↓
   Accept/Decline Meeting
       ↓
   (No WhatsApp Action)
       ↓
15 Minutes Before Meeting
       ↓
Cron Job Checks for Upcoming Meetings
       ↓
Send WhatsApp Reminders to Accepted Attendees Only
```

## Testing

### Test Invitation (Manual)
1. Create a meeting with attendees
2. Check logs for WhatsApp send attempts
3. Verify attendees receive invitations

### Test Reminders (Manual)
1. Create a meeting 16 minutes from now
2. Accept the meeting
3. Call cron endpoint manually:
```bash
curl -X POST http://localhost:3000/api/cron/meeting-reminders \
  -H "Authorization: Bearer secure_cron_token_2024"
```

### Test Cron Health Check
```bash
curl -X GET http://localhost:3000/api/cron/meeting-reminders \
  -H "Authorization: Bearer secure_cron_token_2024"
```

## Error Handling
- WhatsApp failures don't prevent meeting creation
- Missing WhatsApp numbers are logged but don't cause errors
- Cron job continues processing even if individual reminders fail
- All operations are logged for debugging

## Security Features
- Cron endpoints require secret authorization
- Only accepted attendees receive reminders
- Meeting creators are excluded from invitations (they auto-accept)
- WhatsApp numbers are kept private and only used for notifications