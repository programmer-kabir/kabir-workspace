<?php
declare(strict_types=1);

/**
 * Default & Live Site Content Management
 * Stores and sanitizes editable landing page, demo card, form, and branding copy in settings.site_content.
 */

/**
 * Returns the canonical default copy for all editable sections of the user portal.
 */
function get_default_site_content(): array
{
    return [
        'brand' => [
            'site_name'           => 'Sunamshop',
            'navbar_company'      => 'Supplylink Bangladesh Ltd.',
            'navbar_mobile_trust' => '১০০ পরিবার',
            'footer_brand'        => 'Sunamshop.com',
            'footer_badge'        => 'Powered by Supplylink Bangladesh Ltd.',
            'footer_tagline'      => 'সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.) — ১০০ পরিবারের ফাউন্ডার ইনভেস্টমেন্ট পোর্টাল',
            'copyright'           => 'Sunamshop.com • Powered by Supplylink Bangladesh Ltd. — সর্বস্বত্ব সংরক্ষিত',
        ],
        'hero' => [
            'badge'         => 'Supplylink Bangladesh Ltd. কর্তৃক পরিচালিত',
            'title'         => 'সুনামগঞ্জের ১০০ পরিবারের নিজস্ব সুপার শপ অংশীদারিত্ব',
            'description'   => 'মাত্র ৳ ২০,০০০ শেয়ারে যুক্ত হোন সুনামগঞ্জের আধুনিক কমিউনিটি সুপার শপ Sunamshop-এর ১০০ ফাউন্ডার পরিবারের তালিকায়। মোট ৳ ২০,০০,০০০ মূলধনের এই উদ্যোগে নিট মুনাফার অংশ ও আজীবন বাজার ছাড়ের সুবিধা পান অফিসিয়াল চুক্তিপত্রসহ।',
            'primary_cta'   => 'আগ্রহী হিসেবে নাম লেখান',
            'secondary_cta' => 'সুবিধা ও মূলধন হিসাব দেখুন',
            'highlights'    => [
                ['label' => 'প্রতি শেয়ার', 'value' => '৳ ২০,০০০'],
                ['label' => 'মুনাফা অংশ', 'value' => '০.৬% নিট'],
                ['label' => 'বাজার ছাড়', 'value' => '২% আজীবন'],
                ['label' => 'লক-ইন মেয়াদ', 'value' => '২ বছর'],
            ],
        ],
        'demo_card' => [
            'brand'        => 'SUNAMSHOP',
            'company'      => 'Supplylink Bangladesh Ltd.',
            'badge'        => 'আজীবন ২% ছাড়',
            'slot_code'    => 'SSM-001',
            'full_name'    => 'ফাউন্ডার মেম্বার কার্ড',
            'share_label'  => 'শেয়ার: ৳ ২০,০০০',
            'phone'        => '017XX-XXXXXX',
            'qr_label'     => 'SAMPLE QR',
            'ledger_title' => 'মোট ফাউন্ডার পরিবার',
            'ledger_note'  => 'কনফার্মের পর QR কার্ড চালু হয়',
        ],
        'about' => [
            'title'    => 'অংশীদারিত্বের সুবিধা ও স্বচ্ছ চুক্তি কাঠামো',
            'subtitle' => 'সুনামগঞ্জের ১০০টি পরিবার নিয়ে গড়ে ওঠা এই সুপার শপের প্রতিটি বিনিয়োগ অফিসিয়াল নন-জুডিশিয়াল স্ট্যাম্প চুক্তি এবং QR ভেরিফায়েড কার্ডের মাধ্যমে সংরক্ষিত থাকবে।',
            'benefits' => [
                [
                    'title'       => 'নিট মুনাফার ৬০% বণ্টন (০.৬% প্রতি পরিবার)',
                    'description' => 'সুপার শপের অর্জিত নিট মুনাফার ৬০% সমানভাবে ১০০টি ফাউন্ডার পরিবারের মধ্যে বণ্টন করা হবে।',
                ],
                [
                    'title'       => 'আজীবন ২% ফ্ল্যাট ডিসকাউন্ট সুবিধা',
                    'description' => 'কাউন্টারে আপনার পার্সোনাল QR কার্ড স্ক্যান করে প্রতিদিনের বাজারে সরাসরি ২% ফ্ল্যাট ছাড় পাবেন।',
                ],
                [
                    'title'       => '২ বছর লক-ইন ও নমিনি অধিকার',
                    'description' => 'বিনিয়োগকৃত ৳ ২০,০০০ দুই বছরের জন্য শপ মূলধনে সুরক্ষিত থাকবে এবং নমিনির আইনি অধিকার চুক্তিতে উল্লেখ থাকবে।',
                ],
            ],
        ],
        'capital' => [
            'kicker' => 'তহবিল ব্যবহারের পরিকল্পনা',
            'title'  => 'মোট ৳ ২০,০০,০০০ মূলধন বণ্টন',
            'badge'  => '১০০% স্বচ্ছ বাজেট',
            'items'  => [
                [
                    'title'       => 'সুপার শপ পণ্য ক্রয় ও স্টক',
                    'subtitle'    => 'দৈনন্দিন গ্রোসারি ও নিত্যপ্রয়োজনীয় পণ্য',
                    'amount'      => '৳ ১২,০০,০০০',
                    'percent'     => 60,
                    'short_label' => '৬০% স্টক',
                ],
                [
                    'title'       => 'শপ ডেকোরেশন, র‍্যাক ও POS',
                    'subtitle'    => 'ইনটেরিয়র, ফ্রিজার ও বিলিং কাউন্টার',
                    'amount'      => '৳ ৫,০০,০০০',
                    'percent'     => 25,
                    'short_label' => '২৫% শপ',
                ],
                [
                    'title'       => 'জরুরি রিজার্ভ ও অপারেশন ফান্ড',
                    'subtitle'    => 'নিরাপদ ব্যাকআপ ও তাৎক্ষণিক রি-স্টকিং',
                    'amount'      => '৳ ৩,০০,০০০',
                    'percent'     => 15,
                    'short_label' => '১৫%',
                ],
            ],
        ],
        'steps' => [
            'title'    => 'অংশীদারিত্ব কনফার্ম ও QR কার্ড চালুর ৪টি ধাপ',
            'subtitle' => 'আগে তথ্য জেনে কথা বলে নিশ্চিত হয়ে তবেই বিনিয়োগ সম্পন্ন করুন।',
            'items'    => [
                [
                    'num'         => '০১',
                    'title'       => 'আগ্রহী ফর্ম পূরণ',
                    'description' => 'নিচের সহজ ফর্মে শুধু আপনার নাম, মোবাইল নম্বর ও ঠিকানা জমা দিন।',
                ],
                [
                    'num'         => '০২',
                    'title'       => 'প্রতিনিধির যোগাযোগ',
                    'description' => 'আমাদের টিম ফোনে বা সরাসরি কথা বলে শর্তাবলি বুঝিয়ে দেবেন।',
                ],
                [
                    'num'         => '০৩',
                    'title'       => 'অ্যাডমিন কনফার্মেশন',
                    'description' => 'NID ও ৳ ২০,০০০ পেমেন্ট যাচাইয়ের পর সুপার অ্যাডমিন স্লট কনফার্ম করবেন।',
                ],
                [
                    'num'         => '০৪',
                    'title'       => 'ডকুমেন্টস ও QR কার্ড',
                    'description' => 'পোর্টালে লগইন করে স্থায়ী SSM আইডি, স্ট্যাম্প চুক্তি ও QR কার্ড ডাউনলোড করুন।',
                ],
            ],
        ],
        'authority' => [
            'kicker'         => 'প্রাতিষ্ঠানিক ব্যবস্থাপনায়',
            'company'        => 'Supplylink Bangladesh Ltd.',
            'subtitle'       => 'সাপ্লাইলিংক বাংলাদেশ লিমিটেড-এর সরাসরি পরিচালনা পর্ষদের তত্ত্বাবধানে পরিচালিত।',
            'chairman_label' => 'চেয়ারম্যান',
            'chairman_name'  => 'জনাব মো: শুকুর আলী',
            'md_label'       => 'ব্যবস্থাপনা পরিচালক',
            'md_name'        => 'জনাব শাহরিয়ার রুবেল',
        ],
        'lead_form' => [
            'badge'         => 'আগ্রহী বিনিয়োগকারী নিবন্ধন ফর্ম',
            'title'         => 'অংশ নিতে চাইলে আপনার নাম ও নম্বর দিন',
            'subtitle'      => 'এখন কোনো টাকা বা ডকুমেন্ট লাগবে না। ফর্ম পূরণ করলে আমাদের প্রতিনিধি ফোনে বিস্তারিত কথা বলে কনফার্ম করবেন।',
            'form_title'    => 'আপনার প্রাথমিক তথ্য দিন',
            'form_subtitle' => 'তারকা (*) চিহ্নিত ঘরগুলো পূরণ করা আবশ্যক — দল সরাসরি কথা বলবে',
            'submit_label'  => 'তথ্য জমা দিন',
            'footer_note'   => 'অ্যাডমিন টিম সরাসরি আপনার নম্বরে যোগাযোগ করবেন',
            'features'      => [
                [
                    'title'       => 'এখন কোনো টাকা লাগবে না',
                    'description' => 'আগে সব কিছু জেনে বুঝে তারপর কনফার্ম করার সুযোগ',
                ],
                [
                    'title'       => 'সরাসরি ফোনে যোগাযোগ',
                    'description' => 'আমাদের টিম কথা বলে সকল শর্ত ও ধাপ পরিষ্কার করবে',
                ],
                [
                    'title'       => 'অ্যাডমিন কনফার্মের পর QR কার্ড',
                    'description' => 'স্থায়ী SSM আইডি, ৩০০ টাকার স্ট্যাম্প চুক্তিপত্র ও সার্টিফিকেট',
                ],
            ],
        ],
    ];
}

/**
 * Cleans control characters and enforces max string length.
 */
function sanitize_content_text(mixed $value, string $fallback, int $maxLen = 500): string
{
    if (!is_string($value) && !is_numeric($value)) {
        return $fallback;
    }
    $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', trim((string) $value)) ?? '';
    if ($clean === '') {
        return $fallback;
    }
    if (mb_strlen($clean) > $maxLen) {
        return mb_substr($clean, 0, $maxLen);
    }
    return $clean;
}

/**
 * Recursively merges user input over the default site content schema with strict sanitization.
 */
function sanitize_site_content_node(mixed $input, mixed $default, string $key = ''): mixed
{
    if (is_int($default)) {
        $num = is_numeric($input) ? (int) $input : $default;
        return max(0, min(100, $num));
    }

    if (is_string($default)) {
        $maxLen = in_array($key, ['description', 'subtitle', 'footer_tagline'], true) ? 800 : 250;
        return sanitize_content_text($input, $default, $maxLen);
    }

    if (is_array($default)) {
        $isList = array_is_list($default);
        $source = is_array($input) ? $input : [];
        $result = [];

        foreach ($default as $k => $defVal) {
            $inVal = $isList ? ($source[$k] ?? null) : ($source[$k] ?? null);
            $result[$k] = sanitize_site_content_node($inVal, $defVal, is_string($k) ? $k : $key);
        }

        return $result;
    }

    return $default;
}

/**
 * Normalizes and merges arbitrary input with canonical default site content.
 */
function merge_site_content(array $input): array
{
    return sanitize_site_content_node($input, get_default_site_content());
}

/**
 * Reads live site content from settings.site_content, safely falling back to defaults
 * even if migrate_v9_site_content.sql has not yet been applied.
 */
function load_site_content(PDO $pdo): array
{
    try {
        $raw = $pdo->query('SELECT site_content FROM settings WHERE id = 1 LIMIT 1')->fetchColumn();
        if (is_string($raw) && trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return merge_site_content($decoded);
            }
        }
    } catch (Throwable) {
        // Column may not exist yet prior to migration; serve defaults cleanly
    }

    return get_default_site_content();
}
