import React, { useEffect, useMemo, useState } from "react";
import {
  Crown, Check, ShieldCheck, ArrowRight, ArrowLeft, LogIn, AlertCircle, Receipt,
  Sparkles, Tag, ChevronDown, ChevronUp, Gift, Layers, Building2, Clock, BookOpen,
  MessageCircle, CheckCircle2, X, Zap, Globe, Calendar, Loader2
} from "lucide-react";
import { authFetch } from "../lib/firebase";
import { FREE_ACCESS_MODE } from "../config/access";
import { toBanglaNum } from "../data/banglaQuestions";
import {
  AVAILABLE_COUPONS,
  BUNDLE_PACKAGES,
  CLASS_PACKAGES,
  CouponOffer,
  DurationMonths,
  PRICING_FAQS,
  SUBJECT_TEACHER_PACKS,
  VOLUME_TIERS,
  VersionType,
  formatBdt,
  formatBnCount,
  getExpiryDateLabel,
  getNextVolumeTierInfo,
  getSubjectsForClass,
  getVolumeTier,
  type BundlePackage,
  type ClassPackageRow,
  type SubjectTeacherPack,
} from "../data/pricingCatalog";

interface PaymentRecord {
  id: string;
  planName: string;
  amount: number;
  currency: string;
  status: "PENDING" | "PAID" | "FAILED" | "CANCELLED";
  createdAt: string;
}

interface LiveOffer {
  id: string;
  title: string;
  badgeText: string;
  bannerColor: string;
}

interface LivePromo {
  code: string;
  discountType: "PERCENT" | "FIXED" | string;
  discountVal: number;
  expiresAt: string | null;
}

interface ManualPaymentRequest {
  id: string;
  packageName: string;
  durationDays: number;
  amount: number;
  method: string;
  senderPhone: string;
  trxId: string;
  promoCode: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
}

interface MySubscriptionViewProps {
  currentPlan: "free" | "monthly" | "annual" | "school";
  currentClassLimit: string;
  onUpgradeSuccess: (plan: "free" | "monthly" | "annual" | "school", classLimit: string) => void;
  authUser?: { uid: string; email: string | null; displayName: string | null } | null;
  schoolName?: string;
  onSignIn?: () => void;
}

type CategoryTab = "all" | "teacher" | "bundle" | "coaching" | "six_month" | "subject";

type CheckoutSelection =
  | {
      kind: "class";
      pkg: ClassPackageRow;
      duration: DurationMonths;
      mode: "subjects" | "all";
    }
  | {
      kind: "bundle";
      bundle: BundlePackage;
      duration: DurationMonths;
    }
  | {
      kind: "subject_pack";
      pack: SubjectTeacherPack;
      duration: DurationMonths;
    };

const CATEGORY_TABS: Array<{ id: CategoryTab; label: string }> = [
  { id: "all", label: "সব প্যাকেজ" },
  { id: "teacher", label: "শিক্ষক ও টিউটর" },
  { id: "bundle", label: "বান্ডেল প্যাক" },
  { id: "coaching", label: "কোচিং ও প্রতিষ্ঠান" },
  { id: "six_month", label: "৬ মাস মেয়াদি" },
  { id: "subject", label: "বিষয়ভিত্তিক" },
];

const PAYMENT_PARTNERS = [
  "VISA",
  "Mastercard",
  "bKash",
  "Nagad",
  "Rocket",
  "Upay",
  "DBBL",
  "mCash",
  "Visa Electron",
  "JCB",
];

function savingsPercent(price: number, original?: number): number | null {
  if (!original || original <= price) return null;
  return Math.round(((original - price) / original) * 100);
}

export default function MySubscriptionView({
  currentPlan,
  currentClassLimit,
  onUpgradeSuccess,
  authUser,
  schoolName,
  onSignIn,
}: MySubscriptionViewProps) {
  const [viewStep, setViewStep] = useState<"pricing" | "checkout" | "success">("pricing");
  const [version, setVersion] = useState<VersionType>("bn");
  const [activeCategory, setActiveCategory] = useState<CategoryTab>("all");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Checkout state
  const [selection, setSelection] = useState<CheckoutSelection | null>(null);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [allSubjectsSelected, setAllSubjectsSelected] = useState(false);
  const [customerEmail, setCustomerEmail] = useState(authUser?.email || "");
  const [customerPhone, setCustomerPhone] = useState("");
  const [institutionName, setInstitutionName] = useState(schoolName || "");
  const [couponInput, setCouponInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountType: string;
    discountVal: number;
    discountAmount: number;
    finalAmount: number;
  } | null>(null);
  const [couponMessage, setCouponMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [showCoupons, setShowCoupons] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [validatingPromo, setValidatingPromo] = useState(false);

  // Live backend offers, promos & manual TrxID checkout
  const [liveOffers, setLiveOffers] = useState<LiveOffer[]>([]);
  const [livePromos, setLivePromos] = useState<LivePromo[]>([]);
  const [manualRequests, setManualRequests] = useState<ManualPaymentRequest[]>([]);
  const [checkoutMode, setCheckoutMode] = useState<"manual" | "online">("manual");
  const [manualMethod, setManualMethod] = useState<"bKash" | "Nagad" | "Rocket">("bKash");
  const [senderPhone, setSenderPhone] = useState("");
  const [trxId, setTrxId] = useState("");
  const [manualSuccessMsg, setManualSuccessMsg] = useState<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [redirectNotice, setRedirectNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    if (authUser?.email && !customerEmail) {
      setCustomerEmail(authUser.email);
    }
  }, [authUser, customerEmail]);

  useEffect(() => {
    if (schoolName && !institutionName) {
      setInstitutionName(schoolName);
    }
  }, [schoolName, institutionName]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("payment");
    if (status === "success") {
      setRedirectNotice({ type: "success", text: "আপনার SSLCommerz পেমেন্ট সফলভাবে যাচাই হয়েছে!" });
      setViewStep("success");
    } else if (status === "failed") {
      setRedirectNotice({ type: "error", text: "পেমেন্ট সম্পন্ন হয়নি বা যাচাইয়ে ব্যর্থ হয়েছে। আবার চেষ্টা করুন।" });
    } else if (status === "cancelled") {
      setRedirectNotice({ type: "error", text: "আপনি পেমেন্ট বাতিল করেছেন।" });
    }
  }, []);

  // Load live admin offers & usable promo codes
  useEffect(() => {
    let cancelled = false;
    fetch("/api/offers/active")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && Array.isArray(data.offers)) {
          setLiveOffers(data.offers);
        }
      })
      .catch(() => {});
    fetch("/api/promo/active")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && Array.isArray(data.promos)) {
          setLivePromos(data.promos);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const loadManualRequests = () => {
    if (!authUser) {
      setManualRequests([]);
      return;
    }
    authFetch("/api/payment-requests/mine")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.requests)) {
          setManualRequests(data.requests);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!authUser) {
      setPaymentHistory([]);
      setManualRequests([]);
      return;
    }
    loadManualRequests();
    authFetch("/api/payments/history")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.payments)) {
          setPaymentHistory(data.payments);
        }
        if (data.plan === "monthly" || data.plan === "annual" || data.plan === "school") {
          onUpgradeSuccess(data.plan, data.classLimit || "All Classes");
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);

  // Open checkout helpers
  const resetCheckoutFeedback = () => {
    setCheckoutError(null);
    setOrderNotice(null);
    setCouponMessage(null);
    setAppliedPromo(null);
    setManualSuccessMsg(null);
    setTrxId("");
  };

  const openClassCheckout = (
    pkg: ClassPackageRow,
    mode: "subjects" | "all",
    duration: DurationMonths = 12
  ) => {
    resetCheckoutFeedback();
    setCouponInput("");
    const subjects = getSubjectsForClass(pkg, version);
    setSelection({ kind: "class", pkg, duration, mode });
    if (mode === "all" || !pkg.allowSubjectPick) {
      setAllSubjectsSelected(true);
      setSelectedSubjects(subjects);
    } else {
      setAllSubjectsSelected(false);
      setSelectedSubjects([]);
    }
    setViewStep("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openBundleCheckout = (bundle: BundlePackage, duration: DurationMonths = 12) => {
    resetCheckoutFeedback();
    setCouponInput("");
    setSelection({ kind: "bundle", bundle, duration });
    setAllSubjectsSelected(true);
    setSelectedSubjects([]);
    setViewStep("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openSubjectPackCheckout = (pack: SubjectTeacherPack) => {
    resetCheckoutFeedback();
    setCouponInput("");
    setSelection({ kind: "subject_pack", pack, duration: 12 });
    setAllSubjectsSelected(false);
    setSelectedSubjects([pack.subject]);
    setViewStep("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleSubject = (subject: string) => {
    if (!selection || selection.kind !== "class") return;
    setAllSubjectsSelected(false);
    setSelectedSubjects((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );
  };

  const handleToggleAllSubjects = () => {
    if (!selection || selection.kind !== "class") return;
    const subjects = getSubjectsForClass(selection.pkg, version);
    if (allSubjectsSelected) {
      setAllSubjectsSelected(false);
      setSelectedSubjects([]);
    } else {
      setAllSubjectsSelected(true);
      setSelectedSubjects(subjects);
    }
  };

  // Switch version safely inside checkout
  const handleVersionChange = (nextVersion: VersionType) => {
    setVersion(nextVersion);
    if (selection?.kind === "class" && selection.pkg.allowSubjectPick) {
      const nextSubjects = getSubjectsForClass(selection.pkg, nextVersion);
      if (allSubjectsSelected) {
        setSelectedSubjects(nextSubjects);
      } else {
        setSelectedSubjects([]);
      }
    }
  };

  // Live checkout calculation
  const pricing = useMemo(() => {
    const computePromoDiscount = (amount: number): number => {
      if (!appliedPromo || amount <= 0) return 0;
      const raw =
        appliedPromo.discountType === "PERCENT"
          ? (amount * Math.min(100, Math.max(0, appliedPromo.discountVal))) / 100
          : Math.max(0, appliedPromo.discountVal);
      return Math.round(Math.min(amount, raw));
    };

    if (!selection) {
      return {
        packageLabel: "",
        duration: 12 as DurationMonths,
        subjectCount: 0,
        perSubjectRate: 0,
        basePrice: 0,
        bundleSavings: 0,
        subtotalAfterBundle: 0,
        couponDiscount: 0,
        total: 0,
        usedBundleCap: false,
      };
    }

    if (selection.kind === "bundle") {
      const base = selection.bundle.price;
      const couponDiscount = computePromoDiscount(base);
      return {
        packageLabel: `${selection.bundle.label} (${selection.bundle.category === "coaching" ? "প্রতিষ্ঠান বান্ডেল" : "একাডেমিক বান্ডেল"})`,
        duration: selection.duration,
        subjectCount: 0,
        perSubjectRate: 0,
        basePrice: base,
        bundleSavings: 0,
        subtotalAfterBundle: base,
        couponDiscount,
        total: Math.max(0, base - couponDiscount),
        usedBundleCap: false,
      };
    }

    if (selection.kind === "subject_pack") {
      const base = selection.pack.price;
      const couponDiscount = computePromoDiscount(base);
      return {
        packageLabel: `${selection.pack.gradeRange} — ${selection.pack.subject}`,
        duration: selection.duration,
        subjectCount: 1,
        perSubjectRate: base,
        basePrice: base,
        bundleSavings: 0,
        subtotalAfterBundle: base,
        couponDiscount,
        total: Math.max(0, base - couponDiscount),
        usedBundleCap: false,
      };
    }

    // Class package
    const { pkg, duration } = selection;
    const bundlePrice =
      duration === 6 && pkg.allSubjectsPriceSixMonth
        ? pkg.allSubjectsPriceSixMonth
        : pkg.allSubjectsPrice;

    if (!pkg.allowSubjectPick || allSubjectsSelected) {
      const couponDiscount = computePromoDiscount(bundlePrice);
      return {
        packageLabel: `${pkg.label} (সকল বিষয়)`,
        duration,
        subjectCount: pkg.subjects.length,
        perSubjectRate: 0,
        basePrice: bundlePrice,
        bundleSavings: 0,
        subtotalAfterBundle: bundlePrice,
        couponDiscount,
        total: Math.max(0, bundlePrice - couponDiscount),
        usedBundleCap: true,
      };
    }

    const count = selectedSubjects.length;
    if (count === 0) {
      return {
        packageLabel: pkg.label,
        duration,
        subjectCount: 0,
        perSubjectRate: VOLUME_TIERS[0].pricePerSubject,
        basePrice: 0,
        bundleSavings: 0,
        subtotalAfterBundle: 0,
        couponDiscount: 0,
        total: 0,
        usedBundleCap: false,
      };
    }

    const tier = getVolumeTier(count);
    const rawTotal = count * tier.pricePerSubject;
    const capped = rawTotal > bundlePrice;
    const subtotalAfterBundle = capped ? bundlePrice : rawTotal;
    const bundleSavings = capped ? rawTotal - bundlePrice : 0;
    const couponDiscount = computePromoDiscount(subtotalAfterBundle);

    return {
      packageLabel: pkg.label,
      duration,
      subjectCount: count,
      perSubjectRate: tier.pricePerSubject,
      basePrice: rawTotal,
      bundleSavings,
      subtotalAfterBundle,
      couponDiscount,
      total: Math.max(0, subtotalAfterBundle - couponDiscount),
      usedBundleCap: capped,
    };
  }, [selection, allSubjectsSelected, selectedSubjects, appliedPromo]);

  const handleApplyCoupon = async (codeOverride?: string) => {
    const clean = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!clean) {
      setCouponMessage({ type: "err", text: "প্রমো / কুপন কোড লিখুন।" });
      return;
    }
    if (pricing.subtotalAfterBundle <= 0) {
      setCouponMessage({ type: "err", text: "প্রথমে কমপক্ষে ১টি বিষয় বা প্যাকেজ নির্বাচন করুন।" });
      return;
    }
    setValidatingPromo(true);
    setCouponMessage(null);
    try {
      const res = await fetch("/api/promo/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, baseAmount: pricing.subtotalAfterBundle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.valid) {
        setAppliedPromo(null);
        setCouponMessage({ type: "err", text: data?.error || "প্রমো কোডটি সঠিক নয়।" });
        return;
      }
      setCouponInput(data.promo.code);
      setAppliedPromo({
        code: data.promo.code,
        discountType: data.promo.discountType,
        discountVal: data.promo.discountVal,
        discountAmount: data.discountAmount,
        finalAmount: data.finalAmount,
      });
      setCouponMessage({
        type: "ok",
        text: `${data.promo.code} প্রয়োগ হয়েছে — ${
          data.promo.discountType === "PERCENT"
            ? `${toBanglaNum(data.promo.discountVal)}%`
            : `৳${toBanglaNum(data.promo.discountVal)}`
        } ছাড় (${formatBdt(data.discountAmount)} সাশ্রয়)।`,
      });
    } catch {
      setCouponMessage({ type: "err", text: "প্রমো কোড যাচাই করা যায়নি। আবার চেষ্টা করুন।" });
    } finally {
      setValidatingPromo(false);
    }
  };

  const getBackendPlanId = (): "monthly" | "annual" | "school" => {
    if (selection?.kind === "bundle" && selection.bundle.category === "coaching") {
      return "school";
    }
    if (selection?.kind === "class" && selection.duration === 6) {
      return "monthly";
    }
    return "annual";
  };

  const getManualPackageTier = (): "STARTER" | "PRO" | "INSTITUTE" => {
    if (selection?.kind === "bundle" && selection.bundle.category === "coaching") {
      return "INSTITUTE";
    }
    if (pricing.duration === 6 || (selection?.kind === "subject_pack")) {
      return "STARTER";
    }
    return "PRO";
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    setOrderNotice(null);
    setManualSuccessMsg(null);

    if (selection?.kind === "class" && selection.pkg.allowSubjectPick && !allSubjectsSelected && selectedSubjects.length === 0) {
      setCheckoutError("কমপক্ষে ১টি বিষয় অথবা 'সকল বিষয়' নির্বাচন করুন।");
      return;
    }
    if (!agreedTerms) {
      setCheckoutError("অর্ডার নিশ্চিত করতে শর্তাবলিতে সম্মতি দিন।");
      return;
    }

    if (!authUser) {
      setCheckoutError("পেমেন্ট জমা দিতে অনুগ্রহ করে প্রথমে লগইন করুন।");
      return;
    }

    // Manual bKash / Nagad / Rocket TrxID submission
    if (checkoutMode === "manual") {
      const phone = (senderPhone || customerPhone).trim();
      const cleanedTrx = trxId.trim().toUpperCase();
      if (!phone || !/^[0-9+\s-]{8,20}$/.test(phone)) {
        setCheckoutError("সঠিক বিকাশ/নগদ/রকেট প্রেরক মোবাইল নম্বর দিন।");
        return;
      }
      if (!cleanedTrx || !/^[A-Z0-9-]{4,40}$/.test(cleanedTrx)) {
        setCheckoutError("সঠিক Transaction ID (TrxID) লিখুন (শুধু ইংরেজি অক্ষর ও সংখ্যা)।");
        return;
      }

      setIsProcessing(true);
      try {
        const res = await authFetch("/api/payment-requests", {
          method: "POST",
          body: JSON.stringify({
            packageName: getManualPackageTier(),
            durationDays: pricing.duration === 6 ? 180 : 365,
            baseAmount: pricing.subtotalAfterBundle,
            amount: pricing.total,
            method: manualMethod,
            senderPhone: phone,
            trxId: cleanedTrx,
            instituteName: institutionName.trim() || undefined,
            promoCode: appliedPromo?.code || undefined,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || "পেমেন্ট তথ্য জমা দেওয়া যায়নি।");
        }
        setManualSuccessMsg(
          data.message || "আপনার পেমেন্ট তথ্য জমা হয়েছে! অ্যাডমিন যাচাই করার সাথে সাথে প্যাকেজ চালু হবে।"
        );
        setTrxId("");
        loadManualRequests();
      } catch (err: unknown) {
        setCheckoutError(err instanceof Error ? err.message : "পেমেন্ট জমা দেওয়া যায়নি।");
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    // Online SSLCommerz flow
    if (!customerPhone.trim() || customerPhone.trim().length < 7) {
      setCheckoutError("অনুগ্রহ করে সঠিক মোবাইল/WhatsApp নম্বর প্রদান করুন।");
      return;
    }

    setIsProcessing(true);
    try {
      const res = await authFetch("/api/payment/init", {
        method: "POST",
        body: JSON.stringify({
          planId: getBackendPlanId(),
          classLimit: pricing.packageLabel,
          customerPhone: customerPhone.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        if (FREE_ACCESS_MODE) {
          setOrderNotice(
            `আপনার অর্ডার অনুরোধ নোট করা হয়েছে (${pricing.packageLabel} · ${formatBdt(pricing.total)})। বর্তমানে সবার জন্য ফ্রি অ্যাক্সেস চালু আছে, অথবা 'বিকাশ / নগদ / রকেট (TrxID)' ট্যাবে ট্রানজেকশন আইডি জমা দিন।`
          );
          return;
        }
        throw new Error(data?.error || "পেমেন্ট গেটওয়ে চালু করা যায়নি।");
      }
      const parsed = new URL(data.url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("অবৈধ পেমেন্ট গেটওয়ে ঠিকানা।");
      }
      window.location.assign(parsed.toString());
    } catch (err: unknown) {
      setCheckoutError(err instanceof Error ? err.message : "পেমেন্ট শুরু করা যায়নি।");
    } finally {
      setIsProcessing(false);
    }
  };

  const whatsappUrl = useMemo(() => {
    const subjectLine =
      selection?.kind === "class" && !allSubjectsSelected && selectedSubjects.length > 0
        ? `\nবিষয়সমূহ: ${selectedSubjects.join(", ")}`
        : "";
    const msg = `আসসালামু আলাইকুম, আমি ইশকুল থেকে প্যাকেজ নিতে চাই।\nপ্যাকেজ: ${pricing.packageLabel}\nভার্সন: ${
      version === "bn" ? "বাংলা" : "English"
    }\nমেয়াদ: ${pricing.duration === 6 ? "৬ মাস" : "১ বছর"}${subjectLine}\nমোট মূল্য: ${formatBdt(
      pricing.total
    )}\nপ্রতিষ্ঠান: ${institutionName || "উল্লেখ নেই"}\nফোন: ${customerPhone || "উল্লেখ নেই"}`;
    return `https://wa.me/8801400109310?text=${encodeURIComponent(msg)}`;
  }, [selection, allSubjectsSelected, selectedSubjects, pricing, version, institutionName, customerPhone]);

  const academicBundles = BUNDLE_PACKAGES.filter((b) => b.category === "academic");
  const coachingBundles = BUNDLE_PACKAGES.filter((b) => b.category === "coaching");
  const activeTier = getVolumeTier(selectedSubjects.length || 1);
  const nextTier = getNextVolumeTierInfo(selectedSubjects.length);

  // ================= VIEW: SUCCESS =================
  if (viewStep === "success") {
    return (
      <div className="max-w-lg mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-sm text-center space-y-5 font-sans">
        <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto text-emerald-600">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-xl font-black text-slate-900">সাবস্ক্রিপশন সফলভাবে সক্রিয় হয়েছে!</h3>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-medium">
            আপনার পেমেন্ট বিবরণী সফলভাবে যাচাই করা হয়েছে। এখন থেকে কোনো সীমা ছাড়াই আনলিমিটেড প্রশ্নপত্র তৈরি ও OMR মূল্যায়ন ব্যবহার করতে পারবেন।
          </p>
        </div>
        <button
          type="button"
          onClick={() => setViewStep("pricing")}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
        >
          প্যাকেজ তালিকায় ফিরে যান
        </button>
      </div>
    );
  }

  // ================= VIEW: INTERACTIVE CHECKOUT =================
  if (viewStep === "checkout" && selection) {
    const classSubjects =
      selection.kind === "class" ? getSubjectsForClass(selection.pkg, version) : [];
    const expiryLabel = getExpiryDateLabel(pricing.duration);

    return (
      <div className="space-y-6 font-sans text-left max-w-6xl mx-auto">
        {/* Top Back Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setViewStep("pricing")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 text-slate-700 hover:text-indigo-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>মূল্য তালিকায় ফিরে যান</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100">
              <Calendar className="w-3.5 h-3.5" />
              মেয়াদ: {pricing.duration === 6 ? "৬ মাস" : "১ বছর"}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200/70">
              <Zap className="w-3.5 h-3.5" />
              লিমিট: আনলিমিটেড
            </span>
          </div>
        </div>

        {/* Hero Checkout Header */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 text-white p-6 sm:p-8 border border-indigo-400/20 shadow-lg shadow-indigo-950/15">
          <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-sky-500/20 blur-3xl" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold text-amber-300 uppercase tracking-widest">
                স্মার্ট চেক আউট
              </p>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                ১ ক্লিকে প্রশ্ন তৈরির সফটওয়্যার — {pricing.packageLabel}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 font-medium">
                আপনার প্রয়োজনীয় বিষয়গুলো নির্বাচন করুন — বেশি বিষয় নিলে স্বয়ংক্রিয়ভাবে ভলিউম ডিসকাউন্ট হিসাব হবে।
              </p>
            </div>

            {/* Version Toggle */}
            <div className="inline-flex p-1 rounded-xl bg-white/10 border border-white/15 shrink-0 self-start">
              <button
                type="button"
                onClick={() => handleVersionChange("bn")}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  version === "bn"
                    ? "bg-white text-indigo-950 shadow-xs"
                    : "text-indigo-100 hover:text-white"
                }`}
              >
                বাংলা ভার্সন
              </button>
              <button
                type="button"
                onClick={() => handleVersionChange("en")}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  version === "en"
                    ? "bg-white text-indigo-950 shadow-xs"
                    : "text-indigo-100 hover:text-white"
                }`}
              >
                English Version
              </button>
            </div>
          </div>
        </div>

        {/* Main Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Subject Picker + Volume Ladder + Bonus Card (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            {selection.kind === "class" && selection.pkg.allowSubjectPick ? (
              <>
                {/* Volume Discount Tier Ladder */}
                <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">
                        বিষয় সংখ্যা অনুযায়ী স্বয়ংক্রিয় মূল্য তালিকা
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium">
                        যত বেশি বিষয় নেবেন, প্রতি বিষয়ের মূল্য তত কমবে।
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-indigo-700 tabular-nums">
                      নির্বাচিত: {formatBnCount(selectedSubjects.length)} টি
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {VOLUME_TIERS.map((tier) => {
                      const isActive =
                        selectedSubjects.length > 0 &&
                        !allSubjectsSelected &&
                        activeTier.label === tier.label;
                      return (
                        <div
                          key={tier.label}
                          className={`p-3 rounded-xl border text-center transition-all ${
                            isActive
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                              : "bg-slate-50/80 border-slate-200/80 text-slate-700"
                          }`}
                        >
                          <div className={`text-[11px] font-bold ${isActive ? "text-indigo-100" : "text-slate-500"}`}>
                            {tier.label}
                          </div>
                          <div className={`text-lg font-black tabular-nums mt-0.5 ${isActive ? "text-white" : "text-slate-900"}`}>
                            {formatBdt(tier.pricePerSubject)}
                          </div>
                          <div className={`text-[10px] font-semibold ${isActive ? "text-indigo-200" : "text-slate-400"}`}>
                            প্রতি বিষয়
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {!allSubjectsSelected && nextTier && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-indigo-700">
                          আর {formatBnCount(nextTier.needed)}টি বিষয় যোগ করলেই প্রতি বিষয় মাত্র {formatBdt(nextTier.nextPrice)}!
                        </span>
                        <span className="text-slate-400 tabular-nums">{nextTier.progressPercent}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-sky-500 transition-all duration-300"
                          style={{ width: `${nextTier.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Subject Checklist Card */}
                <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">
                        বিষয় নির্বাচন করুন ({formatBnCount(selectedSubjects.length)})
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {selection.pkg.label} শ্রেণির {version === "bn" ? "বাংলা" : "English"} ভার্সন
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-bold">
                      <button
                        type="button"
                        onClick={handleToggleAllSubjects}
                        className="text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        {allSubjectsSelected ? "বাছাই তুলে নিন" : "সব সিলেক্ট"}
                      </button>
                      {selectedSubjects.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAllSubjectsSelected(false);
                            setSelectedSubjects([]);
                          }}
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          মুছুন
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {classSubjects.map((subject) => {
                      const checked = selectedSubjects.includes(subject);
                      return (
                        <button
                          key={subject}
                          type="button"
                          onClick={() => toggleSubject(subject)}
                          className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                            checked
                              ? "bg-indigo-50/80 border-indigo-500 ring-1 ring-indigo-200 text-indigo-950"
                              : "bg-slate-50/40 border-slate-200/80 hover:border-indigo-300 hover:bg-white text-slate-700"
                          }`}
                        >
                          <span
                            className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? "bg-indigo-600 border-indigo-600 text-white"
                                : "bg-white border-slate-300"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span className="text-xs font-bold leading-snug">{subject}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* All Subjects Bundle CTA Card */}
                  <div className="mt-2 p-5 rounded-2xl bg-gradient-to-r from-indigo-50 via-sky-50 to-indigo-50 border border-indigo-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="text-center sm:text-left space-y-0.5">
                      <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-wider">
                        সেরা সাশ্রয়ী অফার
                      </p>
                      <h4 className="text-base font-black text-slate-900">
                        সকল বিষয় একসাথে মাত্র{" "}
                        <span className="text-indigo-700 tabular-nums">
                          {formatBdt(
                            selection.duration === 6 && selection.pkg.allSubjectsPriceSixMonth
                              ? selection.pkg.allSubjectsPriceSixMonth
                              : selection.pkg.allSubjectsPrice
                          )}
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-600 font-medium">
                        {formatBnCount(classSubjects.length)}টি বিষয়ের সবগুলোর আনলিমিটেড প্রশ্নপত্র ও সমাধান।
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAllSubjects}
                      className={`shrink-0 px-5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-2 ${
                        allSubjectsSelected
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{allSubjectsSelected ? "নির্বাচিত হয়েছে" : "সকল বিষয় নির্বাচন করুন"}</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Non-subject-picking packages (Class 3-5, Bundles, Coaching, Subject Packs) */
              <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <span className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-wider">
                      নির্বাচিত প্যাকেজের বিবরণ
                    </span>
                    <h3 className="text-lg font-black text-slate-900">{pricing.packageLabel}</h3>
                  </div>
                  <span className="text-2xl font-black text-indigo-700 tabular-nums">
                    {formatBdt(pricing.subtotalAfterBundle)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[
                    "আনলিমিটেড প্রশ্নপত্র ও উত্তরপত্র তৈরি",
                    "বোর্ড স্ট্যান্ডার্ড প্রিন্ট ও PDF ডাউনলোড",
                    "প্রতিষ্ঠানের নাম, লোগো ও ওয়াটারমার্ক",
                    "সকল বাংলা ফন্ট ও কলাম কাস্টমাইজেশন",
                    "ফ্রি OMR শিট জেনারেটর ও মূল্যায়ন",
                    "সিকিউর অনলাইন পরীক্ষা ও রিপোর্ট",
                  ].map((feat) => (
                    <div key={feat} className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-bold text-slate-700">{feat}</span>
                    </div>
                  ))}
                </div>

                {selection.kind === "bundle" && (
                  <div className="pt-2 space-y-2">
                    <p className="text-[11px] font-bold text-slate-500">অন্তর্ভুক্ত শ্রেণিসমূহ:</p>
                    <div className="flex flex-wrap gap-2">
                      {selection.bundle.includedGrades.map((g) => (
                        <span
                          key={g}
                          className="px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-800 text-xs font-bold"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Free Bonus Promo Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-950 text-white p-5 sm:p-6 border border-indigo-400/25 shadow-md flex flex-col sm:flex-row items-center justify-between gap-5">
              <div className="pointer-events-none absolute -left-10 -bottom-10 w-44 h-44 rounded-full bg-amber-400/20 blur-2xl" />
              <div className="relative z-10 space-y-2 text-center sm:text-left">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-amber-300 uppercase tracking-widest">
                  <Gift className="w-3.5 h-3.5" />
                  ফ্রি বোনাস — সীমিত সময়ের জন্য
                </span>
                <h4 className="text-lg sm:text-xl font-black leading-snug">
                  প্রতি বিষয়ে বাছাইকৃত{" "}
                  <span className="text-amber-300">সেরা ৫০০ প্রশ্ন</span> একদম ফ্রি!
                </h4>
                <p className="text-xs text-slate-300 font-medium">
                  বোর্ড প্রশ্ন বিশ্লেষিত · পরীক্ষার আগের রাতের চূড়ান্ত রিভিশন ও A+ প্রস্তুতির জন্য।
                </p>
              </div>
              <div className="relative z-10 shrink-0 w-28 h-24 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex flex-col items-center justify-center shadow-lg rotate-2">
                <span className="text-[10px] font-black uppercase tracking-wider">FREE BONUS</span>
                <span className="text-2xl font-black leading-none mt-0.5">৫০০</span>
                <span className="text-[11px] font-extrabold">প্রশ্ন</span>
              </div>
            </div>
          </div>

          {/* RIGHT: Sticky Checkout Receipt & Form (5 cols) */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 bg-gradient-to-r from-indigo-900 to-blue-900 text-white flex items-center justify-between">
                <h3 className="text-sm font-black">চেক আউট তথ্য</h3>
                <ShieldCheck className="w-4 h-4 text-sky-300" />
              </div>

              <form onSubmit={handleConfirmPayment} className="p-5 sm:p-6 space-y-5">
                {/* Summary Breakdown */}
                <div className="space-y-2.5 text-xs pb-4 border-b border-dashed border-slate-200">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-semibold">সেবার ধরন</span>
                    <span className="font-bold text-slate-800">প্রশ্ন তৈরির সফটওয়্যার</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-semibold">প্যাকেজ</span>
                    <span className="font-bold text-slate-800 text-right">{pricing.packageLabel}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-semibold">ভার্সন</span>
                    <span className="font-extrabold text-indigo-700">
                      {version === "bn" ? "বাংলা" : "English"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 items-start">
                    <span className="text-slate-500 font-semibold">মেয়াদ</span>
                    <div className="text-right">
                      <span className="font-bold text-slate-800 block">
                        {pricing.duration === 6 ? "৬ মাস" : "১ বছর"}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        আজ ক্রয় করলে {expiryLabel} পর্যন্ত মেয়াদ থাকবে
                      </span>
                    </div>
                  </div>
                  {selection.kind === "class" && selection.pkg.allowSubjectPick && !allSubjectsSelected && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 font-semibold">নির্বাচিত বিষয়</span>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {formatBnCount(pricing.subjectCount)} টি × {formatBdt(pricing.perSubjectRate)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-slate-500 font-semibold">মূল্য</span>
                    <span className="font-bold text-slate-800 tabular-nums">{formatBdt(pricing.basePrice)}</span>
                  </div>
                  {pricing.bundleSavings > 0 && (
                    <div className="flex justify-between gap-2 text-emerald-700">
                      <span className="font-bold">বান্ডেল ক্যাপ সাশ্রয়</span>
                      <span className="font-extrabold tabular-nums">-{formatBdt(pricing.bundleSavings)}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 text-emerald-700">
                    <span className="font-semibold">ডিসকাউন্ট {appliedPromo ? `(${appliedPromo.code})` : ""}</span>
                    <span className="font-bold tabular-nums">
                      {pricing.couponDiscount > 0 ? `-${formatBdt(pricing.couponDiscount)}` : "৳০"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-2.5 border-t border-slate-200 text-base">
                    <span className="font-black text-slate-900">সর্বমোট মূল্য</span>
                    <span className="font-black text-indigo-700 tabular-nums">{formatBdt(pricing.total)}</span>
                  </div>
                </div>

                {/* Notices */}
                {manualSuccessMsg && (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-bold flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p>{manualSuccessMsg}</p>
                      <button
                        type="button"
                        onClick={() => setViewStep("pricing")}
                        className="underline text-emerald-700 font-extrabold cursor-pointer"
                      >
                        প্যাকেজ ও পেমেন্ট স্ট্যাটাসে ফিরুন
                      </button>
                    </div>
                  </div>
                )}

                {checkoutError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                {orderNotice && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{orderNotice}</span>
                  </div>
                )}

                {/* Customer Inputs */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        আপনার ইমেইল
                      </label>
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="teacher@school.edu"
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-indigo-500 bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        ফোন নম্বর (WhatsApp) {checkoutMode === "online" && <span className="text-rose-500">*</span>}
                      </label>
                      <input
                        type="tel"
                        required={checkoutMode === "online"}
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:border-indigo-500 bg-slate-50/50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      প্রতিষ্ঠানের নাম
                    </label>
                    <input
                      type="text"
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      placeholder="আপনার স্কুল/কলেজ/কোচিং এর নাম"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-indigo-500 bg-slate-50/50"
                    />
                  </div>

                  {/* Coupon Box (Server-validated) */}
                  <div className="space-y-2 pt-1">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="প্রমো কোড (যেমন: ISHKOOL40)"
                          className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none focus:border-indigo-500 bg-slate-50/50"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={validatingPromo}
                        onClick={() => void handleApplyCoupon()}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1"
                      >
                        {validatingPromo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>প্রয়োগ করুন</span>
                      </button>
                    </div>

                    {couponMessage && (
                      <div
                        className={`flex items-center justify-between text-[11px] font-bold px-2.5 py-1.5 rounded-lg ${
                          couponMessage.type === "ok"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        <span>{couponMessage.text}</span>
                        {appliedPromo && (
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedPromo(null);
                              setCouponInput("");
                              setCouponMessage(null);
                            }}
                            className="cursor-pointer ml-2"
                            aria-label="প্রমো কোড সরান"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowCoupons((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                    >
                      <span>সক্রিয় প্রমো কোড দেখুন</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCoupons ? "rotate-180" : ""}`} />
                    </button>

                    {showCoupons && (
                      <div className="space-y-2 pt-1">
                        {livePromos.length > 0 ? (
                          livePromos.map((p) => (
                            <button
                              key={p.code}
                              type="button"
                              onClick={() => void handleApplyCoupon(p.code)}
                              className="w-full p-2.5 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 hover:bg-indigo-50 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                            >
                              <div>
                                <span className="font-mono text-xs font-black text-indigo-800">{p.code}</span>
                                {p.expiresAt && (
                                  <p className="text-[10px] text-slate-600 font-medium">
                                    মেয়াদ: {new Date(p.expiresAt).toLocaleDateString("bn-BD")}
                                  </p>
                                )}
                              </div>
                              <span className="text-[11px] font-extrabold text-amber-700 shrink-0">
                                {p.discountType === "PERCENT"
                                  ? `${toBanglaNum(p.discountVal)}% ছাড়`
                                  : `৳${toBanglaNum(p.discountVal)} ছাড়`}
                              </span>
                            </button>
                          ))
                        ) : (
                          AVAILABLE_COUPONS.map((c) => (
                            <button
                              key={c.code}
                              type="button"
                              onClick={() => void handleApplyCoupon(c.code)}
                              className="w-full p-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-left opacity-70 cursor-pointer"
                            >
                              <div>
                                <span className="font-mono text-xs font-black text-slate-700">{c.code}</span>
                                <p className="text-[10px] text-slate-500 font-medium">{c.description}</p>
                              </div>
                              <span className="text-[11px] font-extrabold text-slate-600 shrink-0">{c.label}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Payment Mode Switcher */}
                  <div className="pt-2 space-y-3 border-t border-slate-100">
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                      <button
                        type="button"
                        onClick={() => setCheckoutMode("manual")}
                        className={`py-2 px-2 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                          checkoutMode === "manual"
                            ? "bg-white text-[#0c4a6e] shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        বিকাশ / নগদ / রকেট
                      </button>
                      <button
                        type="button"
                        onClick={() => setCheckoutMode("online")}
                        className={`py-2 px-2 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                          checkoutMode === "online"
                            ? "bg-white text-[#0c4a6e] shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        কার্ড / SSLCommerz
                      </button>
                    </div>

                    {checkoutMode === "manual" && (
                      <div className="space-y-3">
                        <div className="p-3 rounded-xl bg-pink-50/80 border border-pink-200 text-pink-950 text-[11px] space-y-0.5">
                          <p className="font-black">Send Money / Payment নির্দেশনা:</p>
                          <p>
                            সর্বমোট <strong className="text-pink-700">{formatBdt(pricing.total)}</strong> নিচের নম্বরে পাঠিয়ে প্রেরকের নম্বর ও TrxID জমা দিন:
                          </p>
                          <p className="font-mono font-black text-xs pt-0.5">01400-109310 (বিকাশ / নগদ / রকেট)</p>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {(["bKash", "Nagad", "Rocket"] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setManualMethod(m)}
                              className={`py-2 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                                manualMethod === m
                                  ? "bg-[#0c4a6e] text-white border-[#0c4a6e]"
                                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="tel"
                            required={checkoutMode === "manual"}
                            value={senderPhone}
                            onChange={(e) => setSenderPhone(e.target.value)}
                            placeholder="প্রেরক নম্বর (017...)"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:border-indigo-500 bg-slate-50/50"
                          />
                          <input
                            type="text"
                            required={checkoutMode === "manual"}
                            value={trxId}
                            onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                            placeholder="Transaction ID (TrxID)"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none focus:border-indigo-500 bg-slate-50/50"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Terms Agreement */}
                <label className="flex items-start gap-2 text-[11px] text-slate-500 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 rounded accent-indigo-600"
                  />
                  <span>
                    অর্ডার নিশ্চিত করার মাধ্যমে আমি ইশকুলের শর্তাবলি ও রিফান্ড নীতিমালায় সম্মত হচ্ছি।
                  </span>
                </label>

                {!authUser && onSignIn && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>পেমেন্ট জমা দিতে লগইন করুন</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-[#0c4a6e] to-[#0284c7] hover:from-[#0f2942] hover:to-[#0c4a6e] disabled:opacity-60 text-white font-extrabold text-sm rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  {isProcessing && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isProcessing
                      ? checkoutMode === "manual"
                        ? "পেমেন্ট তথ্য জমা হচ্ছে..."
                        : "পেমেন্ট গেটওয়ে চালু হচ্ছে..."
                      : checkoutMode === "manual"
                      ? "পেমেন্ট তথ্য জমা দিন"
                      : "এখনই অনলাইন পেমেন্ট করুন"}
                  </span>
                  {!isProcessing && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            </div>

            {/* WhatsApp Order Box */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 text-center space-y-2.5">
              <p className="text-xs font-extrabold text-emerald-900">
                হোয়াটসঅ্যাপে যোগাযোগ করে প্যাকেজ নিতে চান?
              </p>
              <p className="text-[11px] text-emerald-700/90 font-medium">
                আপনার নির্বাচিত প্যাকেজ ও বিষয়সহ সরাসরি আমাদের সাপোর্ট টিমে মেসেজ পাঠান।
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp এ যোগাযোগ করুন</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================= VIEW: PRICING CATALOG =================
  const activeOffer = liveOffers[0] ?? null;
  const offerBannerGradient =
    activeOffer?.bannerColor === "sky"
      ? "from-[#0c4a6e] via-[#0284c7] to-[#0369a1]"
      : activeOffer?.bannerColor === "emerald"
      ? "from-emerald-700 via-teal-700 to-emerald-800"
      : activeOffer?.bannerColor === "rose"
      ? "from-rose-600 via-pink-600 to-rose-700"
      : "from-amber-500 via-orange-500 to-amber-600";

  return (
    <div className="space-y-8 sm:space-y-10 font-sans text-left">
      {/* Live Admin Offer Banner */}
      {activeOffer && (
        <div
          className={`rounded-2xl bg-gradient-to-r ${offerBannerGradient} text-white p-4 flex flex-wrap items-center justify-between gap-2 shadow-md`}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/35 text-[11px] font-black">
              {activeOffer.badgeText}
            </span>
            <span>{activeOffer.title}</span>
          </div>
          {livePromos[0] && (
            <span className="text-[11px] font-bold bg-black/20 px-3 py-1 rounded-full font-mono">
              কোড: {livePromos[0].code}
            </span>
          )}
        </div>
      )}

      {redirectNotice && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-2.5 ${
            redirectNotice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{redirectNotice.text}</span>
        </div>
      )}

      {/* Hero Header */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 text-white p-7 sm:p-10 border border-indigo-400/20 shadow-xl shadow-indigo-950/15">
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-0 w-72 h-72 rounded-full bg-sky-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col items-center text-center max-w-3xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <Crown className="w-4 h-4" />
              মেয়াদ — ১ বছর
            </span>
            <span className="text-white/25">·</span>
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <Sparkles className="w-4 h-4" />
              লিমিট — আনলিমিটেড প্রশ্ন তৈরি
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-balance">
            ১ ক্লিকে প্রশ্ন তৈরির সফটওয়্যার —{" "}
            <span className="bg-gradient-to-r from-sky-300 via-indigo-200 to-amber-200 bg-clip-text text-transparent">
              মূল্য তালিকা
            </span>
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 font-medium leading-relaxed max-w-2xl">
            খরচ কমাতে বান্ডেল প্যাকেজ ক্রয় করার চেষ্টা করুন—সকল প্যাকেজের কনটেন্ট, OMR মূল্যায়ন ও সুযোগ-সুবিধা সম্পূর্ণ একই।
          </p>

          {/* Version Toggle Switch */}
          <div className="inline-flex p-1.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => setVersion("bn")}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                version === "bn"
                  ? "bg-white text-indigo-950 shadow-sm"
                  : "text-indigo-100 hover:text-white"
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>বাংলা ভার্সন</span>
            </button>
            <button
              type="button"
              onClick={() => setVersion("en")}
              className={`relative inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                version === "en"
                  ? "bg-white text-indigo-950 shadow-sm"
                  : "text-indigo-100 hover:text-white"
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>English Version</span>
              <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black leading-none">
                NEW
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Open Access Subtle Notice */}
      {FREE_ACCESS_MODE && (
        <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-indigo-950">
                বর্তমানে সকল ফিচার সবার জন্য ফ্রি ও উন্মুক্ত (বর্তমান প্ল্যান: {currentPlan === "free" ? "ফ্রি ট্রায়াল" : currentClassLimit})
              </p>
              <p className="text-[11px] text-indigo-700/85 font-medium">
                নিচের মূল্য তালিকা ও বিষয়ভিত্তিক চেক-আউট ক্যালকুলেটর থেকে এখনই আপনার প্রয়োজনীয় প্যাকেজের হিসাব ও অফার দেখতে পারবেন।
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Quick Subject Pick Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-wider">সাশ্রয়ী কাস্টম প্ল্যান</p>
          <h3 className="text-sm sm:text-base font-black text-slate-900">
            নিজের প্রয়োজন অনুযায়ী শুধু পছন্দের বিষয়গুলো বাছাই করে নিন
          </h3>
        </div>
        <button
          type="button"
          onClick={() => openClassCheckout(CLASS_PACKAGES[6], "subjects", 12)}
          className="shrink-0 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-extrabold rounded-xl shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
        >
          <span>বিষয় বাছাই করুন</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {CATEGORY_TABS.map((tab) => {
          const active = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================= 1. শিক্ষক/টিউটর প্যাকেজ ================= */}
      {(activeCategory === "all" || activeCategory === "teacher") && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">প্যাকেজ ০১</p>
              <h2 className="text-lg sm:text-xl font-black text-slate-900">শিক্ষক / টিউটর প্যাকেজ</h2>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              ভার্সন: {version === "bn" ? "বাংলা" : "English"} · মেয়াদ ১ বছর
            </span>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950 text-white text-xs font-extrabold">
                    <th className="py-4 px-5">শ্রেণি</th>
                    <th className="py-4 px-5 text-center">প্রতি বিষয়</th>
                    <th className="py-4 px-5 text-center">সকল বিষয়</th>
                    <th className="py-4 px-5 text-right">ক্রয় / বাছাই</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {CLASS_PACKAGES.map((row) => (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        row.popular
                          ? "bg-indigo-50/50 hover:bg-indigo-50/80"
                          : "hover:bg-slate-50/90"
                      }`}
                    >
                      <td className="py-4 px-5 font-black text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <span>{row.label}</span>
                          {row.popular && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black">
                              জনপ্রিয়
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-center tabular-nums font-bold">
                        {row.perSubjectPrice ? (
                          <span className="text-slate-700">{formatBdt(row.perSubjectPrice)}</span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-rose-50 text-rose-500 font-black text-xs">
                            ✕
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-center tabular-nums">
                        <span className="text-base font-black text-indigo-800">
                          {formatBdt(row.allSubjectsPrice)}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right">
                        {row.allowSubjectPick ? (
                          <div className="inline-flex items-center gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => openClassCheckout(row, "subjects", 12)}
                              className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 font-extrabold text-xs transition-colors cursor-pointer"
                            >
                              বিষয় দেখুন
                            </button>
                            <button
                              type="button"
                              onClick={() => openClassCheckout(row, "all", 12)}
                              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs transition-colors cursor-pointer"
                            >
                              সব নিন
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openClassCheckout(row, "all", 12)}
                            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs transition-colors cursor-pointer"
                          >
                            ক্রয় করুন
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ================= 2. একাডেমিক পর্যায় অনুযায়ী বান্ডেল ================= */}
      {(activeCategory === "all" || activeCategory === "bundle") && (
        <section className="space-y-4">
          <div>
            <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">প্যাকেজ ০২</p>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              একাডেমিক পর্যায় অনুযায়ী বান্ডেল প্যাকেজ
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {academicBundles.map((bundle) => {
              const pct = savingsPercent(bundle.price, bundle.originalPrice);
              return (
                <div
                  key={bundle.id}
                  className={`rounded-3xl p-6 flex flex-col justify-between gap-5 transition-all relative overflow-hidden ${
                    bundle.popular
                      ? "bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 text-white border border-indigo-400/30 shadow-xl shadow-indigo-950/15"
                      : "bg-white border border-slate-200/80 shadow-xs hover:border-indigo-300 hover:shadow-md"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          bundle.popular
                            ? "bg-amber-400 text-slate-950"
                            : "bg-indigo-50 text-indigo-600 border border-indigo-100"
                        }`}
                      >
                        <Layers className="w-5 h-5" />
                      </div>
                      {pct && (
                        <span
                          className={`text-[11px] font-black tabular-nums px-2.5 py-1 rounded-lg ${
                            bundle.popular
                              ? "bg-amber-400/20 text-amber-300 border border-amber-300/30"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {formatBnCount(pct)}% সাশ্রয়
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      {bundle.highlight && (
                        <p className={`text-[10px] font-black uppercase tracking-widest ${bundle.popular ? "text-amber-300" : "text-indigo-600"}`}>
                          {bundle.highlight}
                        </p>
                      )}
                      <h3 className={`text-lg font-black ${bundle.popular ? "text-white" : "text-slate-900"}`}>
                        {bundle.label} শ্রেণি
                      </h3>
                      <p className={`text-xs font-medium leading-relaxed ${bundle.popular ? "text-slate-300" : "text-slate-500"}`}>
                        {bundle.description}
                      </p>
                    </div>

                    <div className="flex items-baseline gap-2.5 pt-2 border-t border-current/10">
                      <span className={`text-3xl font-black tabular-nums ${bundle.popular ? "text-white" : "text-indigo-900"}`}>
                        {formatBdt(bundle.price)}
                      </span>
                      {bundle.originalPrice && (
                        <span className={`text-xs line-through tabular-nums font-bold ${bundle.popular ? "text-slate-400" : "text-slate-400"}`}>
                          {formatBdt(bundle.originalPrice)}
                        </span>
                      )}
                      <span className={`text-[11px] font-semibold ${bundle.popular ? "text-indigo-200" : "text-slate-500"}`}>
                        / ১ বছর
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openBundleCheckout(bundle, 12)}
                    className={`w-full py-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      bundle.popular
                        ? "bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white"
                    }`}
                  >
                    <span>ক্রয় করুন</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================= 3. কোচিং সেন্টার/বড় প্রতিষ্ঠান ================= */}
      {(activeCategory === "all" || activeCategory === "coaching") && (
        <section className="space-y-4">
          <div>
            <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">প্যাকেজ ০৩</p>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              কোচিং সেন্টার ও বড় প্রতিষ্ঠান প্যাকেজ
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {coachingBundles.map((bundle) => {
              const pct = savingsPercent(bundle.price, bundle.originalPrice);
              return (
                <div
                  key={bundle.id}
                  className={`rounded-3xl p-6 flex flex-col justify-between gap-5 transition-all ${
                    bundle.popular
                      ? "bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-950 text-white border border-sky-400/30 shadow-lg"
                      : "bg-white border border-slate-200/80 shadow-xs hover:border-indigo-300 hover:shadow-md"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          bundle.popular
                            ? "bg-sky-400/20 text-sky-200 border border-sky-300/30"
                            : "bg-sky-50 text-sky-700 border border-sky-100"
                        }`}
                      >
                        <Building2 className="w-5 h-5" />
                      </div>
                      {pct && (
                        <span
                          className={`text-[11px] font-black tabular-nums px-2.5 py-1 rounded-lg ${
                            bundle.popular
                              ? "bg-amber-400 text-slate-950"
                              : "bg-indigo-50 text-indigo-700 border border-indigo-100"
                          }`}
                        >
                          {formatBnCount(pct)}% ছাড়
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      {bundle.highlight && (
                        <p className={`text-[10px] font-black uppercase tracking-widest ${bundle.popular ? "text-sky-300" : "text-sky-600"}`}>
                          {bundle.highlight}
                        </p>
                      )}
                      <h3 className={`text-lg font-black ${bundle.popular ? "text-white" : "text-slate-900"}`}>
                        {bundle.label} শ্রেণি
                      </h3>
                      <p className={`text-xs font-medium leading-relaxed ${bundle.popular ? "text-slate-200" : "text-slate-500"}`}>
                        {bundle.description}
                      </p>
                    </div>

                    <div className="flex items-baseline gap-2.5 pt-2 border-t border-current/10">
                      <span className={`text-3xl font-black tabular-nums ${bundle.popular ? "text-white" : "text-slate-900"}`}>
                        {formatBdt(bundle.price)}
                      </span>
                      {bundle.originalPrice && (
                        <span className="text-xs line-through tabular-nums text-slate-400 font-bold">
                          {formatBdt(bundle.originalPrice)}
                        </span>
                      )}
                      <span className={`text-[11px] font-semibold ${bundle.popular ? "text-sky-200" : "text-slate-500"}`}>
                        / সকল বিষয়
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openBundleCheckout(bundle, 12)}
                    className={`w-full py-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      bundle.popular
                        ? "bg-white hover:bg-indigo-50 text-indigo-950"
                        : "bg-slate-900 hover:bg-indigo-700 text-white"
                    }`}
                  >
                    <span>প্রতিষ্ঠান প্যাক নিন</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================= 4. শ্রেণি অনুযায়ী ৬ মাস মেয়াদি ================= */}
      {(activeCategory === "all" || activeCategory === "six_month") && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">প্যাকেজ ০৪</p>
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                শ্রেণি অনুযায়ী মূল্য তালিকা (৬ মাস মেয়াদি)
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <Clock className="w-3.5 h-3.5 text-indigo-600" />
              অর্ধ-বার্ষিক / পরীক্ষার সেশনের জন্য
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CLASS_PACKAGES.map((pkg) => (
              <div
                key={`six_${pkg.id}`}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4 hover:border-indigo-300 hover:shadow-md transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400">৬ মাস</span>
                    <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                      সকল বিষয়
                    </span>
                  </div>
                  <h3 className="text-base font-black text-slate-900">{pkg.label} শ্রেণি</h3>
                  <div className="text-2xl font-black text-indigo-800 tabular-nums pt-1">
                    {formatBdt(pkg.allSubjectsPriceSixMonth || pkg.allSubjectsPrice)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openClassCheckout(pkg, "all", 6)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  ক্রয় করুন
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================= 5. বিষয়ভিত্তিক শিক্ষকের প্যাকেজ ================= */}
      {(activeCategory === "all" || activeCategory === "subject") && (
        <section className="space-y-4">
          <div>
            <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">প্যাকেজ ০৫</p>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              বিষয়ভিত্তিক শিক্ষকের প্যাকেজ (সাশ্রয়ী)
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              একজন নির্দিষ্ট বিষয়ের শিক্ষক ষষ্ঠ থেকে দশম শ্রেণির সব অধ্যায়ের প্রশ্ন পাবেন একটি প্যাকেজেই।
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SUBJECT_TEACHER_PACKS.map((pack) => (
              <div
                key={pack.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4 hover:border-indigo-400 hover:shadow-md transition-all group"
              >
                <div className="space-y-1.5">
                  <span className="text-[11px] font-extrabold text-sky-700">{pack.gradeRange}</span>
                  <h3 className="text-base font-black text-slate-900 group-hover:text-indigo-800 transition-colors">
                    {pack.subject}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium leading-snug">{pack.description}</p>
                  <div className="text-2xl font-black text-indigo-800 tabular-nums pt-1">
                    {formatBdt(pack.price)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openSubjectPackCheckout(pack)}
                  className="w-full py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-600 text-indigo-800 hover:text-white border border-indigo-200/80 text-xs font-extrabold transition-colors cursor-pointer"
                >
                  ক্রয় করুন
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-blue-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-amber-300 uppercase tracking-widest">
                সাশ্রয়ী অফার
              </span>
              <h4 className="text-sm sm:text-base font-black">
                ষষ্ঠ–দশম শ্রেণির যেকোনো বিষয় ইচ্ছামতো বাছাই করে নিন
              </h4>
            </div>
            <button
              type="button"
              onClick={() => openClassCheckout(CLASS_PACKAGES[6], "subjects", 12)}
              className="shrink-0 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>বিষয় বাছাই করুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Manual TrxID Payment Requests Status */}
      {manualRequests.length > 0 && (
        <section className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Receipt className="w-4 h-4 text-[#0c4a6e]" />
            <span>আপনার জমা দেওয়া বিকাশ/নগদ/রকেট পেমেন্ট রিকোয়েস্ট</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-50 text-slate-600 font-bold">
                <tr>
                  <th className="p-3 border border-slate-200">TrxID</th>
                  <th className="p-3 border border-slate-200">প্যাকেজ ও মাধ্যম</th>
                  <th className="p-3 border border-slate-200">টাকা</th>
                  <th className="p-3 border border-slate-200">অবস্থা</th>
                  <th className="p-3 border border-slate-200">নোট</th>
                </tr>
              </thead>
              <tbody>
                {manualRequests.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 border border-slate-200 font-mono text-[11px] font-bold text-[#0c4a6e]">{r.trxId}</td>
                    <td className="p-3 border border-slate-200 font-semibold">
                      {r.packageName} · {r.method}
                      {r.promoCode ? ` (${r.promoCode})` : ""}
                    </td>
                    <td className="p-3 border border-slate-200 font-bold tabular-nums">৳{toBanglaNum(r.amount)}</td>
                    <td className="p-3 border border-slate-200 font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          r.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.status === "REJECTED"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {r.status === "APPROVED" ? "অনুমোদিত" : r.status === "REJECTED" ? "বাতিল" : "যাচাই চলছে"}
                      </span>
                    </td>
                    <td className="p-3 border border-slate-200 text-slate-500">{r.adminNote || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Payment History (if exists) */}
      {paymentHistory.length > 0 && (
        <section className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Receipt className="w-4 h-4 text-indigo-600" />
            <span>আপনার পূর্ববর্তী পেমেন্ট ইতিহাস</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-50 text-slate-600 font-bold">
                <tr>
                  <th className="p-3 border border-slate-200">ট্রানজেকশন আইডি</th>
                  <th className="p-3 border border-slate-200">প্যাকেজ</th>
                  <th className="p-3 border border-slate-200">টাকা</th>
                  <th className="p-3 border border-slate-200">অবস্থা</th>
                </tr>
              </thead>
              <tbody>
                {paymentHistory.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 border border-slate-200 font-mono text-[11px]">{p.id}</td>
                    <td className="p-3 border border-slate-200 font-semibold">{p.planName}</td>
                    <td className="p-3 border border-slate-200 font-bold tabular-nums">{p.amount} {p.currency}</td>
                    <td className="p-3 border border-slate-200 font-bold">{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ================= PRICING FAQ ACCORDION ================= */}
      <section className="max-w-3xl mx-auto space-y-5 pt-2">
        <div className="text-center space-y-1">
          <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">জিজ্ঞাসা ও উত্তর</p>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900">আপনার সব প্রশ্নের উত্তর এখানে</h3>
        </div>
        <div className="space-y-3">
          {PRICING_FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className={`bg-white border rounded-2xl overflow-hidden transition-all ${
                  isOpen ? "border-indigo-200 shadow-sm" : "border-slate-200/80"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-bold text-xs sm:text-sm text-slate-800 hover:bg-indigo-50/30 transition-colors cursor-pointer"
                >
                  <span className={isOpen ? "text-indigo-900" : ""}>{item.question}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-indigo-600 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 pt-3 border-t border-slate-100 bg-indigo-50/15 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-medium">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ================= PAYMENT PARTNERS FOOTER STRIP ================= */}
      <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/80 space-y-3 text-center">
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>SSLCommerz সুরক্ষিত পেমেন্ট গেটওয়ে পার্টনার</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 select-none">
          {PAYMENT_PARTNERS.map((pt) => (
            <span
              key={pt}
              className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 text-[10px] font-black tracking-tight text-slate-600"
            >
              {pt}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
