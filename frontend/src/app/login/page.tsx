"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { Button } from "../../components/ui/Button";
import { AlertCircle, Lock, Phone } from "lucide-react";

function getSafeRedirectUrl(param: string | null): string {
  if (!param) return "/cabinet";
  // Safe internal path check: must start with a single slash, not //, no backslashes, no protocol
  if (
    param.startsWith("/") &&
    !param.startsWith("//") &&
    !param.includes("\\") &&
    !param.includes("://")
  ) {
    return param;
  }
  return "/cabinet";
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const redirectParam = searchParams.get("redirect");
  const targetRedirect = getSafeRedirectUrl(redirectParam);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const loggedUser = await login(identifier, password);
      if (redirectParam) {
        router.push(targetRedirect);
      } else if (loggedUser?.role === "ADMIN" || loggedUser?.role === "CONTENT_MANAGER") {
        router.push("/admin");
      } else {
        router.push("/cabinet");
      }
    } catch (err: any) {
      setError(
        err.message || "Неверный логин или пароль. Пожалуйста, проверьте данные."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full bg-white p-7 sm:p-9 border border-brand-beige rounded-xl shadow-xs space-y-6">
      <div className="text-center">
        <span className="text-xs text-brand-rose font-semibold">
          Личный кабинет
        </span>
        <h1
          className="font-display text-3xl sm:text-4xl font-semibold text-brand-chocolate mt-1.5"
        >
          Вход в аккаунт
        </h1>
        <p className="text-xs text-brand-taupe mt-2 leading-relaxed">
          Войдите для доступа к купленным выкройкам, библиотеке и оформлению заказов
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start space-x-2 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-brand-chocolate mb-1.5">
            Телефон или email *
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-brand-taupe absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="+996 700 123 456"
              className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-brand-300 rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-brand-chocolate mb-1.5">
            Пароль *
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-brand-taupe absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Минимум 8 символов"
              className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-brand-300 rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
            />
          </div>
          <p className="mt-1.5 text-xs text-brand-taupe">
            Забыли пароль? Напишите нам в{" "}
            <Link href="/contacts" className="text-brand-rose hover:underline">
              поддержку
            </Link>
            .
          </p>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full text-sm mt-2 min-h-[46px]"
          isLoading={isLoading}
          disabled={isLoading}
        >
          Войти
        </Button>
      </form>

      <div className="pt-4 border-t border-brand-beige text-center text-xs text-brand-taupe">
        Нет аккаунта?{" "}
        <Link
          href={
            redirectParam
              ? `/register?redirect=${encodeURIComponent(redirectParam)}`
              : "/register"
          }
          className="text-brand-chocolate hover:text-brand-rose font-medium underline"
        >
          Зарегистрироваться
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="bg-brand-ivory min-h-[82vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="max-w-md w-full bg-white p-8 border border-brand-beige rounded-xl shadow-xs text-center py-12 text-xs text-brand-taupe">
            Загрузка формы входа...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
