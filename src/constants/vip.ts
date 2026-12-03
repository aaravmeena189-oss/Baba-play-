export type VipTierKey = 'VIP0' | 'VIP1' | 'Golden' | 'Platinum' | 'Pass';

export interface VipTierConfig {
  key: VipTierKey;
  label: string;
  order: number;
  minExp: number;
  rewardCoins: number;
  rewardDiamonds: number;
  safeRate: number;
  rebateRate: number;
  tagline: string;
}

export const VIP_TIERS: VipTierConfig[] = [
  {
    key: 'VIP0',
    label: 'VIP0',
    order: 0,
    minExp: 0,
    rewardCoins: 0,
    rewardDiamonds: 0,
    safeRate: 0.1,
    rebateRate: 0.1,
    tagline: 'Starter membership',
  },
  {
    key: 'VIP1',
    label: 'VIP1',
    order: 1,
    minExp: 3000,
    rewardCoins: 60,
    rewardDiamonds: 0,
    safeRate: 0.2,
    rebateRate: 0.6,
    tagline: 'Silver entry privilege',
  },
  {
    key: 'Golden',
    label: 'Golden',
    order: 2,
    minExp: 10000,
    rewardCoins: 180,
    rewardDiamonds: 10,
    safeRate: 0.35,
    rebateRate: 0.8,
    tagline: 'Golden VIP privileges',
  },
  {
    key: 'Platinum',
    label: 'Platinum',
    order: 3,
    minExp: 30000,
    rewardCoins: 500,
    rewardDiamonds: 30,
    safeRate: 0.5,
    rebateRate: 1.0,
    tagline: 'Platinum elite benefits',
  },
  {
    key: 'Pass',
    label: 'Pass',
    order: 4,
    minExp: 100000,
    rewardCoins: 1500,
    rewardDiamonds: 100,
    safeRate: 0.8,
    rebateRate: 1.5,
    tagline: 'Royal VIP Pass access',
  },
];

export const VIP_DISPLAY_TIERS: VipTierConfig[] = VIP_TIERS.filter((t) => t.key !== 'VIP0');

export const VALID_VIP_TIER_KEYS: VipTierKey[] = VIP_TIERS.map((t) => t.key);

export function getVipTierConfig(key: string | undefined | null): VipTierConfig {
  return VIP_TIERS.find((t) => t.key === key) || VIP_TIERS[0];
}

export function getVipOrder(key: string | undefined | null): number {
  return getVipTierConfig(key).order;
}

export function computeTierForExp(exp: number): VipTierKey {
  let matched: VipTierKey = 'VIP0';
  for (const tier of VIP_TIERS) {
    if (exp >= tier.minExp) {
      matched = tier.key;
    }
  }
  return matched;
}

export const KOREAN_BOY_AVATARS = [
  '/src/assets/images/korean_boy_avatar_one_1796299290340.jpg',
  '/src/assets/images/korean_boy_avatar_two_1796299290531.jpg',
  '/src/assets/images/korean_boy_avatar_three_1796299291482.jpg',
  '/src/assets/images/korean_boy_avatar_four_1796299292040.jpg',
];

export interface FirstDepositTier {
  deposit: number;
  bonus: number;
}

export const FIRST_DEPOSIT_TIERS: FirstDepositTier[] = [
  { deposit: 10000, bonus: 200 },
  { deposit: 5000, bonus: 150 },
  { deposit: 1000, bonus: 58 },
  { deposit: 500, bonus: 28 },
  { deposit: 200, bonus: 18 },
  { deposit: 100, bonus: 8 },
];
