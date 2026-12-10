import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Activity,
  Bell,
  CandlestickChart as TerminalIcon,
  Crown,
  DollarSign,
  FileText,
  Handshake,
  Loader2,
  LogOut,
  Pickaxe,
  PieChart,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  ASSET_CATALOG,
  formatMoney,
  generateReferralCode,
} from './data/catalog';
import { useMarketData } from './hooks/useMarketData';
import type {
  AdCredit,
  BillingCycle,
  ColocatedMiner,
  ExchangeStatusPayload,
  HashpowerOrder,
  HashpowerOrderPaymentMethod,
  MarketAssetView,
  MiningCoin,
  MiningRig,
  PartnerLink,
  PaymentMethod,
  PayoutMethod,
  PortfolioHolding,
  PriceAlert,
  ReferralRecord,
  SubscriptionPayment,
  SubscriptionTier,
  TechnicalSignal,
  TradeOrder,
  UserProfile,
  WithdrawalRequest,
} from './types/trading';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { MarketsView } from './components/MarketsView';
import { SignalsView } from './components/SignalsView';
import { TerminalView } from './components/TerminalView';
import { PortfolioView } from './components/PortfolioView';
import { MiningView } from './components/MiningView';
import { EarningsView } from './components/EarningsView';
import { PartnersView } from './components/PartnersView';
import { TermsView } from './components/TermsView';
import { AdminView } from './components/AdminView';
import { AssetDetailModal } from './components/AssetDetailModal';

type SectionKey =
  | 'markets'
  | 'signals'
  | 'terminal'
  | 'portfolio'
  | 'mining'
  | 'earnings'
  | 'partners'
  | 'terms'
  | 'admin';

const VALID_SECTIONS: SectionKey[] = [
  'markets',
  'signals',
  'terminal',
  'portfolio',
  'mining',
  'earnings',
  'partners',
  'terms',
  'admin',
];

function readInitialSection(): SectionKey {
  try {
    const raw = (new URLSearchParams(window.location.search).get('tab') || '').trim().toLowerCase();
    if ((VALID_SECTIONS as string[]).includes(raw)) {
      return raw as SectionKey;
    }
  } catch {
    // ignore URL parsing errors
  }
  return 'markets';
}

function readUrlRefCode(): string {
  try {
    const raw = new URLSearchParams(window.location.search).get('ref') || '';
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (cleaned.length >= 3 && cleaned.length <= 32) {
      return cleaned;
    }
  } catch {
    // ignore URL parsing errors
  }
  return '';
}

function DashboardShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [section, setSection] = useState<SectionKey>(() => readInitialSection());
  const [terminalAssetId, setTerminalAssetId] = useState('btc');
  const [terminalSide, setTerminalSide] = useState<'buy' | 'sell'>('buy');
  const [modalAssetId, setModalAssetId] = useState<string | null>(null);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  const [holdings, setHoldings] = useState<PortfolioHolding[]>([]);
  const [trades, setTrades] = useState<TradeOrder[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [miningRigs, setMiningRigs] = useState<MiningRig[]>([]);
  const [partnerLinks, setPartnerLinks] = useState<PartnerLink[]>([]);
  const [adCredits, setAdCredits] = useState<AdCredit[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [exchangeStatus, setExchangeStatus] = useState<ExchangeStatusPayload | null>(null);

  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminPayments, setAdminPayments] = useState<SubscriptionPayment[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [colocatedMiners, setColocatedMiners] = useState<ColocatedMiner[]>([]);
  const [hashpowerOrders, setHashpowerOrders] = useState<HashpowerOrder[]>([]);
  const [adminHashpowerOrders, setAdminHashpowerOrders] = useState<HashpowerOrder[]>([]);

  const pendingRefCode = useMemo(() => readUrlRefCode(), []);
  const { data: market, refresh: refreshMarket } = useMarketData();

  const assets = useMemo<MarketAssetView[]>(() => {
    return ASSET_CATALOG.map((meta) => {
      if (meta.category === 'crypto') {
        const q = market?.crypto?.[meta.id];
        return {
          id: meta.id,
          symbol: meta.symbol,
          shortTicker: meta.shortTicker,
          name: meta.name,
          category: 'crypto',
          price: q?.usd ?? 0,
          change: q?.change_24h ?? 0,
          high24h: q?.high_24h ?? 0,
          low24h: q?.low_24h ?? 0,
          volume24h: q?.volume_24h ?? 0,
          sparkline: q?.sparkline ?? [],
          accentColor: meta.accentColor,
        };
      }
      const q = market?.forex?.[meta.id];
      return {
        id: meta.id,
        symbol: meta.symbol,
        shortTicker: meta.shortTicker,
        name: meta.name,
        category: 'forex',
        price: q?.rate ?? 0,
        change: q?.change_24h ?? 0,
        high24h: q?.high_24h ?? 0,
        low24h: q?.low_24h ?? 0,
        volume24h: 0,
        sparkline: q?.sparkline ?? [],
        accentColor: meta.accentColor,
      };
    });
  }, [market]);

  const modalAsset = useMemo(
    () => (modalAssetId ? assets.find((a) => a.id === modalAssetId) ?? null : null),
    [assets, modalAssetId]
  );

  // Probe Firestore connectivity once at startup
  useEffect(() => {
    testConnection();
  }, []);

  // Auth listener & admin claim verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setProfile(null);
        setAuthReady(true);
        return;
      }

      let adminFlag = nextUser.emailVerified && nextUser.email === ADMIN_EMAIL;
      if (!adminFlag && nextUser.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          adminFlag = adminSnap.exists();
        } catch {
          adminFlag = false;
        }
      }
      setIsAdmin(adminFlag);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Bootstrap or subscribe to current user's profile
  useEffect(() => {
    if (!user || !user.email) return;
    const uid = user.uid;
    const userEmail = user.email;
    const initialDisplayName = (user.displayName || userEmail.split('@')[0] || 'Trader').slice(0, 100);
    const userRef = doc(db, 'users', uid);

    let cancelled = false;
    setProfileLoading(true);

    async function ensureProfile() {
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists() && !cancelled) {
          const ownCode = generateReferralCode(uid);
          const refBy = pendingRefCode && pendingRefCode !== ownCode ? pendingRefCode : '';
          await setDoc(userRef, {
            uid,
            email: userEmail,
            displayName: initialDisplayName,
            referralCode: ownCode,
            referredByCode: refBy,
            preferredPayoutMethod: 'paypal',
            paypalEmail: userEmail,
            cryptoWalletAddress: '',
            bankDetails: '',
            paperCashBalance: 100000,
            watchlist: [],
            subscriptionStatus: 'trial',
            subscriptionTier: 'basic',
            billingCycle: 'monthly',
            trialEndDate: new Date(Date.now() + 72 * 3600_000).toISOString(),
            streakMonths: 1,
            adRevenueBalanceUsd: 0,
            adImpressionsCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          if (refBy) {
            const refDocRef = doc(db, 'referrals', uid);
            const existingRef = await getDoc(refDocRef);
            if (!existingRef.exists()) {
              await setDoc(refDocRef, {
                referrerCode: refBy,
                referredUserId: uid,
                referredEmail: userEmail,
                status: 'pending',
                commissionUsd: 0,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        }
      }
    }

    ensureProfile().then(() => {
      if (!cancelled) setProfileLoading(false);
    });

    const unsubProfile = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
        setProfileLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    return () => {
      cancelled = true;
      unsubProfile();
    };
  }, [user, pendingRefCode]);

  // Subscribe to user subcollections & user-scoped queries
  useEffect(() => {
    if (!user) {
      setHoldings([]);
      setTrades([]);
      setAlerts([]);
      setMiningRigs([]);
      setPartnerLinks([]);
      setAdCredits([]);
      setWithdrawals([]);
      setPayments([]);
      setColocatedMiners([]);
      setHashpowerOrders([]);
      return;
    }

    const uid = user.uid;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'holdings'), limit(50)),
        (snap) =>
          setHoldings(snap.docs.map((d) => ({ ...(d.data() as Omit<PortfolioHolding, 'id'>), id: d.id }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/holdings`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'trades'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) =>
          setTrades(snap.docs.map((d) => ({ ...(d.data() as Omit<TradeOrder, 'id'>), id: d.id }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/trades`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'alerts'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) =>
          setAlerts(snap.docs.map((d) => ({ ...(d.data() as Omit<PriceAlert, 'id'>), id: d.id }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/alerts`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'miningRigs'), orderBy('startedAt', 'desc'), limit(30)),
        (snap) =>
          setMiningRigs(snap.docs.map((d) => ({ ...(d.data() as Omit<MiningRig, 'id'>), id: d.id }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/miningRigs`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'partnerLinks'), limit(20)),
        (snap) =>
          setPartnerLinks(snap.docs.map((d) => ({ ...(d.data() as Omit<PartnerLink, 'id'>), id: d.id }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/partnerLinks`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'adCredits'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) =>
          setAdCredits(snap.docs.map((d) => ({ ...(d.data() as Omit<AdCredit, 'id'>), id: d.id }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/adCredits`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'withdrawalRequests'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(50)
        ),
        (snap) =>
          setWithdrawals(
            snap.docs.map((d) => ({ ...(d.data() as Omit<WithdrawalRequest, 'id'>), id: d.id }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawalRequests')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'subscriptionPayments'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(50)
        ),
        (snap) =>
          setPayments(
            snap.docs.map((d) => ({ ...(d.data() as Omit<SubscriptionPayment, 'id'>), id: d.id }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'subscriptionPayments')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'colocatedMiners'), limit(50)),
        (snap) =>
          setColocatedMiners(
            snap.docs.map((d) => ({ ...(d.data() as Omit<ColocatedMiner, 'id'>), id: d.id }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'colocatedMiners')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'hashpowerOrders'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(50)
        ),
        (snap) =>
          setHashpowerOrders(
            snap.docs.map((d) => ({ ...(d.data() as Omit<HashpowerOrder, 'id'>), id: d.id }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'hashpowerOrders')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user]);

  // Subscribe to user's referrals once profile referralCode is available
  useEffect(() => {
    if (!user || !profile?.referralCode) {
      setReferrals([]);
      return;
    }
    const unsub = onSnapshot(
      query(
        collection(db, 'referrals'),
        where('referrerCode', '==', profile.referralCode),
        limit(50)
      ),
      (snap) =>
        setReferrals(snap.docs.map((d) => ({ ...(d.data() as Omit<ReferralRecord, 'id'>), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'referrals')
    );
    return () => unsub();
  }, [user, profile?.referralCode]);

  // Admin Console listeners (only when verified admin)
  useEffect(() => {
    if (!user || !isAdmin) {
      setAdminUsers([]);
      setAdminPayments([]);
      setAdminWithdrawals([]);
      setAdminHashpowerOrders([]);
      return;
    }

    const unsubs: Array<() => void> = [];
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), limit(100)),
        (snap) => setAdminUsers(snap.docs.map((d) => d.data() as UserProfile)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'subscriptionPayments'), orderBy('createdAt', 'desc'), limit(100)),
        (snap) =>
          setAdminPayments(
            snap.docs.map((d) => ({ ...(d.data() as Omit<SubscriptionPayment, 'id'>), id: d.id }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'subscriptionPayments')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'withdrawalRequests'), orderBy('createdAt', 'desc'), limit(100)),
        (snap) =>
          setAdminWithdrawals(
            snap.docs.map((d) => ({ ...(d.data() as Omit<WithdrawalRequest, 'id'>), id: d.id }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawalRequests')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'hashpowerOrders'), orderBy('createdAt', 'desc'), limit(100)),
        (snap) =>
          setAdminHashpowerOrders(
            snap.docs.map((d) => ({ ...(d.data() as Omit<HashpowerOrder, 'id'>), id: d.id }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'hashpowerOrders')
      )
    );

    return () => unsubs.forEach((fn) => fn());
  }, [user, isAdmin]);

  // Evaluate price alerts against live quotes
  const triggeringAlertsRef = useRef(new Set<string>());
  useEffect(() => {
    if (!user || alerts.length === 0 || assets.length === 0) return;
    for (const al of alerts) {
      if (al.triggered || triggeringAlertsRef.current.has(al.id)) continue;
      const asset = assets.find((a) => a.id === al.assetId);
      if (!asset || asset.price <= 0) continue;
      const hit =
        (al.direction === 'above' && asset.price >= al.targetPrice) ||
        (al.direction === 'below' && asset.price <= al.targetPrice);
      if (hit) {
        triggeringAlertsRef.current.add(al.id);
        updateDoc(doc(db, 'users', user.uid, 'alerts', al.id), {
          triggered: true,
          updatedAt: serverTimestamp(),
        })
          .then(() => {
            setAlertBanner(
              `Alert triggered: ${al.assetSymbol} crossed ${al.direction} $${formatMoney(al.targetPrice, 4)} (now $${formatMoney(asset.price, 4)})`
            );
          })
          .catch((err) => handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/alerts/${al.id}`));
      }
    }
  }, [user, alerts, assets]);

  // Helper to upsert or reduce a portfolio holding in Firestore
  const applyHoldingDelta = useCallback(
    async (
      uid: string,
      asset: MarketAssetView,
      side: 'buy' | 'sell',
      qty: number,
      fillPrice: number,
      currentHoldings: PortfolioHolding[]
    ) => {
      const existing = currentHoldings.find((h) => h.assetId === asset.id);
      const holdingRef = doc(db, 'users', uid, 'holdings', asset.id);

      if (side === 'buy') {
        if (existing) {
          const newQty = Number((existing.quantity + qty).toFixed(8));
          const newAvg =
            (existing.quantity * existing.avgBuyPrice + qty * fillPrice) / newQty;
          await updateDoc(holdingRef, {
            quantity: newQty,
            avgBuyPrice: Number(newAvg.toFixed(8)),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(holdingRef, {
            userId: uid,
            assetId: asset.id,
            assetSymbol: asset.symbol,
            assetCategory: asset.category,
            quantity: Number(qty.toFixed(8)),
            avgBuyPrice: Number(fillPrice.toFixed(8)),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (existing) {
        const remaining = Number((existing.quantity - qty).toFixed(8));
        if (remaining <= 1e-8) {
          await deleteDoc(holdingRef);
        } else {
          await updateDoc(holdingRef, {
            quantity: remaining,
            avgBuyPrice: existing.avgBuyPrice,
            updatedAt: serverTimestamp(),
          });
        }
      }
    },
    []
  );

  // Auto-execute open limit orders when live price crosses limit price
  const fillingOrdersRef = useRef(new Set<string>());
  useEffect(() => {
    if (!user || !profile || assets.length === 0) return;
    const openOrders = trades.filter((t) => t.status === 'open');
    if (openOrders.length === 0) return;

    for (const ord of openOrders) {
      if (fillingOrdersRef.current.has(ord.id)) continue;
      const asset = assets.find((a) => a.id === ord.assetId);
      if (!asset || asset.price <= 0) continue;

      const shouldFill =
        (ord.side === 'buy' && asset.price <= ord.price) ||
        (ord.side === 'sell' && asset.price >= ord.price);
      if (!shouldFill) continue;

      fillingOrdersRef.current.add(ord.id);
      const fillPrice = asset.price;
      const fillTotal = Number((ord.quantity * fillPrice).toFixed(4));

      (async () => {
        try {
          if (ord.side === 'buy') {
            // Cash for ord.totalValue was reserved at placement; refund improvement if fillPrice < ord.price
            const refund = Math.max(0, ord.totalValue - fillTotal);
            if (refund > 0) {
              await updateDoc(doc(db, 'users', user.uid), {
                paperCashBalance: Number((profile.paperCashBalance + refund).toFixed(2)),
                updatedAt: serverTimestamp(),
              });
            }
            await applyHoldingDelta(user.uid, asset, 'buy', ord.quantity, fillPrice, holdings);
          } else {
            const held = holdings.find((h) => h.assetId === ord.assetId);
            if (!held || held.quantity < ord.quantity) {
              await updateDoc(doc(db, 'users', user.uid, 'trades', ord.id), {
                status: 'canceled',
                price: ord.price,
                totalValue: ord.totalValue,
                updatedAt: serverTimestamp(),
              });
              return;
            }
            await applyHoldingDelta(user.uid, asset, 'sell', ord.quantity, fillPrice, holdings);
            await updateDoc(doc(db, 'users', user.uid), {
              paperCashBalance: Number((profile.paperCashBalance + fillTotal).toFixed(2)),
              updatedAt: serverTimestamp(),
            });
          }

          await updateDoc(doc(db, 'users', user.uid, 'trades', ord.id), {
            status: 'filled',
            price: fillPrice,
            totalValue: fillTotal,
            updatedAt: serverTimestamp(),
          });
          setAlertBanner(
            `Limit ${ord.side.toUpperCase()} filled: ${ord.quantity} ${ord.assetSymbol} @ $${formatMoney(fillPrice, 4)}`
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/trades/${ord.id}`);
        }
      })();
    }
  }, [user, profile, trades, assets, holdings, applyHoldingDelta]);

  // Fetch live Kraken exchange status for authenticated user
  const refreshExchangeStatus = useCallback(async () => {
    if (!user) {
      setExchangeStatus(null);
      return;
    }
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/exchange/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setExchangeStatus((await res.json()) as ExchangeStatusPayload);
      }
    } catch {
      // ignore exchange poll errors
    }
  }, [user]);

  useEffect(() => {
    refreshExchangeStatus();
  }, [refreshExchangeStatus]);

  // --- Handlers ---
  async function handleToggleWatch(assetId: string) {
    if (!user || !profile) return;
    const exists = profile.watchlist.includes(assetId);
    const next = exists
      ? profile.watchlist.filter((id) => id !== assetId)
      : [...profile.watchlist, assetId].slice(0, 30);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        watchlist: next,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  }

  async function handleAddPosition(asset: MarketAssetView, quantity: number, avgPrice: number) {
    if (!user) return;
    try {
      const existing = holdings.find((h) => h.assetId === asset.id);
      const holdingRef = doc(db, 'users', user.uid, 'holdings', asset.id);
      if (existing) {
        const nextQty = Number((existing.quantity + quantity).toFixed(8));
        const nextAvg = (existing.quantity * existing.avgBuyPrice + quantity * avgPrice) / nextQty;
        await updateDoc(holdingRef, {
          quantity: nextQty,
          avgBuyPrice: Number(nextAvg.toFixed(8)),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(holdingRef, {
          userId: user.uid,
          assetId: asset.id,
          assetSymbol: asset.symbol,
          assetCategory: asset.category,
          quantity: Number(quantity.toFixed(8)),
          avgBuyPrice: Number(avgPrice.toFixed(8)),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/holdings/${asset.id}`);
    }
  }

  async function handleDeleteHolding(assetId: string) {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'holdings', assetId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/holdings/${assetId}`);
    }
  }

  async function handleCreateAlert(
    asset: MarketAssetView,
    targetPrice: number,
    direction: 'above' | 'below'
  ) {
    if (!user) return;
    try {
      await addDoc(collection(db, 'users', user.uid, 'alerts'), {
        userId: user.uid,
        assetId: asset.id,
        assetSymbol: asset.symbol,
        targetPrice,
        direction,
        triggered: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/alerts`);
    }
  }

  async function handleDeleteAlert(alertId: string) {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'alerts', alertId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/alerts/${alertId}`);
    }
  }

  async function handleExecuteOrder(params: {
    asset: MarketAssetView;
    side: 'buy' | 'sell';
    orderType: 'market' | 'limit';
    quantity: number;
    limitPrice?: number;
    executionMode: 'live' | 'desk';
  }): Promise<string> {
    if (!user || !profile) throw new Error('User profile is still loading.');
    const { asset, side, orderType, quantity, limitPrice, executionMode } = params;

    if (executionMode === 'live') {
      const token = await user.getIdToken();
      const res = await fetch('/api/exchange/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          assetId: asset.id,
          side,
          orderType,
          quantity,
          limitPrice,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; txid?: string[]; description?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Kraken Live order failed.');
      }
      await refreshExchangeStatus();
      return `Kraken Live: ${json.description || side.toUpperCase()} (${json.txid?.[0] ?? 'submitted'})`;
    }

    const price = orderType === 'limit' && limitPrice ? limitPrice : asset.price;
    if (!price || price <= 0) throw new Error('Live quote unavailable for this pair.');
    const totalValue = Number((quantity * price).toFixed(4));

    if (side === 'buy') {
      if (totalValue > profile.paperCashBalance) {
        throw new Error('Insufficient desk cash balance for this order.');
      }

      if (orderType === 'market') {
        const nextCash = Number((profile.paperCashBalance - totalValue).toFixed(2));
        await updateDoc(doc(db, 'users', user.uid), {
          paperCashBalance: nextCash,
          updatedAt: serverTimestamp(),
        });
        await applyHoldingDelta(user.uid, asset, 'buy', quantity, price, holdings);
        await addDoc(collection(db, 'users', user.uid, 'trades'), {
          userId: user.uid,
          assetId: asset.id,
          assetSymbol: asset.symbol,
          assetCategory: asset.category,
          side: 'buy',
          orderType: 'market',
          quantity,
          price,
          totalValue,
          status: 'filled',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return `Bought ${quantity} ${asset.shortTicker} @ $${formatMoney(price, 4)}.`;
      } else {
        const nextCash = Number((profile.paperCashBalance - totalValue).toFixed(2));
        await updateDoc(doc(db, 'users', user.uid), {
          paperCashBalance: nextCash,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, 'users', user.uid, 'trades'), {
          userId: user.uid,
          assetId: asset.id,
          assetSymbol: asset.symbol,
          assetCategory: asset.category,
          side: 'buy',
          orderType: 'limit',
          quantity,
          price,
          totalValue,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return `Limit Buy placed for ${quantity} ${asset.shortTicker} @ $${formatMoney(price, 4)}.`;
      }
    } else {
      const held = holdings.find((h) => h.assetId === asset.id);
      const openSellQty = trades
        .filter((t) => t.status === 'open' && t.assetId === asset.id && t.side === 'sell')
        .reduce((sum, t) => sum + t.quantity, 0);
      const availableToSell = (held?.quantity ?? 0) - openSellQty;

      if (quantity > availableToSell + 1e-8) {
        throw new Error(`Insufficient ${asset.shortTicker} balance available to sell.`);
      }

      if (orderType === 'market') {
        const nextCash = Number((profile.paperCashBalance + totalValue).toFixed(2));
        await applyHoldingDelta(user.uid, asset, 'sell', quantity, price, holdings);
        await updateDoc(doc(db, 'users', user.uid), {
          paperCashBalance: nextCash,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, 'users', user.uid, 'trades'), {
          userId: user.uid,
          assetId: asset.id,
          assetSymbol: asset.symbol,
          assetCategory: asset.category,
          side: 'sell',
          orderType: 'market',
          quantity,
          price,
          totalValue,
          status: 'filled',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return `Sold ${quantity} ${asset.shortTicker} @ $${formatMoney(price, 4)}.`;
      } else {
        await addDoc(collection(db, 'users', user.uid, 'trades'), {
          userId: user.uid,
          assetId: asset.id,
          assetSymbol: asset.symbol,
          assetCategory: asset.category,
          side: 'sell',
          orderType: 'limit',
          quantity,
          price,
          totalValue,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return `Limit Sell placed for ${quantity} ${asset.shortTicker} @ $${formatMoney(price, 4)}.`;
      }
    }
  }

  async function handleCancelOrder(orderId: string) {
    if (!user || !profile) return;
    const ord = trades.find((t) => t.id === orderId && t.status === 'open');
    if (!ord) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'trades', orderId), {
        status: 'canceled',
        price: ord.price,
        totalValue: ord.totalValue,
        updatedAt: serverTimestamp(),
      });
      if (ord.side === 'buy') {
        await updateDoc(doc(db, 'users', user.uid), {
          paperCashBalance: Number((profile.paperCashBalance + ord.totalValue).toFixed(2)),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/trades/${orderId}`);
    }
  }

  async function handleCancelLiveOrder(txid: string) {
    if (!user) return;
    const token = await user.getIdToken();
    const res = await fetch('/api/exchange/cancel', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ txid }),
    });
    if (res.ok) {
      await refreshExchangeStatus();
    }
  }

  async function handleResetBalance() {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        paperCashBalance: 100000,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  }

  async function handleCreateRig(params: {
    rigName: string;
    coin: MiningCoin;
    mode: 'solo' | 'pool';
    poolId: string;
    hashrateTh: number;
    powerWatts: number;
  }) {
    if (!user) return;
    try {
      await addDoc(collection(db, 'users', user.uid, 'miningRigs'), {
        userId: user.uid,
        rigName: params.rigName.slice(0, 64),
        coin: params.coin,
        mode: params.mode,
        poolId: params.poolId,
        hashrateTh: Math.max(1, params.hashrateTh),
        powerWatts: Math.max(0, params.powerWatts),
        status: 'active',
        totalRewardsUsd: 0,
        blocksFound: 0,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/miningRigs`);
    }
  }

  async function handleToggleRig(rig: MiningRig) {
    if (!user) return;
    const nextStatus = rig.status === 'active' ? 'stopped' : 'active';
    try {
      await updateDoc(doc(db, 'users', user.uid, 'miningRigs', rig.id), {
        status: nextStatus,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/miningRigs/${rig.id}`);
    }
  }

  async function handleDeleteRig(rigId: string) {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'miningRigs', rigId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/miningRigs/${rigId}`);
    }
  }

  async function handleClaimAdImpression() {
    if (!user || !profile) return;
    try {
      await addDoc(collection(db, 'users', user.uid, 'adCredits'), {
        userId: user.uid,
        adUnit: 'Google AdSense Unit (50/50)',
        revenueCents: 5,
        userShareCents: 2.5,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid), {
        adRevenueBalanceUsd: Number((profile.adRevenueBalanceUsd + 0.025).toFixed(4)),
        adImpressionsCount: profile.adImpressionsCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/adCredits`);
    }
  }

  async function handleSubmitWithdrawal(params: {
    amount: number;
    payoutMethod: PayoutMethod;
    destination: string;
  }) {
    if (!user || !profile || !user.email) return;
    const { amount, payoutMethod } = params;
    const destination = params.destination.trim().slice(0, 254);
    if (destination.length < 3) {
      throw new Error('Enter a valid payout destination before submitting.');
    }
    if (!Number.isFinite(amount) || amount < 1 || amount > profile.adRevenueBalanceUsd) {
      throw new Error('Requested amount exceeds available balance.');
    }
    try {
      await addDoc(collection(db, 'withdrawalRequests'), {
        userId: user.uid,
        email: user.email,
        amount,
        payoutMethod,
        destination,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid), {
        adRevenueBalanceUsd: Number(Math.max(0, profile.adRevenueBalanceUsd - amount).toFixed(4)),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'withdrawalRequests');
    }
  }

  async function handleCreatorWithdrawal(params: {
    amount: number;
    payoutMethod: PayoutMethod;
    destination: string;
    maxAvailable: number;
  }) {
    if (!user || !user.email) return;
    if (user.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      throw new Error('Unauthorized: Creator withdrawals are strictly locked to the administrator account.');
    }
    const { amount, payoutMethod, maxAvailable } = params;
    const destination = params.destination.trim().slice(0, 254);
    if (destination.length < 3) {
      throw new Error('Enter a valid payout destination before submitting.');
    }
    if (!Number.isFinite(amount) || amount < 1 || amount > maxAvailable) {
      throw new Error('Requested amount exceeds withdrawable creator balance.');
    }

    try {
      await addDoc(collection(db, 'withdrawalRequests'), {
        userId: user.uid,
        email: user.email,
        amount,
        payoutMethod,
        destination,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (profile && profile.adRevenueBalanceUsd > 0) {
        const deductFromProfile = Math.min(profile.adRevenueBalanceUsd, amount);
        await updateDoc(doc(db, 'users', user.uid), {
          adRevenueBalanceUsd: Number(Math.max(0, profile.adRevenueBalanceUsd - deductFromProfile).toFixed(4)),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'withdrawalRequests');
    }
  }

  async function handleSavePayout(params: {
    preferredPayoutMethod: PayoutMethod;
    paypalEmail: string;
    cryptoWalletAddress: string;
    bankDetails: string;
  }) {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        preferredPayoutMethod: params.preferredPayoutMethod,
        paypalEmail: params.paypalEmail.trim().slice(0, 254),
        cryptoWalletAddress: params.cryptoWalletAddress.trim().slice(0, 128),
        bankDetails: params.bankDetails.trim().slice(0, 254),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  }

  async function handleLinkPartner(partnerId: string, partnerName: string, accountId: string) {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'partnerLinks', partnerId), {
        userId: user.uid,
        partnerId,
        partnerName,
        accountId,
        verificationStatus: 'pending',
        totalBonusPaidOut: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/partnerLinks/${partnerId}`);
    }
  }

  async function handleSubmitPayment(params: {
    tier: SubscriptionTier;
    billingCycle: BillingCycle;
    paymentMethod: PaymentMethod;
    amountUsd: number;
    txHash: string;
  }) {
    if (!user || !user.email) return;
    const referenceCode = `STV8-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    try {
      await addDoc(collection(db, 'subscriptionPayments'), {
        userId: user.uid,
        email: user.email,
        tier: params.tier,
        billingCycle: params.billingCycle,
        paymentMethod: params.paymentMethod,
        amountUsd: params.amountUsd,
        referenceCode,
        txHash: params.txHash,
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'subscriptionPayments');
    }
  }

  async function handleAdminConfirmPayment(payment: SubscriptionPayment) {
    try {
      await updateDoc(doc(db, 'subscriptionPayments', payment.id), {
        status: 'confirmed',
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', payment.userId), {
        subscriptionStatus: 'active',
        subscriptionTier: payment.tier,
        billingCycle: payment.billingCycle,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptionPayments/${payment.id}`);
    }
  }

  async function handleAdminCancelPayment(paymentId: string) {
    try {
      await updateDoc(doc(db, 'subscriptionPayments', paymentId), {
        status: 'canceled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptionPayments/${paymentId}`);
    }
  }

  async function handleAdminUpdateWithdrawal(
    withdrawalId: string,
    status: 'completed' | 'rejected'
  ) {
    try {
      await updateDoc(doc(db, 'withdrawalRequests', withdrawalId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `withdrawalRequests/${withdrawalId}`);
    }
  }

  async function handleLeaseColocatedHashpower(params: {
    miner: ColocatedMiner;
    mode: 'pool' | 'solo';
    walletAddress: string;
    hashrate: number;
    hashrateUnit: string;
    durationHours: number;
    totalUsd: number;
    paymentMethod: HashpowerOrderPaymentMethod;
    txHash: string;
  }) {
    if (!user || !profile || !user.email) {
      throw new Error('Sign in with a verified account to lease colocated hashpower.');
    }
    const available = Math.max(0, params.miner.totalHashrate - params.miner.allocatedHashrate);
    if (params.hashrate <= 0 || params.hashrate > available) {
      throw new Error(`Requested hashrate exceeds available fleet capacity (${available} ${params.hashrateUnit}).`);
    }
    if (params.paymentMethod === 'earnings_balance' && params.totalUsd > profile.adRevenueBalanceUsd) {
      throw new Error('Insufficient Earnings balance for this lease.');
    }

    const cleanTx = params.txHash.trim().slice(0, 160);
    const initialStatus =
      params.paymentMethod === 'earnings_balance' || cleanTx.length > 0
        ? 'submitted'
        : 'pending_payment';

    try {
      await addDoc(collection(db, 'hashpowerOrders'), {
        userId: user.uid,
        email: user.email,
        source: 'colocated_fleet',
        minerId: params.miner.id,
        minerName: params.miner.name.slice(0, 80),
        coin: params.miner.coin,
        mode: params.mode,
        walletAddress: params.walletAddress.trim().slice(0, 160),
        hashrate: params.hashrate,
        hashrateUnit: params.hashrateUnit.slice(0, 16),
        durationHours: params.durationHours,
        totalUsd: Number(params.totalUsd.toFixed(2)),
        paymentMethod: params.paymentMethod,
        txHash: params.paymentMethod === 'earnings_balance' ? 'EARNINGS_BALANCE' : cleanTx,
        externalOrderId: '',
        status: initialStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (params.paymentMethod === 'earnings_balance') {
        await updateDoc(doc(db, 'users', user.uid), {
          adRevenueBalanceUsd: Number(Math.max(0, profile.adRevenueBalanceUsd - params.totalUsd).toFixed(4)),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'hashpowerOrders');
    }
  }

  async function handleSubmitMarketplaceOrder(params: {
    provider: 'nicehash' | 'mrr';
    coin: MiningCoin;
    mode: 'pool' | 'solo';
    walletAddress: string;
    hashrate: number;
    hashrateUnit: string;
    durationHours: number;
    estimatedTotalUsd: number;
    poolId: string;
    powerWatts: number;
  }): Promise<{ externalOrderId: string; stratumHost: string; stratumPort: number }> {
    if (!user || !user.email) {
      throw new Error('Verified account sign-in is required.');
    }
    const token = await user.getIdToken();
    const res = await fetch('/api/mining/marketplace/order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        provider: params.provider,
        coin: params.coin,
        mode: params.mode,
        walletAddress: params.walletAddress,
        hashrate: params.hashrate,
        durationHours: params.durationHours,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      externalOrderId?: string;
      stratumHost?: string;
      stratumPort?: number;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.externalOrderId) {
      throw new Error(data.error || 'Marketplace hashpower order failed.');
    }

    const shortWallet = `${params.walletAddress.slice(0, 6)}...${params.walletAddress.slice(-4)}`;
    try {
      await addDoc(collection(db, 'hashpowerOrders'), {
        userId: user.uid,
        email: user.email,
        source: params.provider === 'mrr' ? 'marketplace_mrr' : 'marketplace_nicehash',
        minerId: '',
        minerName: params.provider === 'mrr' ? 'Mining Rig Rentals' : 'NiceHash Cloud Market',
        coin: params.coin,
        mode: params.mode,
        walletAddress: params.walletAddress.trim().slice(0, 160),
        hashrate: params.hashrate,
        hashrateUnit: params.hashrateUnit.slice(0, 16),
        durationHours: params.durationHours,
        totalUsd: Number(params.estimatedTotalUsd.toFixed(2)),
        paymentMethod: 'exchange_api',
        txHash: '',
        externalOrderId: String(data.externalOrderId).slice(0, 128),
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await handleCreateRig({
        rigName: `${params.provider === 'mrr' ? 'MRR' : 'NiceHash'} ${params.coin} (${shortWallet})`,
        coin: params.coin,
        mode: params.mode,
        poolId: params.poolId,
        hashrateTh: params.hashrate,
        powerWatts: params.powerWatts,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'hashpowerOrders');
    }

    return {
      externalOrderId: data.externalOrderId,
      stratumHost: data.stratumHost || '',
      stratumPort: data.stratumPort || 3333,
    };
  }

  async function handleSubmitOrderTxHash(orderId: string, txHash: string) {
    if (!user) return;
    const clean = txHash.trim().slice(0, 160);
    if (!clean) return;
    try {
      await updateDoc(doc(db, 'hashpowerOrders', orderId), {
        txHash: clean,
        status: 'submitted',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hashpowerOrders/${orderId}`);
    }
  }

  async function handleCancelHashpowerOrder(orderId: string) {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'hashpowerOrders', orderId), {
        status: 'canceled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hashpowerOrders/${orderId}`);
    }
  }

  async function handleAdminCreateMiner(params: {
    name: string;
    facility: string;
    coin: MiningCoin;
    algo: string;
    totalHashrate: number;
    powerWatts: number;
    priceUsdPerUnitDay: number;
    stratumHost: string;
    stratumPort: number;
  }) {
    try {
      await addDoc(collection(db, 'colocatedMiners'), {
        name: params.name.trim().slice(0, 64),
        facility: params.facility.trim().slice(0, 64),
        coin: params.coin,
        algo: params.algo.trim().slice(0, 32),
        totalHashrate: Math.max(1, params.totalHashrate),
        allocatedHashrate: 0,
        powerWatts: Math.max(0, params.powerWatts),
        priceUsdPerUnitDay: Math.max(0.0001, params.priceUsdPerUnitDay),
        stratumHost: params.stratumHost.trim().slice(0, 128),
        stratumPort: Math.min(65535, Math.max(1, Math.round(params.stratumPort))),
        status: 'online',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'colocatedMiners');
    }
  }

  async function handleAdminSeedStarterFleet() {
    const starterFleet: Array<Omit<ColocatedMiner, 'id' | 'createdAt' | 'updatedAt' | 'allocatedHashrate' | 'status'>> = [
      {
        name: 'Austin Pod A1 · Antminer S21 Pro',
        facility: 'Austin Colo Facility',
        coin: 'BTC',
        algo: 'SHA-256',
        totalHashrate: 234,
        powerWatts: 3510,
        priceUsdPerUnitDay: 0.065,
        stratumHost: 'mine.ocean.xyz',
        stratumPort: 3334,
      },
      {
        name: 'Austin Pod B2 · Jasminer X16-Q',
        facility: 'Austin Colo Facility',
        coin: 'ETC',
        algo: 'Etchash',
        totalHashrate: 1950,
        powerWatts: 620,
        priceUsdPerUnitDay: 0.012,
        stratumHost: 'etc.2miners.com',
        stratumPort: 1010,
      },
      {
        name: 'Frankfurt Rack C1 · IceRiver KS5L',
        facility: 'Frankfurt Tier-3 Colo',
        coin: 'KAS',
        algo: 'kHeavyHash',
        totalHashrate: 12000,
        powerWatts: 3400,
        priceUsdPerUnitDay: 0.008,
        stratumHost: 'kas.2miners.com',
        stratumPort: 2020,
      },
      {
        name: 'Frankfurt Rack D4 · EPYC RandomX Node',
        facility: 'Frankfurt Tier-3 Colo',
        coin: 'XMR',
        algo: 'RandomX',
        totalHashrate: 120000,
        powerWatts: 480,
        priceUsdPerUnitDay: 0.00015,
        stratumHost: 'gulf.moneroocean.stream',
        stratumPort: 10128,
      },
    ];

    try {
      for (const unit of starterFleet) {
        await addDoc(collection(db, 'colocatedMiners'), {
          ...unit,
          allocatedHashrate: 0,
          status: 'online',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'colocatedMiners');
    }
  }

  async function handleAdminUpdateMinerStatus(
    minerId: string,
    status: 'online' | 'maintenance' | 'offline'
  ) {
    try {
      await updateDoc(doc(db, 'colocatedMiners', minerId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `colocatedMiners/${minerId}`);
    }
  }

  async function handleAdminDeleteMiner(minerId: string) {
    try {
      await deleteDoc(doc(db, 'colocatedMiners', minerId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `colocatedMiners/${minerId}`);
    }
  }

  async function handleAdminUpdateHashpowerOrder(
    order: HashpowerOrder,
    nextStatus: 'active' | 'completed' | 'canceled'
  ) {
    try {
      await updateDoc(doc(db, 'hashpowerOrders', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      if (order.source === 'colocated_fleet' && order.minerId) {
        const miner = colocatedMiners.find((m) => m.id === order.minerId);
        if (miner) {
          let nextAllocated = miner.allocatedHashrate;
          if (nextStatus === 'active' && order.status !== 'active') {
            nextAllocated = Math.min(miner.totalHashrate, miner.allocatedHashrate + order.hashrate);
          } else if (
            (nextStatus === 'completed' || nextStatus === 'canceled') &&
            order.status === 'active'
          ) {
            nextAllocated = Math.max(0, miner.allocatedHashrate - order.hashrate);
          }
          if (nextAllocated !== miner.allocatedHashrate) {
            await updateDoc(doc(db, 'colocatedMiners', miner.id), {
              allocatedHashrate: nextAllocated,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hashpowerOrders/${order.id}`);
    }
  }

  function handleOpenSignalTerminal(signal: TechnicalSignal) {
    setTerminalAssetId(signal.assetId);
    setTerminalSide(signal.side === 'BUY' ? 'buy' : 'sell');
    setSection('terminal');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-300 flex items-center justify-center gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
        Loading Smart Trackerv8...
      </div>
    );
  }

  if (!user) {
    return <AuthGate referralCode={pendingRefCode || null} market={market} />;
  }

  if (profileLoading && !profile) {
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-300 flex items-center justify-center gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
        Initializing workspace...
      </div>
    );
  }

  const activeProfile: UserProfile = profile ?? {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || 'Trader',
    referralCode: generateReferralCode(user.uid),
    referredByCode: pendingRefCode,
    preferredPayoutMethod: 'paypal',
    paypalEmail: user.email || '',
    cryptoWalletAddress: '',
    bankDetails: '',
    paperCashBalance: 100000,
    watchlist: [],
    subscriptionStatus: 'trial',
    subscriptionTier: 'basic',
    billingCycle: 'monthly',
    trialEndDate: new Date(Date.now() + 72 * 3600_000).toISOString(),
    streakMonths: 1,
    adRevenueBalanceUsd: 0,
    adImpressionsCount: 0,
  };

  const navItems: Array<{ key: SectionKey; label: string; icon: typeof Activity }> = [
    { key: 'markets', label: 'Markets', icon: Activity },
    { key: 'signals', label: 'Signals', icon: TrendingUp },
    { key: 'terminal', label: 'Terminal', icon: TerminalIcon },
    { key: 'portfolio', label: 'Portfolio', icon: PieChart },
    { key: 'mining', label: 'Mining', icon: Pickaxe },
    { key: 'earnings', label: 'Earnings', icon: DollarSign },
    { key: 'partners', label: 'Partners', icon: Handshake },
    { key: 'terms', label: 'Terms', icon: FileText },
    ...(isAdmin ? [{ key: 'admin' as const, label: 'Creator', icon: Crown }] : []),
  ];

  const currentNav = navItems.find((item) => item.key === section) ?? navItems[0];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-slate-800/80 bg-[#0b101b] z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 via-teal-500 to-blue-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 text-slate-950" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-slate-100 truncate">
              Smart Trackerv8
            </div>
            <div className="text-[11px] text-slate-500 truncate">Signals &amp; Live Desk</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setSection(item.key)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="text-xs">
            <div className="text-slate-400 truncate">{activeProfile.email}</div>
            <div className="text-emerald-400 font-mono font-semibold tabular-nums mt-0.5">
              ${formatMoney(activeProfile.paperCashBalance)} desk
            </div>
          </div>
          <button
            onClick={() => signOutUser()}
            className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0 pb-20 md:pb-8">
        {/* Top Bar */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-800/80 bg-[#0b101b]/90 backdrop-blur-md sticky top-0 z-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display font-bold text-sm text-slate-100 md:hidden">
              Smart Trackerv8
            </span>
            <span className="text-slate-600 md:hidden" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-semibold text-slate-200 truncate">{currentNav.label}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-xs font-mono text-slate-300 tabular-nums">
              Desk: <span className="text-emerald-400 font-semibold">${formatMoney(activeProfile.paperCashBalance)}</span>
            </div>
            <button
              onClick={() => setSection('portfolio')}
              className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 relative cursor-pointer"
              aria-label="Price alerts"
            >
              <Bell className="w-4 h-4" />
              {alerts.some((a) => !a.triggered) && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 absolute top-1.5 right-1.5" />
              )}
            </button>
            <button
              onClick={() => signOutUser()}
              className="md:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Triggered Alert / Limit Fill Banner */}
        {alertBanner && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center justify-between gap-3">
            <span>{alertBanner}</span>
            <button
              onClick={() => setAlertBanner(null)}
              className="text-emerald-300 hover:text-white shrink-0 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto">
          {section === 'markets' && (
            <MarketsView
              assets={assets}
              market={market}
              watchlist={activeProfile.watchlist}
              alerts={alerts}
              referralCode={activeProfile.referralCode}
              onToggleWatch={handleToggleWatch}
              onSelectAsset={(asset) => setModalAssetId(asset.id)}
              onRefresh={refreshMarket}
              onOpenSignalTerminal={handleOpenSignalTerminal}
              onClaimAdImpression={handleClaimAdImpression}
            />
          )}

          {section === 'signals' && (
            <SignalsView
              signals={market?.signals ?? []}
              onBack={() => setSection('markets')}
              onTradeSignal={handleOpenSignalTerminal}
            />
          )}

          {section === 'terminal' && (
            <TerminalView
              assets={assets}
              selectedAssetId={terminalAssetId}
              initialSide={terminalSide}
              paperCashBalance={activeProfile.paperCashBalance}
              holdings={holdings}
              trades={trades}
              exchangeStatus={exchangeStatus}
              onSelectAssetId={setTerminalAssetId}
              onExecuteOrder={handleExecuteOrder}
              onCancelOrder={handleCancelOrder}
              onCancelLiveOrder={handleCancelLiveOrder}
              onResetBalance={handleResetBalance}
              onBack={() => setSection('markets')}
              onNavigatePartners={() => setSection('partners')}
            />
          )}

          {section === 'portfolio' && (
            <PortfolioView
              holdings={holdings}
              assets={assets}
              alerts={alerts}
              paperCashBalance={activeProfile.paperCashBalance}
              onSelectAsset={(asset) => setModalAssetId(asset.id)}
              onDeleteHolding={handleDeleteHolding}
              onDeleteAlert={handleDeleteAlert}
              onBack={() => setSection('markets')}
            />
          )}

          {section === 'mining' && (
            <MiningView
              rigs={miningRigs}
              colocatedMiners={colocatedMiners}
              hashpowerOrders={hashpowerOrders}
              earningsBalanceUsd={activeProfile.adRevenueBalanceUsd}
              miningPrices={market?.miningPrices ?? {}}
              onCreateRig={handleCreateRig}
              onToggleRig={handleToggleRig}
              onDeleteRig={handleDeleteRig}
              onLeaseColocatedHashpower={handleLeaseColocatedHashpower}
              onSubmitMarketplaceOrder={handleSubmitMarketplaceOrder}
              onSubmitOrderTxHash={handleSubmitOrderTxHash}
              onCancelHashpowerOrder={handleCancelHashpowerOrder}
              onBack={() => setSection('markets')}
            />
          )}

          {section === 'earnings' && (
            <EarningsView
              profile={activeProfile}
              adCredits={adCredits}
              withdrawals={withdrawals}
              referrals={referrals}
              onClaimAdImpression={handleClaimAdImpression}
              onSavePayout={handleSavePayout}
              onSubmitWithdrawal={handleSubmitWithdrawal}
              isAdmin={isAdmin}
              onOpenCreatorStudio={() => setSection('admin')}
              onBack={() => setSection('markets')}
            />
          )}

          {section === 'partners' && (
            <PartnersView
              profile={activeProfile}
              partnerLinks={partnerLinks}
              payments={payments}
              onSavePayout={handleSavePayout}
              onLinkPartner={handleLinkPartner}
              onSubmitPayment={handleSubmitPayment}
              onBack={() => setSection('markets')}
            />
          )}

          {section === 'terms' && <TermsView onBack={() => setSection('markets')} />}

          {section === 'admin' && isAdmin && (
            <AdminView
              profile={activeProfile}
              currentUserId={user.uid}
              adminEmail={ADMIN_EMAIL}
              users={adminUsers}
              payments={adminPayments}
              withdrawals={adminWithdrawals}
              colocatedMiners={colocatedMiners}
              hashpowerOrders={adminHashpowerOrders}
              onConfirmPayment={handleAdminConfirmPayment}
              onCancelPayment={handleAdminCancelPayment}
              onUpdateWithdrawal={handleAdminUpdateWithdrawal}
              onSubmitCreatorWithdrawal={handleCreatorWithdrawal}
              onSavePayout={handleSavePayout}
              onCreateMiner={handleAdminCreateMiner}
              onSeedStarterFleet={handleAdminSeedStarterFleet}
              onUpdateMinerStatus={handleAdminUpdateMinerStatus}
              onDeleteMiner={handleAdminDeleteMiner}
              onUpdateHashpowerOrder={handleAdminUpdateHashpowerOrder}
              onBack={() => setSection('markets')}
            />
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0b101b]/95 backdrop-blur-md border-t border-slate-800/80 px-2 py-1.5 flex items-center gap-1 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setSection(item.key)}
              className={`flex flex-col items-center justify-center px-3 py-1 rounded-lg min-w-[64px] shrink-0 transition-colors cursor-pointer ${
                active ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] mt-0.5 font-medium whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Asset Detail Modal */}
      {modalAsset && (
        <AssetDetailModal
          asset={modalAsset}
          watched={activeProfile.watchlist.includes(modalAsset.id)}
          alerts={alerts}
          onToggleWatch={handleToggleWatch}
          onAddPosition={handleAddPosition}
          onCreateAlert={handleCreateAlert}
          onDeleteAlert={handleDeleteAlert}
          onClose={() => setModalAssetId(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DashboardShell />
    </ErrorBoundary>
  );
}
