import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata = {
  title: "Sign in — Vegh Studio",
  description: "Sign in to track your orders or manage your customization requests.",
};

export default function LoginPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
      <Suspense fallback={<p className="py-8 text-center text-mist">Loading…</p>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
