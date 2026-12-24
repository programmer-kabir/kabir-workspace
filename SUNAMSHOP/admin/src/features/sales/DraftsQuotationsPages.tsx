import { DraftOrQuotationBoard } from './drafts/DraftOrQuotationBoard';

export function DraftsListPage() {
  return <DraftOrQuotationBoard mode="draft" />;
}

export function QuotationsListPage() {
  return <DraftOrQuotationBoard mode="quotation" />;
}
