import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { ObjectId } from "mongodb"

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { name, whatsappNumber, notificationPreferences, status, isManualOffline } = await request.json()

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: "Name is required and must be a non-empty string" }, { status: 400 })
    }

    // Validate WhatsApp number if provided
    if (whatsappNumber && whatsappNumber.trim() && (typeof whatsappNumber !== 'string' || !/^[\+]?[\d\s\-\(\)]{7,15}$/.test(whatsappNumber.replace(/\s/g, '')))) {
      return NextResponse.json({ error: "Please enter a valid WhatsApp number (7-15 digits)" }, { status: 400 })
    }

    // Validate notification preferences if provided
    if (notificationPreferences) {
      if (notificationPreferences.whatsappNumber && 
          !/^[\+]?[\d\s\-\(\)]{7,15}$/.test(notificationPreferences.whatsappNumber.replace(/\s/g, ''))) {
        return NextResponse.json({ error: "Please enter a valid notification WhatsApp number" }, { status: 400 })
      }
      
      if (notificationPreferences.notificationTime && 
          !/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(notificationPreferences.notificationTime)) {
        return NextResponse.json({ error: "Please enter a valid time format (HH:mm)" }, { status: 400 })
      }
    }

    const db = await getDatabase()
    
    // Prepare update object
    const updateFields: any = {
      name: name.trim(),
      updatedAt: new Date()
    }

    // Add WhatsApp number if provided, or remove if empty
    if (whatsappNumber && whatsappNumber.trim()) {
      updateFields.whatsappNumber = whatsappNumber.trim()
    } else if (whatsappNumber === '') {
      // If empty string is sent, remove the field
      updateFields.$unset = { whatsappNumber: 1 }
    }

    // Handle notification preferences
    if (notificationPreferences) {
      const trimmedWhatsApp = notificationPreferences.whatsappNumber?.trim()
      updateFields.notificationPreferences = {
        whatsappNumber: trimmedWhatsApp && trimmedWhatsApp !== '' ? trimmedWhatsApp : null,
        notificationTime: notificationPreferences.notificationTime || '',
        enabled: notificationPreferences.enabled !== undefined ? notificationPreferences.enabled : true
      }
    }

    // Handle status updates
    if (status !== undefined) {
      updateFields.status = status
    }
    
    if (isManualOffline !== undefined) {
      updateFields.isManualOffline = isManualOffline
    }

    // Update user in database
    const result = await db.collection("users").updateOne(
      { _id: new ObjectId(user._id) },
      updateFields.$unset ? updateFields : { $set: updateFields }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Get updated user data
    const updatedUser = await db.collection("users").findOne(
      { _id: new ObjectId(user._id) },
      { projection: { password: 0 } } // Exclude password from response
    )

    if (!updatedUser) {
      return NextResponse.json({ error: "Failed to fetch updated user" }, { status: 500 })
    }

    // Format user data for response
    const userResponse = {
      _id: updatedUser._id.toString(),
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      departmentName: updatedUser.departmentName,
      organizationId: updatedUser.organizationId?.toString(),
      whatsappNumber: updatedUser.whatsappNumber || null,
      status: updatedUser.status || 'online',
      isManualOffline: updatedUser.isManualOffline || false,
      notificationPreferences: updatedUser.notificationPreferences || {
        whatsappNumber: null,
        notificationTime: '08:00',
        enabled: true
      },
      createdAt: updatedUser.createdAt,
      updatedAt: updatedUser.updatedAt
    }

    return NextResponse.json({ 
      message: "Profile updated successfully",
      user: userResponse 
    })
  } catch (error) {
    console.error("Update profile error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}