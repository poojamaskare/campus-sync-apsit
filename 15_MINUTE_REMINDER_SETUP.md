# 15-Minute Meeting Reminder Setup

## 🎯 Goal
Send WhatsApp reminders to faculty who ACCEPTED meetings, exactly 15 minutes before the meeting starts.

## 📋 Current Status
✅ Code is implemented and ready
✅ API endpoint: `/api/cron/meeting-reminders`
✅ Logic: Only sends to accepted attendees
✅ Security: Protected with CRON_SECRET

## ⚡ Quick Setup

### 1. Test the Reminder Endpoint (Manual)
```bash
# Test if the endpoint works
curl -X POST http://localhost:3000/api/cron/meeting-reminders \
  -H "Authorization: Bearer secure_cron_token_2024" \
  -H "Content-Type: application/json"
```

### 2. Set Up Cron Job (Automatic)

**Option A: Using cPanel/Hosting Provider**
```bash
# Add this cron job to run every minute
* * * * * curl -X POST https://your-domain.com/api/cron/meeting-reminders -H "Authorization: Bearer secure_cron_token_2024"
```

**Option B: Using Vercel Cron (Recommended)**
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

**Option C: Using GitHub Actions**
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

## 🧪 Testing Instructions

### Test Scenario:
1. **Create a meeting** 16 minutes from now
2. **Invite faculty** members as attendees
3. **Faculty accepts** the meeting
4. **Wait** until 15 minutes before meeting time
5. **Check** if WhatsApp reminder is sent

### Manual Test:
```bash
# Check what meetings are due for reminders
curl -X GET http://localhost:3000/api/cron/meeting-reminders \
  -H "Authorization: Bearer secure_cron_token_2024"

# Trigger reminders manually
curl -X POST http://localhost:3000/api/cron/meeting-reminders \
  -H "Authorization: Bearer secure_cron_token_2024"
```

## 📱 Expected WhatsApp Message
```
⏰ *Meeting Reminder*

📝 *Title:* Team Meeting
⏰ *Starting in 15 minutes at:* 2:00 PM
📍 *Location:* Conference Room A
⏱️ *Duration:* 60 minutes

🚀 Get ready! Your meeting starts soon.
```

## 🔍 Verification

After setting up:
1. ✅ Cron job runs every minute
2. ✅ Checks for meetings starting in 13-17 minutes
3. ✅ Only sends to faculty who accepted
4. ✅ Marks meeting as `reminderSent: true`
5. ✅ Prevents duplicate reminders

## 🚨 Important Notes
- **Timing**: Cron must run every minute for accuracy
- **Authorization**: Uses CRON_SECRET for security
- **One-time**: Each meeting gets only one reminder
- **Accepted Only**: Declined/pending attendees get nothing
- **WhatsApp Required**: Faculty must have WhatsApp numbers stored