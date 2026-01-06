import { type NextRequest, NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { ObjectId } from "mongodb"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const now = new Date()

    let query: any = {}

    // Filter by organization
    if (user.organizationId) {
      const orgId = typeof user.organizationId === 'string' 
        ? new ObjectId(user.organizationId) 
        : user.organizationId
      query.organizationId = orgId
    }

    // Show meetings where user is invited, created, or if user is HOD (show all)
    if (user.role !== 'hod') {
      query.$or = [
        { createdBy: new ObjectId(user._id) },
        { attendees: { $elemMatch: { userId: new ObjectId(user._id) } } }
      ]
    }

    // Get all meetings that have started (we'll filter for ongoing ones in JavaScript)
    const meetings = await db.collection("meetings")
      .find(query)
      .sort({ dateTime: 1 })
      .toArray()

    // Process meetings to add progress information and filter truly ongoing ones
    const ongoingMeetings = []

    for (const meeting of meetings) {
      const startTime = new Date(meeting.dateTime)
      const endTime = new Date(startTime.getTime() + (meeting.duration * 60 * 1000))
      
      // Check if meeting is actually ongoing (started but not ended)
      if (now >= startTime && now <= endTime) {
        // Calculate progress
        const totalDuration = meeting.duration // in minutes
        const elapsed = Math.floor((now.getTime() - startTime.getTime()) / (1000 * 60)) // in minutes
        const percentage = Math.min(Math.round((elapsed / totalDuration) * 100), 100)

        // Populate attendee and creator details
        const attendeeIds = meeting.attendees?.map((a: any) => {
          // Handle both real ObjectIds and temp IDs
          if (a.userId.toString().startsWith('temp_')) {
            return null // Will handle these separately
          }
          return new ObjectId(a.userId)
        }).filter(Boolean) || []
        
        // Get real users
        const attendees = attendeeIds.length > 0 ? await db.collection("users")
          .find({ _id: { $in: attendeeIds } })
          .project({ name: 1, email: 1, role: 1 })
          .toArray() : []

        // Handle temp attendees by email lookup if needed
        const tempAttendees = meeting.attendees?.filter((a: any) => a.userId.toString().startsWith('temp_')) || []
        const tempUsers = []
        
        for (const tempAttendee of tempAttendees) {
          // In ongoing meetings, we might not have email stored, so skip temp users for now
          // This could be enhanced if needed to store email in meeting attendees
        }

        const creator = await db.collection("users")
          .findOne({ 
            _id: typeof meeting.createdBy === 'string' 
              ? new ObjectId(meeting.createdBy) 
              : meeting.createdBy 
          }, { projection: { name: 1, email: 1, role: 1 } })

        const processedMeeting = {
          _id: meeting._id,
          title: meeting.title,
          description: meeting.description || "",
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          location: meeting.location || "",
          type: meeting.type || "general",
          creator: creator || null,
          attendees: meeting.attendees?.map((a: any) => {
            // Skip temp attendees for now in ongoing meetings display
            if (a.userId.toString().startsWith('temp_')) {
              return null
            }
            
            const userInfo = attendees.find(user => user._id.toString() === a.userId.toString())
            return {
              _id: a.userId,
              name: userInfo?.name || "Unknown User",
              email: userInfo?.email || "",
              role: userInfo?.role || "",
              status: a.status || "invited"
            }
          }).filter(Boolean) || [],
          progress: {
            elapsed: elapsed,
            total: totalDuration,
            percentage: percentage
          }
        }

        ongoingMeetings.push(processedMeeting)
      }
    }

    return NextResponse.json({ ongoingMeetings })

  } catch (error) {
    console.error("Error fetching ongoing meetings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}