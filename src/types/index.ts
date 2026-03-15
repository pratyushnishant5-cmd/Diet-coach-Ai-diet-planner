export type SubscriptionStatus = 'Free Plan' | 'Verification Pending' | 'Premium Active' | 'Subscription Expired';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  age?: number;
  gender?: string;
  height?: number;
  weight?: number;
  goal?: 'lose weight' | 'gain muscle' | 'maintain health';
  dietPreference?: 'vegetarian' | 'non-vegetarian';
  budget?: number;
  subscriptionStatus: SubscriptionStatus;
  waterIntake?: number;
  lastWaterUpdate?: string;
  isAdmin?: boolean;
}

export interface PaymentSubmission {
  id: string;
  uid: string;
  userName: string;
  userEmail: string;
  screenshotUrl: string;
  timestamp: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface DailyHabit {
  id: string;
  uid: string;
  date: string;
  habits: Record<string, boolean>;
  water: number;
}

export interface WeightLog {
  id: string;
  uid: string;
  weight: number;
  timestamp: string;
}

export interface TransformationPhoto {
  id: string;
  uid: string;
  photoUrl: string;
  timestamp: string;
}
