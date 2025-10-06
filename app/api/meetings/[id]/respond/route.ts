import { type NextRequest, NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { ObjectId } from "mongodb"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const { id } = await params
    const { response, userId } = await request.json()

    // Validate the response
    if (!['accepted', 'declined'].includes(response)) {
      return NextResponse.json({ error: "Invalid response. Must be 'accepted' or 'declined'" }, { status: 400 })
    }

    // Check if the meeting exists
    const meeting = await db.collection("meetings").findOne({ _id: new ObjectId(id) })

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 })
    }

    // Check if the user is an attendee of this meeting
    const userIdToUpdate = userId || user._id
    const attendeeIndex = meeting.attendees?.findIndex((a: any) => 
      a.userId.toString() === userIdToUpdate.toString()
    )

    if (attendeeIndex === -1 || attendeeIndex === undefined) {
      return NextResponse.json({ error: "User is not an attendee of this meeting" }, { status: 403 })
    }

    // Check if user is updating their own response or if HOD is updating someone else's
    if (userIdToUpdate !== user._id && user.role !== 'hod') {
      return NextResponse.json({ error: "You can only update your own meeting response" }, { status: 403 })
    }

    // Update the attendee's response
    const updateResult = await db.collection("meetings").updateOne(
      { 
        _id: new ObjectId(id),
        "attendees.userId": new ObjectId(userIdToUpdate)
      },
      { 
        $set: { 
          "attendees.$.status": response,
          "attendees.$.responseDate": new Date()
        } 
      }
    )

    if (updateResult.matchedCount === 0) {
      return NextResponse.json({ error: "Failed to update meeting response" }, { status: 500 })
    }

    // Get the updated meeting to return
    const updatedMeeting = await db.collection("meetings").findOne({ _id: new ObjectId(id) })

    if (!updatedMeeting) {
      return NextResponse.json({ error: "Meeting not found after update" }, { status: 500 })
    }

    // Populate attendee details for the response
    const attendeeIds = updatedMeeting.attendees?.map((a: any) => new ObjectId(a.userId)) || []
    const attendees = await db.collection("users")
      .find({ _id: { $in: attendeeIds } })
      .project({ name: 1, email: 1, role: 1 })
      .toArray()

    const populatedMeeting = {
      ...updatedMeeting,
      attendees: updatedMeeting.attendees?.map((a: any) => ({
        ...a,
        user: attendees.find(user => user._id.toString() === a.userId.toString())
      })) || []
    }

    return NextResponse.json({ 
      message: "Meeting response updated successfully",
      meeting: populatedMeeting 
    })

  } catch (error) {
    console.error("Error updating meeting response:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}