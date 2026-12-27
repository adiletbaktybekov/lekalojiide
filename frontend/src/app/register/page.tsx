"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { Button } from "../../components/ui/Button";
import { AlertCircle, Lock, Mail, Phone, User as UserIcon } from "lucide-react";

function getSafeRedirectUrl(param: string | null): string {
  if (!param) return "/cabinet";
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

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register } = useAuth();

  const redirectParam = searchParams.get("redirect");
  const targetRedirect = getSafeRedirectUrl(redirectParam);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await register({ email, phone, password, firstName, lastName });
      router.push(targetRedirect);
    } catch (err: any) {
      setError(err.message || "Не удалось зарегистрироваться. Проверьте данные.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full bg-white p-7 sm:p-9 border border-brand-beige rounded-xl shadow-xs space-y-6">
      <div className="text-center">
        <span className="text-xs text-brand-rose font-semibold">Личный кабинет</span>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-brand-chocolate mt-1.5">
          Регистрация
        </h1>
        <p className="text-xs text-brand-taupe mt-2 leading-relaxed">
          Создайте аккаунт, чтобы сохранять купленные выкройки и оформлять заказы
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start space-x-2 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-brand-chocolate mb-1.5">Имя</label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-brand-taupe absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 text-sm border border-brand-300 rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-brand-chocolate mb-1.5">Фамилия</label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-brand-300 rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-brand-chocolate mb-1.5">Email *</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-brand-taupe absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-brand-300 rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-brand-chocolate mb-1.5">Телефон *</label>
          <div className="relative">
            <Phone className="w-4 h-4 text-brand-taupe absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              required
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+996 700 123 456"
              className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-brand-300 rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-brand-chocolate mb-1.5">Пароль *</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-brand-taupe absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Минимум 8 символов, с заглавной буквой и цифрой"
              className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-brand-300 rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
            />
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full text-sm mt-2 min-h-[46px]"
          isLoading={isLoading}
          disabled={isLoading}
        >
          Создать аккаунт
        </Button>
      </form>

      <div className="pt-4 border-t border-brand-beige text-center text-xs text-brand-taupe">
        Уже есть аккаунт?{" "}
        <Link
          href={redirectParam ? `/login?redirect=${encodeURIComponent(redirectParam)}` : "/login"}
          className="text-brand-chocolate hover:text-brand-rose font-medium underline"
        >
          Войти
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="bg-brand-ivory min-h-[82vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="max-w-md w-full bg-white p-8 border border-brand-beige rounded-xl shadow-xs text-center py-12 text-xs text-brand-taupe">
            Загрузка формы регистрации...
          </div>
        }
      >
        <RegisterForm />
      </Suspense>
    </div>
  );
}
