import MarketIntel from "@/components/market/MarketIntel";
import { OpenPositions, OrderSetup, TradeHistory } from "@/components/market/OrderSetup";
import { DemoNote, SyntheticMarkets, SyntheticMetrics } from "@/components/market/Synthetic";
import Watchlist from "@/components/market/Watchlist";
import PageTab from "@/components/shell/PageTab";
import { WalkthroughCard } from "@/components/shell/Walkthrough";

/**
 * Market (legacy #marketTab: the sections mountTab placed in #marketSlot, in the order v67 set:
 * demo note and account cards first, then the walkthrough video).
 */
export default function Page() {
  return (
    <PageTab page="market">
      <div id="marketSlot" className="page-slot">
        <DemoNote />
        <SyntheticMetrics />
        <WalkthroughCard which="market" />
        <Watchlist />
        <MarketIntel />
        <SyntheticMarkets />
        <OrderSetup />
        <OpenPositions />
        <TradeHistory />
      </div>
    </PageTab>
  );
}
