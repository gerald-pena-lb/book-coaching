import { Suspense } from "react";
import SignInForm from "@/components/auth/SignInForm";

export default function LoginPage() {
  return (
    <div className="app-shell" style={{ maxWidth: 420 }}>
      <div className="card col">
        <h1 className="h1">Book Coaching</h1>
        <p className="muted">Sign in to your coach account.</p>
        <Suspense fallback={null}>
          <SignInForm />
        </Suspense>
      </div>
    </div>
  );
}
