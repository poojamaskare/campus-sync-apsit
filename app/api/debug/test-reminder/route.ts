import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { whatsappService } from "@/lib/whatsapp"
import { ObjectId } from "mongodb"

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "hod") {
      return NextResponse.json({ error: "Only HOD can test reminders" }, { status: 403 })
    }

    const { minutesFromNow } = await request.json()
    const testMinutes = minutesFromNow || 16

    const db = await getDatabase()
    
    // Create a test meeting
    const testMeetingTime = new Date(Date.now() + testMinutes * 60 * 1000)
    
    // Get a faculty member to invite
    const faculty = await db.collection("users")
      .findOne({ 
        role: "faculty",
        organizationId: user.organizationId,
        $or: [
          { whatsappNumber: { $exists: true, $ne: "" } },
          { "notificationPreferences.whatsappNumber": { $exists: true, $ne: "" } }
        ]
      })

    if (!faculty) {
      return NextResponse.json({ 
        error: "No faculty with WhatsApp number found for testing" 
      }, { status: 400 })
    }

    const testMeeting = {
      title: `TEST Meeting - 15min Reminder`,
      description: "This is a test meeting to verify 15-minute reminders",
      dateTime: testMeetingTime,
      duration: 30,
      location: "Test Room",
      type: "test",
      attendees: [
        {
          userId: new ObjectId(faculty._id),
          status: "accepted", // Auto-accept for testing
          responseDate: new Date()
        }
      ],
      createdBy: new ObjectId(user._id),
      organizationId: typeof user.organizationId === 'string' 
        ? new ObjectId(user.organizationId) 
        : user.organizationId,
      status: "scheduled",
      createdAt: new Date(),
      updatedAt: new Date(),
      reminderSent: false // Ensure reminder can be sent
    }

    const result = await db.collection("meetings").insertOne(testMeeting)

    return NextResponse.json({
      success: true,
      message: `Test meeting created! Reminder should be sent at ${new Date(testMeetingTime.getTime() - 15 * 60 * 1000).toLocaleTimeString()}`,
      meeting: {
        _id: result.insertedId,
        title: testMeeting.title,
        dateTime: testMeeting.dateTime,
        reminderTime: new Date(testMeetingTime.getTime() - 15 * 60 * 1000),
        attendee: {
          name: faculty.name,
          whatsappNumber: faculty.whatsappNumber || faculty.notificationPreferences?.whatsappNumber
        }
      },
      nextSteps: [
        "1. Wait until reminder time",
        "2. Check WhatsApp for reminder message",
        "3. Or manually trigger: POST /api/cron/meeting-reminders",
        `4. Meeting will start at ${testMeetingTime.toLocaleTimeString()}`
      ]
    })

  } catch (error) {
    console.error("Test meeting creation error:", error)
    return NextResponse.json({ error: "Test failed" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "hod") {
      return NextResponse.json({ error: "Only HOD can test reminders" }, { status: 403 })
    }

    return NextResponse.json({
      message: "Test meeting reminder system",
      instructions: {
        "POST": "Create a test meeting with 15-minute reminder",
        "body": {
          "minutesFromNow": 16
        },
        "example": "Creates meeting 16 minutes from now, reminder sent at 1 minute from now"
      },
      endpoints: {
        "create_test": "POST /api/debug/test-reminder",
        "manual_trigger": "POST /api/cron/meeting-reminders",
        "check_status": "GET /api/cron/meeting-reminders"
      }
    })

  } catch (error) {
    return NextResponse.json({ error: "Failed to get test info" }, { status: 500 })
  }
}