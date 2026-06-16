import React, { useState } from "react";

interface Props {
  expectedPin: string;
  onUnlocked: () => void;
  onViewOnly: () => void;
}

export function PinGate({ expectedPin, onUnlocked, onViewOnly }: Props) {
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
        className="h-24 object-contain rounded-2xl shadow-lg"
      />
      <div className="text-center">
        <h1 className="text-white font-black text-2xl uppercase tracking-widest">
          Scorer Access
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          Enter the 4-digit PIN to unlock scoring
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
                ? "border-red-500 animate-shake"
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
        onClick={onViewOnly}
        className="text-gray-500 text-xs underline font-semibold uppercase tracking-wider mt-2"
      >
        I just want to view (no scoring)
      </button>
    </div>
  );
}
