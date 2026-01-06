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

    const { searchParams } = new URL(request.url)
    const email = searchParams.get('email')

    if (!email) {
      return NextResponse.json({ error: "Email parameter is required" }, { status: 400 })
    }

    const db = await getDatabase()
    
    // Search for user by email in the same organization
    let query: any = { 
      email: { $regex: `^${email}$`, $options: 'i' } // Case insensitive exact match
    }

    // Filter by organization if user has one
    if (user.organizationId) {
      const orgId = typeof user.organizationId === 'string' 
        ? new ObjectId(user.organizationId) 
        : user.organizationId
      query.organizationId = orgId
    }

    const foundUser = await db.collection("users")
      .findOne(query, { 
        projection: { 
          _id: 1, 
          name: 1, 
          email: 1, 
          role: 1,
          whatsappNumber: 1
        }
      })

    if (foundUser) {
      return NextResponse.json({ 
        user: {
          userId: foundUser._id.toString(),
          name: foundUser.name,
          email: foundUser.email,
          role: foundUser.role
        }
      })
    } else {
      return NextResponse.json({ user: null })
    }

  } catch (error) {
    console.error("Error searching user by email:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}