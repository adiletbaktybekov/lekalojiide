"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertCircle, Send } from "lucide-react";
import { api } from "../../lib/api";
import { LEGAL_CONFIG } from "../../config/legal";
import { Button } from "../ui/Button";

type ContactTopic = "order" | "pattern" | "payment" | "technical" | "other";

const TOPIC_OPTIONS: Array<{ value: ContactTopic; label: string }> = [
  { value: "pattern", label: "Подбор выкройки, размера или печати" },
  { value: "order", label: "Вопрос по заказу или скачиванию PDF" },
  { value: "payment", label: "Оплата или возврат средств" },
  { value: "technical", label: "Техническая ошибка на сайте" },
  { value: "other", label: "Другой вопрос" },
];

export function ContactForm() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [topic, setTopic] = useState<ContactTopic>("pattern");
  const [orderNumber, setOrderNumber] = useState("");
  const [message, setMessage] = useState("");
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  // Honeypot anti-spam field
  const [website, setWebsite] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    referenceId: string;
    message: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Укажите ваше имя (минимум 2 символа).");
      return;
    }
    if (contact.trim().length < 5) {
      setError("Укажите телефон или Telegram для ответа.");
      return;
    }
    if (message.trim().length < 10) {
      setError("Опишите ваш вопрос чуть подробнее (минимум 10 символов).");
      return;
    }
    if (!acceptedPrivacy) {
      setError("Необходимо согласиться с политикой конфиденциальности.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post<{
        success: boolean;
        data: { referenceId: string; receivedAt: string; message: string };
      }>("/api/v1/contact", {
        name: name.trim(),
        contact: contact.trim(),
        topic,
        orderNumber: orderNumber.trim() || undefined,
        message: message.trim(),
        acceptedPrivacy: true,
        website,
      });

      setSuccessData({
        referenceId: res.data?.referenceId || "LZ-OK",
        message:
          res.data?.message ||
          "Ваше обращение принято. Служба поддержки свяжется с вами по указанному контакту.",
      });
      setName("");
      setContact("");
      setOrderNumber("");
      setMessage("");
      setAcceptedPrivacy(false);
      setWebsite("");
    } catch (err: any) {
      setError(err?.message || "Не удалось отправить сообщение. Попробуйте позже.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successData) {
    return (
      <div
        data-testid="contact-form-success"
        className="p-6 bg-brand-ivory border border-brand-beige rounded-xl space-y-4"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h3 className="font-serif text-lg font-medium text-brand-chocolate">
              Обращение отправлено
            </h3>
            <p className="text-xs sm:text-sm text-brand-500 leading-relaxed">
              {successData.message}
            </p>
            <p className="text-xs font-mono text-brand-500 pt-1">
              Номер обращения: <strong className="text-brand-chocolate">{successData.referenceId}</strong>
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSuccessData(null)}
        >
          Отправить ещё одно обращение
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && (
        <div
          role="alert"
          className="p-3.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Hidden anti-spam honeypot field */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="contact-name"
            className="block text-xs font-medium text-brand-chocolate mb-1.5"
          >
            Ваше имя *
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Айгерим"
            className="w-full px-3.5 py-2.5 text-sm border border-brand-300 rounded-lg text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
          />
        </div>

        <div>
          <label
            htmlFor="contact-method"
            className="block text-xs font-medium text-brand-chocolate mb-1.5"
          >
            Телефон или Telegram для ответа *
          </label>
          <input
            id="contact-method"
            name="contact"
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="+996 700 123 456 или @username"
            className="w-full px-3.5 py-2.5 text-sm border border-brand-300 rounded-lg text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="contact-topic"
            className="block text-xs font-medium text-brand-chocolate mb-1.5"
          >
            Тема обращения *
          </label>
          <select
            id="contact-topic"
            name="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value as ContactTopic)}
            className="w-full px-3.5 py-2.5 text-sm border border-brand-300 rounded-lg bg-white text-brand-chocolate focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
          >
            {TOPIC_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="contact-order"
            className="block text-xs font-medium text-brand-chocolate mb-1.5"
          >
            Номер заказа (если есть)
          </label>
          <input
            id="contact-order"
            name="orderNumber"
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Например, LZ-2026-001"
            className="w-full px-3.5 py-2.5 text-sm border border-brand-300 rounded-lg text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="block text-xs font-medium text-brand-chocolate mb-1.5"
        >
          Сообщение *
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Опишите ваш вопрос по выкройке, печати или заказу..."
          className="w-full px-3.5 py-2.5 text-sm border border-brand-300 rounded-lg text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:border-brand-chocolate focus:ring-2 focus:ring-brand-chocolate/10 transition-all resize-y"
        />
      </div>

      <label className="flex items-start gap-2.5 text-xs text-brand-500 cursor-pointer">
        <input
          type="checkbox"
          checked={acceptedPrivacy}
          onChange={(e) => setAcceptedPrivacy(e.target.checked)}
          className="mt-0.5 rounded border-brand-300 text-brand-chocolate focus:ring-brand-chocolate"
        />
        <span className="leading-relaxed">
          Я даю согласие на обработку указанных данных для ответа на обращение в соответствии с{" "}
          <Link
            href={LEGAL_CONFIG.routes.privacy}
            className="text-brand-chocolate hover:text-brand-rose underline"
          >
            Политикой конфиденциальности
          </Link>
          .
        </span>
      </label>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isSubmitting}
        disabled={isSubmitting}
        className="w-full sm:w-auto"
      >
        <Send className="w-4 h-4 mr-2" />
        Отправить обращение
      </Button>
    </form>
  );
}
