import CommodityIntelligence from "@/components/intelligence/CommodityIntelligence";
import ComplianceTab from "@/components/intelligence/ComplianceTab";
import MarketDigest from "@/components/intelligence/MarketDigest";
import RoutesTab from "@/components/intelligence/RoutesTab";
import TradeBlock from "@/components/intelligence/TradeBlock";
import PageTab from "@/components/shell/PageTab";
import { WalkthroughCard } from "@/components/shell/Walkthrough";

/** Intelligence (legacy #proTab 2839-2841; sections from the sub-tab stash, PRO_SUBS 4226). */
export default function Page() {
  return (
    <PageTab page="pro" top={<WalkthroughCard which="intel" />}>
      <div id="proSlot" className="page-slot">
        <MarketDigest />
        <CommodityIntelligence />
        <RoutesTab />
        <TradeBlock />
        <ComplianceTab />
      </div>
    </PageTab>
  );
}
