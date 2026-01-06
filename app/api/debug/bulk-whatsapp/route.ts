import { type NextRequest, NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { ObjectId } from "mongodb"

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()

    // Only allow HOD to bulk update WhatsApp numbers
    if (!user || user.role !== "hod") {
      return NextResponse.json({ error: "Access denied. Only HOD can perform bulk updates." }, { status: 403 })
    }

    const { updates } = await request.json()
    
    if (!updates || !Array.isArray(updates)) {
      return NextResponse.json({ error: "Invalid updates format. Expected array." }, { status: 400 })
    }

    const db = await getDatabase()
    let successCount = 0
    let errorCount = 0
    const results = []

    for (const update of updates) {
      try {
        const { userId, whatsappNumber } = update
        
        if (!userId || !whatsappNumber) {
          results.push({ userId, error: "Missing userId or whatsappNumber" })
          errorCount++
          continue
        }

        const result = await db.collection("users").updateOne(
          { _id: new ObjectId(userId) },
          { $set: { whatsappNumber: whatsappNumber.trim() } }
        )

        if (result.matchedCount > 0) {
          results.push({ userId, success: true })
          successCount++
        } else {
          results.push({ userId, error: "User not found" })
          errorCount++
        }
      } catch (updateError: any) {
        results.push({ userId: update.userId, error: updateError?.message || "Unknown error" })
        errorCount++
      }
    }

    return NextResponse.json({
      success: true,
      message: `Updated ${successCount} users, ${errorCount} errors`,
      results,
      summary: { successCount, errorCount }
    })

  } catch (error) {
    console.error("Error in bulk WhatsApp update:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// GET endpoint to show current users without WhatsApp numbers
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()

    if (!user || user.role !== "hod") {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    const db = await getDatabase()
    
    // Find users without WhatsApp numbers in the same organization
    const orgId = typeof user.organizationId === 'string' 
      ? new ObjectId(user.organizationId) 
      : user.organizationId

    const usersWithoutWhatsApp = await db.collection("users")
      .find({
        organizationId: orgId,
        $or: [
          { whatsappNumber: { $exists: false } },
          { whatsappNumber: null },
          { whatsappNumber: "" }
        ]
      })
      .project({ _id: 1, name: 1, email: 1, role: 1 })
      .toArray()

    return NextResponse.json({
      users: usersWithoutWhatsApp,
      count: usersWithoutWhatsApp.length,
      example: {
        endpoint: "/api/debug/bulk-whatsapp",
        method: "POST",
        body: {
          updates: [
            { userId: "68a36e024a572f427d02a067", whatsappNumber: "919876543210" },
            { userId: "68a375295a9e36e506686ef4", whatsappNumber: "919876543211" }
          ]
        }
      }
    })

  } catch (error) {
    console.error("Error fetching users:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}