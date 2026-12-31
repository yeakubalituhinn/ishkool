import React, { useState } from "react";
import {
  Mail,
  Lock,
  User,
  Building2,
  Loader2,
  X,
  AlertCircle,
} from "lucide-react";
import {
  authFetch,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
} from "../lib/firebase";
import IshkoolLogo from "./IshkoolLogo";

interface TeacherAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated?: (institute?: string) => void;
}

export default function TeacherAuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: TeacherAuthModalProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [institute, setInstitute] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [suggestGoogle, setSuggestGoogle] = useState(false);

  if (!isOpen) return null;

  const mapAuthError = (err: unknown, mode: "login" | "register" | "google"): { msg: string; showGoogleHint?: boolean } => {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    const message =
      err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message)
        : "";

    if (
      code === "auth/operation-not-allowed" ||
      message.includes("PASSWORD_LOGIN_DISABLED") ||
      message.includes("OPERATION_NOT_ALLOWED")
    ) {
      return {
        msg: "এই মুহূর্তে ইমেইল ও পাসওয়ার্ড লগইন সার্ভারে বন্ধ আছে। অনুগ্রহ করে নিচের “Google দিয়ে চালিয়ে যান” বাটনে ক্লিক করে সরাসরি প্রবেশ করুন।",
        showGoogleHint: true,
      };
    }
    if (code === "auth/email-already-in-use") {
      return { msg: "এই ইমেইলে ইতোমধ্যে অ্যাকাউন্ট রয়েছে। লগইন ট্যাব থেকে প্রবেশ করুন।" };
    }
    if (
      code === "auth/invalid-credential" ||
      code === "auth/wrong-password" ||
      code === "auth/user-not-found"
    ) {
      return { msg: "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।" };
    }
    if (code === "auth/invalid-email") {
      return { msg: "সঠিক ইমেইল ঠিকানা লিখুন।" };
    }
    if (code === "auth/weak-password") {
      return { msg: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" };
    }
    if (code === "auth/popup-closed-by-user") {
      return { msg: "Google সাইন-ইন বাতিল করা হয়েছে।" };
    }
    if (code === "auth/popup-blocked") {
      return { msg: "ব্রাউজার পপ-আপ ব্লক করেছে। পপ-আপ অনুমোদন করে আবার চেষ্টা করুন।" };
    }
    if (code === "auth/unauthorized-domain") {
      return { msg: "এই ডোমেইনটি Firebase Authentication-এ অনুমোদিত নয়।" };
    }
    if (code === "auth/network-request-failed") {
      return { msg: "ইন্টারনেট সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।" };
    }
    if (code === "auth/too-many-requests") {
      return { msg: "অনেকবার ভুল চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।" };
    }
    if (mode === "register") {
      return { msg: "অ্যাকাউন্ট তৈরি করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।" };
    }
    if (mode === "google") {
      return { msg: "Google সাইন-ইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।" };
    }
    return { msg: "লগইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।" };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setSuggestGoogle(false);

    try {
      if (isRegister) {
        if (!name.trim()) {
          setErrorMsg("অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।");
          setLoading(false);
          return;
        }
        await registerWithEmail(email.trim(), password, name.trim());
        try {
          await authFetch("/api/auth/profile", {
            method: "POST",
            body: JSON.stringify({
              name: name.trim(),
              institute: institute.trim() || "স্বাধীন শিক্ষক",
            }),
          });
        } catch {
          // Profile sync can retry automatically on next /api/auth/me load
        }
      } else {
        await signInWithEmail(email.trim(), password);
      }
      onAuthenticated?.(institute.trim() || undefined);
      onClose();
    } catch (err) {
      const mapped = mapAuthError(err, isRegister ? "register" : "login");
      setErrorMsg(mapped.msg);
      setSuggestGoogle(Boolean(mapped.showGoogleHint));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg("");
    setSuggestGoogle(false);
    try {
      await signInWithGoogle();
      onAuthenticated?.();
      onClose();
    } catch (err) {
      const mapped = mapAuthError(err, "google");
      setErrorMsg(mapped.msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 font-sans overflow-y-auto">
      <div
        className="fixed inset-0 bg-[#0f2942]/65 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 bg-white w-full max-w-md max-h-[92vh] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="absolute right-3.5 top-3.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer z-20"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-col items-center text-center space-y-1.5 pt-1">
            <IshkoolLogo size="lg" />
            <p className="text-xs text-slate-500">
              শিক্ষক ও প্রতিষ্ঠানের জন্য আধুনিক পরীক্ষা ব্যবস্থাপনা
            </p>
          </div>

          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setIsRegister(false);
                setErrorMsg("");
                setSuggestGoogle(false);
              }}
              className={`py-2 rounded-lg transition cursor-pointer ${
                !isRegister ? "bg-white text-[#0c4a6e] shadow-sm" : "text-slate-600"
              }`}
            >
              লগইন করুন
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRegister(true);
                setErrorMsg("");
                setSuggestGoogle(false);
              }}
              className={`py-2 rounded-lg transition cursor-pointer ${
                isRegister ? "bg-white text-[#0c4a6e] shadow-sm" : "text-slate-600"
              }`}
            >
              নতুন অ্যাকাউন্ট
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-start gap-2 font-medium leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Prominent Google Login (works directly even when Email/Password is disabled) */}
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60 border ${
              suggestGoogle
                ? "bg-gradient-to-r from-[#0c4a6e] to-[#0284c7] text-white border-[#0c4a6e] shadow-md ring-2 ring-sky-200"
                : "bg-white hover:bg-slate-50 text-slate-800 border-slate-300 shadow-xs"
            }`}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill={suggestGoogle ? "#FFFFFF" : "#4285F4"}
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill={suggestGoogle ? "#E0F2FE" : "#34A853"}
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill={suggestGoogle ? "#BAE6FD" : "#FBBC05"}
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
              />
              <path
                fill={suggestGoogle ? "#FDE68A" : "#EA4335"}
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>Google দিয়ে চালিয়ে যান (১-ক্লিক)</span>
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase">
              <span className="bg-white px-2 text-slate-400 font-bold">অথবা ইমেইল দিয়ে</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-sm">
            {isRegister && (
              <>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    placeholder="আপনার পূর্ণ নাম"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="স্কুল / কলেজ / কোচিংয়ের নাম"
                    value={institute}
                    onChange={(e) => setInstitute(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                placeholder="ইমেইল ঠিকানা"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-slate-200 rounded-xl pl-10 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-slate-200 rounded-xl pl-10 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#0f2942] via-[#0c4a6e] to-[#0284c7] hover:from-[#0c4a6e] hover:to-[#0369a1] text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {isRegister ? "ইশকুল অ্যাকাউন্ট খুলুন" : "ড্যাশবোর্ডে প্রবেশ করুন"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
