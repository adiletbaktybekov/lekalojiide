"use client";

import React, { useEffect, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, TelegramAuthData } from "../../lib/auth-context";
import { api } from "../../lib/api";
import { AlertCircle } from "lucide-react";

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

declare global {
  interface Window {
    onTelegramAuth?: (user: TelegramAuthData) => void;
  }
}

function TelegramLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithTelegram } = useAuth();
  const widgetRef = useRef<HTMLDivElement>(null);

  const redirectParam = searchParams.get("redirect");
  const targetRedirect = getSafeRedirectUrl(redirectParam);

  const [error, setError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [botUsername, setBotUsername] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    window.onTelegramAuth = async (tgUser: TelegramAuthData) => {
      setError(null);
      setIsAuthenticating(true);
      try {
        const loggedUser = await loginWithTelegram(tgUser);
        if (redirectParam) {
          router.push(targetRedirect);
        } else if (loggedUser?.role === "ADMIN" || loggedUser?.role === "CONTENT_MANAGER") {
          router.push("/admin");
        } else {
          router.push("/cabinet");
        }
      } catch (err: any) {
        setError(err.message || "Не удалось войти через Telegram. Попробуйте ещё раз.");
        setIsAuthenticating(false);
      }
    };
    return () => {
      delete window.onTelegramAuth;
    };
  }, [loginWithTelegram, redirectParam, router, targetRedirect]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ success: boolean; data: { botUsername: string | null } }>(
        "/api/v1/auth/telegram/widget-config"
      )
      .then((res) => {
        if (!cancelled) setBotUsername(res.data?.botUsername ?? null);
      })
      .catch(() => {
        if (!cancelled) setBotUsername(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!botUsername || !widgetRef.current) return;
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "8");
    script.setAttribute("data-onauth", "onTelegramAuth(user)");
    script.setAttribute("data-request-access", "write");
    widgetRef.current.innerHTML = "";
    widgetRef.current.appendChild(script);
  }, [botUsername]);

  return (
    <div className="max-w-md w-full bg-white p-7 sm:p-9 border border-brand-beige rounded-xl shadow-xs space-y-6">
      <div className="text-center">
        <span className="text-xs text-brand-rose font-semibold">Личный кабинет</span>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-brand-chocolate mt-1.5">
          Вход через Telegram
        </h1>
        <p className="text-xs text-brand-taupe mt-2 leading-relaxed">
          Доступ к купленным выкройкам, библиотеке и оформлению заказов — один клик, без пароля
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start space-x-2 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col items-center gap-3 py-2">
        {isAuthenticating ? (
          <p className="text-xs text-brand-taupe">Входим…</p>
        ) : botUsername === undefined ? (
          <p className="text-xs text-brand-taupe">Загрузка…</p>
        ) : botUsername === null ? (
          <p className="text-xs text-red-700 text-center">
            Вход через Telegram временно недоступен. Попробуйте позже.
          </p>
        ) : (
          <div ref={widgetRef} />
        )}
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
        <TelegramLoginForm />
      </Suspense>
    </div>
  );
}
