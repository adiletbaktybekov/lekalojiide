import { z } from "zod";

/**
 * Валидация UUID идентификатора заказа в URL-параметрах
 */
export const OrderIdParamSchema = z.object({
  id: z.string().uuid({ message: "Некорректный ID заказа (ожидается UUID)" }),
});

export type OrderIdParamDto = z.infer<typeof OrderIdParamSchema>;
