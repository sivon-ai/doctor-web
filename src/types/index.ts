// ─── Database Enums ──────────────────────────────────────────────
export type UserRole = 'patient' | 'doctor' | 'receptionist';
export type AppointmentStatus = 'waiting' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type AppointmentType = 'walk_in' | 'scheduled';
export type MedicineFrequency = 'morning' | 'afternoon' | 'night';

// ─── Core Models ─────────────────────────────────────────────────
export interface User {
  id: string;
  phone: string | null;
  email: string | null;
  name: string;
  full_name?: string | null;
  role: UserRole;
  avatar_url: string | null;
  clinic_doctor_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DaySchedule {
  open: string;
  close: string;
}

export interface WorkingHours {
  [day: string]: DaySchedule | null;
}

export interface Doctor {
  id: string;
  user_id: string;
  doctor_name?: string | null;
  name?: string | null;
  specialty: string;
  bio?: string | null;
  clinic_name: string;
  address?: string | null;
  clinic_address?: string | null;
  city?: string | null;
  area?: string | null;
  consultation_fee: number;
  experience_years?: number | null;
  working_hours?: WorkingHours | null;
  is_accepting_queue?: boolean | null;
  is_verified?: boolean | null;
  current_token: number;
  email?: string | null;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  user?: User;
}

export interface Medicine {
  name: string;
  dosage: string;
  frequency: MedicineFrequency[];
  duration_days: number;
  instructions: string | null;
}

export interface Prescription {
  id: string;
  appointment_id: string;
  doctor_id: string;
  patient_id: string | null;
  diagnosis: string;
  medicines: Medicine[];
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  doctor?: Doctor;
  patient?: User;
  appointment?: Appointment;
}

export interface Appointment {
  id: string;
  patient_id: string | null;
  doctor_id: string;
  token_number: number;
  status: AppointmentStatus;
  appointment_type: AppointmentType;
  visit_reason: string | null;
  patient_name?: string | null;
  patient_phone?: string | null;
  scheduled_date: string;
  scheduled_time: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  patient?: User | null;
  doctor?: Doctor | null;
  prescription?: Prescription | Prescription[] | null;
}

// ─── UI State Types ──────────────────────────────────────────────
export interface QueuePosition {
  currentToken: number;
  myToken: number;
  position: number;
  estimatedWaitMinutes: number;
  status: AppointmentStatus;
  totalWaiting: number;
}

export interface DoctorFilter {
  specialty?: string;
  clinicName?: string;
  city?: string;
  area?: string;
  maxFee?: number;
  onlyAvailable?: boolean;
  search?: string;
}
