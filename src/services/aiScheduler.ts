import { DAYS, PERIODS } from '../data/seedData';
import type {
  CampusResource,
  CampusUser,
  ClassSection,
  LecturerAvailability,
  RescheduleProposal,
  TimetableSlot,
} from '../types/campus';

export function isRoomFree(
  timetables: TimetableSlot[],
  roomId: string,
  day: string,
  period: string
): boolean {
  return !timetables.some((t) => t.roomId === roomId && t.day === day && t.period === period);
}

export function isLecturerFree(
  timetables: TimetableSlot[],
  lecturerId: string,
  day: string,
  period: string
): boolean {
  return !timetables.some(
    (t) => t.lecturerId === lecturerId && t.day === day && t.period === period
  );
}

export function getStudentFreePeriods(
  timetables: TimetableSlot[],
  branch: string,
  semester: string,
  section?: ClassSection
): Array<{ day: string; period: string }> {
  const occupied = new Set(
    timetables
      .filter(
        (t) =>
          t.branch === branch &&
          t.semester === semester &&
          (!section || t.section === section)
      )
      .map((t) => `${t.day}__${t.period}`)
  );
  const free: Array<{ day: string; period: string }> = [];
  for (const day of DAYS) {
    for (const period of PERIODS) {
      if (!occupied.has(`${day}__${period}`)) {
        free.push({ day, period });
      }
    }
  }
  return free;
}

export async function generateAiRescheduleProposals({
  request,
  timetables,
  users,
  campusResources,
}: {
  request: LecturerAvailability;
  timetables: TimetableSlot[];
  users: CampusUser[];
  campusResources: CampusResource[];
}): Promise<{
  source: string;
  affectedClasses: TimetableSlot[];
  proposals: RescheduleProposal[];
  message: string;
}> {
  const affectedClasses = timetables.filter(
    (t) =>
      t.lecturerId === request.lecturerId &&
      t.day === request.day &&
      request.periods.includes(t.period)
  );

  if (affectedClasses.length === 0) {
    return {
      source: 'local-solver',
      affectedClasses: [],
      proposals: [],
      message: 'No scheduled classes conflict with this unavailability window.',
    };
  }

  const lecturers = users.filter((u) => u.role === 'lecturer' && u.active !== false);
  const rooms = campusResources.filter(
    (r) => (r.type === 'classroom' || r.type === 'lab') && r.status !== 'Offline'
  );

  const freePeriodsMap: Record<string, Array<{ day: string; period: string }>> = {};
  for (const cls of affectedClasses) {
    const key = `${cls.branch}__${cls.semester}__${cls.section}`;
    if (!freePeriodsMap[key]) {
      freePeriodsMap[key] = getStudentFreePeriods(
        timetables,
        cls.branch,
        cls.semester,
        cls.section
      );
    }
  }

  let aiSuggestions: Array<Record<string, string>> | null = null;
  let source = 'deterministic-solver';

  try {
    const resp = await fetch('/api/ai/reschedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        request,
        affectedClasses,
        availableLecturers: lecturers.map((l) => ({
          id: l.id,
          name: l.name,
          departments: l.departments || [l.department],
          subjects: l.subjects || [],
        })),
        availableRooms: rooms.map((r) => ({ id: r.id, name: r.name, type: r.type })),
        freePeriods: freePeriodsMap,
      }),
    });

    if (resp.ok) {
      const data = await resp.json();
      if (data?.source === 'gemini-api' && Array.isArray(data.suggestions)) {
        aiSuggestions = data.suggestions;
        source = 'gemini-api';
      }
    }
  } catch {
    // Fallback to deterministic solver
  }

  const proposals: RescheduleProposal[] = [];
  const virtualTimetable = [...timetables];

  for (const cls of affectedClasses) {
    const aiMatch = aiSuggestions?.find((s) => s.originalSlotId === cls.id);
    if (aiMatch) {
      proposals.push({
        id: `prop_${cls.id}_${Date.now()}`,
        requestId: request.id,
        originalSlot: cls,
        originalSlotId: cls.id,
        strategy:
          aiMatch.strategy === 'reschedule_slot' ? 'reschedule_slot' : 'substitute_lecturer',
        newDay: aiMatch.newDay || cls.day,
        newPeriod: aiMatch.newPeriod || cls.period,
        newLecturerId: aiMatch.newLecturerId || cls.lecturerId,
        newLecturerName: aiMatch.newLecturerName || cls.lecturerName,
        newRoomId: aiMatch.newRoomId || cls.roomId,
        newRoomName: aiMatch.newRoomName || cls.roomName,
        reasoning: aiMatch.reasoning || 'Conflict-free AI timetable adjustment.',
        conflictFree: true,
        approvalStatus: 'Pending Approval',
      });
      continue;
    }

    // Strategy A: Substitute lecturer in the exact same slot
    const sameSlotSub = lecturers.find((l) => {
      if (l.id === request.lecturerId) return false;
      const depts = l.departments || [l.department];
      const teachesBranch = depts.includes(cls.branch);
      return teachesBranch && isLecturerFree(virtualTimetable, l.id, cls.day, cls.period);
    });

    if (sameSlotSub) {
      virtualTimetable.push({
        ...cls,
        lecturerId: sameSlotSub.id,
        lecturerName: sameSlotSub.name,
      });
      proposals.push({
        id: `prop_${cls.id}_${Date.now()}`,
        requestId: request.id,
        originalSlot: cls,
        originalSlotId: cls.id,
        strategy: 'substitute_lecturer',
        newDay: cls.day,
        newPeriod: cls.period,
        newLecturerId: sameSlotSub.id,
        newLecturerName: sameSlotSub.name,
        newRoomId: cls.roomId,
        newRoomName: cls.roomName,
        reasoning: `Assigned ${sameSlotSub.name} (cross-department faculty for ${cls.branch} ${cls.section}) in the same slot with zero conflicts.`,
        conflictFree: true,
        approvalStatus: 'Pending Approval',
      });
      continue;
    }

    // Strategy B: Move to a free period for that branch/sem/section
    const studentFree = freePeriodsMap[`${cls.branch}__${cls.semester}__${cls.section}`] || [];
    for (const slot of studentFree) {
      if (slot.day === request.day) continue;
      const origLecFree = isLecturerFree(virtualTimetable, cls.lecturerId, slot.day, slot.period);
      const freeRoom = rooms.find((r) => isRoomFree(virtualTimetable, r.id, slot.day, slot.period));
      if (origLecFree && freeRoom) {
        virtualTimetable.push({
          ...cls,
          day: slot.day,
          period: slot.period,
          roomId: freeRoom.id,
          roomName: freeRoom.name,
        });
        proposals.push({
          id: `prop_${cls.id}_${Date.now()}`,
          requestId: request.id,
          originalSlot: cls,
          originalSlotId: cls.id,
          strategy: 'reschedule_slot',
          newDay: slot.day,
          newPeriod: slot.period,
          newLecturerId: cls.lecturerId,
          newLecturerName: cls.lecturerName,
          newRoomId: freeRoom.id,
          newRoomName: freeRoom.name,
          reasoning: `Rescheduled ${cls.section} to free period (${slot.day} ${slot.period}) in ${freeRoom.name} with ${cls.lecturerName}.`,
          conflictFree: true,
          approvalStatus: 'Pending Approval',
        });
        break;
      }
    }
  }

  return {
    source,
    affectedClasses,
    proposals,
    message:
      proposals.length > 0
        ? `Generated ${proposals.length} conflict-free rescheduling proposal(s).`
        : 'Could not auto-resolve all slots; manual adjustment needed.',
  };
}
