import PageTab from "@/components/shell/PageTab";
import { WalkthroughCard } from "@/components/shell/Walkthrough";
import MarginCalculator from "@/components/traders/MarginCalculator";
import Marketplace from "@/components/traders/Marketplace";

/** Traders (legacy #tradersTab 2843-…; sections p2pMarketplaceBlock and marginTab, PAGE_SUBS 4234). */
export default function Page() {
  return (
    <PageTab
      page="traders"
      top={
        <>
          <WalkthroughCard which="traders" />
          <WalkthroughCard which="buying" />
          <WalkthroughCard which="selling" />
        </>
      }
    >
      <div id="tradersSlot" className="page-slot">
        <Marketplace />
        <MarginCalculator />
      </div>
    </PageTab>
  );
}
