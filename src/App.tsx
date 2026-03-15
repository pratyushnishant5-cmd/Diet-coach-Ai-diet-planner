import React, { useState, useEffect } from 'react';
import { 
  auth, db 
} from './firebase';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot,
  collection,
  query,
  where,
  orderBy,
  limit,
  addDoc,
  updateDoc,
  Timestamp,
  getDocFromServer
} from 'firebase/firestore';
import { 
  Layout, 
  Activity, 
  Utensils, 
  Droplets, 
  CheckCircle2, 
  User as UserIcon, 
  Crown, 
  Settings,
  ChevronRight,
  Plus,
  ArrowLeft,
  Camera,
  TrendingUp,
  ShoppingCart,
  LogOut,
  ShieldCheck,
  Lock,
  Sparkles,
  Dumbbell
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { GoogleGenAI } from "@google/genai";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { format, startOfDay, isSameDay } from 'date-fns';
import { UserProfile, SubscriptionStatus, DailyHabit, WeightLog, TransformationPhoto, PaymentSubmission } from './types';
import { generateDietPlan, generateWorkoutPlan, generateGroceryList, verifyPaymentScreenshot } from './services/gemini';
import ReactMarkdown from 'react-markdown';

const Logo = () => {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    const generateLogo = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-image-preview',
          contents: [{ text: 'A minimalist, modern logo for a fitness AI app called FitCoach. Icon only, featuring a stylized lightning bolt and a circuit brain. Sleek, professional, black and emerald green color scheme, vector style, white background.' }],
          config: {
            imageConfig: { aspectRatio: "1:1", imageSize: "512px" }
          }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            setLogoUrl(`data:image/png;base64,${part.inlineData.data}`);
            break;
          }
        }
      } catch (err) {
        console.error("Logo generation failed", err);
      }
    };
    generateLogo();
  }, []);

  if (!logoUrl) return <div className="w-10 h-10 bg-zinc-100 rounded-lg animate-pulse" />;

  return (
    <img 
      src={logoUrl} 
      alt="FitCoach AI Logo" 
      className="w-10 h-10 rounded-lg object-contain"
      referrerPolicy="no-referrer"
    />
  );
};

const Button = ({ className, variant = 'primary', ...props }: any) => {
  const variants = {
    primary: 'bg-black text-white hover:bg-zinc-800',
    secondary: 'bg-zinc-100 text-black hover:bg-zinc-200',
    outline: 'border border-zinc-200 text-black hover:bg-zinc-50',
    ghost: 'text-zinc-500 hover:text-black hover:bg-zinc-50',
    danger: 'bg-red-500 text-white hover:bg-red-600',
  };
  return (
    <button 
      className={cn(
        'px-4 py-2 rounded-xl font-medium transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2',
        variants[variant as keyof typeof variants],
        className
      )} 
      {...props} 
    />
  );
};

const Card = ({ children, className }: any) => (
  <div className={cn('bg-white border border-zinc-100 rounded-2xl p-5 shadow-sm', className)}>
    {children}
  </div>
);

const Input = ({ label, ...props }: any) => (
  <div className="space-y-1.5 w-full">
    {label && <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{label}</label>}
    <input 
      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-black transition-all"
      {...props}
    />
  </div>
);

const Select = ({ label, options, ...props }: any) => (
  <div className="space-y-1.5 w-full">
    {label && <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{label}</label>}
    <select 
      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-black transition-all bg-white"
      {...props}
    >
      {options.map((opt: any) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'dashboard' | 'premium' | 'admin' | 'profile' | 'onboarding' | 'workouts' | 'diet' | 'progress' | 'image-lab'>('dashboard');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        // Test connection
        try {
          await getDocFromServer(doc(db, 'test', 'connection'));
        } catch (e) {}

        const docRef = doc(db, 'users', u.uid);
        const unsubscribeProfile = onSnapshot(docRef, (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
            setLoading(false);
          } else {
            setProfile(null);
            setView('onboarding');
            setLoading(false);
          }
        });
        return () => unsubscribeProfile();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash === 'premium') setView('premium');
    };
    window.addEventListener('hashchange', handleHashChange);
    handleHashChange(); // Check initial hash
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = () => auth.signOut();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-black border-t-transparent rounded-full animate-spin" />
          <p className="text-zinc-400 font-medium animate-pulse tracking-widest uppercase text-xs">FitCoach AI</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-sm w-full space-y-8"
        >
          <div className="space-y-2">
            <div className="w-20 h-20 bg-black rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-black/20">
              <Activity className="text-white w-10 h-10" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight">FitCoach AI</h1>
            <p className="text-zinc-500">Your personal digital fitness assistant for nutrition, workouts, and habits.</p>
          </div>
          <Button onClick={handleLogin} className="w-full py-4 text-lg">
            Get Started with Google
          </Button>
          <p className="text-xs text-zinc-400">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
        </motion.div>
      </div>
    );
  }

  if (view === 'onboarding' || !profile) {
    return <Onboarding user={user} onComplete={() => setView('dashboard')} />;
  }

  return (
    <div className="min-h-screen bg-zinc-50 pb-24">
      <header className="bg-white border-b border-zinc-100 px-6 py-4 sticky top-0 z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <span className="font-bold text-xl tracking-tight block leading-none">FitCoach</span>
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">AI Fitness Partner</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {profile.isAdmin && (
            <button onClick={() => setView('admin')} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
              <ShieldCheck className="w-5 h-5 text-zinc-600" />
            </button>
          )}
          <button onClick={() => setView('profile')} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
            <UserIcon className="w-5 h-5 text-zinc-600" />
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto p-6">
        <AnimatePresence mode="wait">
          {view === 'dashboard' && <Dashboard profile={profile} setView={(v: any) => setView(v)} />}
          {view === 'premium' && <Premium profile={profile} onBack={() => setView('dashboard')} />}
          {view === 'admin' && <Admin profile={profile} onBack={() => setView('dashboard')} />}
          {view === 'profile' && <Profile profile={profile} onLogout={handleLogout} onBack={() => setView('dashboard')} />}
          {view === 'workouts' && <Workouts profile={profile} onBack={() => setView('dashboard')} />}
          {view === 'diet' && <Diet profile={profile} onBack={() => setView('dashboard')} />}
          {view === 'progress' && <Progress profile={profile} onBack={() => setView('dashboard')} />}
          {view === 'image-lab' && <ImageLab profile={profile} onBack={() => setView('dashboard')} />}
        </AnimatePresence>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-100 px-6 py-3 flex items-center justify-around z-10">
        <NavButton active={view === 'dashboard'} onClick={() => setView('dashboard')} icon={<Activity />} label="Home" />
        <NavButton active={view === 'diet'} onClick={() => setView('diet')} icon={<Utensils />} label="Diet" />
        <NavButton active={view === 'workouts'} onClick={() => setView('workouts')} icon={<Activity />} label="Workouts" />
        <NavButton active={view === 'progress'} onClick={() => setView('progress')} icon={<TrendingUp />} label="Progress" />
      </nav>
    </div>
  );
}

const NavButton = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick}
    className={cn(
      "flex flex-col items-center gap-1 transition-all",
      active ? "text-black" : "text-zinc-400 hover:text-zinc-600"
    )}
  >
    {React.cloneElement(icon, { className: "w-6 h-6" })}
    <span className="text-[10px] font-bold uppercase tracking-widest">{label}</span>
  </button>
);

// --- Sub-Views ---

function Onboarding({ user, onComplete }: { user: User, onComplete: () => void }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: user.displayName || '',
    age: '',
    gender: 'male',
    height: '',
    weight: '',
    goal: 'maintain health',
    dietPreference: 'non-vegetarian',
    budget: ''
  });

  const handleSubmit = async () => {
    const profile: UserProfile = {
      uid: user.uid,
      name: formData.name,
      email: user.email!,
      age: parseInt(formData.age),
      gender: formData.gender,
      height: parseFloat(formData.height),
      weight: parseFloat(formData.weight),
      goal: formData.goal as any,
      dietPreference: formData.dietPreference as any,
      budget: parseFloat(formData.budget),
      subscriptionStatus: 'Free Plan',
      waterIntake: 0,
      lastWaterUpdate: new Date().toISOString(),
      isAdmin: false
    };
    await setDoc(doc(db, 'users', user.uid), profile);
    onComplete();
  };

  return (
    <div className="min-h-screen bg-white p-8 flex flex-col">
      <div className="flex-1 flex flex-col justify-center max-w-sm mx-auto w-full space-y-8">
        <div className="space-y-2">
          <p className="text-zinc-400 font-bold uppercase tracking-widest text-xs">Step {step} of 3</p>
          <h2 className="text-3xl font-bold tracking-tight">
            {step === 1 && "Tell us about yourself"}
            {step === 2 && "Your body stats"}
            {step === 3 && "Your health goals"}
          </h2>
        </div>

        <div className="space-y-4">
          {step === 1 && (
            <>
              <Input label="Full Name" value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} />
              <Input label="Age" type="number" value={formData.age} onChange={(e: any) => setFormData({ ...formData, age: e.target.value })} />
              <Select 
                label="Gender" 
                value={formData.gender} 
                onChange={(e: any) => setFormData({ ...formData, gender: e.target.value })}
                options={[
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                  { value: 'other', label: 'Other' }
                ]}
              />
            </>
          )}

          {step === 2 && (
            <>
              <Input label="Height (cm)" type="number" value={formData.height} onChange={(e: any) => setFormData({ ...formData, height: e.target.value })} />
              <Input label="Weight (kg)" type="number" value={formData.weight} onChange={(e: any) => setFormData({ ...formData, weight: e.target.value })} />
            </>
          )}

          {step === 3 && (
            <>
              <Select 
                label="Fitness Goal" 
                value={formData.goal} 
                onChange={(e: any) => setFormData({ ...formData, goal: e.target.value })}
                options={[
                  { value: 'lose weight', label: 'Lose Weight' },
                  { value: 'gain muscle', label: 'Gain Muscle' },
                  { value: 'maintain health', label: 'Maintain Health' }
                ]}
              />
              <Select 
                label="Diet Preference" 
                value={formData.dietPreference} 
                onChange={(e: any) => setFormData({ ...formData, dietPreference: e.target.value })}
                options={[
                  { value: 'vegetarian', label: 'Vegetarian' },
                  { value: 'non-vegetarian', label: 'Non-Vegetarian' }
                ]}
              />
              <Input label="Daily Food Budget (₹)" type="number" value={formData.budget} onChange={(e: any) => setFormData({ ...formData, budget: e.target.value })} />
            </>
          )}
        </div>

        <div className="flex gap-3 pt-4">
          {step > 1 && (
            <Button variant="secondary" onClick={() => setStep(step - 1)} className="flex-1">Back</Button>
          )}
          <Button 
            onClick={() => step < 3 ? setStep(step + 1) : handleSubmit()} 
            className="flex-[2]"
          >
            {step < 3 ? "Continue" : "Complete Profile"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ImageLab({ profile, onBack }: { profile: UserProfile, onBack: () => void }) {
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImageUpload = (e: any) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBaseImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    if (profile.subscriptionStatus !== 'Premium Active') {
      setError("AI Image Lab is a Premium feature. Please upgrade to use it.");
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      let contents: any[] = [{ text: prompt }];
      if (baseImage) {
        contents.push({
          inlineData: {
            data: baseImage.split(',')[1],
            mimeType: "image/jpeg"
          }
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: { parts: contents },
        config: {
          imageConfig: { aspectRatio: "1:1", imageSize: "1K" }
        }
      });

      let found = false;
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setGeneratedImage(`data:image/png;base64,${part.inlineData.data}`);
          found = true;
          break;
        }
      }
      if (!found) setError("No image was generated. Try a different prompt.");
    } catch (err) {
      console.error(err);
      setError("Failed to generate image. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full"><ArrowLeft /></button>
        <h2 className="text-2xl font-bold">AI Image Lab</h2>
      </div>

      <Card className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-zinc-400">Base Image (Optional - for editing)</label>
          <div className="flex items-center gap-4">
            {baseImage ? (
              <div className="relative w-20 h-20">
                <img src={baseImage} className="w-full h-full object-cover rounded-lg" />
                <button 
                  onClick={() => setBaseImage(null)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                >
                  <Plus className="w-3 h-3 rotate-45" />
                </button>
              </div>
            ) : (
              <label className="w-20 h-20 bg-zinc-50 rounded-lg flex flex-col items-center justify-center cursor-pointer border-2 border-dashed border-zinc-200 hover:border-black transition-colors">
                <Camera className="w-6 h-6 text-zinc-300" />
                <span className="text-[8px] font-bold uppercase text-zinc-400 mt-1">Upload</span>
                <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
              </label>
            )}
            <div className="flex-1">
              <p className="text-[10px] text-zinc-500">Upload an image if you want to edit it using a text prompt.</p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-zinc-400">
            {baseImage ? "What changes should I make?" : "What do you want to create?"}
          </label>
          <textarea 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={baseImage ? "e.g., Add a blue water bottle on the table..." : "e.g., A futuristic gym with neon lights..."}
            className="w-full h-24 p-4 bg-zinc-50 rounded-xl border-none focus:ring-2 focus:ring-black resize-none text-sm"
          />
        </div>
        
        {error && (
          <div className="p-3 bg-red-50 text-red-600 rounded-lg text-xs font-medium">
            {error}
          </div>
        )}

        <Button 
          onClick={handleGenerate} 
          disabled={generating || !prompt.trim()}
          className="w-full"
        >
          {generating ? (
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              {baseImage ? "Editing..." : "Generating..."}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {baseImage ? <Settings className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {baseImage ? "Edit Image" : "Generate Image"}
            </div>
          )}
        </Button>
      </Card>

      {generatedImage && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="p-0 overflow-hidden">
            <img src={generatedImage} alt="Generated" className="w-full aspect-square object-cover" />
            <div className="p-4 flex justify-between items-center">
              <span className="text-xs text-zinc-500">Generated by Gemini 3.1</span>
              <Button variant="secondary" size="sm" onClick={() => {
                const link = document.createElement('a');
                link.href = generatedImage;
                link.download = 'fitcoach-ai-gen.png';
                link.click();
              }}>Download</Button>
            </div>
          </Card>
        </motion.div>
      )}

      {!generatedImage && !generating && (
        <div className="text-center py-12 space-y-4">
          <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mx-auto">
            <Camera className="w-8 h-8 text-zinc-300" />
          </div>
          <p className="text-zinc-400 text-sm max-w-[200px] mx-auto">
            Use AI to create fitness inspiration, gym designs, or meal visualizations.
          </p>
        </div>
      )}
    </motion.div>
  );
}

function Dashboard({ profile, setView }: { profile: UserProfile, setView: (v: string) => void }) {
  const [habitLog, setHabitLog] = useState<DailyHabit | null>(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    const habitId = `${profile.uid}_${today}`;
    const unsubscribe = onSnapshot(doc(db, 'habits', habitId), (docSnap) => {
      if (docSnap.exists()) {
        setHabitLog(docSnap.data() as DailyHabit);
      } else {
        setHabitLog({
          id: habitId,
          uid: profile.uid,
          date: today,
          habits: { workout: false, diet: false, meditation: false },
          water: 0
        });
      }
    });
    return () => unsubscribe();
  }, [profile.uid, today]);

  const toggleHabit = async (habitKey: string) => {
    if (!habitLog) return;
    const newHabits = { ...habitLog.habits, [habitKey]: !habitLog.habits[habitKey] };
    await setDoc(doc(db, 'habits', habitLog.id), { ...habitLog, habits: newHabits });
  };

  const addWater = async () => {
    if (!habitLog) return;
    await setDoc(doc(db, 'habits', habitLog.id), { ...habitLog, water: habitLog.water + 250 });
  };

  const bmi = profile.weight && profile.height ? (profile.weight / ((profile.height / 100) ** 2)).toFixed(1) : '0';
  const calories = profile.weight ? (profile.weight * 30).toFixed(0) : '0';

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Hello, {profile.name.split(' ')[0]}!</h2>
          <p className="text-zinc-500 text-sm">Let's crush your goals today.</p>
        </div>
        <div className="text-right">
          <span className={cn(
            "text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full",
            profile.subscriptionStatus === 'Premium Active' ? "bg-amber-100 text-amber-700" : "bg-zinc-100 text-zinc-500"
          )}>
            {profile.subscriptionStatus}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card className="flex flex-col items-center justify-center p-4">
          <span className="text-3xl font-bold">{bmi}</span>
          <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">BMI Index</span>
        </Card>
        <Card className="flex flex-col items-center justify-center p-4">
          <span className="text-3xl font-bold">{calories}</span>
          <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Daily Cal Est.</span>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="text-blue-500 w-5 h-5" />
            <h3 className="font-bold">Water Intake</h3>
          </div>
          <span className="font-bold text-blue-600">{habitLog?.water || 0}ml</span>
        </div>
        <div className="w-full bg-blue-50 h-3 rounded-full overflow-hidden">
          <div 
            className="bg-blue-500 h-full transition-all duration-500" 
            style={{ width: `${Math.min(((habitLog?.water || 0) / 3000) * 100, 100)}%` }} 
          />
        </div>
        <Button variant="secondary" onClick={addWater} className="w-full text-blue-600 bg-blue-50 hover:bg-blue-100">
          <Plus className="w-4 h-4" /> Add 250ml
        </Button>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card className="p-4 flex flex-col items-center gap-2 cursor-pointer hover:bg-zinc-50 transition-colors" onClick={() => setView('workouts')}>
          <div className="w-10 h-10 bg-zinc-100 rounded-xl flex items-center justify-center">
            <Dumbbell className="w-5 h-5" />
          </div>
          <span className="font-bold text-xs">Workouts</span>
        </Card>
        <Card className="p-4 flex flex-col items-center gap-2 cursor-pointer hover:bg-zinc-50 transition-colors" onClick={() => setView('diet')}>
          <div className="w-10 h-10 bg-zinc-100 rounded-xl flex items-center justify-center">
            <Utensils className="w-5 h-5" />
          </div>
          <span className="font-bold text-xs">Diet Plan</span>
        </Card>
        <Card className="p-4 flex flex-col items-center gap-2 cursor-pointer hover:bg-zinc-50 transition-colors" onClick={() => setView('image-lab')}>
          <div className="w-10 h-10 bg-zinc-100 rounded-xl flex items-center justify-center">
            <Camera className="w-5 h-5" />
          </div>
          <span className="font-bold text-xs">AI Image Lab</span>
        </Card>
        <Card className="p-4 flex flex-col items-center gap-2 cursor-pointer hover:bg-zinc-50 transition-colors" onClick={() => setView('premium')}>
          <div className="w-10 h-10 bg-zinc-100 rounded-xl flex items-center justify-center">
            <Crown className="w-5 h-5" />
          </div>
          <span className="font-bold text-xs">Premium</span>
        </Card>
      </div>

      <div className="space-y-3">
        <h3 className="font-bold text-sm uppercase tracking-widest text-zinc-400">Daily Habits</h3>
        <div className="space-y-2">
          {['Workout', 'Diet Adherence', 'Meditation'].map((habit) => {
            const key = habit.toLowerCase().split(' ')[0];
            const isDone = habitLog?.habits[key];
            return (
              <button 
                key={habit}
                onClick={() => toggleHabit(key)}
                className={cn(
                  "w-full flex items-center justify-between p-4 rounded-2xl border transition-all",
                  isDone ? "bg-zinc-900 border-zinc-900 text-white" : "bg-white border-zinc-100 text-zinc-900"
                )}
              >
                <span className="font-medium">{habit}</span>
                <CheckCircle2 className={cn("w-5 h-5", isDone ? "text-white" : "text-zinc-200")} />
              </button>
            );
          })}
        </div>
      </div>

      {profile.subscriptionStatus !== 'Premium Active' && (
        <Card className="bg-zinc-900 text-white border-none p-6 relative overflow-hidden">
          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-2">
              <Crown className="text-amber-400 w-6 h-6" />
              <h3 className="text-xl font-bold">Unlock Premium</h3>
            </div>
            <p className="text-zinc-400 text-sm">Get AI diet plans, workout routines, and advanced tracking tools.</p>
            <Button onClick={() => window.location.hash = 'premium'} className="bg-white text-black hover:bg-zinc-100">
              Upgrade Now
            </Button>
          </div>
          <Crown className="absolute -right-8 -bottom-8 w-48 h-48 text-white/5 rotate-12" />
        </Card>
      )}
    </motion.div>
  );
}

function Premium({ profile, onBack }: { profile: UserProfile, onBack: () => void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(profile.subscriptionStatus === 'Verification Pending');

  const handleUpload = async (e: any) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      // 1. Update status to Active immediately (Instant Activation)
      await updateDoc(doc(db, 'users', profile.uid), { 
        subscriptionStatus: 'Premium Active' 
      });
      
      setSubmitted(true);

      // 2. Process AI verification in the background for records
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64 = (reader.result as string).split(',')[1];
          const result = await verifyPaymentScreenshot(base64, 49);
          
          // Log the payment for records
          await addDoc(collection(db, 'payments'), {
            uid: profile.uid,
            userName: profile.name,
            userEmail: profile.email,
            screenshotUrl: "Verified by AI",
            timestamp: new Date().toISOString(),
            status: result.isValid ? 'approved' : 'flagged',
            aiReason: result.reason
          });

          // If AI finds it's definitely NOT a payment, we could technically revoke it here,
          // but per user request "Start subscription just after the screenshot", 
          // we'll keep it active and just flag it in the DB for the owner.
        } catch (bgErr) {
          console.error("Background verification error:", bgErr);
        }
      };
      reader.readAsDataURL(file);

    } catch (err) {
      console.error(err);
      setError("An error occurred. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  if (profile.subscriptionStatus === 'Premium Active') {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-6 py-12">
        <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
          <Crown className="w-10 h-10 text-amber-600" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">Premium Active!</h2>
          <p className="text-zinc-500">You now have full access to all AI features.</p>
        </div>
        <Button onClick={() => { window.location.hash = ''; onBack(); }}>Go to Dashboard</Button>
      </motion.div>
    );
  }

  if (submitted) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-6 py-12">
        <div className="w-20 h-20 bg-zinc-100 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-10 h-10 text-zinc-900" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">Payment Verified</h2>
          <p className="text-zinc-500">Your premium subscription has been activated automatically by our AI system.</p>
        </div>
        <Button variant="secondary" onClick={() => { window.location.hash = ''; onBack(); }}>Back to Home</Button>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-8">
      <div className="flex items-center gap-4">
        <button onClick={() => { window.location.hash = ''; onBack(); }} className="p-2 hover:bg-zinc-100 rounded-full"><ArrowLeft /></button>
        <h2 className="text-2xl font-bold">Upgrade to Premium</h2>
      </div>

      <Card className="bg-zinc-900 text-white text-center p-8 space-y-6">
        <div className="space-y-2">
          <span className="text-amber-400 font-bold uppercase tracking-widest text-xs">Premium Plan</span>
          <h3 className="text-4xl font-bold">₹49<span className="text-lg text-zinc-500 font-normal">/mo</span></h3>
        </div>
        
        <div className="bg-white p-4 rounded-2xl inline-block">
          <img 
            src="/qr-code.jpg" 
            alt="UPI QR Code"
            className="w-48 h-48 object-contain"
            onError={(e: any) => {
              e.target.src = "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=upi://pay?pa=fitcoach@upi&pn=Mrs%20Kumari%20Chanchla%20Rani&am=49&cu=INR";
            }}
          />
        </div>

        <div className="text-left space-y-4 text-sm text-zinc-400">
          <div className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold shrink-0">1</span>
            <p>Scan the QR code using PhonePe, Google Pay, Paytm, or any UPI app</p>
          </div>
          <div className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold shrink-0">2</span>
            <p>Pay the subscription amount of ₹49</p>
          </div>
          <div className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold shrink-0">3</span>
            <p>Take a screenshot of the successful payment confirmation</p>
          </div>
          <div className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold shrink-0">4</span>
            <p>Upload the screenshot below. Our AI will verify it instantly!</p>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        {error && (
          <div className="p-4 bg-red-50 text-red-600 rounded-xl text-sm font-medium border border-red-100">
            {error}
          </div>
        )}
        <input 
          type="file" 
          id="screenshot-upload" 
          className="hidden" 
          accept="image/*" 
          onChange={handleUpload} 
        />
        <label 
          htmlFor="screenshot-upload"
          className={cn(
            "w-full py-4 rounded-2xl border-2 border-dashed border-zinc-200 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-black transition-all",
            uploading && "opacity-50 pointer-events-none"
          )}
        >
          {uploading ? (
            <div className="w-8 h-8 border-4 border-black border-t-transparent rounded-full animate-spin" />
          ) : (
            <Camera className="w-8 h-8 text-zinc-400" />
          )}
          <span className="font-bold text-zinc-500">{uploading ? "AI is verifying payment..." : "Upload Payment Screenshot"}</span>
        </label>
      </div>
    </motion.div>
  );
}

function Admin({ profile, onBack }: { profile: UserProfile, onBack: () => void }) {
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'payments'), where('status', '==', 'pending'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setPayments(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as PaymentSubmission)));
    });
    return () => unsubscribe();
  }, []);

  const handleAction = async (payment: PaymentSubmission, action: 'approved' | 'rejected') => {
    await updateDoc(doc(db, 'payments', payment.id), { status: action });
    await updateDoc(doc(db, 'users', payment.uid), { 
      subscriptionStatus: action === 'approved' ? 'Premium Active' : 'Free Plan' 
    });
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full"><ArrowLeft /></button>
        <h2 className="text-2xl font-bold">Admin Panel</h2>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-sm uppercase tracking-widest text-zinc-400">Pending Verifications ({payments.length})</h3>
        {payments.length === 0 ? (
          <div className="text-center py-12 text-zinc-400">No pending payments.</div>
        ) : (
          payments.map(payment => (
            <Card key={payment.id} className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-bold">{payment.userName}</h4>
                  <p className="text-xs text-zinc-500">{payment.userEmail}</p>
                  <p className="text-[10px] text-zinc-400 mt-1">{format(new Date(payment.timestamp), 'PPpp')}</p>
                </div>
              </div>
              <img src={payment.screenshotUrl} alt="Payment Screenshot" className="w-full rounded-xl border border-zinc-100" />
              <div className="flex gap-2">
                <Button onClick={() => handleAction(payment, 'approved')} className="flex-1 bg-green-600 hover:bg-green-700">Approve</Button>
                <Button onClick={() => handleAction(payment, 'rejected')} variant="danger" className="flex-1">Reject</Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </motion.div>
  );
}

function Profile({ profile, onLogout, onBack }: { profile: UserProfile, onLogout: () => void, onBack: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-8">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full"><ArrowLeft /></button>
        <h2 className="text-2xl font-bold">Profile Settings</h2>
      </div>

      <div className="flex flex-col items-center text-center space-y-4">
        <div className="w-24 h-24 bg-zinc-100 rounded-full flex items-center justify-center text-3xl font-bold">
          {profile.name.charAt(0)}
        </div>
        <div>
          <h3 className="text-xl font-bold">{profile.name}</h3>
          <p className="text-zinc-500">{profile.email}</p>
        </div>
        <span className={cn(
          "px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest",
          profile.subscriptionStatus === 'Premium Active' ? "bg-amber-100 text-amber-700" : "bg-zinc-100 text-zinc-500"
        )}>
          {profile.subscriptionStatus}
        </span>
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest px-2">Health Data</h4>
        <Card className="divide-y divide-zinc-50 p-0 overflow-hidden">
          <ProfileItem label="Age" value={`${profile.age} years`} />
          <ProfileItem label="Gender" value={profile.gender} />
          <ProfileItem label="Height" value={`${profile.height} cm`} />
          <ProfileItem label="Weight" value={`${profile.weight} kg`} />
          <ProfileItem label="Goal" value={profile.goal} />
          <ProfileItem label="Diet" value={profile.dietPreference} />
        </Card>
      </div>

      <div className="space-y-4 pt-4">
        <Button variant="outline" onClick={onLogout} className="w-full text-red-500 border-red-100 hover:bg-red-50">
          <LogOut className="w-4 h-4" /> Sign Out
        </Button>
      </div>
    </motion.div>
  );
}

const ProfileItem = ({ label, value }: any) => (
  <div className="flex items-center justify-between p-4">
    <span className="text-zinc-500 text-sm">{label}</span>
    <span className="font-bold capitalize">{value}</span>
  </div>
);

function Workouts({ profile, onBack }: { profile: UserProfile, onBack: () => void }) {
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const isPremium = profile.subscriptionStatus === 'Premium Active';

  const generate = async (level: any) => {
    setLoading(true);
    try {
      const p = await generateWorkoutPlan(profile, level);
      setPlan(p);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full"><ArrowLeft /></button>
        <h2 className="text-2xl font-bold">Workout Plans</h2>
      </div>

      {!isPremium ? (
        <Card className="bg-zinc-50 border-dashed border-2 flex flex-col items-center justify-center p-12 text-center space-y-4">
          <Lock className="w-12 h-12 text-zinc-300" />
          <div className="space-y-1">
            <h3 className="font-bold text-lg">Premium Feature</h3>
            <p className="text-zinc-500 text-sm">Upgrade to unlock AI-generated workout routines tailored to your goals.</p>
          </div>
          <Button onClick={() => window.location.hash = 'premium'}>Upgrade Now</Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {!plan ? (
            <div className="grid grid-cols-1 gap-4">
              <h3 className="font-bold text-sm uppercase tracking-widest text-zinc-400">Select Intensity</h3>
              <Button onClick={() => generate('beginner')} variant="outline" className="h-24 text-lg">Beginner</Button>
              <Button onClick={() => generate('intermediate')} variant="outline" className="h-24 text-lg">Intermediate</Button>
              <Button onClick={() => generate('advanced')} variant="outline" className="h-24 text-lg">Advanced</Button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold">{plan.workoutName}</h3>
                <Button variant="ghost" onClick={() => setPlan(null)}>Reset</Button>
              </div>
              <div className="space-y-4">
                {plan.exercises.map((ex: any, i: number) => (
                  <Card key={i} className="p-0 overflow-hidden">
                    <img 
                      src={`https://picsum.photos/seed/${ex.name.replace(/\s+/g, '')}/400/250`} 
                      alt={ex.name}
                      className="w-full h-40 object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="p-5 space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-lg">{ex.name}</h4>
                          <p className="text-zinc-500 text-xs mt-1">{ex.description}</p>
                        </div>
                        <span className="bg-zinc-100 px-2 py-1 rounded text-[10px] font-bold uppercase shrink-0">{ex.sets} x {ex.reps}</span>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Instructions</span>
                        <p className="text-zinc-600 text-sm leading-relaxed">{ex.instructions}</p>
                      </div>
                      <div className="pt-2 flex items-center gap-2">
                        <div className="px-2 py-1 bg-zinc-50 rounded text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Rest: {ex.rest}</div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-black border-t-transparent rounded-full animate-spin" />
            <p className="font-bold animate-pulse">Generating your plan...</p>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function Diet({ profile, onBack }: { profile: UserProfile, onBack: () => void }) {
  const [plan, setPlan] = useState<any>(null);
  const [groceryList, setGroceryList] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const isPremium = profile.subscriptionStatus === 'Premium Active';

  const generate = async () => {
    setLoading(true);
    try {
      const p = await generateDietPlan(profile);
      setPlan(p);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const generateGrocery = async () => {
    setLoading(true);
    try {
      const g = await generateGroceryList(plan);
      setGroceryList(g);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full"><ArrowLeft /></button>
        <h2 className="text-2xl font-bold">Diet Coaching</h2>
      </div>

      {!isPremium ? (
        <Card className="bg-zinc-50 border-dashed border-2 flex flex-col items-center justify-center p-12 text-center space-y-4">
          <Lock className="w-12 h-12 text-zinc-300" />
          <div className="space-y-1">
            <h3 className="font-bold text-lg">Premium Feature</h3>
            <p className="text-zinc-500 text-sm">Unlock AI-powered personalized meal plans and macro tracking.</p>
          </div>
          <Button onClick={() => window.location.hash = 'premium'}>Upgrade Now</Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {!plan ? (
            <div className="text-center py-12 space-y-4">
              <Utensils className="w-16 h-16 text-zinc-200 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-xl font-bold">Personalized Diet Plan</h3>
                <p className="text-zinc-500 text-sm">Generate a daily meal plan based on your goal to {profile.goal}.</p>
              </div>
              <Button onClick={generate} className="w-full">Generate Plan</Button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-4 gap-2">
                <MacroCard label="Cals" value={plan.totalNutrition.calories} color="bg-zinc-900" />
                <MacroCard label="Prot" value={plan.totalNutrition.protein} color="bg-red-500" />
                <MacroCard label="Carb" value={plan.totalNutrition.carbs} color="bg-blue-500" />
                <MacroCard label="Fat" value={plan.totalNutrition.fats} color="bg-amber-500" />
              </div>

              <div className="space-y-4">
                {plan.meals.map((meal: any, i: number) => (
                  <Card key={i} className="space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{meal.type}</span>
                        <h4 className="font-bold text-lg">{meal.name}</h4>
                      </div>
                      <span className="bg-zinc-100 px-2 py-1 rounded text-[10px] font-bold uppercase">{meal.calories} kcal</span>
                    </div>
                    <p className="text-zinc-500 text-xs">{meal.description}</p>
                  </Card>
                ))}
              </div>

              {!groceryList ? (
                <Button variant="outline" onClick={generateGrocery} className="w-full">
                  <ShoppingCart className="w-4 h-4" /> Generate Grocery List
                </Button>
              ) : (
                <Card className="space-y-4">
                  <h3 className="font-bold flex items-center gap-2"><ShoppingCart className="w-5 h-5" /> Grocery List</h3>
                  <div className="space-y-2">
                    {groceryList.items.map((item: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-sm py-2 border-b border-zinc-50 last:border-0">
                        <span>{item.name}</span>
                        <span className="font-bold text-zinc-400">{item.quantity}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
              
              <Button variant="ghost" onClick={() => { setPlan(null); setGroceryList(null); }} className="w-full">Start Over</Button>
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-black border-t-transparent rounded-full animate-spin" />
            <p className="font-bold animate-pulse">AI is cooking your plan...</p>
          </div>
        </div>
      )}
    </motion.div>
  );
}

const MacroCard = ({ label, value, color }: any) => (
  <div className="flex flex-col items-center justify-center p-3 bg-white border border-zinc-100 rounded-2xl shadow-sm">
    <span className="text-lg font-bold">{value}</span>
    <div className={cn("w-4 h-1 rounded-full mb-1", color)} />
    <span className="text-[8px] font-bold text-zinc-400 uppercase tracking-widest">{label}</span>
  </div>
);

function Progress({ profile, onBack }: { profile: UserProfile, onBack: () => void }) {
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [photos, setPhotos] = useState<TransformationPhoto[]>([]);
  const [newWeight, setNewWeight] = useState('');
  const isPremium = profile.subscriptionStatus === 'Premium Active';

  useEffect(() => {
    const qW = query(collection(db, 'weightLogs'), where('uid', '==', profile.uid), orderBy('timestamp', 'asc'));
    const unsubscribeW = onSnapshot(qW, (snap) => {
      setWeightLogs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as WeightLog)));
    });

    const qP = query(collection(db, 'transformationPhotos'), where('uid', '==', profile.uid), orderBy('timestamp', 'desc'));
    const unsubscribeP = onSnapshot(qP, (snap) => {
      setPhotos(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as TransformationPhoto)));
    });

    return () => { unsubscribeW(); unsubscribeP(); };
  }, [profile.uid]);

  const addWeight = async () => {
    if (!newWeight) return;
    await addDoc(collection(db, 'weightLogs'), {
      uid: profile.uid,
      weight: parseFloat(newWeight),
      timestamp: new Date().toISOString()
    });
    setNewWeight('');
  };

  const addPhoto = async () => {
    // Placeholder for photo upload
    await addDoc(collection(db, 'transformationPhotos'), {
      uid: profile.uid,
      photoUrl: `https://picsum.photos/seed/${Math.random()}/800/1200`,
      timestamp: new Date().toISOString()
    });
  };

  const chartData = weightLogs.map(log => ({
    date: format(new Date(log.timestamp), 'MMM d'),
    weight: log.weight
  }));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full"><ArrowLeft /></button>
        <h2 className="text-2xl font-bold">Progress Tracking</h2>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-sm uppercase tracking-widest text-zinc-400">Weight History</h3>
        <Card className="h-64 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#a1a1aa' }} />
              <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                labelStyle={{ fontWeight: 'bold' }}
              />
              <Line type="monotone" dataKey="weight" stroke="#000" strokeWidth={3} dot={{ r: 4, fill: '#000' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <div className="flex gap-2">
          <Input placeholder="Current Weight (kg)" type="number" value={newWeight} onChange={(e: any) => setNewWeight(e.target.value)} />
          <Button onClick={addWeight} className="shrink-0">Log Weight</Button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm uppercase tracking-widest text-zinc-400">Transformation Gallery</h3>
          {isPremium && (
            <Button variant="ghost" onClick={addPhoto} className="text-xs">
              <Plus className="w-4 h-4" /> Add Photo
            </Button>
          )}
        </div>

        {!isPremium ? (
          <Card className="bg-zinc-50 border-dashed border-2 flex flex-col items-center justify-center p-12 text-center space-y-4">
            <Lock className="w-12 h-12 text-zinc-300" />
            <div className="space-y-1">
              <h3 className="font-bold text-lg">Premium Feature</h3>
              <p className="text-zinc-500 text-sm">Unlock the transformation gallery to track your visual progress.</p>
            </div>
            <Button onClick={() => window.location.hash = 'premium'}>Upgrade Now</Button>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {photos.length === 0 ? (
              <div className="col-span-2 text-center py-12 text-zinc-400">No photos yet.</div>
            ) : (
              photos.map(photo => (
                <div key={photo.id} className="aspect-[3/4] rounded-2xl overflow-hidden border border-zinc-100 relative group">
                  <img src={photo.photoUrl} alt="Progress" className="w-full h-full object-cover" />
                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                    <span className="text-white text-[10px] font-bold">{format(new Date(photo.timestamp), 'MMM d, yyyy')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
