import { type NextRequest, NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { whatsappService } from "@/lib/whatsapp"
import { ObjectId } from "mongodb"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // All authenticated users can view meetings

    const db = await getDatabase()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') // 'upcoming', 'completed', 'all'
    const limit = parseInt(searchParams.get('limit') || '10')

    let query: any = {}

    // Filter by organization
    if (user.organizationId) {
      const orgId = typeof user.organizationId === 'string' 
        ? new ObjectId(user.organizationId) 
        : user.organizationId
      query.organizationId = orgId
    }

    // Filter by status
    const now = new Date()
    if (status === 'upcoming') {
      query.dateTime = { $gte: now }
    } else if (status === 'completed') {
      query.dateTime = { $lt: now }
    }

    // For non-HOD users, only show meetings they're invited to or created
    if (user.role !== 'hod') {
      query.$or = [
        { createdBy: new ObjectId(user._id) },
        { attendees: { $elemMatch: { userId: new ObjectId(user._id) } } }
      ]
    }

    const meetings = await db.collection("meetings")
      .find(query)
      .sort({ dateTime: status === 'completed' ? -1 : 1 })
      .limit(limit)
      .toArray()

    // Populate attendee details
    const populatedMeetings = await Promise.all(
      meetings.map(async (meeting) => {
        const attendeeIds = meeting.attendees?.map((a: any) => new ObjectId(a.userId)) || []
        const attendees = await db.collection("users")
          .find({ _id: { $in: attendeeIds } })
          .project({ name: 1, email: 1, role: 1 })
          .toArray()

        const creator = await db.collection("users")
          .findOne({ 
            _id: typeof meeting.createdBy === 'string' 
              ? new ObjectId(meeting.createdBy) 
              : meeting.createdBy 
          }, { projection: { name: 1, email: 1, role: 1 } })

        return {
          ...meeting,
          attendees: meeting.attendees?.map((a: any) => ({
            ...a,
            user: attendees.find(user => user._id.toString() === a.userId.toString())
          })) || [],
          creator
        }
      })
    )

    return NextResponse.json({ meetings: populatedMeetings })

  } catch (error) {
    console.error("Error fetching meetings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // All authenticated users can create meetings
    // No role restrictions - any logged in user can create meetings

    const { title, description, dateTime, duration, location, attendees, type } = await request.json()

    if (!title || !dateTime) {
      return NextResponse.json({ error: "Title and date/time are required" }, { status: 400 })
    }

    const db = await getDatabase()

    // Prepare attendees list and automatically include the creator
    // First, handle temp attendees by looking up their real user IDs
    const processedAttendees = await Promise.all((attendees || []).map(async (attendee: any) => {
      if (attendee.userId.toString().startsWith('temp_') && attendee.email) {
        // Try to find the real user by email
        const realUser = await db.collection("users").findOne(
          { 
            email: attendee.email,
            organizationId: typeof user.organizationId === 'string' 
              ? new ObjectId(user.organizationId) 
              : user.organizationId
          },
          { projection: { _id: 1 } }
        )
        
        if (realUser) {
          return {
            userId: realUser._id,
            status: "invited",
            responseDate: null
          }
        } else {
          // Keep temp ID if user not found (external attendee)
          return {
            userId: attendee.userId, // Keep as string for temp IDs
            status: "invited",
            responseDate: null
          }
        }
      } else {
        return {
          userId: new ObjectId(attendee.userId),
          status: "invited",
          responseDate: null
        }
      }
    }))

    const attendeesList = processedAttendees

    // Check if creator is already in attendees list
    const creatorId = new ObjectId(user._id)
    const creatorAlreadyInvited = attendeesList.some((attendee: any) => 
      attendee.userId.toString() === creatorId.toString()
    )

    // If creator is not in attendees, add them with "accepted" status
    if (!creatorAlreadyInvited) {
      attendeesList.push({
        userId: creatorId,
        status: "accepted", // Creator automatically accepts
        responseDate: new Date()
      })
    } else {
      // If creator is in the list, update their status to accepted
      const creatorAttendee = attendeesList.find((attendee: any) => 
        attendee.userId.toString() === creatorId.toString()
      )
      if (creatorAttendee) {
        creatorAttendee.status = "accepted"
        creatorAttendee.responseDate = new Date()
      }
    }

    const meeting = {
      title,
      description: description || "",
      dateTime: new Date(dateTime),
      duration: duration || 60, // Default 60 minutes
      location: location || "",
      type: type || "general", // general, department, project, etc.
      attendees: attendeesList,
      createdBy: creatorId,
      organizationId: typeof user.organizationId === 'string' 
        ? new ObjectId(user.organizationId) 
        : user.organizationId,
      status: "scheduled", // scheduled, completed, cancelled
      createdAt: new Date(),
      updatedAt: new Date()
    }

    const result = await db.collection("meetings").insertOne(meeting)

    // Send WhatsApp invitations to attendees (excluding creator who auto-accepted)
    try {
      const attendeesToNotify = attendeesList.filter((attendee: any) => 
        attendee.userId.toString() !== creatorId.toString()
      )

      if (attendeesToNotify.length > 0) {
        // Get attendee details with WhatsApp numbers
        // Handle both real user IDs and temporary IDs (for users added by email)
        const realUserIds = attendeesToNotify
          .filter((a: any) => !a.userId.toString().startsWith('temp_'))
          .map((a: any) => new ObjectId(a.userId))
        
        const tempAttendees = attendeesToNotify
          .filter((a: any) => a.userId.toString().startsWith('temp_'))
        
        // Get users by ID
        const attendeeUsers = await db.collection("users")
          .find({ _id: { $in: realUserIds } })
          .project({ name: 1, email: 1, whatsappNumber: 1, notificationPreferences: 1 })
          .toArray()
        
        // For temp attendees, try to find users by email
        const tempAttendeeEmails = []
        for (const tempAttendee of tempAttendees) {
          // Find the original attendee data to get the email
          const originalAttendee = (attendees || []).find((a: any) => a.userId === tempAttendee.userId.toString())
          if (originalAttendee?.email) {
            tempAttendeeEmails.push(originalAttendee.email)
          }
        }
        
        const tempUsers = tempAttendeeEmails.length > 0 ? await db.collection("users")
          .find({ 
            email: { $in: tempAttendeeEmails },
            organizationId: typeof user.organizationId === 'string' 
              ? new ObjectId(user.organizationId) 
              : user.organizationId
          })
          .project({ name: 1, email: 1, whatsappNumber: 1, notificationPreferences: 1 })
          .toArray() : []

        const attendeesWithUsers = attendeesToNotify.map((attendee: any) => {
          let user = null
          
          if (attendee.userId.toString().startsWith('temp_')) {
            // For temp attendees, find user by email from original attendees array
            const originalAttendee = (attendees || []).find((a: any) => a.userId === attendee.userId.toString())
            if (originalAttendee?.email) {
              user = tempUsers.find((u: any) => u.email === originalAttendee.email)
            }
          } else {
            // For real attendees, find user by ID
            user = attendeeUsers.find((u: any) => u._id.toString() === attendee.userId.toString())
          }
          
          // Use the same WhatsApp number priority logic as the service
          let whatsappNumber = null
          if (user) {
            const prefWhatsApp = user.notificationPreferences?.whatsappNumber?.trim()
            const mainWhatsApp = user.whatsappNumber?.trim()
            whatsappNumber = (prefWhatsApp && prefWhatsApp !== '') ? prefWhatsApp : 
                           (mainWhatsApp && mainWhatsApp !== '') ? mainWhatsApp : null
          }

          return {
            ...attendee,
            user: user ? {
              ...user,
              whatsappNumber // Override with the correct WhatsApp number
            } : null
          }
        })

        // Send WhatsApp invitations
        console.log(`Attempting to send WhatsApp invitations for meeting: ${meeting.title}`)
        console.log(`Attendees with users:`, attendeesWithUsers.map((a: any) => ({
          name: a.user?.name,
          whatsappNumber: a.user?.whatsappNumber
        })))
        
        const invitationResult = await whatsappService.sendMeetingInvitation(
          meeting, 
          attendeesWithUsers
        )
        
        console.log(`WhatsApp invitation result:`, invitationResult)
      }
    } catch (whatsappError) {
      console.error("Failed to send WhatsApp invitations:", whatsappError)
      // Don't fail the meeting creation if WhatsApp fails
    }

    return NextResponse.json({ 
      success: true, 
      meetingId: result.insertedId,
      message: "Meeting created successfully" 
    })

  } catch (error) {
    console.error("Error creating meeting:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}