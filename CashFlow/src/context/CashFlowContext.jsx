import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { db } from '../firebase/config';
import { useAuth } from './AuthContext';
import { sounds } from '../utils/soundEffects';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc,
  updateDoc, 
  deleteDoc, 
  getDocs,
  writeBatch
} from 'firebase/firestore';

const CashFlowContext = createContext();

export const useCashFlow = () => useContext(CashFlowContext);

export const DEFAULT_WALLETS = [
  { id: 'cash', name: 'Cash in Hand', type: 'cash', icon: 'Banknote', color: '#10b981', badge: 'ক্যাশ', bg: 'emerald' },
  { id: 'bkash', name: 'bKash Wallet', type: 'mfs', icon: 'Smartphone', color: '#e2136e', badge: 'বিকাশ', bg: 'pink' },
  { id: 'nagad', name: 'Nagad Wallet', type: 'mfs', icon: 'Zap', color: '#f97316', badge: 'নগদ', bg: 'orange' },
  { id: 'bank', name: 'Bank Account', type: 'bank', icon: 'Building2', color: '#0284c7', badge: 'ব্যাংক', bg: 'sky' },
];

export const DEFAULT_BUDGETS = {
  food: 8000,
  transport: 3000,
  bills: 5000,
  shopping: 4000
};

export const DEFAULT_SAVINGS_GOALS = [
  {
    id: 'goal_phone',
    title: 'নতুন স্মার্টফোন (New Phone)',
    targetAmount: 25000,
    currentAmount: 14000,
    targetDate: '2026-12-31',
    color: '#10b981',
    icon: 'Smartphone'
  },
  {
    id: 'goal_emergency',
    title: 'ইমার্জেন্সি সেভিংস ফান্ড',
    targetAmount: 50000,
    currentAmount: 22000,
    targetDate: '2027-06-30',
    color: '#6366f1',
    icon: 'ShieldCheck'
  }
];

export const DEFAULT_SUBSCRIPTIONS = [
  {
    id: 'sub_rent',
    name: 'বাসা ভাড়া (House Rent)',
    amount: 12000,
    dueDay: 5,
    category: 'Bills & Utilities',
    wallet: 'bank',
    lastPaidMonth: '2026-10'
  },
  {
    id: 'sub_wifi',
    name: 'ওয়াইফাই ইন্টারনেট বিল',
    amount: 800,
    dueDay: 10,
    category: 'Bills & Utilities',
    wallet: 'bkash',
    lastPaidMonth: '2026-10'
  },
  {
    id: 'sub_electric',
    name: 'বিদ্যুৎ বিল (Electricity)',
    amount: 1500,
    dueDay: 15,
    category: 'Bills & Utilities',
    wallet: 'nagad',
    lastPaidMonth: '2026-10'
  }
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  { id: 'food', name: 'Food & Groceries', icon: 'Utensils', color: '#f97316' },
  { id: 'transport', name: 'Transport & Fuel', icon: 'Car', color: '#3b82f6' },
  { id: 'bills', name: 'Bills & Utilities', icon: 'Receipt', color: '#eab308' },
  { id: 'shopping', name: 'Shopping & Clothes', icon: 'ShoppingBag', color: '#ec4899' },
  { id: 'cigarette', name: 'Cigarette & Tea', icon: 'Coffee', color: '#64748b' },
  { id: 'drink', name: 'Drink & Snacks', icon: 'CupSoda', color: '#06b6d4' },
  { id: 'entertainment', name: 'Entertainment & OTT', icon: 'Film', color: '#8b5cf6' },
  { id: 'party', name: 'Party & Dine Out', icon: 'PartyPopper', color: '#f43f5e' },
  { id: 'other', name: 'Other Expense', icon: 'MoreHorizontal', color: '#94a3b8' },
];

export const DEFAULT_INCOME_CATEGORIES = [
  { id: 'salary', name: 'Salary', icon: 'Briefcase', color: '#10b981' },
  { id: 'business', name: 'Business Profit', icon: 'TrendingUp', color: '#059669' },
  { id: 'freelance', name: 'Freelance & Projects', icon: 'Laptop', color: '#14b8a6' },
  { id: 'gift', name: 'Gift & Reward', icon: 'Gift', color: '#8b5cf6' },
  { id: 'other_income', name: 'Other Income', icon: 'PlusCircle', color: '#6366f1' },
];

export const CashFlowProvider = ({ children }) => {
  const { currentUser, userProfile } = useAuth();
  const uid = currentUser?.uid;

  // State collections
  const [transactions, setTransactions] = useState([]);
  const [loans, setLoans] = useState([]);
  const [shops, setShops] = useState([]);
  const [shopEntries, setShopEntries] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [categories, setCategories] = useState({
    expense: DEFAULT_EXPENSE_CATEGORIES,
    income: DEFAULT_INCOME_CATEGORIES
  });
  const [activeTab, setActiveTab] = useState('dashboard');
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('cashflow_theme_global') || userProfile?.theme || 'dark';
  });
  const [initialBalance, setInitialBalance] = useState(userProfile?.initialBalance || 0);
  const [soundEnabled, setSoundEnabled] = useState(() => sounds.isEnabled());
  const [wallets, setWallets] = useState(DEFAULT_WALLETS);
  const [focusedWalletId, setFocusedWalletId] = useState('all');
  const [walletInitialBalances, setWalletInitialBalances] = useState({
    cash: userProfile?.initialBalance || 0,
    bkash: 0,
    nagad: 0,
    bank: 0
  });
  const [budgets, setBudgets] = useState(DEFAULT_BUDGETS);
  const [savingsGoals, setSavingsGoals] = useState(DEFAULT_SAVINGS_GOALS);
  const [subscriptions, setSubscriptions] = useState(DEFAULT_SUBSCRIPTIONS);
  const [dailyClosings, setDailyClosings] = useState([]);

  // Helper to merge user-level settings/collections onto users/{uid}
  const syncUserSettings = async (patch) => {
    if (!uid) return;
    try {
      await setDoc(doc(db, 'users', uid), patch, { merge: true });
    } catch (e) {
      console.warn('Firestore settings sync:', e);
    }
  };

  // Helper to persist local cache
  const saveLocalCache = (key, data) => {
    if (!uid) return;
    try {
      localStorage.setItem(`cashflow_${key}_${uid}`, JSON.stringify(data));
    } catch (e) {
      console.warn('LocalStorage error:', e);
    }
  };

  // Helper to read local cache
  const loadLocalCache = (key, defaultVal) => {
    if (!uid) return defaultVal;
    try {
      const saved = localStorage.getItem(`cashflow_${key}_${uid}`);
      return saved ? JSON.parse(saved) : defaultVal;
    } catch (e) {
      return defaultVal;
    }
  };

  // Sync theme to document body and root
  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
      document.body.classList.add('light');
      document.body.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      document.body.classList.add('dark');
      document.body.classList.remove('light');
    }
  }, [theme]);

  const toggleTheme = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('cashflow_theme_global', nextTheme);
    saveLocalCache('theme', nextTheme);
    if (uid) {
      await syncUserSettings({ theme: nextTheme });
    }
  };

  // Subscribe to Firestore collections or fallback to LocalCache
  useEffect(() => {
    if (!uid) {
      setTransactions([]);
      setLoans([]);
      setShops([]);
      setShopEntries([]);
      setContacts([]);
      setDailyClosings([]);
      setWallets(DEFAULT_WALLETS);
      setWalletInitialBalances({ cash: 0, bkash: 0, nagad: 0, bank: 0 });
      setBudgets(DEFAULT_BUDGETS);
      setSavingsGoals(DEFAULT_SAVINGS_GOALS);
      setSubscriptions(DEFAULT_SUBSCRIPTIONS);
      setCategories({ expense: DEFAULT_EXPENSE_CATEGORIES, income: DEFAULT_INCOME_CATEGORIES });
      setInitialBalance(0);
      return;
    }

    // 1. First initialize from local cache
    const cachedTx = loadLocalCache('transactions', []);
    const cachedLoans = loadLocalCache('loans', []);
    const cachedShops = loadLocalCache('shops', []);
    const cachedEntries = loadLocalCache('shop_entries', []);
    const cachedContacts = loadLocalCache('contacts', []);
    const cachedInitBal = loadLocalCache('initialBalance', 0);
    const cachedCategories = loadLocalCache('categories', {
      expense: DEFAULT_EXPENSE_CATEGORIES,
      income: DEFAULT_INCOME_CATEGORIES
    });

    setTransactions(cachedTx);
    setLoans(cachedLoans);
    setShops(cachedShops);
    setShopEntries(cachedEntries);
    setContacts(cachedContacts);
    setInitialBalance(cachedInitBal);
    setCategories(cachedCategories);

    const cachedWallets = loadLocalCache('wallets', DEFAULT_WALLETS);
    const normalizedWallets = (Array.isArray(cachedWallets) && cachedWallets.length > 0 ? cachedWallets : DEFAULT_WALLETS).map(w => ({
      ...w,
      type: w.type || (w.id === 'cash' ? 'cash' : (w.id === 'bkash' || w.id === 'nagad' ? 'mfs' : 'bank'))
    }));
    const cachedWalletsBal = loadLocalCache('wallet_initial_balances', {
      cash: cachedInitBal || 0,
      bkash: 0,
      nagad: 0,
      bank: 0
    });
    const cachedBudgets = loadLocalCache('budgets', DEFAULT_BUDGETS);
    const cachedGoals = loadLocalCache('savings_goals', DEFAULT_SAVINGS_GOALS);
    const cachedSubs = loadLocalCache('subscriptions', DEFAULT_SUBSCRIPTIONS);
    const cachedClosings = loadLocalCache('daily_closings', []);

    setWallets(normalizedWallets);
    setWalletInitialBalances(cachedWalletsBal);
    setBudgets(cachedBudgets);
    setSavingsGoals(cachedGoals);
    setSubscriptions(cachedSubs);
    setDailyClosings(cachedClosings);

    // 2. Try setting up real-time Firestore listeners
    let unsubTx = () => {};
    let unsubLoans = () => {};
    let unsubShops = () => {};
    let unsubShopEntries = () => {};
    let unsubContacts = () => {};
    let unsubClosings = () => {};
    let unsubUser = () => {};

    try {
      const txColRef = collection(db, 'users', uid, 'transactions');
      unsubTx = onSnapshot(txColRef, (snap) => {
        const data = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        data.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
        setTransactions(data);
        saveLocalCache('transactions', data);
      }, (err) => console.warn('Tx listener fallback to local:', err));

      const loanColRef = collection(db, 'users', uid, 'loans');
      unsubLoans = onSnapshot(loanColRef, (snap) => {
        const data = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        data.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        setLoans(data);
        saveLocalCache('loans', data);
      }, (err) => console.warn('Loan listener fallback:', err));

      const shopColRef = collection(db, 'users', uid, 'shops');
      unsubShops = onSnapshot(shopColRef, (snap) => {
        const data = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        setShops(data);
        saveLocalCache('shops', data);
      }, (err) => console.warn('Shop listener fallback:', err));

      const shopEntryRef = collection(db, 'users', uid, 'shop_entries');
      unsubShopEntries = onSnapshot(shopEntryRef, (snap) => {
        const data = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        data.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
        setShopEntries(data);
        saveLocalCache('shop_entries', data);
      }, (err) => console.warn('Shop entries fallback:', err));

      const contactColRef = collection(db, 'users', uid, 'contacts');
      unsubContacts = onSnapshot(contactColRef, (snap) => {
        const data = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        setContacts(data);
        saveLocalCache('contacts', data);
      }, (err) => console.warn('Contact listener fallback:', err));

      const closingColRef = collection(db, 'users', uid, 'daily_closings');
      unsubClosings = onSnapshot(closingColRef, (snap) => {
        const data = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        data.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
        setDailyClosings(data);
        saveLocalCache('daily_closings', data);
      }, (err) => console.warn('Closings listener fallback:', err));

      const userDocRef = doc(db, 'users', uid);
      unsubUser = onSnapshot(userDocRef, (snap) => {
        if (snap.exists()) {
          const uData = snap.data();
          if (uData.initialBalance !== undefined) {
            setInitialBalance(uData.initialBalance);
            saveLocalCache('initialBalance', uData.initialBalance);
          }
          if (uData.theme) setTheme(uData.theme);
          if (Array.isArray(uData.wallets) && uData.wallets.length > 0) {
            setWallets(uData.wallets);
            saveLocalCache('wallets', uData.wallets);
          }
          if (uData.walletInitialBalances && typeof uData.walletInitialBalances === 'object') {
            setWalletInitialBalances(uData.walletInitialBalances);
            saveLocalCache('wallet_initial_balances', uData.walletInitialBalances);
          }
          if (uData.budgets && typeof uData.budgets === 'object') {
            setBudgets(uData.budgets);
            saveLocalCache('budgets', uData.budgets);
          }
          if (Array.isArray(uData.savingsGoals)) {
            setSavingsGoals(uData.savingsGoals);
            saveLocalCache('savings_goals', uData.savingsGoals);
          }
          if (Array.isArray(uData.subscriptions)) {
            setSubscriptions(uData.subscriptions);
            saveLocalCache('subscriptions', uData.subscriptions);
          }
          if (uData.categories?.expense && uData.categories?.income) {
            setCategories(uData.categories);
            saveLocalCache('categories', uData.categories);
          }
        }
      }, (err) => console.warn('User listener fallback:', err));
    } catch (e) {
      console.warn('Firestore connection setup:', e);
    }

    return () => {
      unsubTx();
      unsubLoans();
      unsubShops();
      unsubShopEntries();
      unsubContacts();
      unsubClosings();
      unsubUser();
    };
  }, [uid]);

  // Financial calculations
  const stats = useMemo(() => {
    let totalCashIn = 0;
    let totalCashOut = 0;
    let realIncome = 0;
    let realExpenses = 0;
    let loansReceived = 0;
    let loansReturnedByBorrowers = 0;
    let loansGiven = 0;
    let loanRepaymentsPaid = 0;
    let todayIn = 0;
    let todayOut = 0;
    let monthIn = 0;
    let monthOut = 0;

    const todayStr = new Date().toISOString().split('T')[0];
    const currentMonthStr = todayStr.substring(0, 7);

    // Multi-Wallet Balances (dynamic across all user wallets & banks)
    const walletBalances = {};
    const walletStats = {};
    wallets.forEach(w => {
      const initVal = w.id === 'cash'
        ? (walletInitialBalances.cash !== undefined ? Number(walletInitialBalances.cash) || 0 : Number(initialBalance) || 0)
        : (Number(walletInitialBalances[w.id]) || 0);
      walletBalances[w.id] = initVal;
      walletStats[w.id] = {
        initial: initVal,
        totalIn: 0,
        totalOut: 0,
        transferIn: 0,
        transferOut: 0,
        txCount: 0
      };
    });

    // Category Spending Tracker for current month
    const categorySpentThisMonth = {};

    transactions.forEach(tx => {
      const amt = Number(tx.amount) || 0;
      const w = tx.wallet || 'cash';
      const txDateStr = (tx.date || '').split('T')[0];
      const txMonthStr = txDateStr.substring(0, 7);

      // Handle Wallet Transfer (neutral to total Income/Expense, moves balance fromWallet -> toWallet)
      if (tx.subType === 'wallet_transfer') {
        const fromW = tx.fromWallet || 'cash';
        const toW = tx.toWallet || 'bkash';
        if (walletBalances[fromW] !== undefined) {
          walletBalances[fromW] -= amt;
          walletStats[fromW].transferOut += amt;
          walletStats[fromW].txCount++;
        }
        if (walletBalances[toW] !== undefined) {
          walletBalances[toW] += amt;
          walletStats[toW].transferIn += amt;
          walletStats[toW].txCount++;
        }
        return;
      }

      if (tx.type === 'cash_in') {
        totalCashIn += amt;
        if (txDateStr === todayStr) todayIn += amt;
        if (txMonthStr === currentMonthStr) monthIn += amt;
        if (walletBalances[w] !== undefined) {
          walletBalances[w] += amt;
          walletStats[w].totalIn += amt;
          walletStats[w].txCount++;
        }

        if (tx.subType === 'real_income') {
          realIncome += amt;
        } else if (tx.subType === 'loan_borrowed') {
          loansReceived += amt;
        } else if (tx.subType === 'loan_repaid_to_me') {
          loansReturnedByBorrowers += amt;
        } else {
          realIncome += amt;
        }
      } else if (tx.type === 'cash_out') {
        totalCashOut += amt;
        if (txDateStr === todayStr) todayOut += amt;
        if (txMonthStr === currentMonthStr) monthOut += amt;
        if (walletBalances[w] !== undefined) {
          walletBalances[w] -= amt;
          walletStats[w].totalOut += amt;
          walletStats[w].txCount++;
        }

        if (txMonthStr === currentMonthStr) {
          const cat = (tx.category || 'other').toLowerCase();
          categorySpentThisMonth[cat] = (categorySpentThisMonth[cat] || 0) + amt;
        }

        if (tx.subType === 'real_expense') {
          realExpenses += amt;
        } else if (tx.subType === 'loan_given') {
          loansGiven += amt;
        } else if (tx.subType === 'loan_repaid_by_me') {
          loanRepaymentsPaid += amt;
        } else if (tx.subType === 'shop_due_paid') {
          realExpenses += amt;
        } else {
          realExpenses += amt;
        }
      }
    });

    // Loans calculations
    let toReceiveLent = 0;
    let toPayBorrowed = 0;
    let activeLoansCount = 0;
    let overdueLoansCount = 0;
    const now = new Date();

    loans.forEach(loan => {
      const remaining = Number(loan.remainingAmount ?? loan.totalAmount) || 0;
      if (remaining > 0) {
        activeLoansCount++;
        if (loan.dueDate) {
          const dueEnd = new Date(loan.dueDate);
          dueEnd.setHours(23, 59, 59, 999);
          if (dueEnd < now) {
            overdueLoansCount++;
          }
        }
        if (loan.type === 'lent') {
          toReceiveLent += remaining;
        } else if (loan.type === 'borrowed') {
          toPayBorrowed += remaining;
        }
      }
    });

    // Shop Dues
    let totalOutstandingShopDue = 0;
    let totalShopCreditBought = 0;
    let totalPaidToShops = 0;

    shops.forEach(shop => {
      totalOutstandingShopDue += Number(shop.currentDue) || 0;
      totalShopCreditBought += Number(shop.totalBought) || 0;
      totalPaidToShops += Number(shop.totalPaid) || 0;
    });

    // Net cash in hand = sum of all wallets
    const netCashInHand = Object.values(walletBalances).reduce((sum, v) => sum + (Number(v) || 0), 0);

    // Category Budgets Status
    const categoryBudgetsStatus = Object.entries(budgets).map(([catId, limit]) => {
      const catObj = categories.expense.find(c => c.id === catId || c.name.toLowerCase().includes(catId));
      const catName = catObj ? catObj.name : catId;
      let spent = 0;
      Object.keys(categorySpentThisMonth).forEach(k => {
        if (k.includes(catId) || catName.toLowerCase().includes(k)) {
          spent += categorySpentThisMonth[k];
        }
      });
      const numLimit = Number(limit) || 0;
      const percent = numLimit > 0 ? Math.round((spent / numLimit) * 100) : 0;
      let status = 'ok';
      if (percent >= 100) status = 'danger';
      else if (percent >= 75) status = 'warning';

      return {
        categoryId: catId,
        name: catName,
        limit: numLimit,
        spent,
        remaining: Math.max(0, numLimit - spent),
        percent,
        status
      };
    });

    // Intelligent Dashboard Reminders Engine
    const dashboardReminders = [];
    const currentDay = now.getDate();

    // 1. Recurring Subscriptions / Bills
    subscriptions.forEach(sub => {
      const isPaidThisMonth = sub.lastPaidMonth === currentMonthStr;
      if (!isPaidThisMonth) {
        const diff = sub.dueDay - currentDay;
        if (diff === 0) {
          dashboardReminders.push({
            id: `sub_${sub.id}`,
            subId: sub.id,
            type: 'bill_due_today',
            title: `${sub.name} এর বিল দেওয়ার আজ শেষ দিন!`,
            description: `৳${Number(sub.amount).toLocaleString()} পরিশোধ করতে হবে (${sub.wallet ? sub.wallet.toUpperCase() : 'CASH'})`,
            amount: sub.amount,
            wallet: sub.wallet,
            actionType: 'pay_sub',
            severity: 'critical',
            badgeText: 'আজই পরিশোধ'
          });
        } else if (diff > 0 && diff <= 3) {
          dashboardReminders.push({
            id: `sub_${sub.id}`,
            subId: sub.id,
            type: 'bill_upcoming',
            title: `${sub.name} বিলের সময় সন্নিকটে`,
            description: `আগামী ${diff} দিনের মধ্যে ৳${Number(sub.amount).toLocaleString()} প্রস্তুত রাখুন।`,
            amount: sub.amount,
            wallet: sub.wallet,
            actionType: 'pay_sub',
            severity: 'warning',
            badgeText: `${diff} দিন বাকি`
          });
        } else if (diff < 0) {
          dashboardReminders.push({
            id: `sub_${sub.id}`,
            subId: sub.id,
            type: 'bill_overdue',
            title: `${sub.name} বিলের তারিখ পার হয়েছে!`,
            description: `৳${Number(sub.amount).toLocaleString()} বকেয়া পড়েছে। অনুগ্রহ করে দ্রুত পরিশোধ করুন।`,
            amount: sub.amount,
            wallet: sub.wallet,
            actionType: 'pay_sub',
            severity: 'danger',
            badgeText: 'তারিখ অতিক্রান্ত'
          });
        }
      }
    });

    // 2. Budget Alerts
    categoryBudgetsStatus.forEach(b => {
      if (b.status === 'danger') {
        dashboardReminders.push({
          id: `b_${b.categoryId}`,
          type: 'budget_danger',
          title: `${b.name} এর বাজেট ১০০% অতিক্রম করেছে!`,
          description: `বাজেট ছিল ৳${b.limit.toLocaleString()}, খরচ হয়েছে ৳${b.spent.toLocaleString()} (${b.percent}%)`,
          severity: 'danger',
          badgeText: 'বাজেট অতিরিক্ত'
        });
      } else if (b.status === 'warning') {
        dashboardReminders.push({
          id: `b_${b.categoryId}`,
          type: 'budget_warning',
          title: `${b.name} বাজেটের ${b.percent}% খরচ সম্পন্ন`,
          description: `বাজেট ৳${b.limit.toLocaleString()}, আর মাত্র ৳${b.remaining.toLocaleString()} বাকি আছে।`,
          severity: 'warning',
          badgeText: `${b.percent}% ব্যবহৃত`
        });
      }
    });

    // 3. Overdue Loans
    loans.forEach(l => {
      const rem = Number(l.remainingAmount ?? l.totalAmount) || 0;
      if (rem > 0 && l.dueDate) {
        const due = new Date(l.dueDate);
        due.setHours(23, 59, 59, 999);
        if (due < now) {
          dashboardReminders.push({
            id: `loan_${l.id}`,
            type: 'loan_overdue',
            title: `${l.type === 'borrowed' ? 'ধার পরিশোধের' : 'ধার আদায়ের'} তারিখ অতিক্রান্ত!`,
            description: `${l.personName} এর সাথে ৳${rem.toLocaleString()} লেনদেন (${l.note || 'লোন'})`,
            severity: 'danger',
            badgeText: 'লোন ওভারডিউ'
          });
        }
      }
    });

    // 4. Daily Cash Closing Reminder (uid-scoped)
    const todayDateStr = now.toISOString().split('T')[0];
    let lastClosingDate = null;
    try {
      lastClosingDate = uid ? localStorage.getItem(`cashflow_last_closing_date_${uid}`) : null;
    } catch (e) {}

    const hasTodayTransactions = (todayIn > 0 || todayOut > 0);
    const isEvening = now.getHours() >= 18;

    if (lastClosingDate !== todayDateStr && (isEvening || hasTodayTransactions)) {
      dashboardReminders.push({
        id: 'reminder_daily_closing',
        type: 'daily_closing_due',
        title: 'দিন শেষের ক্যাশ হিসাব মেলানো বাকি আছে! 🌙',
        description: `ড্রয়ারের নগদ টাকা গুনে সিস্টেমের হিসাবের সাথে মিলিয়ে ক্যাশ ড্রয়ার ক্লোজ করুন।`,
        actionType: 'open_closing',
        severity: isEvening ? 'warning' : 'info',
        badgeText: 'ক্যাশ ক্লোজিং'
      });
    }

    return {
      initialBalance: Number(initialBalance) || 0,
      totalCashIn,
      totalCashOut,
      realIncome,
      realExpenses,
      loansReceived,
      loansReturnedByBorrowers,
      loansGiven,
      loanRepaymentsPaid,
      todayIn,
      todayOut,
      monthIn,
      monthOut,
      toReceiveLent,
      toPayBorrowed,
      activeLoansCount,
      overdueLoansCount,
      totalOutstandingShopDue,
      totalShopCreditBought,
      totalPaidToShops,
      registeredShopsCount: shops.length,
      netCashInHand,
      walletBalances,
      walletStats,
      categoryBudgetsStatus,
      dashboardReminders
    };
  }, [transactions, loans, shops, initialBalance, wallets, walletInitialBalances, budgets, subscriptions, savingsGoals, categories]);

  // Action: Add Transaction
  const addTransaction = async (data) => {
    if (!uid) return;
    const newTx = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      ...data,
      wallet: data.wallet || 'cash',
      amount: Number(data.amount),
      date: data.date || new Date().toISOString(),
      createdAt: new Date().toISOString()
    };

    if (newTx.type === 'cash_in') {
      sounds.playCashIn();
    } else {
      sounds.playCashOut();
    }

    // Optimistic local update
    const updated = [newTx, ...transactions];
    setTransactions(updated);
    saveLocalCache('transactions', updated);

    // Cloud firestore sync using deterministic ID
    try {
      await setDoc(doc(db, 'users', uid, 'transactions', newTx.id), newTx);
    } catch (e) {
      console.warn('Firestore addTx offline/restricted:', e);
    }

    return newTx.id;
  };

  // Action: Delete Transaction
  const deleteTransaction = async (txId) => {
    if (!uid) return;
    sounds.playCashOut();
    const updated = transactions.filter(t => t.id !== txId);
    setTransactions(updated);
    saveLocalCache('transactions', updated);

    try {
      await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
    } catch (e) {
      console.warn('Firestore deleteTx:', e);
    }
  };

  // Action: Toggle Sound
  const toggleSound = () => {
    const next = sounds.toggle();
    setSoundEnabled(next);
    return next;
  };

  // Action: Wallet Transfer (e.g., Bank -> Cash in Hand, bKash -> Bank)
  const transferWallet = async ({ fromWallet, toWallet, amount, note, date }) => {
    if (!uid) return;
    const numAmt = Number(amount);
    if (numAmt <= 0) return;
    sounds.playClick();
    const fromObj = wallets.find(w => w.id === fromWallet);
    const toObj = wallets.find(w => w.id === toWallet);
    const fromLabel = fromObj ? (fromObj.badge || fromObj.name) : fromWallet.toUpperCase();
    const toLabel = toObj ? (toObj.badge || toObj.name) : toWallet.toUpperCase();

    const tx = {
      type: 'transfer',
      subType: 'wallet_transfer',
      fromWallet,
      toWallet,
      fromWalletName: fromObj?.name || fromLabel,
      toWalletName: toObj?.name || toLabel,
      category: 'Wallet Transfer',
      amount: numAmt,
      note: note || `${fromLabel} ➔ ${toLabel}`,
      date: date || new Date().toISOString()
    };
    await addTransaction(tx);
  };

  // Action: Update Wallet Initial Balances
  const updateWalletInitialBalances = (newBalances) => {
    setWalletInitialBalances(newBalances);
    saveLocalCache('wallet_initial_balances', newBalances);
    const patch = { walletInitialBalances: newBalances };
    if (newBalances.cash !== undefined) {
      const cashInit = Number(newBalances.cash) || 0;
      setInitialBalance(cashInit);
      saveLocalCache('initialBalance', cashInit);
      patch.initialBalance = cashInit;
    }
    syncUserSettings(patch);
    sounds.playClick();
  };

  // Action: Add New Wallet / Bank Account
  const addWallet = ({ name, badge, type = 'bank', icon = 'Building2', color = '#0284c7', accountNumber = '', initialAmount = 0 }) => {
    if (!name?.trim()) return null;
    const id = `wallet_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    const newWallet = {
      id,
      name: name.trim(),
      badge: (badge || name).trim(),
      type,
      icon,
      color,
      accountNumber: accountNumber.trim()
    };
    const updatedWallets = [...wallets, newWallet];
    setWallets(updatedWallets);
    saveLocalCache('wallets', updatedWallets);

    const updatedBalances = {
      ...walletInitialBalances,
      [id]: Number(initialAmount) || 0
    };
    setWalletInitialBalances(updatedBalances);
    saveLocalCache('wallet_initial_balances', updatedBalances);
    syncUserSettings({ wallets: updatedWallets, walletInitialBalances: updatedBalances });
    sounds.playCashIn();
    return id;
  };

  // Action: Update Wallet Info & Balance
  const updateWallet = (walletId, { name, badge, type, icon, color, accountNumber, targetCurrentBalance, initialAmount }) => {
    const updatedWallets = wallets.map(w => {
      if (w.id !== walletId) return w;
      return {
        ...w,
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(badge !== undefined ? { badge: badge.trim() } : {}),
        ...(type !== undefined ? { type } : {}),
        ...(icon !== undefined ? { icon } : {}),
        ...(color !== undefined ? { color } : {}),
        ...(accountNumber !== undefined ? { accountNumber: accountNumber.trim() } : {})
      };
    });
    setWallets(updatedWallets);
    saveLocalCache('wallets', updatedWallets);
    syncUserSettings({ wallets: updatedWallets });

    // If user entered a direct target live balance, adjust opening balance offset so live balance matches exact target
    if (targetCurrentBalance !== undefined && targetCurrentBalance !== '' && targetCurrentBalance !== null) {
      const currentLive = Number(stats.walletBalances?.[walletId]) || 0;
      const currentInit = walletId === 'cash'
        ? (walletInitialBalances.cash !== undefined ? Number(walletInitialBalances.cash) || 0 : Number(initialBalance) || 0)
        : (Number(walletInitialBalances[walletId]) || 0);
      const nextInit = currentInit + (Number(targetCurrentBalance) - currentLive);
      updateWalletInitialBalances({
        ...walletInitialBalances,
        [walletId]: nextInit
      });
    } else if (initialAmount !== undefined && initialAmount !== '') {
      const nextInit = Number(initialAmount) || 0;
      updateWalletInitialBalances({
        ...walletInitialBalances,
        [walletId]: nextInit
      });
    } else {
      sounds.playClick();
    }
  };

  // Action: Delete Custom Wallet
  const deleteWallet = (walletId) => {
    if (walletId === 'cash') return;
    const updatedWallets = wallets.filter(w => w.id !== walletId);
    setWallets(updatedWallets);
    saveLocalCache('wallets', updatedWallets);

    const updatedBalances = { ...walletInitialBalances };
    delete updatedBalances[walletId];
    setWalletInitialBalances(updatedBalances);
    saveLocalCache('wallet_initial_balances', updatedBalances);
    syncUserSettings({ wallets: updatedWallets, walletInitialBalances: updatedBalances });
    if (focusedWalletId === walletId) {
      setFocusedWalletId('all');
    }
    sounds.playClick();
  };

  // Action: Set Category Budget
  const setCategoryBudget = (categoryId, limit) => {
    const updated = { ...budgets, [categoryId]: Number(limit) || 0 };
    setBudgets(updated);
    saveLocalCache('budgets', updated);
    syncUserSettings({ budgets: updated });
    sounds.playClick();
  };

  // Action: Add Savings Goal
  const addSavingsGoal = (goal) => {
    const newGoal = {
      id: `goal_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      ...goal,
      targetAmount: Number(goal.targetAmount) || 0,
      currentAmount: Number(goal.currentAmount) || 0,
      createdAt: new Date().toISOString()
    };
    const updated = [...savingsGoals, newGoal];
    setSavingsGoals(updated);
    saveLocalCache('savings_goals', updated);
    syncUserSettings({ savingsGoals: updated });
    sounds.playCashIn();
  };

  // Action: Deposit to Savings Goal
  const depositToSavingsGoal = async (goalId, amount, fromWallet = 'cash') => {
    const numAmt = Number(amount);
    if (numAmt <= 0) return;
    const goal = savingsGoals.find(g => g.id === goalId);
    const updated = savingsGoals.map(g => {
      if (g.id === goalId) {
        return { ...g, currentAmount: (Number(g.currentAmount) || 0) + numAmt };
      }
      return g;
    });
    setSavingsGoals(updated);
    saveLocalCache('savings_goals', updated);
    syncUserSettings({ savingsGoals: updated });

    await addTransaction({
      type: 'cash_out',
      subType: 'real_expense',
      wallet: fromWallet,
      category: 'Savings & Investment',
      amount: numAmt,
      note: `Deposit to Goal: ${goal?.title || 'Savings Goal'}`
    });
    sounds.playCashIn();
  };

  // Action: Delete Savings Goal
  const deleteSavingsGoal = (goalId) => {
    const updated = savingsGoals.filter(g => g.id !== goalId);
    setSavingsGoals(updated);
    saveLocalCache('savings_goals', updated);
    syncUserSettings({ savingsGoals: updated });
    sounds.playClick();
  };

  // Action: Add Subscription
  const addSubscription = (sub) => {
    const newSub = {
      id: `sub_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      ...sub,
      amount: Number(sub.amount) || 0,
      dueDay: Number(sub.dueDay) || 1,
      createdAt: new Date().toISOString()
    };
    const updated = [...subscriptions, newSub];
    setSubscriptions(updated);
    saveLocalCache('subscriptions', updated);
    syncUserSettings({ subscriptions: updated });
    sounds.playClick();
  };

  // Action: Pay Monthly Subscription
  const paySubscription = async (subId, paymentWallet) => {
    const sub = subscriptions.find(s => s.id === subId);
    if (!sub) return;

    const currentMonthStr = new Date().toISOString().substring(0, 7);
    const updated = subscriptions.map(s => {
      if (s.id === subId) {
        return { ...s, lastPaidMonth: currentMonthStr };
      }
      return s;
    });
    setSubscriptions(updated);
    saveLocalCache('subscriptions', updated);
    syncUserSettings({ subscriptions: updated });

    const w = paymentWallet || sub.wallet || 'cash';
    await addTransaction({
      type: 'cash_out',
      subType: 'real_expense',
      wallet: w,
      category: sub.category || 'Bills & Utilities',
      amount: sub.amount,
      note: `Monthly Bill Paid: ${sub.name} (${currentMonthStr})`
    });
    sounds.playCashOut();
  };

  // Action: Delete Subscription
  const deleteSubscription = (subId) => {
    const updated = subscriptions.filter(s => s.id !== subId);
    setSubscriptions(updated);
    saveLocalCache('subscriptions', updated);
    syncUserSettings({ subscriptions: updated });
    sounds.playClick();
  };

  // Action: Add / Delete Daily Closing (uid-scoped & Firestore synced)
  const addDailyClosing = async (record) => {
    if (!uid) return;
    const updated = [record, ...dailyClosings];
    setDailyClosings(updated);
    saveLocalCache('daily_closings', updated);
    try {
      localStorage.setItem(`cashflow_last_closing_date_${uid}`, new Date().toISOString().split('T')[0]);
    } catch (e) {}
    try {
      await setDoc(doc(db, 'users', uid, 'daily_closings', record.id), record);
    } catch (e) {
      console.warn('Firestore addDailyClosing:', e);
    }
  };

  const deleteDailyClosing = async (closingId) => {
    if (!uid) return;
    const updated = dailyClosings.filter(c => c.id !== closingId);
    setDailyClosings(updated);
    saveLocalCache('daily_closings', updated);
    try {
      await deleteDoc(doc(db, 'users', uid, 'daily_closings', closingId));
    } catch (e) {
      console.warn('Firestore deleteDailyClosing:', e);
    }
  };

  // Action: Update Initial Balance
  const updateInitialBalance = async (newVal) => {
    const val = Number(newVal) || 0;
    setInitialBalance(val);
    saveLocalCache('initialBalance', val);

    const updatedBalances = { ...walletInitialBalances, cash: val };
    setWalletInitialBalances(updatedBalances);
    saveLocalCache('wallet_initial_balances', updatedBalances);

    if (uid) {
      await syncUserSettings({ initialBalance: val, walletInitialBalances: updatedBalances });
    }
  };

  // Action: Add Loan (Lent or Borrowed)
  const addLoan = async ({ type, personName, phone, amount, note, dueDate }) => {
    if (!uid) return;
    const numAmount = Number(amount);
    const loanData = {
      id: `loan_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type,
      personName,
      phone: phone || '',
      totalAmount: numAmount,
      remainingAmount: numAmount,
      note: note || '',
      dueDate: dueDate || null,
      status: 'active',
      repayments: [],
      createdAt: new Date().toISOString()
    };

    // Local optimistic update
    const updatedLoans = [loanData, ...loans];
    setLoans(updatedLoans);
    saveLocalCache('loans', updatedLoans);

    // Auto-record the corresponding cash flow transaction!
    if (type === 'lent') {
      await addTransaction({
        type: 'cash_out',
        subType: 'loan_given',
        category: 'Loan Given',
        amount: numAmount,
        personName,
        note: `Loan Given: ${note || ''}`,
        loanId: loanData.id
      });
    } else {
      await addTransaction({
        type: 'cash_in',
        subType: 'loan_borrowed',
        category: 'Loan Borrowed',
        amount: numAmount,
        personName,
        note: `Loan Borrowed: ${note || ''}`,
        loanId: loanData.id
      });
    }

    // Auto-sync contact
    await syncContact(personName, phone);

    // Try Firestore using deterministic ID
    try {
      await setDoc(doc(db, 'users', uid, 'loans', loanData.id), loanData);
    } catch (e) {
      console.warn('Firestore addLoan:', e);
    }

    return loanData.id;
  };

  // Action: Repay Loan (Partial or Full)
  const recordLoanRepayment = async ({ loanId, amount, note, date }) => {
    if (!uid) return;
    const loan = loans.find(l => l.id === loanId);
    if (!loan) return;

    const repayAmt = Number(amount);
    const newRemaining = Math.max(0, (Number(loan.remainingAmount) || 0) - repayAmt);
    const newStatus = newRemaining === 0 ? 'paid' : 'active';
    
    const repaymentEntry = {
      amount: repayAmt,
      date: date || new Date().toISOString(),
      note: note || ''
    };

    const updatedRepayments = [...(loan.repayments || []), repaymentEntry];

    const updatedLoans = loans.map(l => {
      if (l.id === loanId) {
        return {
          ...l,
          remainingAmount: newRemaining,
          status: newStatus,
          repayments: updatedRepayments
        };
      }
      return l;
    });

    setLoans(updatedLoans);
    saveLocalCache('loans', updatedLoans);

    // Record corresponding transaction
    if (loan.type === 'lent') {
      await addTransaction({
        type: 'cash_in',
        subType: 'loan_repaid_to_me',
        category: 'Loan Repayment Received',
        amount: repayAmt,
        personName: loan.personName,
        note: `Repayment received: ${note || ''}`,
        loanId
      });
    } else {
      await addTransaction({
        type: 'cash_out',
        subType: 'loan_repaid_by_me',
        category: 'Loan Repayment Paid',
        amount: repayAmt,
        personName: loan.personName,
        note: `Repayment paid: ${note || ''}`,
        loanId
      });
    }

    try {
      await updateDoc(doc(db, 'users', uid, 'loans', loanId), {
        remainingAmount: newRemaining,
        status: newStatus,
        repayments: updatedRepayments
      });
    } catch (e) {
      console.warn('Firestore loan repay:', e);
    }
  };

  // Action: Add Shop
  const addShop = async ({ name, category, ownerName, phone, address }) => {
    if (!uid) return;
    const shopData = {
      id: `shop_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name,
      category: category || 'General / Other Shops',
      ownerName: ownerName || '',
      phone: phone || '',
      address: address || '',
      currentDue: 0,
      totalBought: 0,
      totalPaid: 0,
      createdAt: new Date().toISOString()
    };

    const updated = [shopData, ...shops];
    setShops(updated);
    saveLocalCache('shops', updated);

    try {
      await setDoc(doc(db, 'users', uid, 'shops', shopData.id), shopData);
    } catch (e) {
      console.warn('Firestore addShop:', e);
    }
    return shopData.id;
  };

  // Action: Shop Credit Purchase
  const recordShopPurchase = async ({ shopId, amount, note, date }) => {
    if (!uid) return;
    const shop = shops.find(s => s.id === shopId);
    if (!shop) return;

    const amt = Number(amount);
    const newDue = (Number(shop.currentDue) || 0) + amt;
    const newBought = (Number(shop.totalBought) || 0) + amt;

    const updatedShops = shops.map(s => {
      if (s.id === shopId) {
        return { ...s, currentDue: newDue, totalBought: newBought };
      }
      return s;
    });
    setShops(updatedShops);
    saveLocalCache('shops', updatedShops);

    const entry = {
      id: `entry_${Date.now()}`,
      shopId,
      shopName: shop.name,
      type: 'credit_purchase',
      amount: amt,
      note: note || '',
      date: date || new Date().toISOString()
    };
    const updatedEntries = [entry, ...shopEntries];
    setShopEntries(updatedEntries);
    saveLocalCache('shop_entries', updatedEntries);

    try {
      await updateDoc(doc(db, 'users', uid, 'shops', shopId), {
        currentDue: newDue,
        totalBought: newBought
      });
      await setDoc(doc(db, 'users', uid, 'shop_entries', entry.id), entry);
    } catch (e) {
      console.warn('Firestore shop purchase:', e);
    }
  };

  // Action: Shop Due Payment
  const recordShopPayment = async ({ shopId, amount, note, date }) => {
    if (!uid) return;
    const shop = shops.find(s => s.id === shopId);
    if (!shop) return;

    const amt = Number(amount);
    const newDue = Math.max(0, (Number(shop.currentDue) || 0) - amt);
    const newPaid = (Number(shop.totalPaid) || 0) + amt;

    const updatedShops = shops.map(s => {
      if (s.id === shopId) {
        return { ...s, currentDue: newDue, totalPaid: newPaid };
      }
      return s;
    });
    setShops(updatedShops);
    saveLocalCache('shops', updatedShops);

    const entry = {
      id: `entry_${Date.now()}`,
      shopId,
      shopName: shop.name,
      type: 'due_payment',
      amount: amt,
      note: note || '',
      date: date || new Date().toISOString()
    };
    const updatedEntries = [entry, ...shopEntries];
    setShopEntries(updatedEntries);
    saveLocalCache('shop_entries', updatedEntries);

    // Record cash out transaction
    await addTransaction({
      type: 'cash_out',
      subType: 'shop_due_paid',
      category: 'Bills & Groceries',
      amount: amt,
      note: `Paid Shop Due (${shop.name}): ${note || ''}`,
      shopId
    });

    try {
      await updateDoc(doc(db, 'users', uid, 'shops', shopId), {
        currentDue: newDue,
        totalPaid: newPaid
      });
      await setDoc(doc(db, 'users', uid, 'shop_entries', entry.id), entry);
    } catch (e) {
      console.warn('Firestore shop payment:', e);
    }
  };

  // Action: Delete Shop
  const deleteShop = async (shopId) => {
    if (!uid) return;
    const updated = shops.filter(s => s.id !== shopId);
    setShops(updated);
    saveLocalCache('shops', updated);

    try {
      await deleteDoc(doc(db, 'users', uid, 'shops', shopId));
    } catch (e) {
      console.warn('Firestore deleteShop:', e);
    }
  };

  // Action: Add / Sync Contact
  const syncContact = async (name, phone = '', address = '') => {
    if (!uid || !name) return;
    const existing = contacts.find(c => c.name.toLowerCase() === name.toLowerCase());
    if (!existing) {
      const newContact = {
        id: `contact_${Date.now()}`,
        name,
        phone: phone || '',
        address: address || '',
        createdAt: new Date().toISOString()
      };
      const updated = [newContact, ...contacts];
      setContacts(updated);
      saveLocalCache('contacts', updated);

      try {
        await setDoc(doc(db, 'users', uid, 'contacts', newContact.id), newContact);
      } catch (e) {
        console.warn('Firestore syncContact:', e);
      }
    }
  };

  // Action: Add Category
  const addCategory = (type, category) => {
    setCategories(prev => {
      const updated = {
        ...prev,
        [type]: [...prev[type], { ...category, id: `cat_${Date.now()}` }]
      };
      saveLocalCache('categories', updated);
      syncUserSettings({ categories: updated });
      return updated;
    });
  };

  // Action: Load Sample Demo Data (বাস্তবসম্মত বাংলাদেশি ডেমো ডাটা)
  const loadSampleDemoData = async () => {
    if (!uid) return;

    // 1. Set Initial Balance to 5000
    updateInitialBalance(5000);

    // 2. Sample Contacts
    const sampleContacts = [
      { id: 'c_1', name: 'Abu Bakkar', phone: '01711223344', address: 'Sylhet', createdAt: new Date().toISOString() },
      { id: 'c_2', name: 'Saijid', phone: '01822334455', address: 'Chararpar', createdAt: new Date().toISOString() }
    ];
    setContacts(sampleContacts);
    saveLocalCache('contacts', sampleContacts);

    // 3. Sample Shop: Neyamot Store
    const sampleShops = [
      {
        id: 's_1',
        name: 'Neyamot Store',
        category: 'Tea Stall & Snacks',
        ownerName: 'Neymot Kaka',
        phone: '01763685616',
        address: 'Khandigoan, Chararpar',
        currentDue: 2755,
        totalBought: 2755,
        totalPaid: 0,
        createdAt: new Date().toISOString()
      }
    ];
    setShops(sampleShops);
    saveLocalCache('shops', sampleShops);

    // 4. Sample Loans
    const sampleLoans = [
      {
        id: 'l_1',
        type: 'borrowed',
        personName: 'Abu Bakkar',
        phone: '01711223344',
        totalAmount: 1300,
        remainingAmount: 1300,
        note: 'Osud Er lagi',
        status: 'active',
        dueDate: new Date(Date.now() + 86400000 * 7).toISOString(),
        repayments: [],
        createdAt: new Date().toISOString()
      }
    ];
    setLoans(sampleLoans);
    saveLocalCache('loans', sampleLoans);

    // 5. Sample Transactions
    const sampleTx = [
      {
        id: 'tx_1',
        type: 'cash_in',
        subType: 'loan_borrowed',
        category: 'Loan Borrowed',
        amount: 1300,
        personName: 'Abu Bakkar',
        note: 'Loan: Osud Er lagi',
        date: new Date(Date.now() - 3600000 * 2).toISOString(),
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_2',
        type: 'cash_in',
        subType: 'loan_borrowed',
        category: 'Loan Borrowed',
        amount: 2000,
        personName: 'Saijid',
        note: 'Loan: Bike Parts',
        date: new Date(Date.now() - 3600000 * 24).toISOString(),
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_3',
        type: 'cash_out',
        subType: 'real_expense',
        category: 'Food & Groceries',
        amount: 450,
        note: 'Dinner at Pansi',
        date: new Date(Date.now() - 3600000 * 5).toISOString(),
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_4',
        type: 'cash_in',
        subType: 'real_income',
        category: 'Freelance & Projects',
        amount: 8500,
        note: 'Web Design Payment',
        date: new Date(Date.now() - 3600000 * 48).toISOString(),
        createdAt: new Date().toISOString()
      }
    ];
    setTransactions(sampleTx);
    saveLocalCache('transactions', sampleTx);

    // Attempt Firebase batch write with deterministic IDs
    try {
      const batch = writeBatch(db);
      for (const c of sampleContacts) {
        batch.set(doc(db, 'users', uid, 'contacts', c.id), c);
      }
      for (const s of sampleShops) {
        batch.set(doc(db, 'users', uid, 'shops', s.id), s);
      }
      for (const l of sampleLoans) {
        batch.set(doc(db, 'users', uid, 'loans', l.id), l);
      }
      for (const tx of sampleTx) {
        batch.set(doc(db, 'users', uid, 'transactions', tx.id), tx);
      }
      await batch.commit();
    } catch (e) {
      console.warn('Batch write to firestore:', e);
    }
  };

  // Action: Clear All Data
  const clearAllData = async () => {
    if (!uid) return;
    setTransactions([]);
    setLoans([]);
    setShops([]);
    setShopEntries([]);
    setContacts([]);
    setDailyClosings([]);
    await updateInitialBalance(0);

    saveLocalCache('transactions', []);
    saveLocalCache('loans', []);
    saveLocalCache('shops', []);
    saveLocalCache('shop_entries', []);
    saveLocalCache('contacts', []);
    saveLocalCache('daily_closings', []);
    saveLocalCache('initialBalance', 0);

    try {
      const colNames = ['transactions', 'loans', 'shops', 'shop_entries', 'contacts', 'daily_closings'];
      const batch = writeBatch(db);
      for (const colName of colNames) {
        const snap = await getDocs(collection(db, 'users', uid, colName));
        snap.docs.forEach(d => batch.delete(d.ref));
      }
      await batch.commit();
    } catch (e) {
      console.warn('Firestore clearAllData:', e);
    }
  };

  // Action: Export Full JSON Backup
  const exportBackupJSON = () => {
    const backup = {
      version: '1.2.0',
      exportedAt: new Date().toISOString(),
      user: {
        initialBalance,
        theme
      },
      wallets,
      walletInitialBalances,
      budgets,
      savingsGoals,
      subscriptions,
      categories,
      dailyClosings,
      transactions,
      loans,
      shops,
      shopEntries,
      contacts
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CashFlow_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Action: Import JSON Backup
  const importBackupJSON = async (jsonString) => {
    if (!uid) return;
    try {
      const data = JSON.parse(jsonString);
      const settingsPatch = {};
      if (data.user?.initialBalance !== undefined) {
        await updateInitialBalance(data.user.initialBalance);
      }
      if (Array.isArray(data.wallets) && data.wallets.length > 0) {
        setWallets(data.wallets);
        saveLocalCache('wallets', data.wallets);
        settingsPatch.wallets = data.wallets;
      }
      if (data.walletInitialBalances && typeof data.walletInitialBalances === 'object') {
        setWalletInitialBalances(data.walletInitialBalances);
        saveLocalCache('wallet_initial_balances', data.walletInitialBalances);
        settingsPatch.walletInitialBalances = data.walletInitialBalances;
      }
      if (data.budgets && typeof data.budgets === 'object') {
        setBudgets(data.budgets);
        saveLocalCache('budgets', data.budgets);
        settingsPatch.budgets = data.budgets;
      }
      if (Array.isArray(data.savingsGoals)) {
        setSavingsGoals(data.savingsGoals);
        saveLocalCache('savings_goals', data.savingsGoals);
        settingsPatch.savingsGoals = data.savingsGoals;
      }
      if (Array.isArray(data.subscriptions)) {
        setSubscriptions(data.subscriptions);
        saveLocalCache('subscriptions', data.subscriptions);
        settingsPatch.subscriptions = data.subscriptions;
      }
      if (data.categories?.expense && data.categories?.income) {
        setCategories(data.categories);
        saveLocalCache('categories', data.categories);
        settingsPatch.categories = data.categories;
      }
      if (Object.keys(settingsPatch).length > 0) {
        await syncUserSettings(settingsPatch);
      }

      const batch = writeBatch(db);
      if (Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
        saveLocalCache('transactions', data.transactions);
        data.transactions.forEach(t => {
          if (t?.id) batch.set(doc(db, 'users', uid, 'transactions', t.id), t);
        });
      }
      if (Array.isArray(data.loans)) {
        setLoans(data.loans);
        saveLocalCache('loans', data.loans);
        data.loans.forEach(l => {
          if (l?.id) batch.set(doc(db, 'users', uid, 'loans', l.id), l);
        });
      }
      if (Array.isArray(data.shops)) {
        setShops(data.shops);
        saveLocalCache('shops', data.shops);
        data.shops.forEach(s => {
          if (s?.id) batch.set(doc(db, 'users', uid, 'shops', s.id), s);
        });
      }
      if (Array.isArray(data.shopEntries)) {
        setShopEntries(data.shopEntries);
        saveLocalCache('shop_entries', data.shopEntries);
        data.shopEntries.forEach(se => {
          if (se?.id) batch.set(doc(db, 'users', uid, 'shop_entries', se.id), se);
        });
      }
      if (Array.isArray(data.contacts)) {
        setContacts(data.contacts);
        saveLocalCache('contacts', data.contacts);
        data.contacts.forEach(c => {
          if (c?.id) batch.set(doc(db, 'users', uid, 'contacts', c.id), c);
        });
      }
      if (Array.isArray(data.dailyClosings)) {
        setDailyClosings(data.dailyClosings);
        saveLocalCache('daily_closings', data.dailyClosings);
        data.dailyClosings.forEach(dc => {
          if (dc?.id) batch.set(doc(db, 'users', uid, 'daily_closings', dc.id), dc);
        });
      }
      try {
        await batch.commit();
      } catch (e) {
        console.warn('Firestore backup batch sync:', e);
      }
      return true;
    } catch (e) {
      console.error('Backup import error:', e);
      throw e;
    }
  };

  const value = {
    transactions,
    loans,
    shops,
    shopEntries,
    contacts,
    categories,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    initialBalance,
    updateInitialBalance,
    stats,
    addTransaction,
    deleteTransaction,
    addLoan,
    recordLoanRepayment,
    addShop,
    recordShopPurchase,
    recordShopPayment,
    deleteShop,
    syncContact,
    addCategory,
    loadSampleDemoData,
    clearAllData,
    exportBackupJSON,
    importBackupJSON,
    // Multi-Wallet
    wallets,
    walletInitialBalances,
    updateWalletInitialBalances,
    addWallet,
    updateWallet,
    deleteWallet,
    focusedWalletId,
    setFocusedWalletId,
    transferWallet,
    // Category Budgets
    budgets,
    setCategoryBudget,
    // Savings Goals
    savingsGoals,
    addSavingsGoal,
    depositToSavingsGoal,
    deleteSavingsGoal,
    // Subscriptions & Recurring Bills
    subscriptions,
    addSubscription,
    paySubscription,
    deleteSubscription,
    // Daily Closings
    dailyClosings,
    addDailyClosing,
    deleteDailyClosing,
    // Sound Effects
    soundEnabled,
    toggleSound
  };

  return (
    <CashFlowContext.Provider value={value}>
      {children}
    </CashFlowContext.Provider>
  );
};
