import { NextRequest, NextResponse } from 'next/server'
import { getDatabase } from '@/lib/mongodb'
import { whatsappService } from '@/lib/whatsapp'
import { ObjectId } from 'mongodb'

export async function POST(request: NextRequest) {
  try {
    // Verify cron secret for security
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const db = await getDatabase()
    const now = new Date()
    
    // Calculate the exact time range for meetings that should get 15-minute reminders now
    // We want meetings that start 13-17 minutes from now (15 ± 2 minute buffer)
    const meetingStart = new Date(now.getTime() + 13 * 60 * 1000) // 13 minutes from now
    const meetingEnd = new Date(now.getTime() + 17 * 60 * 1000) // 17 minutes from now

    console.log(`Current time: ${now.toISOString()}`)
    console.log(`Looking for meetings starting between: ${meetingStart.toISOString()} and ${meetingEnd.toISOString()}`)

    // Find meetings starting in ~15 minutes
    const upcomingMeetings = await db.collection("meetings").find({
      status: "scheduled",
      dateTime: {
        $gte: meetingStart,
        $lte: meetingEnd
      },
      // Only meetings that haven't had reminders sent yet
      reminderSent: { $ne: true }
    }).toArray()

    console.log(`Found ${upcomingMeetings.length} meetings needing reminders`)

    let remindersProcessed = 0
    let remindersSent = 0

    for (const meeting of upcomingMeetings) {
      try {
        // Get accepted attendees with user details
        const acceptedAttendeeIds = meeting.attendees
          ?.filter((attendee: any) => attendee.status === 'accepted')
          ?.map((attendee: any) => attendee.userId) || []

        // ALWAYS include the meeting creator (Kiran - HOD) in reminders
        const creatorIds = meeting.createdBy ? [meeting.createdBy] : []
        
        // Combine accepted attendees and creator, remove duplicates
        const allRecipientIds = [...new Set([...acceptedAttendeeIds, ...creatorIds])]

        if (allRecipientIds.length === 0) {
          console.log(`No recipients for meeting: ${meeting.title}`)
          continue
        }

        // Get user details including WhatsApp numbers
        const recipients = await db.collection("users")
          .find({ _id: { $in: allRecipientIds } })
          .project({ name: 1, email: 1, whatsappNumber: 1 })
          .toArray()

        const attendeesWithUsers = allRecipientIds.map((userId: ObjectId) => ({
          userId,
          user: recipients.find((u: any) => u._id.toString() === userId.toString())
        }))

        // Filter attendees who have WhatsApp numbers
        const attendeesWithWhatsApp = attendeesWithUsers.filter(
          (attendee: any) => attendee.user?.whatsappNumber
        )

        console.log(`Meeting: ${meeting.title}`)
        console.log(`- Accepted attendees: ${acceptedAttendeeIds.length}`)
        console.log(`- Creator included: ${creatorIds.length > 0 ? 'Yes' : 'No'}`)
        console.log(`- Total recipients with WhatsApp: ${attendeesWithWhatsApp.length}`)

        if (attendeesWithWhatsApp.length === 0) {
          console.log(`No recipients with WhatsApp numbers for meeting: ${meeting.title}`)
        } else {
          // Send WhatsApp reminders
          const sent = await whatsappService.sendMeetingReminder(meeting, attendeesWithWhatsApp)
          
          if (sent) {
            remindersSent++
            console.log(`Reminders sent for meeting: ${meeting.title}`)
          } else {
            console.error(`Failed to send reminders for meeting: ${meeting.title}`)
          }
        }

        // Mark meeting as reminder sent (regardless of WhatsApp success)
        await db.collection("meetings").updateOne(
          { _id: meeting._id },
          { 
            $set: { 
              reminderSent: true,
              reminderSentAt: new Date()
            }
          }
        )

        remindersProcessed++

      } catch (meetingError) {
        console.error(`Error processing reminder for meeting ${meeting.title}:`, meetingError)
      }
    }

    console.log(`Meeting reminders processed: ${remindersProcessed}, WhatsApp reminders sent: ${remindersSent}`)

    return NextResponse.json({
      success: true,
      processed: remindersProcessed,
      sent: remindersSent,
      message: `Processed ${remindersProcessed} meeting reminders, sent ${remindersSent} WhatsApp notifications`
    })

  } catch (error) {
    console.error('Error in meeting reminders cron:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Allow GET for testing
export async function GET(request: NextRequest) {
  // Check authorization
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  return NextResponse.json({
    message: 'Meeting reminders cron endpoint is active',
    timestamp: new Date().toISOString()
  })
}