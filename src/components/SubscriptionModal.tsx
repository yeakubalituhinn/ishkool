import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  X, Check, Sparkles, CreditCard, ShieldCheck, Calendar, BookOpen, AlertCircle, Award, Trophy, Users, CheckCircle2, ArrowRight
} from "lucide-react";

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlan: "free" | "monthly" | "annual" | "school";
  currentClassLimit?: string;
  onUpgradeSuccess: (plan: "free" | "monthly" | "annual" | "school", classLevel?: string) => void;
}

interface Plan {
  id: "free" | "monthly" | "annual" | "school";
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  color: string;
  badge?: string;
  icon: React.ReactNode;
}

export default function SubscriptionModal({
  isOpen,
  onClose,
  currentPlan,
  currentClassLimit,
  onUpgradeSuccess
}: SubscriptionModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "annual" | "school">("annual");
  const [selectedClass, setSelectedClass] = useState<string>("অষ্টম শ্রেণী");
  const [step, setStep] = useState<"pricing" | "checkout" | "success">("pricing");
  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "nagad" | "rocket" | "card">("bkash");
  const [phoneNumber, setPhoneNumber] = useState<string>("");
  const [pinNumber, setPinNumber] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [customError, setCustomError] = useState<string | null>(null);

  const plans: Plan[] = [
    {
      id: "monthly",
      name: "বেসিক মাসিক প্যাক",
      price: "৳৩৯৯",
      period: "মাস",
      description: "১টি নির্দিষ্ট শ্রেণীর শিক্ষকদের জন্য সাশ্রয়ী সমাধান",
      features: [
        "১টি নির্বাচিত শ্রেণীর জন্য আনলিমিটেড প্রশ্ন",
        "সম্পূর্ণ উত্তরপত্র (Answer Key) জেনারেশন",
        "কাস্টম সিলেবাস ও নির্দেশনার পূর্ণ সুবিধা",
        "মোবাইল ও কম্পিউটারে ডাউনলোড সুবিধা",
        "১ মাস মেয়াদ"
      ],
      color: "border-slate-200 hover:border-teal-400 focus:border-teal-500",
      icon: <BookOpen className="w-5 h-5 text-teal-600" />
    },
    {
      id: "annual",
      name: "প্রো বার্ষিক প্যাক",
      price: "৳১,৯৯৯",
      period: "বছর",
      badge: "সর্বাধিক জনপ্রিয়",
      description: "ষষ্ঠ থেকে দশম শ্রেণীর সকল বিষয়ের আনলিমিটেড প্রশ্ন তৈরির সেরা প্যাক",
      features: [
        "৬ষ্ঠ - ১০ম শ্রেণীর সকল বিষয়ের আনলিমিটেড প্রশ্ন",
        "১ বছর মেয়াদে আনলিমিটেড প্রশ্নপত্র তৈরি",
        "সম্পূর্ণ উত্তরপত্র ও সমাধান অ্যাক্সেস",
        "হাই-কোয়ালিটি পিডিএফ ও ওয়ান-ক্লিক প্রিন্ট",
        "নতুন কারিকুলামের সকল প্রিসেট ও নির্দেশনাবলী",
        "২৪/৭ ভিআইপি সাপোর্ট ও অগ্রাধিকার এআই জেনারেশন"
      ],
      color: "border-teal-500 bg-teal-50/20 ring-2 ring-teal-100",
      icon: <Trophy className="w-5 h-5 text-amber-500 fill-amber-500/20" />
    },
    {
      id: "school",
      name: "স্কুল/ক্যাম্পাস বার্ষিক প্যাক",
      price: "৳৪,৯৯৯",
      period: "বছর",
      badge: "প্রাতিষ্ঠানিক প্যাক",
      description: "সম্পূর্ণ স্কুল বা কোচিং সেন্টারের সকল শিক্ষকের জন্য অল-ইন-ওয়ান লাইসেন্স",
      features: [
        "প্রতিষ্ঠানের সকল শিক্ষক একসাথে ব্যবহার করতে পারবেন",
        "১ বছর মেয়াদে আনলিমিটেড প্রশ্ন ও সমাধান",
        "প্রশ্নপত্রে স্কুলের নিজস্ব লোগো ও ওয়াটারমার্ক যুক্ত করার সুবিধা",
        "অ্যাডমিন ড্যাশবোর্ড ও শিক্ষক ম্যানেজমেন্ট",
        "সহজ ওয়ান-ক্লিক পিডিএফ এক্সপোর্ট ও প্রিন্টিং",
        "ব্যক্তিগত অ্যাকাউন্ট ম্যানেজার ও অনবোর্ডিং ট্রেনিং"
      ],
      color: "border-slate-200 hover:border-teal-400",
      icon: <Users className="w-5 h-5 text-emerald-600" />
    }
  ];

  const handleChoosePlan = (planId: "free" | "monthly" | "annual" | "school") => {
    if (planId === "free") return;
    setSelectedPlan(planId);
    setStep("checkout");
    setPhoneNumber("");
    setPinNumber("");
    setCustomError(null);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);

    if (paymentMethod !== "card") {
      if (!phoneNumber.match(/^(01)[3-9]\d{8}$/)) {
        setCustomError("দয়া করে একটি সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন (উদা: 01712345678)");
        return;
      }
      if (pinNumber.length < 4) {
        setCustomError("দয়া করে একটি ৪ বা ৫ ডিজিটের পিন নম্বর দিন");
        return;
      }
    } else {
      if (!phoneNumber || phoneNumber.length < 12) {
        setCustomError("দয়া করে একটি সঠিক কার্ড নম্বর দিন");
        return;
      }
    }

    setIsProcessing(true);

    // Simulate Payment Processing
    setTimeout(() => {
      setIsProcessing(false);
      setStep("success");
      onUpgradeSuccess(selectedPlan, selectedPlan === "monthly" ? selectedClass : undefined);
    }, 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto font-sans">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="flex min-h-full items-center justify-center p-2.5 sm:p-4 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all w-full max-w-4xl border border-slate-200"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-50 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Award className="w-5 h-5 text-teal-700 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-slate-800 truncate">সহজ প্রশ্নপত্র প্রিমিয়াম মেম্বারশিপ পোর্টাল</h2>
            </div>
            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-6">
            <AnimatePresence mode="wait">
              
              {/* STEP 1: PRICING GRID */}
              {step === "pricing" && (
                <motion.div
                  key="pricing"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  <div className="text-center max-w-xl mx-auto space-y-1.5">
                    <h3 className="text-lg font-bold text-slate-900">আপনার মেয়াদের ওপর ভিত্তি করে সঠিক প্যাকেজ বেছে নিন</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      একবার সাবস্ক্রিপশন নিলে কোনো রকম জেনারেশন লিমিট ছাড়া আনলিমিটেড সময় বাঁচিয়ে জাতীয় কারিকুলাম অনুযায়ী আকর্ষণীয় ও নিখুঁত প্রশ্নপত্র তৈরি করতে পারবেন।
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
                    {plans.map((p) => {
                      const isAnnual = p.id === "annual";
                      const isCurrent = currentPlan === p.id;

                      return (
                        <div 
                          key={p.id}
                          className={`rounded-2xl border p-5 flex flex-col justify-between relative transition-all duration-200 ${
                            isAnnual 
                              ? "border-teal-500 bg-teal-50/20 ring-2 ring-teal-50" 
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          {p.badge && (
                            <span className={`absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
                              isAnnual ? "bg-teal-700 text-white" : "bg-emerald-600 text-white"
                            }`}>
                              {p.badge}
                            </span>
                          )}

                          <div className="space-y-4">
                            <div className="flex items-center gap-2">
                              <div className="p-2 rounded-lg bg-white shadow-xs border border-slate-100">
                                {p.icon}
                              </div>
                              <h4 className="text-sm font-bold text-slate-800">{p.name}</h4>
                            </div>

                            <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed min-h-[32px]">
                              {p.description}
                            </p>

                            <div className="flex items-baseline gap-1 py-1 border-b border-slate-100 pb-3">
                              <span className="text-2xl font-extrabold text-slate-900">{p.price}</span>
                              <span className="text-xs text-slate-400 font-medium">/ {p.period}</span>
                            </div>

                            {/* Custom Grade Level selection if Monthly is hovered/selected */}
                            {p.id === "monthly" && (
                              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 space-y-1.5">
                                <label className="block text-[10px] font-bold text-teal-700">১টি নির্দিষ্ট শ্রেণী নির্বাচন করুন:</label>
                                <select 
                                  value={selectedClass}
                                  onChange={(e) => setSelectedClass(e.target.value)}
                                  className="w-full text-xs py-1 px-1.5 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-500"
                                >
                                  <option value="ষষ্ঠ শ্রেণী">ষষ্ঠ শ্রেণী</option>
                                  <option value="সপ্তম শ্রেণী">সপ্তম শ্রেণী</option>
                                  <option value="অষ্টম শ্রেণী">অষ্টম শ্রেণী</option>
                                  <option value="নবম শ্রেণী">নবম শ্রেণী</option>
                                  <option value="দশম শ্রেণী">দশম শ্রেণী</option>
                                  <option value="Class 5">Class 5 (Primary)</option>
                                </select>
                              </div>
                            )}

                            <ul className="space-y-2 pt-2 text-xs">
                              {p.features.map((feature, fIdx) => (
                                <li key={fIdx} className="flex items-start gap-2 text-slate-600 leading-tight">
                                  <Check className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                                  <span>{feature}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="pt-6">
                            <button
                              type="button"
                              onClick={() => handleChoosePlan(p.id)}
                              className={`w-full py-2 px-4 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer text-center ${
                                isAnnual
                                  ? "bg-teal-600 hover:bg-teal-700 text-white shadow-xs"
                                  : "bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              {isCurrent ? "চলতি প্যাকেজ পুনর্নবীকরণ করুন" : "প্যাকেজটি ক্রয় করুন"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Trust Banner */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                    <div className="flex flex-col items-center gap-1">
                      <ShieldCheck className="w-5 h-5 text-teal-600" />
                      <span className="font-semibold text-slate-700">১০০% নিরাপদ পেমেন্ট</span>
                      <span>নিরাপদ এসএসএল পেমেন্ট গেটওয়ে</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <Calendar className="w-5 h-5 text-teal-600" />
                      <span className="font-semibold text-slate-700">আনলিমিটেড জেনারেশন</span>
                      <span>নির্দিষ্ট মেয়াদে যত খুশি প্রশ্নপত্র</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <Sparkles className="w-5 h-5 text-teal-600" />
                      <span className="font-semibold text-slate-700">অটো সমাধানসহ উত্তরপত্র</span>
                      <span>শিক্ষকদের মূল্যবান সময় বাঁচাতে চমৎকার সমাধান</span>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: CHECKOUT PORTAL */}
              {step === "checkout" && (
                <motion.div
                  key="checkout"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="max-w-md mx-auto space-y-6"
                >
                  <button
                    type="button"
                    onClick={() => setStep("pricing")}
                    className="text-xs text-slate-500 hover:text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    ← প্যাকেজ তালিকায় ফিরে যান
                  </button>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                    <div>
                      <span className="text-slate-400 block">নির্বাচিত প্যাকেজ:</span>
                      <span className="font-bold text-slate-800 text-sm">
                        {plans.find(p => p.id === selectedPlan)?.name}
                        {selectedPlan === "monthly" && ` (${selectedClass})`}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block">মোট পরিশোধযোগ্য মূল্য:</span>
                      <span className="font-extrabold text-teal-600 text-base">
                        {plans.find(p => p.id === selectedPlan)?.price}
                      </span>
                    </div>
                  </div>

                  {/* Payment Methods */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-600">পেমেন্ট মাধ্যম বেছে নিন:</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { id: "bkash", name: "bKash", color: "border-pink-500 bg-pink-50/10 text-pink-700 font-bold" },
                        { id: "nagad", name: "Nagad", color: "border-orange-500 bg-orange-50/10 text-orange-700 font-bold" },
                        { id: "rocket", name: "Rocket", color: "border-purple-500 bg-purple-50/10 text-purple-700 font-bold" },
                        { id: "card", name: "Card", color: "border-teal-500 bg-teal-50/10 text-teal-700 font-bold" }
                      ].map((method) => {
                        const isSelected = paymentMethod === method.id;
                        return (
                          <button
                            key={method.id}
                            type="button"
                            onClick={() => {
                              setPaymentMethod(method.id as any);
                              setPhoneNumber("");
                              setCustomError(null);
                            }}
                            className={`p-2.5 rounded-xl border cursor-pointer transition-all text-xs text-center ${
                              isSelected 
                                ? `${method.color} ring-2 ring-teal-50 border-2` 
                                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-500"
                            }`}
                          >
                            {method.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Payment Input Fields Form */}
                  <form onSubmit={handlePaymentSubmit} className="space-y-4 pt-1">
                    {customError && (
                      <div className="p-3 bg-red-50 border border-red-150 rounded-xl text-xs text-red-700 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{customError}</span>
                      </div>
                    )}

                    {paymentMethod !== "card" ? (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            আপনার {paymentMethod === "bkash" ? "বিকাশ" : paymentMethod === "nagad" ? "নগদ" : "রকেট"} অ্যাকাউন্ট নম্বর
                          </label>
                          <input
                            type="text"
                            placeholder="01XXXXXXXXX"
                            required
                            maxLength={11}
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ""))}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 bg-slate-50/50"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">অ্যাকাউন্ট পিন (PIN)</label>
                          <input
                            type="password"
                            placeholder="••••"
                            required
                            maxLength={5}
                            value={pinNumber}
                            onChange={(e) => setPinNumber(e.target.value.replace(/\D/g, ""))}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm tracking-widest focus:outline-none focus:border-teal-500 bg-slate-50/50"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">কার্ড হোল্ডারের নাম</label>
                          <input
                            type="text"
                            placeholder="Mst. Jasmin Akter"
                            required
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 bg-slate-50/50"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">কার্ড নম্বর (Visa/Mastercard)</label>
                          <input
                            type="text"
                            placeholder="4321 0987 6543 2109"
                            required
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 bg-slate-50/50"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">মেয়াদ (MM/YY)</label>
                            <input
                              type="text"
                              placeholder="12/28"
                              required
                              maxLength={5}
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm text-center focus:outline-none focus:border-teal-500 bg-slate-50/50"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">CVC / CVV</label>
                            <input
                              type="password"
                              placeholder="***"
                              required
                              maxLength={3}
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm text-center focus:outline-none focus:border-teal-500 bg-slate-50/50"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isProcessing}
                      className="w-full py-3 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer disabled:opacity-60"
                    >
                      {isProcessing ? (
                        <>
                          <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin mr-1"></div>
                          পেমেন্ট প্রসেসিং হচ্ছে...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          পেমেন্ট নিশ্চিত করুন ও মেম্বারশিপ সক্রিয় করুন
                        </>
                      )}
                    </button>

                    <p className="text-[10px] text-slate-400 text-center leading-relaxed font-sans">
                      * এটি একটি নিরাপদ পেমেন্ট সিমুলেশন পোর্টাল। পেমেন্ট সম্পন্ন করার সাথে সাথে আপনার সহজ প্রশ্নপত্র প্রিমিয়াম সাবস্ক্রিপশন ইনস্ট্যান্ট সক্রিয় হবে।
                    </p>
                  </form>
                </motion.div>
              )}

              {/* STEP 3: SUCCESS FEEDBACK OVERLAY */}
              {step === "success" && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center py-8 space-y-6 max-w-md mx-auto"
                >
                  <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 mx-auto border border-emerald-200">
                    <CheckCircle2 className="w-10 h-10 animate-bounce" />
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-slate-900">অভিনন্দন! আপনার সাবস্ক্রিপশন সফলভাবে সক্রিয় হয়েছে</h3>
                    <p className="text-xs text-slate-500 leading-relaxed font-sans">
                      সহজ প্রশ্নপত্র পরিবারের অংশ হওয়ার জন্য ধন্যবাদ। আপনার নির্বাচিত{" "}
                      <span className="font-bold text-slate-800">
                        {plans.find(p => p.id === selectedPlan)?.name}
                        {selectedPlan === "monthly" && ` (${selectedClass})`}
                      </span>{" "}
                      সক্রিয় করা হয়েছে। এখন থেকে আপনি নির্বিঘ্নে আনলিমিটেড প্রশ্নপত্র তৈরি করতে পারবেন।
                    </p>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-left space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">মেম্বারশিপ টাইপ:</span>
                      <span className="font-bold text-slate-800">
                        {plans.find(p => p.id === selectedPlan)?.name}
                      </span>
                    </div>
                    {selectedPlan === "monthly" && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">অনুমোদিত শ্রেণী:</span>
                        <span className="font-bold text-teal-700">{selectedClass}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-400">মেয়াদ উত্তীর্ণের তারিখ:</span>
                      <span className="font-semibold text-slate-800">
                        {selectedPlan === "monthly" ? "৫ আগস্ট ২০২৬ (১ মাস)" : "৫ জুলাই ২০২৭ (১ বছর)"}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-150 pt-2 text-teal-700 font-bold">
                      <span>আনলিমিটেড এআই জেনারেশন:</span>
                      <span>সক্রিয় (Active)</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setStep("pricing");
                      onClose();
                    }}
                    className="py-2 px-6 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all duration-150 cursor-pointer"
                  >
                    প্রশ্ন তৈরি শুরু করুন
                  </button>
                </motion.div>
              )}

            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
