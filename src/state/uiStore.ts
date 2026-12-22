import { create } from 'zustand';

import { todayFrom, type CivilDate } from '@/domain/civilDate';
import { clampMonth, monthIndexOf, type MonthIndex } from '@/domain/monthGrid';
import type { RepeatedExtra } from '@/domain/repeats';
import { newPick, stepBackPick, touchDay, type PickEdge, type VacationPick } from '@/domain/vacationPick';

export type SheetRequest =
  | { type: 'day'; date: CivilDate; view?: 'manual' }
  | { type: 'monthPicker' }
  | { type: 'rotation'; id: string | null; startDate: CivilDate }
  | { type: 'vacation'; id: string | null; startDate: CivilDate; endDate: CivilDate }
  | { type: 'shiftType'; id: string | null }
  | { type: 'vacationLook' };

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
  undo: (() => Promise<void>) | null;
}

/** Waits for the person to decide what happens with the extras a change would repeat. */
export interface RepeatQuestion {
  extras: RepeatedExtra[];
  answer: (removeThem: boolean) => void;
}

interface UiState {
  month: MonthIndex;
  selectedDate: CivilDate | null;
  /** While set, touching the calendar chooses vacation dates. */
  vacationPick: VacationPick | null;
  sheet: SheetRequest | null;
  toast: ToastMessage | null;
  repeatQuestion: RepeatQuestion | null;
  welcomeOpen: boolean;
  setMonth: (month: MonthIndex) => void;
  selectDate: (date: CivilDate | null) => void;
  pickVacation: (startDate: CivilDate | null) => void;
  touchVacationDay: (date: CivilDate) => void;
  editVacationEdge: (edge: PickEdge | null) => void;
  setVacationRange: (startDate: CivilDate, endDate: CivilDate) => void;
  stepBackVacationPick: () => void;
  cancelVacationPick: () => void;
  leaveCalendar: () => void;
  openSheet: (sheet: SheetRequest) => void;
  closeSheet: () => void;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: () => void;
  setRepeatQuestion: (question: RepeatQuestion | null) => void;
  setWelcomeOpen: (open: boolean) => void;
}

let toastId = 0;

export const useUiStore = create<UiState>((set) => ({
  month: monthIndexOf(todayFrom(new Date())),
  selectedDate: null,
  vacationPick: null,
  sheet: null,
  toast: null,
  repeatQuestion: null,
  welcomeOpen: false,
  setMonth: (month) => set({ month: clampMonth(month) }),
  // While vacations are being chosen there is no chosen day, whoever asks for it.
  selectDate: (selectedDate) => set((state) => (state.vacationPick ? {} : { selectedDate })),
  pickVacation: (startDate) => set({ vacationPick: newPick(startDate), sheet: null, selectedDate: null }),
  touchVacationDay: (date) => set(({ vacationPick }) => (vacationPick ? { vacationPick: touchDay(vacationPick, date) } : {})),
  editVacationEdge: (editing) =>
    set(({ vacationPick }) => (vacationPick ? { vacationPick: { ...vacationPick, editing, rejected: false } } : {})),
  setVacationRange: (startDate, endDate) => set({ vacationPick: newPick(startDate, endDate) }),
  stepBackVacationPick: () => set(({ vacationPick }) => ({ vacationPick: vacationPick && stepBackPick(vacationPick) })),
  cancelVacationPick: () => set({ vacationPick: null }),
  leaveCalendar: () => set({ selectedDate: null, vacationPick: null }),
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),
  showToast: (toast) => set({ toast: { ...toast, id: (toastId += 1) } }),
  dismissToast: () => set({ toast: null }),
  setRepeatQuestion: (repeatQuestion) => set({ repeatQuestion }),
  setWelcomeOpen: (welcomeOpen) => set({ welcomeOpen }),
}));
