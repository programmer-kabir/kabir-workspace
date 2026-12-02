-- My Cash — Default System Categories (Bangla + English)
-- Safe idempotent seed script (uses explicit IDs 1..20 for system defaults)

USE my_cash_db;

INSERT INTO categories (id, user_id, parent_id, name_bn, name_en, type, icon, color, is_active) VALUES
-- Income Categories (1-7)
(1, NULL, NULL, 'বেতন', 'Salary', 'income', 'Briefcase', '#10b981', 1),
(2, NULL, NULL, 'ব্যবসা', 'Business', 'income', 'Store', '#059669', 1),
(3, NULL, NULL, 'ফ্রিল্যান্সিং', 'Freelancing', 'income', 'Laptop', '#0d9488', 1),
(4, NULL, NULL, 'টিউশনি / পার্ট-টাইম', 'Tuition / Part-time', 'income', 'BookOpen', '#14b8a6', 1),
(5, NULL, NULL, 'ভাড়া আয়', 'Rent Income', 'income', 'Home', '#0ea5e9', 1),
(6, NULL, NULL, 'উপহার / সালামি', 'Gift / Salami', 'income', 'Gift', '#8b5cf6', 1),
(7, NULL, NULL, 'বোনাস / রিফান্ড / অন্যান্য', 'Bonus / Refund / Other', 'income', 'PlusCircle', '#6366f1', 1),

-- Expense Categories (8-21)
(8, NULL, NULL, 'খাবার ও চা-নাস্তা', 'Food & Snacks', 'expense', 'Utensils', '#f43f5e', 1),
(9, NULL, NULL, 'বাজার ও মুদি', 'Groceries & Bazar', 'expense', 'ShoppingCart', '#e11d48', 1),
(10, NULL, NULL, 'বাসা ভাড়া ও ইউটিলিটি', 'Rent & Utilities', 'expense', 'Home', '#f97316', 1),
(11, NULL, NULL, 'যাতায়াত ও তেল', 'Transport & Fuel', 'expense', 'Car', '#eab308', 1),
(12, NULL, NULL, 'মোবাইল ও ইন্টারনেট', 'Mobile & Internet', 'expense', 'Wifi', '#3b82f6', 1),
(13, NULL, NULL, 'চিকিৎসা ও ওষুধ', 'Medical & Pharmacy', 'expense', 'HeartPulse', '#ef4444', 1),
(14, NULL, NULL, 'শিক্ষা ও কোর্স', 'Education & Courses', 'expense', 'GraduationCap', '#6366f1', 1),
(15, NULL, NULL, 'কাপড় ও শপিং', 'Clothing & Shopping', 'expense', 'ShoppingBag', '#ec4899', 1),
(16, NULL, NULL, 'পরিবার ও মা-বাবা', 'Family Support', 'expense', 'Users', '#8b5cf6', 1),
(17, NULL, NULL, 'দান / যাকাত / সদকা', 'Charity / Zakat', 'expense', 'HeartHandshake', '#10b981', 1),
(18, NULL, NULL, 'বিনোদন ও ভ্রমণ', 'Entertainment & Travel', 'expense', 'Compass', '#06b6d4', 1),
(19, NULL, NULL, 'MFS ও ব্যাংক চার্জ', 'MFS & Bank Fees', 'expense', 'Percent', '#64748b', 1),
(20, NULL, NULL, 'দোকান বাকি পরিশোধ', 'Shop Baki Payment', 'expense', 'Receipt', '#fb7185', 1),
(21, NULL, NULL, 'অন্যান্য খরচ', 'Other Expense', 'expense', 'MoreHorizontal', '#94a3b8', 1)
ON DUPLICATE KEY UPDATE
    name_bn = VALUES(name_bn),
    name_en = VALUES(name_en),
    icon = VALUES(icon),
    color = VALUES(color);
