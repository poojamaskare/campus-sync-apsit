# Adding WhatsApp Numbers to Existing Users

Since the WhatsApp notification feature requires users to have WhatsApp numbers stored in the database, here are the ways to add them:

## Method 1: Direct MongoDB Update (Quickest)

Based on your MongoDB screenshot, you can directly update the user documents:

```javascript
// Update Vishal Badgujar
db.users.updateOne(
  { _id: ObjectId("68a36e024a572f427d02a067") },
  { $set: { whatsappNumber: "919876543210" } }
)

// Update Sayle Lapalikar  
db.users.updateOne(
  { _id: ObjectId("68a375295a9e36e506686ef4") },
  { $set: { whatsappNumber: "919876543211" } }
)

// Update Roshna Sangale
db.users.updateOne(
  { _id: ObjectId("68a3756e1d30028ce84a5aa7") },
  { $set: { whatsappNumber: "919876543212" } }
)
```

## Method 2: Bulk Update API (For HOD)

I've created a debug API endpoint for bulk updates:

### 1. Check users without WhatsApp numbers:
```bash
GET http://localhost:3000/api/debug/bulk-whatsapp
```

### 2. Bulk update WhatsApp numbers:
```bash
POST http://localhost:3000/api/debug/bulk-whatsapp
Content-Type: application/json

{
  "updates": [
    { "userId": "68a36e024a572f427d02a067", "whatsappNumber": "919876543210" },
    { "userId": "68a375295a9e36e506686ef4", "whatsappNumber": "919876543211" },
    { "userId": "68a3756e1d30028ce84a5aa7", "whatsappNumber": "919876543212" }
  ]
}
```

**Note:** Only HOD can use this API endpoint for security.

## Method 3: Profile Page (Individual)

Each user can add their WhatsApp number through their profile page:
1. Login to the system
2. Go to Profile page
3. Edit notification preferences
4. Add WhatsApp number
5. Save changes

## WhatsApp Number Format

- Include country code (e.g., 91 for India)
- Remove spaces, hyphens, or other characters
- Example: `919876543210` (not `+91 98765 43210`)

## Testing WhatsApp Notifications

After adding WhatsApp numbers:

1. **Create a test meeting** with faculty as attendees
2. **Check console logs** for WhatsApp sending attempts
3. **Check WhatsApp API response** in the logs

### Example Console Output:
```
WhatsApp Service: Sending meeting invitations for Test Meeting
Total attendees to notify: 2
Processing attendee: Vishal Badgujar, WhatsApp: 919876543210
Sending WhatsApp to 919876543210
Meeting invitation sent successfully to Vishal Badgujar
```

## Troubleshooting

If notifications still don't work after adding WhatsApp numbers:

1. **Check WHAPI_TOKEN** in .env file
2. **Verify WhatsApp API status** in logs
3. **Test with a single user** first
4. **Check console logs** for detailed error messages

The enhanced logging will show exactly what's happening during the WhatsApp sending process.