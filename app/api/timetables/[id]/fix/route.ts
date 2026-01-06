import { NextRequest, NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { ObjectId } from "mongodb"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const db = await getDatabase()
    
    // Get the current timetable
    const timetable = await db.collection("timetables").findOne({ _id: new ObjectId(id) })
    if (!timetable) {
      return NextResponse.json({ error: "Timetable not found" }, { status: 404 })
    }

    // Find the Tuesday 2:40 PM slots and fix them
    const slots = timetable.slots || []
    
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i]
      
      // Fix Tuesday 2:40 PM slots
      if (slot.dayOfWeek === 'Tuesday' && slot.startTime === '14:40') {
        // If this slot has Vishal Badgujar, it should be ADL
        if (slot.faculty === 'Vishal Badgujar') {
          // Find ADL lab ID
          const adlLab = await db.collection('labs').findOne({ 
            name: { $regex: /advance.*devops.*lab/i } 
          })
          
          if (adlLab) {
            slots[i] = {
              ...slot,
              type: 'lab',
              labId: adlLab._id.toString(),
              subjectId: undefined,
              title: adlLab.name,
              abbreviation: adlLab.abbreviation
            }
            console.log(`Fixed slot ${i}: Set to ADL for Vishal Badgujar`)
          }
        }
        
        // If this slot has Sujata Ook, it should be DL
        if (slot.faculty === 'Sujata Ook') {
          // Find DL lab ID (DevOps Lab but not Advance DevOps Lab)
          const dlLab = await db.collection('labs').findOne({ 
            name: { $regex: /^devops.*lab/i, $not: { $regex: /advance/i } }
          })
          
          if (dlLab) {
            slots[i] = {
              ...slot,
              type: 'lab',
              labId: dlLab._id.toString(),
              subjectId: undefined,
              title: dlLab.name,
              abbreviation: dlLab.abbreviation
            }
            console.log(`Fixed slot ${i}: Set to DL for Sujata Ook`)
          }
        }
      }
    }

    // Update the timetable with fixed slots
    await db.collection("timetables").updateOne(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          slots: slots,
          updatedAt: new Date()
        } 
      }
    )

    return NextResponse.json({ 
      message: "Timetable fixed successfully",
      fixedSlots: slots.filter((s: any) => s.dayOfWeek === 'Tuesday' && s.startTime === '14:40')
    })
    
  } catch (error) {
    console.error("Fix timetable error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}