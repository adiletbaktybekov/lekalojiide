-- Additive status for bank-transfer orders. Existing PENDING rows are unchanged.
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PENDING_PAYMENT';
