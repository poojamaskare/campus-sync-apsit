import { type NextRequest, NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { ObjectId } from "mongodb"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const { id } = await params

    const meeting = await db.collection("meetings").findOne({ _id: new ObjectId(id) })

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 })
    }

    // Check access permissions
    const hasAccess = 
      user.role === "hod" ||
      meeting.createdBy.toString() === user._id.toString() ||
      meeting.attendees?.some((a: any) => a.userId.toString() === user._id.toString())

    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    // Populate attendee details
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

    const populatedMeeting = {
      ...meeting,
      attendees: meeting.attendees?.map((a: any) => ({
        ...a,
        user: attendees.find(user => user._id.toString() === a.userId.toString())
      })) || [],
      creator
    }

    return NextResponse.json({ meeting: populatedMeeting })

  } catch (error) {
    console.error("Error fetching meeting:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const { id } = await params
    const updates = await request.json()

    const meeting = await db.collection("meetings").findOne({ _id: new ObjectId(id) })

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 })
    }

    // Creator or HOD can edit meetings
    const canEdit = 
      user.role === "hod" ||
      meeting.createdBy.toString() === user._id.toString()

    if (!canEdit) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    const allowedUpdates = ['title', 'description', 'dateTime', 'duration', 'location', 'attendees', 'type', 'status']
    const updateData: any = { updatedAt: new Date() }

    for (const key of allowedUpdates) {
      if (updates[key] !== undefined) {
        if (key === 'dateTime') {
          updateData[key] = new Date(updates[key])
        } else if (key === 'attendees') {
          updateData[key] = updates[key].map((attendee: any) => ({
            userId: new ObjectId(attendee.userId),
            status: attendee.status || "invited",
            responseDate: attendee.responseDate ? new Date(attendee.responseDate) : null
          }))
        } else {
          updateData[key] = updates[key]
        }
      }
    }

    await db.collection("meetings").updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )

    return NextResponse.json({ success: true, message: "Meeting updated successfully" })

  } catch (error) {
    console.error("Error updating meeting:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const { id } = await params

    const meeting = await db.collection("meetings").findOne({ _id: new ObjectId(id) })

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 })
    }

    // Creator, HOD, or faculty can delete meetings
    const canDelete = 
      user.role === "hod" ||
      user.role === "faculty" ||
      meeting.createdBy.toString() === user._id.toString()

    if (!canDelete) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    await db.collection("meetings").deleteOne({ _id: new ObjectId(id) })

    return NextResponse.json({ success: true, message: "Meeting deleted successfully" })

  } catch (error) {
    console.error("Error deleting meeting:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}