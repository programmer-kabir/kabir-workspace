import { useLanguage } from '../../context/LanguageContext';
import { usePrivacy } from '../../context/PrivacyContext';

export default function AmountText({ value, showDecimals = false, className = '' }) {
  const { language } = useLanguage();
  const { formatMoney } = usePrivacy();

  return <span className={className}>{formatMoney(value, { showDecimals, language })}</span>;
}
