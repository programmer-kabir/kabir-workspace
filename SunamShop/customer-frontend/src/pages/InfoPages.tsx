import { Link } from 'react-router-dom';
import { Phone, MapPin, Clock } from 'lucide-react';
import InfoPageShell from '@/components/InfoPageShell';

export function AboutPage() {
  return (
    <InfoPageShell
      badge="ABOUT SUNAM SHOP"
      title="আমাদের সম্পর্কে (About Us)"
      subtitle="সুনামগঞ্জ সদরের নিজস্ব ও বিশ্বস্ত অনলাইন সুপারশপ এবং তাজা বাজার প্ল্যাটফর্ম"
    >
      <p>
        <strong>সুনাম শপ (SUNAM SHOP)</strong> — &ldquo;আপনার বাজার, এখন আপনার হাতেই।&rdquo; এই স্লোগান নিয়ে সুনামগঞ্জ সদর পৌর শহর ও আশেপাশের এলাকার মানুষের দৈনন্দিন বাজারকে সহজ, সাশ্রয়ী ও ঝামেলামুক্ত করতে আমাদের যাত্রা।
      </p>
      <p>আমরা দুইটি সমন্বিত পদ্ধতিতে পণ্য সরবরাহ করি:</p>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>নিজস্ব ওয়্যারহাউজ স্টক:</strong> খাঁটি চাল, ডাল, তেল, মসলা, ডিম ও প্যাকেটজাত মুদি পণ্য আমাদের নিজস্ব স্টক থেকে মান যাচাই করে পাঠানো হয়।
        </li>
        <li>
          <strong>সকালের তাজা বাজার সংগ্রহ:</strong> সুরমা নদী ও হাওরের তাজা মাছ, দেশি মুরগি, মাংস ও শাকসবজি আপনার অর্ডারের পর পুরাতন বাজার ও নতুন বাজার থেকে সরাসরি বাছাই করে সংগ্রহ করা হয়।
        </li>
      </ul>
    </InfoPageShell>
  );
}

export function ContactPage() {
  return (
    <InfoPageShell
      badge="CONTACT US"
      title="যোগাযোগ (Contact Us)"
      subtitle="যেকোনো প্রশ্ন, অর্ডার সহায়তা বা মতামতের জন্য আমাদের সাথে যোগাযোগ করুন"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <div className="p-5 rounded-2xl bg-[#F4F7F4] space-y-2">
          <Phone className="text-store-primary" size={22} />
          <h3 className="font-bold text-gray-900">হেল্পলাইন নম্বর</h3>
          <p className="font-sans font-bold text-store-primary">+880 1700-000000</p>
        </div>
        <div className="p-5 rounded-2xl bg-[#F4F7F4] space-y-2">
          <MapPin className="text-store-primary" size={22} />
          <h3 className="font-bold text-gray-900">সেন্ট্রাল হাব</h3>
          <p>সুনামগঞ্জ সদর, সুনামগঞ্জ-৩০০০</p>
        </div>
        <div className="p-5 rounded-2xl bg-[#F4F7F4] space-y-2">
          <Clock className="text-store-primary" size={22} />
          <h3 className="font-bold text-gray-900">সেবার সময়</h3>
          <p>প্রতিদিন সকাল ৭টা — রাত ৯টা</p>
        </div>
      </div>
    </InfoPageShell>
  );
}

export function DeliveryPolicyPage() {
  return (
    <InfoPageShell
      badge="DELIVERY POLICY"
      title="ডেলিভারি পলিসি ও চার্জ"
      subtitle="সুনামগঞ্জ সদর পৌর এলাকা ও বর্ধিত অঞ্চলের হোম ডেলিভারি নিয়মাবলি"
    >
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>জোন ১ (সুনামগঞ্জ পৌরসভা কোর):</strong> হাসন নগর, পুরাতন জেল রোড, নতুনপাড়া, ষোলঘর, উকিলপাড়া, আরপিননগর ও জগন্নাথবাড়ি রোড — ডেলিভারি চার্জ ৳৩০, সর্বনিম্ন অর্ডার ৳২০০, আনুমানিক সময় ৩০-৪৫ মিনিট।
        </li>
        <li>
          <strong>জোন ২ (শহরতলী ও বর্ধিত এলাকা):</strong> শান্তিগঞ্জ সংযোগ মোড়, ওয়েজখালী, সুরমা ব্রিজ সংলগ্ন ও মল্লিকপুর — ডেলিভারি চার্জ ৳৫০, সর্বনিম্ন অর্ডার ৳৩০০, আনুমানিক সময় ৪৫-৬০ মিনিট।
        </li>
        <li>
          <strong>সার্ভিস সময়:</strong> প্রতিদিন সকাল ৭:০০ টা থেকে রাত ৯:০০ টা পর্যন্ত অর্ডার নেওয়া হয় ও ডেলিভারি করা হয়।
        </li>
      </ul>
    </InfoPageShell>
  );
}

export function ReturnPolicyPage() {
  return (
    <InfoPageShell
      badge="RETURN & REFUND"
      title="রিটার্ন ও রিফান্ড পলিসি"
      subtitle="গ্রাহক সন্তুষ্টি আমাদের প্রথম অগ্রাধিকার"
    >
      <ul className="list-disc pl-5 space-y-2">
        <li>ডেলিভারির সময় রাইডারের সামনেই পণ্য যাচাই করে গ্রহণ করুন। কোনো পণ্য নষ্ট বা মানসম্মত না হলে তাৎক্ষণিক ফেরত দিতে পারবেন।</li>
        <li>প্যাকেটজাত মুদি পণ্য অব্যবহৃত অবস্থায় ২৪ ঘণ্টার মধ্যে পরিবর্তন বা ফেরত নেওয়া হয়।</li>
        <li>ক্যাশ অন ডেলিভারির ক্ষেত্রে রিটার্নকৃত পণ্যের মূল্য সাথে সাথেই বিল থেকে বাদ দেওয়া হবে।</li>
      </ul>
    </InfoPageShell>
  );
}

export function TermsPage() {
  return (
    <InfoPageShell
      badge="TERMS & CONDITIONS"
      title="ব্যবহারের শর্তাবলী"
      subtitle="সুনাম শপ প্ল্যাটফর্ম ব্যবহারের সাধারণ নীতিমালা"
    >
      <ul className="list-disc pl-5 space-y-2">
        <li>অর্ডার করার সময় সঠিক মোবাইল নম্বর ও পূর্ণাঙ্গ ডেলিভারি ঠিকানা প্রদান করতে হবে।</li>
        <li>তাজা মাছ, মাংস ও শাকসবজির ক্ষেত্রে স্কেলিংয়ের পর প্রকৃত ওজন অনুযায়ী বিলে ±১০% পর্যন্ত পরিবর্তন হতে পারে।</li>
        <li>১০% সীমার বেশি ওজন পরিবর্তন হলে গ্রাহকের পূর্বানুমতি ব্যতীত বাড়তি চার্জ করা হবে না।</li>
      </ul>
    </InfoPageShell>
  );
}

export function PrivacyPage() {
  return (
    <InfoPageShell
      badge="PRIVACY POLICY"
      title="গোপনীয়তা নীতি (Privacy Policy)"
      subtitle="আপনার ব্যক্তিগত তথ্যের নিরাপত্তা আমাদের অঙ্গীকার"
    >
      <p>
        সুনাম শপ কেবল আপনার অর্ডার প্রসেসিং, ডেলিভারি যোগাযোগ এবং আপনার অ্যাকাউন্ট পরিচালনার জন্য আপনার নাম, মোবাইল নম্বর এবং ঠিকানা সংরক্ষণ করে। আমরা কখনোই কোনো তৃতীয় পক্ষের কাছে আপনার ব্যক্তিগত তথ্য বিক্রয় বা হস্তান্তর করি না।
      </p>
    </InfoPageShell>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
      <div className="text-6xl mb-4">🛒</div>
      <h1 className="text-3xl font-black text-gray-900 mb-2">পৃষ্ঠাটি খুঁজে পাওয়া যায়নি (404)</h1>
      <p className="text-gray-500 text-sm mb-6 max-w-md">
        দুঃখিত, আপনি যে পেজটি খুঁজছেন তা এই মুহূর্তে পাওয়া যাচ্ছে না। আমাদের হোমপেজে ফিরে গিয়ে প্রয়োজনীয় পণ্য খুঁজে নিন।
      </p>
      <Link
        to="/"
        className="px-6 py-3 bg-store-primary text-white rounded-xl font-bold text-sm hover:bg-store-primaryHover transition shadow-sm"
      >
        হোমপেজে ফিরে যান
      </Link>
    </div>
  );
}
