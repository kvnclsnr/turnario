import { MonthPickerSheet } from '@/features/calendar/MonthPickerSheet';
import { DaySheet } from '@/features/day/DaySheet';
import { RotationSheet } from '@/features/rotations/RotationSheet';
import { ShiftTypeSheet } from '@/features/shiftTypes/ShiftTypeSheet';
import { VacationLookSheet } from '@/features/shiftTypes/VacationLookSheet';
import { VacationSheet } from '@/features/vacations/VacationSheet';
import { useUiStore } from '@/state/uiStore';

/** The one place where main panels are shown. */
export function SheetHost() {
  const sheet = useUiStore((state) => state.sheet);
  const closeSheet = useUiStore((state) => state.closeSheet);
  switch (sheet?.type) {
    case 'day':
      return <DaySheet key={sheet.date} date={sheet.date} initialView={sheet.view} onClose={closeSheet} />;
    case 'monthPicker':
      return <MonthPickerSheet onClose={closeSheet} />;
    case 'rotation':
      return <RotationSheet id={sheet.id} startDate={sheet.startDate} onClose={closeSheet} />;
    case 'vacation':
      return <VacationSheet id={sheet.id} startDate={sheet.startDate} endDate={sheet.endDate} onClose={closeSheet} />;
    case 'shiftType':
      return <ShiftTypeSheet id={sheet.id} onClose={closeSheet} />;
    case 'vacationLook':
      return <VacationLookSheet onClose={closeSheet} />;
    default:
      return null;
  }
}
