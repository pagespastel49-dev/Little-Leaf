import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Password input with an eye toggle on the right; typing is preserved when toggling. */
export default function PasswordField({ name, placeholder, autoComplete = "current-password", required = true, className = "" }: { name: string; placeholder: string; autoComplete?: string; required?: boolean; className?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className={`relative ${className}`}>
      <input name={name} type={show ? "text" : "password"} className="input !pr-11" placeholder={placeholder} autoComplete={autoComplete} required={required} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-text/70 hover:bg-mint">
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>);
}
