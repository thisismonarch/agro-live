/** Shared data types for the Agrofix demo dataset. */

export type ProductKey = "maize" | "wheat" | "rice" | "cocoa" | "coffee" | "palm" | "soybean" | "cassava";

export const PRODUCT_KEYS: ProductKey[] = ["maize", "wheat", "rice", "cocoa", "coffee", "palm", "soybean", "cassava"];

export type SupplyStatus = "Surplus" | "Deficit" | "Moderate";

export interface CountryData {
  /** USD per kg */
  price: number;
  /** thousand tonnes */
  volume: number;
  status: SupplyStatus | string;
  /** % change */
  change: number;
  /** % year on year */
  yoy: number;
}

export interface TradeRoute {
  from: string;
  to: string;
  /** USD per tonne */
  freight: number;
  transit: string;
  mode: string;
  /** % */
  savings: number;
}

export interface WeatherData {
  condition: string;
  /** % of normal yield */
  yield: number;
  risk: "Low" | "Medium" | "High" | string;
}

export interface ComplianceRule {
  from: string;
  to: string;
  rules: string;
  tariff: string;
  status: string;
}

export interface Intelligence {
  description: string;
  whatMoved: string;
  dataFreshness: string;
  keyRisks: string[];
}

export interface Product {
  name: string;
  marketShare: Record<string, number>;
  intelligence: Intelligence;
  /** USD per kg (ticks at runtime) */
  pricePerKg: number;
  inflow: number[];
  outflow: number[];
  /** monthly USD/kg; runtime ticks append to this series */
  yearlyPrices: number[];
  /** monthly % volatility */
  volatility: number[];
  countries: Record<string, CountryData>;
  routes: TradeRoute[];
  weather: Record<string, WeatherData>;
  compliance: ComplianceRule[];
}

export type Products = Record<ProductKey, Product>;

export type Currency = "USD" | "NGN" | "GHS" | "KES";
export type PriceUnit = "kg" | "tonne";
export type Plan = "free" | "pro" | "trader" | "enterprise";
export type PageKey = "overview" | "market" | "pro" | "traders" | "enterprise" | "terminal";
