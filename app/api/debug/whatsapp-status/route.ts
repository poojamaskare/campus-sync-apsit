import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { ObjectId } from "mongodb"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Not logged in" }, { status: 401 })
    }

    const db = await getDatabase()
    
    // Check user's WhatsApp setup
    const userDoc = await db.collection("users").findOne({ _id: new ObjectId(user._id) })
    
    const whatsappStatus = {
      userId: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      mainWhatsApp: userDoc?.whatsappNumber || null,
      notificationWhatsApp: userDoc?.notificationPreferences?.whatsappNumber || null,
      notificationsEnabled: userDoc?.notificationPreferences?.enabled !== false,
      hasWhatsAppNumber: !!(userDoc?.whatsappNumber || userDoc?.notificationPreferences?.whatsappNumber)
    }

    // Check recent meetings created by or including this user
    const recentMeetings = await db.collection("meetings")
      .find({
        $or: [
          { createdBy: new ObjectId(user._id) },
          { "attendees.userId": new ObjectId(user._id) }
        ],
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
      })
      .sort({ createdAt: -1 })
      .limit(5)
      .toArray()

    // Check WHAPI token status
    const whapiToken = process.env.WHAPI_TOKEN
    const tokenStatus = {
      exists: !!whapiToken,
      length: whapiToken ? whapiToken.length : 0,
      prefix: whapiToken ? whapiToken.substring(0, 8) + "..." : "Not set"
    }

    return NextResponse.json({
      whatsappStatus,
      recentMeetings: recentMeetings.map(m => ({
        _id: m._id,
        title: m.title,
        dateTime: m.dateTime,
        createdBy: m.createdBy.toString() === user._id ? "YOU" : "OTHER",
        attendees: m.attendees?.length || 0,
        createdAt: m.createdAt
      })),
      tokenStatus,
      debugInfo: {
        currentTime: new Date().toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
      }
    })

  } catch (error) {
    console.error("Debug WhatsApp error:", error)
    return NextResponse.json({ error: "Debug failed" }, { status: 500 })
  }
}