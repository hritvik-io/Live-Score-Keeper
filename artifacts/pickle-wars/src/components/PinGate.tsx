import React, { useState } from "react";

interface Props {
  expectedPin: string;
  onUnlocked: () => void;
  onViewOnly: () => void;
  loginBanner?: string | null;
}

export function PinGate({ expectedPin, onUnlocked, onViewOnly, loginBanner }: Props) {
  const [showPin, setShowPin] = useState(false);
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [error, setError] = useState(false);
  const refs = [
    React.createRef<HTMLInputElement>(),
    React.createRef<HTMLInputElement>(),
    React.createRef<HTMLInputElement>(),
    React.createRef<HTMLInputElement>(),
  ];

  const handleDigit = (i: number, val: string) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...digits];
    next[i] = val;
    setDigits(next);
    setError(false);
    if (val && i < 3) refs[i + 1].current?.focus();
    if (val && i === 3) checkPin([...next.slice(0, 3), val]);
  };

  const handleKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      refs[i - 1].current?.focus();
    }
    if (e.key === "Enter") checkPin(digits);
  };

  const checkPin = (d: string[]) => {
    const pin = d.join("");
    if (pin.length < 4) { setError(true); return; }
    if (pin === expectedPin) {
      sessionStorage.setItem("scorer_pin", pin);
      onUnlocked();
    } else {
      setError(true);
      setDigits(["", "", "", ""]);
      setTimeout(() => refs[0].current?.focus(), 50);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a1628] flex flex-col items-center justify-center gap-8 p-6">
      <img
        src="/logo.jpeg"
        alt="Ahmedabad Pickleball Slam"
        className="h-28 object-contain rounded-2xl shadow-lg"
      />

      <div className="text-center">
        <h1 className="text-white font-black text-3xl uppercase tracking-widest">
          Ahmedabad
        </h1>
        <h1 className="text-[#b8e01a] font-black text-3xl uppercase tracking-widest">
          Pickleball Slam
        </h1>
        <p className="text-gray-400 text-sm mt-2">
          Live tournament scores &amp; standings
        </p>
      </div>

      {!showPin ? (
        <>
          {/* Primary: View button for audience */}
          <button
            onClick={onViewOnly}
            className="w-full max-w-xs bg-[#b8e01a] text-[#0a1628] font-black uppercase tracking-widest py-5 rounded-2xl text-xl shadow-xl hover:bg-[#a0c914] active:scale-[0.97] transition-all"
          >
            📺 Watch Live
          </button>

          {/* Secondary: scorer login link */}
          <button
            onClick={() => setShowPin(true)}
            className="text-gray-600 text-xs font-semibold underline underline-offset-2 hover:text-gray-400 transition-colors"
          >
            Scorer / Admin login
          </button>

          {/* Login page sponsor banner */}
          {loginBanner && (
            <img
              src={loginBanner}
              alt="Sponsor"
              className="w-full max-w-xs rounded-2xl object-contain mt-2 shadow-lg"
            />
          )}
        </>
      ) : (
        <>
          <div className="text-center">
            <h2 className="text-white font-black text-lg uppercase tracking-widest">
              Scorer Access
            </h2>
            <p className="text-gray-400 text-sm mt-1">
              Enter your 4-digit PIN
            </p>
          </div>

          <div className="flex gap-3">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={refs[i]}
                type="tel"
                inputMode="numeric"
                maxLength={1}
                value={d}
                onChange={(e) => handleDigit(i, e.target.value)}
                onKeyDown={(e) => handleKey(i, e)}
                className={`w-14 h-16 text-center text-3xl font-black rounded-xl border-2 bg-white/10 text-white focus:outline-none transition-colors ${
                  error
                    ? "border-red-500"
                    : d
                    ? "border-[#b8e01a] text-[#b8e01a]"
                    : "border-white/20 focus:border-white/50"
                }`}
                autoFocus={i === 0}
              />
            ))}
          </div>

          {error && (
            <p className="text-red-400 text-sm font-semibold -mt-4">
              Incorrect PIN — try again
            </p>
          )}

          <button
            onClick={() => { setShowPin(false); setDigits(["", "", "", ""]); setError(false); }}
            className="text-gray-600 text-xs font-semibold underline underline-offset-2 hover:text-gray-400 transition-colors"
          >
            ← Back
          </button>
        </>
      )}
    </div>
  );
}
