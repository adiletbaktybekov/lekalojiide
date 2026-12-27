"use client";

import React, { useEffect, useRef, useState, Suspense, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { api } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import { AlertCircle, Send } from "lucide-react";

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

interface DeepLinkState {
  token: string;
  botUsername: string | null;
}

function TelegramLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  const redirectParam = searchParams.get("redirect");
  const targetRedirect = getSafeRedirectUrl(redirectParam);

  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<DeepLinkState | null>(null);
  const [opened, setOpened] = useState(false);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const afterLogin = useCallback(
    (role: string | undefined) => {
      if (redirectParam) {
        router.push(targetRedirect);
      } else if (role === "ADMIN" || role === "CONTENT_MANAGER") {
        router.push("/admin");
      } else {
        router.push("/cabinet");
      }
    },
    [redirectParam, router, targetRedirect]
  );

  const start = useCallback(async () => {
    setError(null);
    setOpened(false);
    if (pollTimer.current) clearInterval(pollTimer.current);
    try {
      const res = await api.post<{ data: { token: string; botUsername: string | null } }>(
        "/api/v1/auth/telegram/deeplink/start",
        {}
      );
      setLink({ token: res.data.token, botUsername: res.data.botUsername });
    } catch (err: any) {
      setError(err?.message || "Вход через Telegram временно недоступен. Попробуйте позже.");
    }
  }, []);

  useEffect(() => {
    start();
    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
    };
  }, [start]);

  useEffect(() => {
    if (!link || !opened) return;

    pollTimer.current = setInterval(async () => {
      try {
        const res = await api.get<{
          data: { status: string; user?: { role: string }; accessToken?: string };
        }>(`/api/v1/auth/telegram/deeplink/poll?token=${encodeURIComponent(link.token)}`);

        if (res.data.status === "confirmed" && res.data.accessToken) {
          if (pollTimer.current) clearInterval(pollTimer.current);
          localStorage.setItem("lekalo_token", res.data.accessToken);
          await refreshUser();
          afterLogin(res.data.user?.role);
        } else if (res.data.status === "expired" || res.data.status === "not_found") {
          if (pollTimer.current) clearInterval(pollTimer.current);
          setError("Ссылка устарела. Нажмите «Обновить ссылку» и попробуйте снова.");
        }
      } catch {
        // временная сетевая ошибка — просто ждём следующего опроса
      }
    }, 2000);

    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
    };
  }, [link, opened, afterLogin, refreshUser]);

  const deepLinkUrl = link?.botUsername ? `https://t.me/${link.botUsername}?start=login_${link.token}` : null;

  return (
    <div className="max-w-md w-full bg-white p-7 sm:p-9 border border-brand-beige rounded-xl shadow-xs space-y-6">
      <div className="text-center">
        <span className="text-xs text-brand-rose font-semibold">Личный кабинет</span>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-brand-chocolate mt-1.5">
          Вход через Telegram
        </h1>
        <p className="text-xs text-brand-taupe mt-2 leading-relaxed">
          Доступ к купленным выкройкам, библиотеке и оформлению заказов — без пароля
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start space-x-2 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col items-center gap-4 py-2">
        {!link && !error ? (
          <p className="text-xs text-brand-taupe">Загрузка…</p>
        ) : link && !link.botUsername ? (
          <p className="text-xs text-red-700 text-center">
            Вход через Telegram временно недоступен. Попробуйте позже.
          </p>
        ) : deepLinkUrl ? (
          <>
            <a href={deepLinkUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)} className="w-full">
              <Button size="lg" className="w-full text-sm min-h-[46px] gap-2">
                <Send className="w-4 h-4" />
                Открыть Telegram и войти
              </Button>
            </a>
            <ol className="text-xs text-brand-taupe space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Нажмите кнопку выше — откроется чат с нашим ботом</li>
              <li>Нажмите «Start» (или отправьте любое сообщение)</li>
              <li>Вернитесь на эту вкладку — вход произойдёт автоматически</li>
            </ol>
            {opened && (
              <p className="text-xs text-brand-rose font-medium">Ждём подтверждения в Telegram…</p>
            )}
            <button
              type="button"
              onClick={start}
              className="text-xs text-brand-taupe underline hover:text-brand-chocolate"
            >
              Обновить ссылку
            </button>
          </>
        ) : null}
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
