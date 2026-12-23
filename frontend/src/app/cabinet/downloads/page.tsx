"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// "Центр скачивания PDF" дублировал /cabinet/library (тот же API, те же действия,
// неиспользуемый выбор версии файла). Логика объединена в библиотеке; этот маршрут
// оставлен как редирект, чтобы старые ссылки (письма, закладки) не ломались.
export default function DownloadsCenterRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/cabinet/library");
  }, [router]);

  return null;
}
