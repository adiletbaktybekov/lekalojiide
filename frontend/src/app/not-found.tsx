import React from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "../components/ui/Button";

export default function NotFound() {
  return (
    <div className="bg-[#FAF8F5] min-h-[70vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-20 text-center">
      <div className="max-w-md w-full mx-auto bg-white border border-[#EAE4DC] rounded-xl p-8 sm:p-10 shadow-xs">
        <div className="w-14 h-14 rounded-full bg-[#FAF8F5] border border-[#EAE4DC] flex items-center justify-center mx-auto mb-5 text-brand-rose">
          <Compass className="w-6 h-6 stroke-[1.5]" />
        </div>
        <p className="text-[11px] uppercase tracking-widest text-brand-rose font-semibold mb-2">
          Ошибка 404
        </p>
        <h1
          className="text-2xl sm:text-3xl font-serif font-normal text-brand-chocolate mb-3"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Страница не найдена
        </h1>
        <p className="text-xs sm:text-sm text-[#8C7E75] mb-7 leading-relaxed">
          Запрашиваемая страница не существует, была перемещена или ссылка устарела.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/" className="w-full sm:w-auto">
            <Button variant="primary" size="md" className="w-full">
              На главную
            </Button>
          </Link>
          <Link href="/catalog" className="w-full sm:w-auto">
            <Button variant="outline" size="md" className="w-full">
              В каталог
            </Button>
          </Link>
        </div>
        <div className="mt-5 pt-4 border-t border-[#EFECE6] text-xs text-[#8C7E75]">
          Нужна помощь?{" "}
          <Link href="/contacts" className="text-brand-chocolate hover:text-brand-rose underline font-medium">
            Связаться с поддержкой
          </Link>
        </div>
      </div>
    </div>
  );
}
