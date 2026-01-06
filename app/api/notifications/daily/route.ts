import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { whatsappService } from "@/lib/whatsapp"
import { ObjectId } from "mongodb"

export async function POST() {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has WhatsApp notifications enabled
    const prefWhatsApp = user.notificationPreferences?.whatsappNumber?.trim()
    const mainWhatsApp = user.whatsappNumber?.trim()
    const whatsappNumber = (prefWhatsApp && prefWhatsApp !== '') ? prefWhatsApp : 
                          (mainWhatsApp && mainWhatsApp !== '') ? mainWhatsApp : null
    const notificationsEnabled = user.notificationPreferences?.enabled !== false

    if (!whatsappNumber || !notificationsEnabled) {
      return NextResponse.json({ 
        error: "WhatsApp notifications not configured or disabled" 
      }, { status: 400 })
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

    // Send WhatsApp notification
    const success = await whatsappService.sendDailyNotification(user, timetables)

    if (success) {
      return NextResponse.json({ 
        message: "Daily timetable notification sent successfully" 
      }, { status: 200 })
    } else {
      return NextResponse.json({ 
        error: "Failed to send WhatsApp notification" 
      }, { status: 500 })
    }

  } catch (error) {
    console.error("Send daily notification error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// GET endpoint to preview what the notification would look like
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

    // Extract today's slots from all assigned timetables
    const todaySlots: any[] = []
    
    timetables.forEach(timetable => {
      const daySlots = timetable.slots.filter((slot: any) => 
        slot.dayOfWeek === todayDayName
      )
      todaySlots.push(...daySlots)
    })

    // Format the message preview
    const messagePreview = whatsappService.formatDailyTimetable(user, todaySlots, today)

    return NextResponse.json({ 
      preview: messagePreview,
      slotsCount: todaySlots.length,
      dayOfWeek: todayDayName,
      hasWhatsAppNumber: !!(user.notificationPreferences?.whatsappNumber || user.whatsappNumber)
    }, { status: 200 })

  } catch (error) {
    console.error("Preview daily notification error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}