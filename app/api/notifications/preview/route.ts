import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { whatsappService } from "@/lib/whatsapp"
import { ObjectId } from "mongodb"

export async function GET() {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    let timetables: any[] = []

    if (user.role === "hod") {
      // HOD sees all timetables in their organization
      if (user.organizationId) {
        const orgId = typeof user.organizationId === 'string' 
          ? new ObjectId(user.organizationId) 
          : user.organizationId
        timetables = await db
          .collection("timetables")
          .find({ organizationId: orgId })
          .toArray()
      }
    } else {
      // Students/Faculty see timetables assigned to their groups
      const memberships = await db
        .collection("memberships")
        .find({ userId: new ObjectId(user._id) })
        .toArray()

      const groupIds = memberships.map((m) => m.groupId)
      if (groupIds.length > 0) {
        timetables = await db
          .collection("timetables")
          .find({ assignedGroups: { $in: groupIds } })
          .toArray()
      }
    }

    // Get today's date and day
    const today = new Date()
    const todayDayName = today.toLocaleDateString('en-US', { weekday: 'long' })

    // Hydrate faculty names in timetables
    const hydratedTimetables = await whatsappService.hydrateFacultyNames(timetables)

    // Extract today's slots from all assigned timetables
    const todaySlots: any[] = []
    
    hydratedTimetables.forEach(timetable => {
      const daySlots = timetable.slots.filter((slot: any) => 
        slot.dayOfWeek === todayDayName
      )
      todaySlots.push(...daySlots)
    })

    // Filter slots based on user role
    let filteredSlots: any[] = []
    
    if (user.role === 'student') {
      // Students get all their assigned slots
      filteredSlots = todaySlots
    } else if (user.role === 'faculty' || user.role === 'hod') {
      // Faculty/HOD only get slots where they are the instructor
      filteredSlots = todaySlots.filter(slot => {
        return (
          slot.faculty === user.name ||
          slot.facultyUserId === user._id ||
          (slot.title && slot.title.toLowerCase().includes(user.name.toLowerCase()))
        )
      })
    } else {
      filteredSlots = todaySlots
    }

    // Sort slots by start time
    const sortedSlots = filteredSlots.sort((a, b) => {
      const timeA = timeToMinutes(a.startTime)
      const timeB = timeToMinutes(b.startTime)
      return timeA - timeB
    })

    // Format the message preview
    const messagePreview = whatsappService.formatDailyTimetable(user, sortedSlots, today)

    // Get user's notification settings - filter out empty strings
    const prefWhatsApp = user.notificationPreferences?.whatsappNumber?.trim()
    const mainWhatsApp = user.whatsappNumber?.trim()
    const whatsappNumber = (prefWhatsApp && prefWhatsApp !== '') ? prefWhatsApp : 
                          (mainWhatsApp && mainWhatsApp !== '') ? mainWhatsApp : null
    
    const notificationTime = user.notificationPreferences?.notificationTime || "08:00"
    const notificationsEnabled = user.notificationPreferences?.enabled !== false

    return NextResponse.json({ 
      preview: messagePreview,
      slotsCount: sortedSlots.length,
      dayOfWeek: todayDayName,
      date: today.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      }),
      user: {
        name: user.name,
        role: user.role,
        whatsappNumber: whatsappNumber,
        notificationTime,
        notificationsEnabled
      },
      slots: sortedSlots.map(slot => ({
        title: slot.title,
        type: slot.type,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room || 'Not specified',
        batchName: slot.batchName || 'Not specified'
      }))
    }, { status: 200 })

  } catch (error) {
    console.error("Preview daily notification error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}